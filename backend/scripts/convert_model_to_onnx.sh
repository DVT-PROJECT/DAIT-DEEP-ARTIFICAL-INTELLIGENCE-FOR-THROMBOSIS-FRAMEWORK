#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SOURCE_MODEL="${DAIT_KERAS_MODEL:-${PROJECT_ROOT}/model/thrombus_model.keras}"
OUTPUT_MODEL="${DAIT_ONNX_MODEL:-${PROJECT_ROOT}/model/thrombus_model.onnx}"
EXPORTER_PYTHON="${DAIT_EXPORT_PYTHON:-python3.12}"
CONVERTER_PYTHON="${DAIT_CONVERTER_PYTHON:-python3.11}"
BACKEND_MODEL="${PROJECT_ROOT}/backend/model/thrombus_model.onnx"
UPDATE_BACKEND_MODEL="${DAIT_UPDATE_BACKEND_MODEL:-true}"

if [[ ! -f "${SOURCE_MODEL}" ]]; then
  printf 'Keras source model not found: %s\n' "${SOURCE_MODEL}" >&2
  exit 1
fi
SOURCE_EXTENSION="$(printf '%s' "${SOURCE_MODEL##*.}" | tr '[:upper:]' '[:lower:]')"
if [[ "${SOURCE_EXTENSION}" == "ptl" ]]; then
  printf 'Cannot convert .ptl to ONNX: this repository has no matching PyTorch source architecture or PyTorch exporter runtime. Provide the original trainable model definition and weights.\n' >&2
  exit 2
fi
if [[ "${SOURCE_EXTENSION}" != "keras" ]]; then
  printf 'Unsupported conversion source: %s. This workflow accepts .keras models only.\n' "${SOURCE_MODEL}" >&2
  exit 2
fi
OUTPUT_EXTENSION="$(printf '%s' "${OUTPUT_MODEL##*.}" | tr '[:upper:]' '[:lower:]')"
if [[ "${OUTPUT_EXTENSION}" != "onnx" ]]; then
  printf 'ONNX output path must use the .onnx extension: %s\n' "${OUTPUT_MODEL}" >&2
  exit 2
fi
if ! command -v "${EXPORTER_PYTHON}" >/dev/null 2>&1; then
  printf 'Keras 3 exporter Python not found: %s\n' "${EXPORTER_PYTHON}" >&2
  exit 1
fi
if ! command -v "${CONVERTER_PYTHON}" >/dev/null 2>&1; then
  printf 'Python 3.11 converter not found: %s\n' "${CONVERTER_PYTHON}" >&2
  exit 1
fi

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TEMP_DIR}"' EXIT
SAVED_MODEL="${TEMP_DIR}/saved_model"
PARITY_DATA="${TEMP_DIR}/parity.npz"
TEMP_ONNX="${TEMP_DIR}/thrombus_model.onnx"

"${EXPORTER_PYTHON}" - "${SOURCE_MODEL}" "${SAVED_MODEL}" "${PARITY_DATA}" <<'PY'
import sys

import numpy as np
import tensorflow as tf

source_model, saved_model, parity_data = sys.argv[1:]
model = tf.keras.models.load_model(source_model, compile=False, safe_mode=True)
sample = np.random.default_rng(20250308).random((4, 224, 224, 3), dtype=np.float32)
expected = np.asarray(model(sample, training=False))
if expected.shape[0] != sample.shape[0]:
    raise RuntimeError(f"Unexpected Keras output shape: {expected.shape}")
np.savez(parity_data, inputs=sample, outputs=expected)
model.export(saved_model)
PY

"${CONVERTER_PYTHON}" -m tf2onnx.convert \
  --saved-model "${SAVED_MODEL}" \
  --output "${TEMP_ONNX}" \
  --opset 15

"${CONVERTER_PYTHON}" - "${TEMP_ONNX}" "${PARITY_DATA}" <<'PY'
import sys

import numpy as np
import onnx
import onnxruntime as ort

onnx_path, parity_data = sys.argv[1:]
onnx.checker.check_model(onnx.load(onnx_path))

with np.load(parity_data) as data:
    inputs = data["inputs"]
    expected = data["outputs"]

session = ort.InferenceSession(onnx_path, providers=["CPUExecutionProvider"])
actual = session.run(None, {session.get_inputs()[0].name: inputs})[0]
if actual.shape != expected.shape:
    raise RuntimeError(f"Output shape mismatch: Keras {expected.shape}, ONNX {actual.shape}")
np.testing.assert_allclose(actual, expected, rtol=1e-4, atol=1e-5)
print(f"ONNX output parity verified for {inputs.shape[0]} inputs.")
PY

mkdir -p "$(dirname "${OUTPUT_MODEL}")" "$(dirname "${BACKEND_MODEL}")"
install -m 0644 "${TEMP_ONNX}" "${OUTPUT_MODEL}.tmp"
mv -f "${OUTPUT_MODEL}.tmp" "${OUTPUT_MODEL}"
if [[ "${UPDATE_BACKEND_MODEL}" == "true" && "${OUTPUT_MODEL}" != "${BACKEND_MODEL}" ]]; then
  install -m 0644 "${TEMP_ONNX}" "${BACKEND_MODEL}.tmp"
  mv -f "${BACKEND_MODEL}.tmp" "${BACKEND_MODEL}"
  printf 'Wrote verified ONNX model to:\n  %s\n  %s\n' "${OUTPUT_MODEL}" "${BACKEND_MODEL}"
else
  printf 'Wrote verified ONNX model to:\n  %s\n' "${OUTPUT_MODEL}"
fi
