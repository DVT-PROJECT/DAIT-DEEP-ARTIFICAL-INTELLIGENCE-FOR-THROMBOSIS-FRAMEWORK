# Inference model formats and conversion

Backend inference is ONNX-only. The backend uses ONNX Runtime; it does not
bundle TensorFlow or PyTorch for inference. Set `DAIT_MODEL_PATH` to an ONNX
filename in the model folder (for example `operator-model.onnx`) or to its full
path. If unset, DAIT uses `thrombus_model.onnx`; if that file is absent, a
single ONNX file in the model folder is selected automatically. If multiple
alternatives exist, set `DAIT_MODEL_PATH` explicitly. Non-ONNX desktop selections
are rejected instead of silently falling back to another model.

The Windows portable app checks for `model\thrombus_model.onnx` beside
`DAIT-Portable.exe` first, then beside the installed `DAIT.exe`, and finally
uses the model bundled with the app. The Windows build output includes this
sidecar `model` folder. To switch models on a USB copy, replace that file with a
compatible ONNX model and keep the filename `thrombus_model.onnx`. The model
must accept one RGB image input resized to 224x224 and return a binary
probability output as described below. Close DAIT before replacing the file,
then restart it to load the new model.

The backend accepts ONNX only. Its image input must be rank four and return
either one sigmoid probability or two class probabilities. RGB images are
resized to the configured square `image_size` and scaled to `[0, 1]`; the
backend follows the model input layout. For two-class outputs, class index 1
is interpreted as the thrombus probability. Raw logits are rejected.

The supplied PyTorch `.pth` file is a DenseNet121 state dictionary. Convert it
with the dedicated one-time exporter; the exporter safely loads weights only,
reconstructs the standard DenseNet121 feature extractor and its 512/256/two
class ReLU/dropout head from the checkpoint tensor dimensions, adds a softmax,
and verifies ONNX Runtime output parity before publishing:

```sh
python -m venv .venv-pth-convert
.venv-pth-convert/bin/python -m pip install -r backend/onnx-pytorch-conversion-requirements.txt
.venv-pth-convert/bin/python backend/scripts/convert_densenet_checkpoint_to_onnx.py
```

The conversion dependencies are separate from backend inference requirements.
The resulting `backend/model/thrombus_model.onnx` is the backend's default
model. A state dictionary does not encode the head's non-parametric layers,
training-time image transforms, or class-name mapping. The exporter assumes
ReLU/dropout head activations, uses the backend's existing RGB `[0, 1]`
preprocessing, and maps output class 1 to thrombus.

## Offline conversion

The repository includes a cross-platform, offline Keras-to-ONNX converter:

```sh
python backend/scripts/convert_model_to_onnx.py --source model/operator-model.keras --output model/operator-model.onnx --export-python python3.12 --converter-python python3.11
```

It accepts a `.keras` model with one RGB NHWC `224x224` input and a single
sigmoid or two-class probability output. It loads the model in Keras safe mode,
exports through the existing TensorFlow/tf2onnx toolchain, validates the ONNX
graph, checks output parity, and only then atomically publishes the `.onnx`
file in the existing model folder. It does not install packages or access the
network.

Conversion and feedback tuning use two separate Python environments because
the Keras 3 exporter and the tf2onnx converter require different TensorFlow
versions. The requirements are complete for their respective roles:

* `backend/feedback-training-requirements.txt` includes the TensorFlow 2.21 /
  Keras 3 exporter requirements, NumPy, Pillow, and cryptography used by tuning.
* `backend/onnx-conversion-requirements.txt` includes TensorFlow 2.15, NumPy,
  ONNX, ONNX Runtime, and tf2onnx.

For an offline setup, use a wheelhouse containing all wheels and transitive
dependencies for the target platform. These PowerShell commands prohibit
network access and install the two requirement files into separate environments:

```powershell
py -3.12 -m venv .venv-model-export
.\.venv-model-export\Scripts\python.exe -m pip install --no-index --find-links C:\wheelhouse -r backend\feedback-training-requirements.txt
py -3.11 -m venv .venv-model-convert
.\.venv-model-convert\Scripts\python.exe -m pip install --no-index --find-links C:\wheelhouse -r backend\onnx-conversion-requirements.txt
```

Convert a model with those interpreters:

```powershell
python backend\scripts\convert_model_to_onnx.py --source model\operator-model.keras --output model\operator-model.onnx --export-python .venv-model-export\Scripts\python.exe --converter-python .venv-model-convert\Scripts\python.exe
```

For feedback training, set `DAIT_TRAINING_PYTHON` to the export environment's
Python and `DAIT_CONVERTER_PYTHON` to the converter environment's Python before
starting the backend. The desktop backend's `requirements.txt` remains
ONNX-Runtime-only; none of these preparation dependencies are installed in the
packaged desktop.

`.ptl` cannot be converted from the file alone: this repository has no matching
PyTorch source architecture/export implementation, and PyTorch is intentionally
not bundled. Conversion requires the original trainable PyTorch model
definition, compatible weights, and a separately installed PyTorch
runtime/exporter. The converter therefore rejects `.ptl`, `.pt/.pth`
checkpoints, and other non-Keras sources.

Feedback tuning is supported only from the original
`model/thrombus_model.keras` source artifact. It tunes the Keras model, saves a
`.keras` candidate, then exports an ONNX candidate and verifies Keras/ONNX output
parity before making that candidate available. The current feedback-training
path does not fine-tune exported ONNX or PyTorch inference artifacts. Doing so
requires a compatible trainable framework model, its training implementation,
and matching weights; those are not available for the PyTorch formats here.
