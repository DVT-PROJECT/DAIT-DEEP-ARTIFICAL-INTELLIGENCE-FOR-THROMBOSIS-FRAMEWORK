#!/usr/bin/env python3
"""Convert a Keras image classifier to ONNX without installing packages or using the network."""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Sequence


PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODEL_DIRECTORY = (PROJECT_ROOT / "model").resolve()
DEFAULT_SOURCE = MODEL_DIRECTORY / "thrombus_model.keras"
PARITY_SEED = 20250308
PARITY_BATCH_SIZE = 4
IMAGE_SIZE = 224


def _validated_paths(source: str, output: str | None) -> tuple[Path, Path]:
    source_path = Path(source).expanduser().resolve()
    extension = source_path.suffix.lower()
    if extension == ".ptl":
        raise ValueError(
            "Cannot convert .ptl to ONNX with DAIT's offline converter: it has no "
            "compatible PyTorch source architecture/export runtime. Provide the original "
            "trainable model definition and weights; PyTorch is not bundled."
        )
    if extension in {".pt", ".pth"}:
        raise ValueError(
            "Cannot convert .pt/.pth with DAIT's offline converter. It supports Keras "
            "sources only; PyTorch conversion requires the original model definition, "
            "weights, and a separately installed PyTorch exporter."
        )
    if extension != ".keras":
        raise ValueError(
            f"Unsupported source format '{extension or '<none>'}'; this offline workflow "
            "converts .keras models to .onnx."
        )
    if not source_path.is_file():
        raise FileNotFoundError(f"Keras source model not found: {source_path}")

    output_path = Path(output).expanduser().resolve() if output else (
        MODEL_DIRECTORY / f"{source_path.stem}.onnx"
    ).resolve()
    if output_path.suffix.lower() != ".onnx":
        raise ValueError("The output filename must have the .onnx extension.")
    try:
        output_path.relative_to(MODEL_DIRECTORY)
    except ValueError as exc:
        raise ValueError(
            f"Output must be inside the model folder: {MODEL_DIRECTORY}"
        ) from exc
    if output_path == source_path:
        raise ValueError("Source and output paths must be different.")
    return source_path, output_path


def _run_checked(command: list[str], description: str) -> None:
    result = subprocess.run(command, capture_output=True, text=True, check=False)
    if result.returncode:
        detail = result.stderr.strip() or result.stdout.strip()
        raise RuntimeError(f"{description} failed: {detail[-3000:]}")


def _find_python(executable: str, requirements_file: str) -> str:
    resolved = shutil.which(executable)
    if resolved is None:
        raise RuntimeError(
            f"Python runtime '{executable}' is unavailable. Install the optional offline "
            f"dependencies from backend/{requirements_file} into that interpreter."
        )
    return resolved


def _preflight_python(executable: str, modules: tuple[str, ...], requirements_file: str) -> None:
    try:
        _run_checked(
            [executable, "-c", f"import {', '.join(modules)}"],
            f"Checking conversion dependencies in {executable}",
        )
    except RuntimeError as exc:
        raise RuntimeError(
            f"{exc}\nInstall backend/{requirements_file} into {executable}; "
            "the converter does not download or install packages."
        ) from exc


def _export_keras(argv: Sequence[str]) -> int:
    import numpy as np
    import tensorflow as tf

    parser = argparse.ArgumentParser()
    parser.add_argument("source")
    parser.add_argument("saved_model")
    parser.add_argument("parity_data")
    args = parser.parse_args(argv)

    model = tf.keras.models.load_model(args.source, compile=False, safe_mode=True)
    input_shape = model.input_shape
    if isinstance(input_shape, list):
        if len(input_shape) != 1:
            raise ValueError("Only a single-image Keras input is supported.")
        input_shape = input_shape[0]
    if (
        input_shape is None
        or len(input_shape) != 4
        or input_shape[-1] != 3
        or input_shape[1] not in (None, IMAGE_SIZE)
        or input_shape[2] not in (None, IMAGE_SIZE)
    ):
        raise ValueError(
            "Keras model must accept RGB NHWC images sized 224x224, matching DAIT preprocessing."
        )

    inputs = np.random.default_rng(PARITY_SEED).random(
        (PARITY_BATCH_SIZE, IMAGE_SIZE, IMAGE_SIZE, 3),
        dtype=np.float32,
    )
    prediction = model(inputs, training=False)
    if isinstance(prediction, dict):
        if len(prediction) != 1:
            raise ValueError("Only a single Keras prediction output is supported.")
        prediction = next(iter(prediction.values()))
    if isinstance(prediction, (list, tuple)):
        if len(prediction) != 1:
            raise ValueError("Only a single Keras prediction output is supported.")
        prediction = prediction[0]
    expected = np.asarray(prediction)
    valid_shape = (
        expected.shape == (PARITY_BATCH_SIZE,)
        or expected.shape in ((PARITY_BATCH_SIZE, 1), (PARITY_BATCH_SIZE, 2))
    )
    if not valid_shape:
        raise ValueError(
            f"Expected one sigmoid or two-class output per image, got {expected.shape}."
        )
    if not np.isfinite(expected).all() or (expected < 0).any() or (expected > 1).any():
        raise ValueError("Keras model must return finite probabilities in [0, 1], not logits.")

    Path(args.parity_data).parent.mkdir(parents=True, exist_ok=True)
    np.savez(args.parity_data, inputs=inputs, outputs=expected)
    model.export(args.saved_model)
    return 0


def _verify_onnx(argv: Sequence[str]) -> int:
    import numpy as np
    import onnx
    import onnxruntime as ort

    parser = argparse.ArgumentParser()
    parser.add_argument("onnx_model")
    parser.add_argument("parity_data")
    args = parser.parse_args(argv)
    onnx.checker.check_model(onnx.load(args.onnx_model))

    with np.load(args.parity_data) as data:
        inputs = data["inputs"]
        expected = data["outputs"]
    session = ort.InferenceSession(args.onnx_model, providers=["CPUExecutionProvider"])
    model_inputs = session.get_inputs()
    if len(model_inputs) != 1:
        raise ValueError(f"Expected one ONNX image input, got {len(model_inputs)}.")
    actual = session.run(None, {model_inputs[0].name: inputs})[0]
    if actual.shape != expected.shape:
        raise ValueError(f"Output shape mismatch: Keras {expected.shape}, ONNX {actual.shape}.")
    np.testing.assert_allclose(actual, expected, rtol=1e-4, atol=1e-5)
    return 0


def _convert(args: argparse.Namespace) -> Path:
    source_path, output_path = _validated_paths(args.source, args.output)
    export_python = _find_python(args.export_python, "onnx-export-requirements.txt")
    converter_python = _find_python(args.converter_python, "onnx-conversion-requirements.txt")
    _preflight_python(
        export_python,
        ("tensorflow", "numpy"),
        "onnx-export-requirements.txt",
    )
    _preflight_python(
        converter_python,
        ("tensorflow", "onnx", "onnxruntime", "tf2onnx"),
        "onnx-conversion-requirements.txt",
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_output: str | None = None
    try:
        with tempfile.TemporaryDirectory(prefix=".onnx-conversion-", dir=MODEL_DIRECTORY) as work_dir:
            work = Path(work_dir)
            saved_model = work / "saved_model"
            parity_data = work / "parity.npz"
            converted_model = work / "candidate.onnx"

            _run_checked(
                [
                    export_python,
                    str(Path(__file__).resolve()),
                    "_export",
                    str(source_path),
                    str(saved_model),
                    str(parity_data),
                ],
                "Keras SavedModel export",
            )
            _run_checked(
                [
                    converter_python,
                    "-m",
                    "tf2onnx.convert",
                    "--saved-model",
                    str(saved_model),
                    "--output",
                    str(converted_model),
                    "--opset",
                    "15",
                ],
                "tf2onnx conversion",
            )
            _run_checked(
                [
                    converter_python,
                    str(Path(__file__).resolve()),
                    "_verify",
                    str(converted_model),
                    str(parity_data),
                ],
                "ONNX validation and output parity check",
            )
            if not converted_model.is_file():
                raise RuntimeError("The converter did not produce an ONNX model.")

            fd, temporary_output = tempfile.mkstemp(
                prefix=f".{output_path.name}.",
                suffix=".tmp",
                dir=output_path.parent,
            )
            os.close(fd)
            shutil.copyfile(converted_model, temporary_output)
            os.replace(temporary_output, output_path)
            temporary_output = None
    finally:
        if temporary_output is not None:
            Path(temporary_output).unlink(missing_ok=True)
    return output_path


def main(argv: Sequence[str] | None = None) -> int:
    arguments = list(sys.argv[1:] if argv is None else argv)
    if arguments and arguments[0] == "_export":
        return _export_keras(arguments[1:])
    if arguments and arguments[0] == "_verify":
        return _verify_onnx(arguments[1:])

    parser = argparse.ArgumentParser(
        description="Offline conversion of a Keras image model to a parity-checked ONNX file."
    )
    parser.add_argument("--source", default=str(DEFAULT_SOURCE), help="Input .keras model")
    parser.add_argument("--output", help="Output .onnx path inside the project model folder")
    parser.add_argument(
        "--export-python",
        default=os.environ.get("DAIT_EXPORT_PYTHON", "python3.12"),
        help="Python with TensorFlow/Keras export dependencies",
    )
    parser.add_argument(
        "--converter-python",
        default=os.environ.get("DAIT_CONVERTER_PYTHON", "python3.11"),
        help="Python with tf2onnx/ONNX validation dependencies",
    )
    args = parser.parse_args(arguments)

    try:
        output_path = _convert(args)
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as exc:
        print(f"Model conversion failed: {exc}", file=sys.stderr)
        return 2
    print(f"Verified ONNX model saved to {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
