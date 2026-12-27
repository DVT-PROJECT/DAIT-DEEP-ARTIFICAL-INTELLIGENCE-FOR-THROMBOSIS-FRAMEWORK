# DAIT model tuning

Use Python 3.11 for the optional tuning tools. The TensorFlow/ONNX stack is
isolated from the production backend runtime:

```powershell
py -3.11 -m venv Tuning\.venv
Tuning\.venv\Scripts\python.exe -m pip install -r Tuning\requirements.txt
```

The tuning environment pins TensorFlow/Keras versions compatible with the
project's Keras 3 model archive; it is separate from the backend's older ONNX
conversion environment.

Provide a labeled dataset with one folder per case under each class:

```text
dataset\
  Non-Thrombus\
    case-001\frame-001.jpg
  Thrombus\
    case-002\frame-001.jpg
```

Run fine-tuning with `--dataset` pointing to that root, or set
`DAIT_TUNING_DATASET`. Each class needs at least three case folders. Validation
is split by case to prevent frames from one case appearing in both training and
validation sets. A passing model is saved as a separate candidate; the active
ONNX model is not changed.

To try ONNX INT8 quantization, run `quantize_onnx.py` with the same dataset.
It calibrates only on training cases and writes a candidate only when it is
smaller than the source and held-out loss, sensitivity, specificity, and
balanced accuracy do not regress. The candidate still requires separate
clinical validation before deployment.
