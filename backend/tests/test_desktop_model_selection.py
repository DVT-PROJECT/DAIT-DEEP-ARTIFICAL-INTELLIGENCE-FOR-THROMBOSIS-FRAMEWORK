import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from run_desktop import _runtime_model_directories, _select_onnx_model


class DesktopModelSelectionTests(unittest.TestCase):
    def setUp(self):
        self.model_directory = Path(__file__).resolve().parents[1] / "model"

    def test_selects_an_onnx_model_by_filename_from_model_folder(self):
        selected = _select_onnx_model(
            "thrombus_model.onnx",
            [self.model_directory],
        )

        self.assertEqual(selected, self.model_directory / "thrombus_model.onnx")

    def test_backend_model_directory_has_priority_over_project_model_directory(self):
        backend_model = self.model_directory / "thrombus_model.onnx"
        project_model = self.model_directory.parent.parent / "model" / "thrombus_model.onnx"
        with patch.object(
            Path,
            "is_file",
            autospec=True,
            side_effect=lambda path: path in {backend_model, project_model},
        ):
            selected = _select_onnx_model(None, [self.model_directory, project_model.parent])
        self.assertEqual(selected, backend_model.resolve())

    def test_rejects_non_onnx_desktop_selection(self):
        with self.assertRaisesRegex(ValueError, "requires ONNX"):
            _select_onnx_model("operator-model.ptl", [self.model_directory])

    def test_explicit_onnx_selection_must_be_inside_model_folder(self):
        outside_model = self.model_directory.parent / "operator-model.onnx"
        with patch.object(Path, "is_file", return_value=True):
            with self.assertRaisesRegex(ValueError, "must be selected from a model folder"):
                _select_onnx_model(str(outside_model), [self.model_directory])

    def test_selects_a_unique_converted_onnx_file(self):
        alternative = self.model_directory / "operator-model.onnx"
        with patch.object(
            Path,
            "is_file",
            autospec=True,
            side_effect=lambda path: path.name == "operator-model.onnx",
        ):
            with patch.object(Path, "glob", return_value=[alternative]):
                selected = _select_onnx_model(None, [self.model_directory])
        self.assertEqual(selected, alternative.resolve())

    def test_selects_model_from_electron_resources_next_to_nested_backend(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            resources = Path(temp_dir) / "resources"
            exe_dir = resources / "backend" / "DAIT-Backend"
            meipass = exe_dir / "_internal"
            model_path = resources / "model" / "thrombus_model.onnx"
            model_path.parent.mkdir(parents=True)
            model_path.touch()

            model_directories = _runtime_model_directories(exe_dir, meipass)

            self.assertEqual(
                _select_onnx_model(str(model_path), model_directories),
                model_path.resolve(),
            )

    def test_external_usb_model_directory_is_allowed(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            external_model_directory = Path(temp_dir) / "model"
            model_path = external_model_directory / "thrombus_model.onnx"
            model_path.parent.mkdir(parents=True)
            model_path.touch()

            model_directories = _runtime_model_directories(
                Path(temp_dir) / "resources" / "backend" / "DAIT-Backend",
                Path(temp_dir) / "resources" / "backend" / "DAIT-Backend" / "_internal",
                str(external_model_directory),
            )

            self.assertEqual(
                _select_onnx_model(str(model_path), model_directories),
                model_path.resolve(),
            )

    def test_requires_explicit_selection_when_multiple_onnx_files_exist(self):
        alternatives = [
            self.model_directory / "operator-one.onnx",
            self.model_directory / "operator-two.onnx",
        ]
        with patch.object(
            Path,
            "is_file",
            autospec=True,
            side_effect=lambda path: path.name in {"operator-one.onnx", "operator-two.onnx"},
        ):
            with patch.object(Path, "glob", return_value=alternatives):
                with self.assertRaisesRegex(ValueError, "Multiple ONNX models"):
                    _select_onnx_model(None, [self.model_directory])


if __name__ == "__main__":
    unittest.main()
