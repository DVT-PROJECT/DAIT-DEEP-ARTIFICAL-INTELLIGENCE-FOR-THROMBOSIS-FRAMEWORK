import io
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image

from app import ml


class ModelFormatTests(unittest.TestCase):
    def setUp(self):
        ml._models.clear()
        self.backend_dir = Path(__file__).resolve().parents[1]
        self.model_dir = self.backend_dir / "model"

    def tearDown(self):
        ml._models.clear()

    def test_load_model_accepts_only_onnx(self):
        model_path = str(self.model_dir / "dispatch-test.onnx")
        expected_model = object()
        with patch.object(Path, "is_file", return_value=True):
            with patch.object(ml, "_load_onnx_model", return_value=expected_model) as loader:
                self.assertIs(ml.load_model(model_path), expected_model)
        loader.assert_called_once_with(model_path)

    def test_non_onnx_formats_are_rejected(self):
        for extension in (".keras", ".pt", ".pth", ".ptl"):
            with self.subTest(extension=extension):
                with self.assertRaisesRegex(ValueError, "Unsupported model format"):
                    ml.load_model(str(self.model_dir / f"model{extension}"))

    def test_missing_default_model_reports_error(self):
        with patch.object(ml.settings, "model_path", "../model/missing-model.onnx"):
            with self.assertRaisesRegex(FileNotFoundError, "Model file not found"):
                ml.load_model()

    def test_default_model_path_resolves_to_backend_model_folder(self):
        with patch.object(ml.settings, "model_path", "../model/thrombus_model.onnx"):
            self.assertEqual(
                Path(ml._configured_model_path()),
                self.model_dir / "thrombus_model.onnx",
            )
        self.assertEqual(
            Path(ml._resolve_model_path("thrombus_model.onnx")),
            self.model_dir / "thrombus_model.onnx",
        )

    def test_missing_user_onnx_model_keeps_the_default_model_fallback(self):
        configured_path = str(self.model_dir / "thrombus_model.onnx")
        missing_user_path = str(self.model_dir / "users" / "user-1" / "model.onnx")
        with patch.object(ml.settings, "model_path", configured_path):
            self.assertEqual(ml._resolve_model_path(missing_user_path), configured_path)

    def test_invalid_onnx_model_reports_load_error(self):
        model_path = str(self.model_dir / "thrombus_model.onnx")
        with patch.object(ml.ort, "InferenceSession", side_effect=RuntimeError("invalid graph")):
            with self.assertRaisesRegex(ValueError, "Unable to load ONNX model.*invalid graph"):
                ml.load_model(model_path)

    def test_onnx_inference_adapts_input_layout(self):
        class FakeInput:
            name = "images"
            shape = ["batch", 3, 224, 224]

        class FakeOnnxModel:
            def get_inputs(self):
                return [FakeInput()]

            def run(self, output_names, inputs):
                self.images = inputs["images"]
                return [np.asarray([[0.1, 0.9]], dtype=np.float32)]

        model = FakeOnnxModel()
        model_path = str(self.model_dir / "fake.onnx")
        with patch.object(ml, "_load_onnx_model", return_value=model):
            result = ml.predict(self._image_bytes(), model_path)

        self.assertEqual(result.label, "thrombus")
        self.assertAlmostEqual(result.score, 0.9)
        self.assertEqual(model.images.shape, (1, 3, 224, 224))

    @staticmethod
    def _image_bytes():
        buffer = io.BytesIO()
        Image.new("RGB", (8, 4), (255, 0, 0)).save(buffer, format="PNG")
        return buffer.getvalue()


if __name__ == "__main__":
    unittest.main()
