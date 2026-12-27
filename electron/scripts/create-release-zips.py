#!/usr/bin/env python3
"""Create the DAIT source, Windows build, and architecture ZIP archives."""

import os
import tempfile
import zipfile
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
ZIP_DIRECTORY = PROJECT_ROOT / "ZIP"
SOURCE_DIRECTORIES = ("frontend", "backend", "electron")
EXCLUDED_DIRECTORIES = {
    ".git",
    ".mypy_cache",
    ".pytest_cache",
    ".ruff_cache",
    ".venv",
    "__pycache__",
    "coverage",
    "database-backups",
    "node_modules",
    "storage",
    "venv",
}
EXCLUDED_SUFFIXES = {
    ".db",
    ".key",
    ".log",
    ".pem",
    ".p12",
    ".pyc",
    ".pyo",
    ".sqlite",
    ".sqlite3",
    ".tsbuildinfo",
}
EXCLUDED_DATABASE_SUFFIXES = ("-journal", "-shm", "-wal")
EXCLUDED_BUILD_SUFFIXES = {".7z", ".appimage", ".blockmap", ".exe", ".msi"}


def _is_excluded(relative_path: Path, *, is_directory: bool = False) -> bool:
    parts = tuple(part.lower() for part in relative_path.parts)
    name = relative_path.name.lower()

    directory_parts = parts if is_directory else parts[:-1]
    if any(part in EXCLUDED_DIRECTORIES for part in directory_parts):
        return True
    if name.startswith(".env") and name != ".env.example":
        return True
    if name.endswith(EXCLUDED_DATABASE_SUFFIXES):
        return True
    if relative_path.suffix.lower() in EXCLUDED_SUFFIXES:
        return True

    if parts[:2] == ("electron", "build"):
        if len(parts) > 2 and parts[2] in {"model", "output"}:
            return True
        if relative_path.suffix.lower() in EXCLUDED_BUILD_SUFFIXES:
            return True
    return False


def _tree_entries(source: Path, archive_prefix: str, *, source_filter: bool = False):
    for current, directory_names, file_names in os.walk(source, topdown=True, followlinks=False):
        current_path = Path(current)
        relative_directory = current_path.relative_to(PROJECT_ROOT)
        directory_names[:] = sorted(
            name
            for name in directory_names
            if not (current_path / name).is_symlink()
            and not (
                source_filter
                and _is_excluded(relative_directory / name, is_directory=True)
            )
        )
        for name in sorted(file_names):
            path = current_path / name
            relative_path = path.relative_to(PROJECT_ROOT)
            if path.is_symlink() or (source_filter and _is_excluded(relative_path)):
                continue
            archive_path = Path(archive_prefix) / path.relative_to(source)
            yield path, archive_path.as_posix()


def _write_archive(
    destination: Path,
    entries: list[tuple[Path, str]],
    compression: int,
) -> None:
    if not entries:
        raise RuntimeError(f"No files found for {destination.name}.")

    descriptor, temporary_name = tempfile.mkstemp(
        prefix=f".{destination.stem}-",
        suffix=".tmp",
        dir=ZIP_DIRECTORY,
    )
    os.close(descriptor)
    temporary_path = Path(temporary_name)
    try:
        with zipfile.ZipFile(
            temporary_path,
            mode="w",
            compression=compression,
            compresslevel=1 if compression == zipfile.ZIP_DEFLATED else None,
        ) as archive:
            for file_path, archive_path in entries:
                archive.write(file_path, archive_path)
        os.replace(temporary_path, destination)
    finally:
        temporary_path.unlink(missing_ok=True)

    size_mb = destination.stat().st_size / (1024 * 1024)
    print(f"Created {destination} ({len(entries)} files, {size_mb:.1f} MiB)")


def main() -> int:
    ZIP_DIRECTORY.mkdir(parents=True, exist_ok=True)
    for directory in (*SOURCE_DIRECTORIES, "electron/build", "system_architecture"):
        if not (PROJECT_ROOT / directory).is_dir():
            raise FileNotFoundError(f"Required folder not found: {PROJECT_ROOT / directory}")

    source_entries = []
    for directory in SOURCE_DIRECTORIES:
        source_entries.extend(
            _tree_entries(PROJECT_ROOT / directory, directory, source_filter=True)
        )
    _write_archive(
        ZIP_DIRECTORY / "DAIT-Source.zip",
        source_entries,
        zipfile.ZIP_DEFLATED,
    )

    build_entries = list(_tree_entries(PROJECT_ROOT / "electron/build", "build"))
    _write_archive(
        ZIP_DIRECTORY / "DAIT-Windows-Build.zip",
        build_entries,
        zipfile.ZIP_STORED,
    )

    architecture_entries = list(
        _tree_entries(PROJECT_ROOT / "system_architecture", "system_architecture")
    )
    _write_archive(
        ZIP_DIRECTORY / "DAIT-System-Architecture.zip",
        architecture_entries,
        zipfile.ZIP_DEFLATED,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
