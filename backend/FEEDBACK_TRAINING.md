# Training from study feedback

The study result radio group starts unselected for a study without saved feedback. Saving a selected result while more image batches remain records the feedback but does not start training. DAIT marks the study complete after the final batch has been analyzed; adding another batch resets that completion marker. Training uses only completed studies with a saved radiologist result.

Training waits until that radiologist has completed and labeled at least three studies in each class. A frame-specific radiologist finding overrides the study result for that frame; otherwise the study result is used for its frames. Training holds out complete studies, fine-tunes the final output layer, and keeps the update only when it improves held-out loss without lowering sensitivity or specificity. The ONNX conversion must also pass the existing output-parity check.

Feedback tuning uses the original `model/thrombus_model.keras` source artifact and produces a Keras candidate followed by a parity-checked ONNX candidate. It does not fine-tune exported ONNX or PyTorch inference files. Doing so requires a compatible trainable framework model, its training implementation, and matching weights; those are not available for the PyTorch formats here.

An update is kept separate from the active model. A radiologist must confirm that separate clinical validation and approval are complete before choosing **Use for future scans**. Activation affects only future scans for that account; earlier results are not rewritten. This built-in check is not a substitute for clinical validation, and improved future predictions are not guaranteed.

## Optional training runtimes

The installed backend does not include TensorFlow. Feedback tuning and ONNX
export use two separate Python environments because they require different
TensorFlow versions. `feedback-training-requirements.txt` supplies the Keras 3
training/export environment; `onnx-conversion-requirements.txt` supplies
TensorFlow, ONNX, ONNX Runtime, and tf2onnx for conversion and parity checks.
Do not install both files into one environment.

For an offline installation, create a local wheelhouse with all packages and
transitive dependencies for the target platform, then run in PowerShell:

```powershell
py -3.12 -m venv .venv-model-export
.\.venv-model-export\Scripts\python.exe -m pip install --no-index --find-links C:\wheelhouse -r backend\feedback-training-requirements.txt
py -3.11 -m venv .venv-model-convert
.\.venv-model-convert\Scripts\python.exe -m pip install --no-index --find-links C:\wheelhouse -r backend\onnx-conversion-requirements.txt
```

Set `DAIT_TRAINING_PYTHON` to the export environment's Python and
`DAIT_CONVERTER_PYTHON` to the converter environment's Python before starting
the backend. The Keras-to-ONNX conversion command and its parity checks are
documented in `MODEL_FORMATS.md`. If either runtime or its dependencies are
missing, feedback remains saved and the page reports that model preparation
failed; the active model is not changed.

The standard backend Docker image does not install these optional model-building runtimes. A Docker deployment needs both interpreters and their dependencies made available to the backend container before candidate training can run.
