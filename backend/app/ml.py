import io
import json
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort
from PIL import Image

from .settings import settings


@dataclass
class PredictionResult:
    label: str
    score: float
    boxes: list[dict]


_SUPPORTED_FORMATS = {".onnx"}
_models: dict[str, Any] = {}
_models_lock = threading.Lock()


def _configured_model_path() -> str:
    configured_path = Path(settings.model_path).expanduser()
    if configured_path.is_absolute():
        return str(configured_path.resolve())
    return str((Path(__file__).resolve().parent / configured_path).resolve())


def _project_model_directory() -> Path:
    return Path(__file__).resolve().parents[1] / "model"


def _resolve_model_path(model_path: str | None = None) -> str:
    if not model_path:
        return _configured_model_path()

    requested_path = Path(model_path).expanduser()
    if not requested_path.is_absolute():
        model_folder_path = (_project_model_directory() / requested_path).resolve()
        if model_folder_path.is_file():
            requested_path = model_folder_path
    candidate_path = requested_path.resolve()
    if candidate_path.suffix.lower() not in _SUPPORTED_FORMATS:
        return str(candidate_path)
    if candidate_path.is_file():
        return str(candidate_path)

    # User-specific ONNX models are optional; retain the existing default-model fallback.
    if candidate_path.suffix.lower() == ".onnx":
        return _configured_model_path()
    return str(candidate_path)


def _load_onnx_model(model_path: str) -> ort.InferenceSession:
    try:
        return ort.InferenceSession(
            model_path,
            providers=["CPUExecutionProvider"],
        )
    except Exception as exc:
        raise ValueError(f"Unable to load ONNX model {model_path}: {exc}") from exc


def load_model(model_path: str | None = None) -> Any:
    resolved_path = _resolve_model_path(model_path)
    extension = Path(resolved_path).suffix.lower()
    if extension not in _SUPPORTED_FORMATS:
        raise ValueError(
            f"Unsupported model format '{extension or '<none>'}'. "
            f"Supported formats: {', '.join(sorted(_SUPPORTED_FORMATS))}."
        )
    if not Path(resolved_path).is_file():
        raise FileNotFoundError(f"Model file not found at {resolved_path}.")

    with _models_lock:
        model = _models.get(resolved_path)
        if model is not None:
            return model

        model = _load_onnx_model(resolved_path)
        _models[resolved_path] = model
        return model


def preprocess_image(file_bytes: bytes) -> tuple[np.ndarray, tuple[int, int]]:
    with Image.open(io.BytesIO(file_bytes)) as image:
        img = image.convert("RGB")
        width, height = img.size
        img = img.resize((settings.image_size, settings.image_size))
        arr = np.asarray(img, dtype=np.float32) / 255.0
    return np.expand_dims(arr, axis=0), (width, height)


def preprocess_image_from_path(path: str) -> np.ndarray:
    with open(path, "rb") as f:
        image_bytes = f.read()
    arr, _ = preprocess_image(image_bytes)
    return arr[0]


def _channels_first(input_shape: Any) -> bool:
    if (
        isinstance(input_shape, list)
        and input_shape
        and isinstance(input_shape[0], (list, tuple))
    ):
        if len(input_shape) != 1:
            raise ValueError("Only models with a single image input are supported.")
        input_shape = input_shape[0]
    if input_shape is None or len(input_shape) != 4:
        raise ValueError("Expected a single rank-4 image input.")
    channel_first = input_shape[1] == 3
    channel_last = input_shape[-1] == 3
    if channel_first and not channel_last:
        return True
    if channel_last and not channel_first:
        return False
    # DAIT's saved Keras and ONNX models use NHWC; keep it as the dynamic-shape default.
    return False


def _to_numpy_prediction(prediction: Any) -> np.ndarray:
    if isinstance(prediction, dict):
        if not prediction:
            raise ValueError("The model returned no prediction outputs.")
        prediction = next(iter(prediction.values()))
    if isinstance(prediction, (list, tuple)):
        if not prediction:
            raise ValueError("The model returned no prediction outputs.")
        prediction = prediction[0]
    if hasattr(prediction, "detach"):
        prediction = prediction.detach()
    if hasattr(prediction, "cpu"):
        prediction = prediction.cpu()
    if hasattr(prediction, "numpy"):
        prediction = prediction.numpy()
    return np.asarray(prediction)


def _positive_probability(prediction: Any) -> float:
    values = np.squeeze(_to_numpy_prediction(prediction))
    if values.ndim == 0:
        score = float(values)
    elif values.shape == (2,):
        score = float(values[1])
    else:
        raise ValueError(
            f"Unsupported model output shape {values.shape}; expected a single sigmoid "
            "probability or two-class probabilities."
        )
    if not np.isfinite(score) or score < 0.0 or score > 1.0:
        raise ValueError(
            "Model output must be a finite probability in [0, 1]; raw logits are not supported."
        )
    return score


def _predict_onnx(model: ort.InferenceSession, image: np.ndarray) -> Any:
    model_inputs = model.get_inputs()
    if not model_inputs:
        raise ValueError("The ONNX model has no image input.")
    model_input = model_inputs[0]
    model_image = np.transpose(image, (0, 3, 1, 2)) if _channels_first(model_input.shape) else image
    outputs = model.run(None, {model_input.name: model_image})
    if not outputs:
        raise ValueError("The ONNX model returned no prediction outputs.")
    return outputs[0]


def predict(file_bytes: bytes, model_path: str | None = None) -> PredictionResult:
    resolved_path = _resolve_model_path(model_path)
    model = load_model(resolved_path)
    image, _ = preprocess_image(file_bytes)
    prediction = _predict_onnx(model, image)
    score = _positive_probability(prediction)
    label = "thrombus" if score >= 0.5 else "non-thrombus"
    return PredictionResult(label=label, score=score, boxes=[])


def boxes_to_json(boxes: list[dict]) -> str:
    return json.dumps(boxes, separators=(",", ":"))


def discard_model(model_path: str) -> None:
    resolved_path = str(Path(model_path).expanduser().resolve())
    with _models_lock:
        _models.pop(resolved_path, None)
