#!/usr/bin/env python3
"""Safely export the DenseNet121 state-dict checkpoint to the backend ONNX model."""

import argparse
import os
import sys
import tempfile
from pathlib import Path


BACKEND_DIRECTORY = Path(__file__).resolve().parents[1]
MODEL_DIRECTORY = BACKEND_DIRECTORY / "model"
DEFAULT_SOURCE = MODEL_DIRECTORY / "thrombus_model.pth"
DEFAULT_OUTPUT = MODEL_DIRECTORY / "thrombus_model.onnx"
IMAGE_SIZE = 224


def _validated_paths(source: str, output: str | None) -> tuple[Path, Path]:
    source_path = Path(source).expanduser().resolve()
    if source_path.suffix.lower() != ".pth" or not source_path.is_file():
        raise ValueError(f"Expected an existing .pth checkpoint, got {source_path}.")
    output_path = Path(output).expanduser().resolve() if output else DEFAULT_OUTPUT
    if output_path.suffix.lower() != ".onnx":
        raise ValueError("The output filename must have the .onnx extension.")
    try:
        output_path.relative_to(MODEL_DIRECTORY.resolve())
    except ValueError as exc:
        raise ValueError(f"Output must be inside the backend model folder: {MODEL_DIRECTORY}") from exc
    if output_path == source_path:
        raise ValueError("Source and output paths must be different.")
    return source_path, output_path


def _build_model(state_dict):
    import torch
    from torch import nn
    from torchvision.models import densenet121

    weight_keys = ("classifier.0.weight", "classifier.3.weight", "classifier.6.weight")
    try:
        weights = [state_dict[key] for key in weight_keys]
        for index in (0, 3, 6):
            if f"classifier.{index}.bias" not in state_dict:
                raise KeyError(f"classifier.{index}.bias")
    except KeyError as exc:
        raise ValueError(f"Checkpoint is missing DenseNet classifier tensor {exc}.") from exc

    dimensions = [(int(weight.shape[1]), int(weight.shape[0])) for weight in weights]
    if (
        dimensions[0][0] != 1024
        or dimensions[-1][1] != 2
        or dimensions[0][1] != dimensions[1][0]
        or dimensions[1][1] != dimensions[2][0]
    ):
        raise ValueError(f"Unsupported DenseNet classifier dimensions: {dimensions}.")

    model = densenet121(weights=None)
    model.classifier = nn.Sequential(
        nn.Linear(*dimensions[0]),
        nn.ReLU(),
        nn.Dropout(),
        nn.Linear(*dimensions[1]),
        nn.ReLU(),
        nn.Dropout(),
        nn.Linear(*dimensions[2]),
    )
    model.load_state_dict(state_dict, strict=True)
    model.eval()
    return model


def _convert(source_path: Path, output_path: Path) -> None:
    import numpy as np
    import onnx
    import onnxruntime as ort
    import torch
    from torch import nn

    checkpoint = torch.load(source_path, map_location="cpu", weights_only=True)
    if not isinstance(checkpoint, dict):
        raise ValueError("Expected a weights-only state dictionary checkpoint.")
    state_dict = checkpoint.get("state_dict", checkpoint.get("model_state_dict", checkpoint))
    if not isinstance(state_dict, dict):
        raise ValueError("Checkpoint does not contain a state dictionary.")

    classifier = _build_model(state_dict)

    class Probabilities(nn.Module):
        def __init__(self, model):
            super().__init__()
            self.model = model

        def forward(self, images):
            return torch.softmax(self.model(images), dim=1)

    model = Probabilities(classifier).eval()
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".pth-to-onnx-", dir=MODEL_DIRECTORY) as temp_dir:
        candidate = Path(temp_dir) / "candidate.onnx"
        sample = torch.rand((3, 3, IMAGE_SIZE, IMAGE_SIZE), generator=torch.Generator().manual_seed(7))
        with torch.inference_mode():
            expected = model(sample).cpu().numpy()
        torch.onnx.export(
            model,
            sample[:1],
            str(candidate),
            input_names=["images"],
            output_names=["probabilities"],
            dynamic_axes={"images": {0: "batch"}, "probabilities": {0: "batch"}},
            opset_version=17,
            dynamo=False,
        )

        onnx.checker.check_model(onnx.load(candidate))
        session = ort.InferenceSession(str(candidate), providers=["CPUExecutionProvider"])
        actual = session.run(None, {"images": sample.cpu().numpy()})[0]
        np.testing.assert_allclose(actual, expected, rtol=1e-4, atol=1e-5)
        os.replace(candidate, output_path)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Convert the DenseNet121 thrombus state dict to a verified ONNX model."
    )
    parser.add_argument("--source", default=str(DEFAULT_SOURCE), help="Input .pth checkpoint")
    parser.add_argument("--output", help="Output .onnx path inside backend/model")
    args = parser.parse_args(argv)
    try:
        source_path, output_path = _validated_paths(args.source, args.output)
        _convert(source_path, output_path)
    except (OSError, RuntimeError, ValueError, AssertionError) as exc:
        print(f"ONNX conversion failed: {exc}", file=sys.stderr)
        return 2
    print(f"Verified ONNX model saved to {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
