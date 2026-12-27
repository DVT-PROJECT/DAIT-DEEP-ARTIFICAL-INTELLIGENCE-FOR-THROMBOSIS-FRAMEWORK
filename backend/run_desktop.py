import hashlib
import os
import secrets
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

import uvicorn


def _get_lan_ip() -> str:
    """Best-effort non-loopback IPv4 for URLs on this LAN (other devices / phones)."""
    # 1) Default-route trick: works when internet is reachable
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.6)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        if ip and not ip.startswith("127."):
            return ip
    except Exception:
        try:
            s.close()
        except Exception:
            pass

    # 2) hostname → IPv4 (often 192.168.x.x on Linux)
    try:
        hostname = socket.gethostname()
        ip = socket.gethostbyname(hostname)
        if ip and not ip.startswith("127."):
            return ip
    except Exception:
        pass

    # 3) `hostname -I` (common on Linux)
    try:
        r = subprocess.run(
            ["hostname", "-I"],
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
        if r.returncode == 0 and r.stdout:
            for part in r.stdout.split():
                if part.startswith(("192.168.", "10.", "172.")) and not part.startswith("127."):
                    return part.split("%")[0]
            for part in r.stdout.split():
                if not part.startswith("127."):
                    return part.split("%")[0]
    except Exception:
        pass

    return "127.0.0.1"


def _pick_port(preferred_start: int = 8000, preferred_end: int = 8020) -> int:
    """
    Prefer a port in [preferred_start, preferred_end]. If all are taken, ask the OS
    for any free port (bind to 0.0.0.0:0). This avoids 'address already in use' failures.
    """
    for port in range(preferred_start, preferred_end + 1):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                sock.bind(("0.0.0.0", port))
        except OSError:
            continue
        return port

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind(("0.0.0.0", 0))
        return int(sock.getsockname()[1])


def _is_inside(path: Path, directory: Path) -> bool:
    try:
        path.relative_to(directory)
        return True
    except ValueError:
        return False


def _runtime_model_directories(
    exe_dir: Path,
    meipass: Path,
    external_model_dir: str | None = None,
) -> list[Path]:
    directories = [Path(external_model_dir).expanduser()] if external_model_dir else []
    directories.extend(
        [
            meipass / "model",
            exe_dir / "model",
            exe_dir.parent / "model",
            exe_dir.parent.parent / "model",
        ]
    )
    return directories


def _select_onnx_model(configured_path: str | None, model_directories: list[Path]) -> Path:
    directories = list(dict.fromkeys(directory.resolve() for directory in model_directories))
    if configured_path:
        requested = Path(configured_path).expanduser()
        if requested.suffix.lower() != ".onnx":
            if requested.suffix.lower() == ".ptl":
                raise ValueError(
                    "Desktop inference requires ONNX. This repository cannot convert .ptl "
                    "without its original PyTorch architecture and exporter runtime."
                )
            raise ValueError(
                f"Desktop inference requires an ONNX model, not {requested.suffix or 'an untyped file'}. "
                "Convert the source model to .onnx first."
            )
        candidates = [requested.resolve()] if requested.is_absolute() else [
            (directory / requested).resolve() for directory in directories
        ] + [(directory.parent / requested).resolve() for directory in directories]
        selected = next(
            (candidate for candidate in candidates if candidate.is_file()),
            None,
        )
        if selected is None:
            raise FileNotFoundError(
                f"Configured ONNX model was not found: {configured_path}. "
                f"Select an existing .onnx file in one of: {', '.join(map(str, directories))}"
            )
        if not any(_is_inside(selected, directory) for directory in directories):
            raise ValueError("Desktop inference models must be selected from a model folder.")
        return selected

    default_names = [directory / "thrombus_model.onnx" for directory in directories]
    default_model = next((path for path in default_names if path.is_file()), None)
    if default_model is not None:
        return default_model.resolve()

    available = sorted(
        {
            path.resolve()
            for directory in directories
            for path in directory.glob("*.onnx")
            if path.is_file()
        },
        key=str,
    )
    if len(available) == 1:
        return available[0]
    if len(available) > 1:
        raise ValueError(
            "Multiple ONNX models were found. Set DAIT_MODEL_PATH to the .onnx file "
            f"to use: {', '.join(map(str, available))}"
        )
    raise FileNotFoundError(
        f"No ONNX model was found in the model folders: {', '.join(map(str, directories))}"
    )


def _configure_runtime_paths():
    configured_model_path = os.environ.get("DAIT_MODEL_PATH")
    external_model_dir = os.environ.get("DAIT_MODEL_DIR")
    if getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        meipass = Path(getattr(sys, "_MEIPASS", exe_dir))
        model_directories = _runtime_model_directories(
            exe_dir,
            meipass,
            external_model_dir,
        )
    else:
        backend_dir = Path(__file__).resolve().parent
        exe_dir = backend_dir
        model_directories = (
            [Path(external_model_dir).expanduser()] if external_model_dir else []
        ) + [backend_dir / "model", backend_dir.parent / "model"]

    model_path = _select_onnx_model(
        configured_model_path,
        model_directories,
    )

    if getattr(sys, "frozen", False):
        data_dir = Path(
            os.environ.get(
                "DAIT_DATA_DIR",
                Path.home() / ".local" / "share" / "DAIT VASCU AI",
            )
        )
    else:
        data_dir = exe_dir / "dait_data"
    storage_dir = data_dir / "storage"
    data_dir.mkdir(parents=True, exist_ok=True)
    storage_dir.mkdir(parents=True, exist_ok=True)

    db_path = data_dir / "dait.db"

    os.environ["DAIT_MODEL_PATH"] = str(model_path)
    os.environ.setdefault("DAIT_SQLITE_PATH", str(db_path))
    os.environ.setdefault("DAIT_STORAGE_DIR", str(storage_dir))


def _open_browser_later(url: str):
    time.sleep(1.8)
    webbrowser.open(url)


def main():
    _configure_runtime_paths()

    desktop_mode = os.environ.get("DAIT_DESKTOP_MODE") == "1"
    port = int(os.environ.get("DAIT_PORT", "8000"))
    lan_ip = "127.0.0.1" if desktop_mode else _get_lan_ip()
    shutdown_token = secrets.token_hex(24)

    os.environ["DAIT_PORT"] = str(port)
    os.environ["DAIT_LAN_IP"] = lan_ip
    os.environ["DAIT_SHUTDOWN_TOKEN"] = shutdown_token

    loopback = f"http://127.0.0.1:{port}"
    lan_url = f"http://{lan_ip}:{port}"
    share_code = hashlib.sha256(f"{lan_ip}:{port}:{shutdown_token}".encode()).hexdigest()[:12]

    # Allow this machine + LAN clients (same-origin from each device’s browser).
    cors_origins = [loopback, f"http://localhost:{port}", "null"]
    if not desktop_mode:
        cors_origins.extend(
            [
                lan_url,
                *(
                    origin
                    for frontend_port in range(5173, 5181)
                    for origin in (
                        f"http://127.0.0.1:{frontend_port}",
                        f"http://localhost:{frontend_port}",
                    )
                ),
            ]
        )
    os.environ["DAIT_CORS_ORIGINS"] = ",".join(cors_origins)

    print("\n========== DAIT ==========", flush=True)
    bind_host = "127.0.0.1" if desktop_mode else "0.0.0.0"
    print(f"Binding: {bind_host}:{port}", flush=True)
    print(f"This PC browser:     {loopback}", flush=True)
    if not desktop_mode:
        print(f"Other device (LAN):  {lan_url}", flush=True)
        print(f"Share code (SHA-256): {share_code}  (compare with GET /api/runtime → share_code)", flush=True)
    print("==========================\n", flush=True)

    if os.environ.get("DAIT_NO_BROWSER") != "1":
        threading.Thread(target=_open_browser_later, args=(lan_url,), daemon=True).start()

    from app.main import app as fastapi_app

    # 0.0.0.0 = reachable on LAN IP + localhost; required for phones on same Wi‑Fi.
    uvicorn.run(
        fastapi_app,
        host=bind_host,
        port=port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    main()
