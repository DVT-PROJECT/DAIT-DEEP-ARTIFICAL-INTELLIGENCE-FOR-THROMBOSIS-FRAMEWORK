import unittest
from pathlib import Path

from scripts.convert_densenet_checkpoint_to_onnx import (
    DEFAULT_OUTPUT as DENSENET_OUTPUT,
    DEFAULT_SOURCE as DENSENET_SOURCE,
    _validated_paths as validate_densenet_paths,
)
from scripts.convert_model_to_onnx import MODEL_DIRECTORY, _validated_paths


BACKEND_DIRECTORY = Path(__file__).resolve().parents[1]


class ModelConversionValidationTests(unittest.TestCase):
    def setUp(self):
        self.source_model = MODEL_DIRECTORY / "thrombus_model.keras"

    def test_keras_source_defaults_to_onnx_in_model_folder(self):
        source, output = _validated_paths(str(self.source_model), None)

        self.assertEqual(source, self.source_model.resolve())
        self.assertEqual(output, MODEL_DIRECTORY / "thrombus_model.onnx")

    def test_pytorch_checkpoint_defaults_to_backend_onnx_model(self):
        source, output = validate_densenet_paths(str(DENSENET_SOURCE), None)

        self.assertEqual(source, DENSENET_SOURCE.resolve())
        self.assertEqual(output, DENSENET_OUTPUT.resolve())

    def test_pytorch_conversion_output_must_be_inside_backend_model_folder(self):
        with self.assertRaisesRegex(ValueError, "must have the .onnx extension"):
            validate_densenet_paths(
                str(DENSENET_SOURCE),
                str(DENSENET_OUTPUT.with_suffix(".pth")),
            )
        with self.assertRaisesRegex(ValueError, "inside the backend model folder"):
            validate_densenet_paths(
                str(DENSENET_SOURCE),
                str(DENSENET_OUTPUT.parent.parent / "candidate.onnx"),
            )

    def test_ptl_source_fails_with_architecture_and_runtime_limitation(self):
        with self.assertRaisesRegex(ValueError, "Cannot convert .ptl.*source architecture"):
            _validated_paths(str(MODEL_DIRECTORY / "operator-model.ptl"), None)

    def test_output_must_be_onnx_inside_model_folder(self):
        with self.assertRaisesRegex(ValueError, "must have the .onnx extension"):
            _validated_paths(str(self.source_model), str(MODEL_DIRECTORY / "candidate.keras"))

        with self.assertRaisesRegex(ValueError, "inside the model folder"):
            _validated_paths(str(self.source_model), str(MODEL_DIRECTORY.parent / "candidate.onnx"))

    def test_preparation_requirements_are_complete_and_separate_from_desktop(self):
        def requirements(path):
            return {
                line.split("==", 1)[0].strip().lower()
                for line in path.read_text(encoding="utf-8").splitlines()
                if line.strip() and not line.lstrip().startswith("#") and not line.startswith("-r")
            }

        export_requirements = requirements(BACKEND_DIRECTORY / "onnx-export-requirements.txt")
        conversion_requirements = requirements(
            BACKEND_DIRECTORY / "onnx-conversion-requirements.txt"
        )
        pytorch_conversion_requirements = requirements(
            BACKEND_DIRECTORY / "onnx-pytorch-conversion-requirements.txt"
        )
        training_file = (BACKEND_DIRECTORY / "feedback-training-requirements.txt").read_text(
            encoding="utf-8"
        )
        desktop_requirements = requirements(BACKEND_DIRECTORY / "requirements.txt")

        self.assertTrue({"numpy", "tensorflow", "keras"} <= export_requirements)
        self.assertTrue(
            {"numpy", "tensorflow", "onnx", "onnxruntime", "tf2onnx"}
            <= conversion_requirements
        )
        self.assertTrue(
            {"numpy", "torch", "torchvision", "onnx", "onnxruntime"}
            <= pytorch_conversion_requirements
        )
        self.assertIn("-r onnx-export-requirements.txt", training_file)
        self.assertTrue(
            {"tensorflow", "keras", "tf2onnx", "onnx", "torch"}.isdisjoint(
                desktop_requirements
            )
        )
        self.assertIn("onnxruntime", desktop_requirements)


if __name__ == "__main__":
    unittest.main()
