from pathlib import Path
import tempfile
import unittest

import numpy as np
import tensorflow as tf

from quantize_onnx import quantization_is_acceptable
from tune_model import case_metrics, collect_cases, split_cases


class TuneModelTests(unittest.TestCase):
    def test_project_base_model_loads_with_the_tuning_runtime(self):
        model_path = Path(__file__).resolve().parents[1] / "backend" / "model" / "thrombus_model.keras"
        model = tf.keras.models.load_model(model_path, compile=False)
        self.assertEqual((None, 224, 224, 3), model.input_shape)
        self.assertEqual((None, 1), model.output_shape)

    def test_split_keeps_all_frames_for_each_case_together(self):
        cases = {
            label: {
                f"class-{label}-case-{index}": [
                    Path(f"class-{label}-case-{index}-frame-1.jpg"),
                    Path(f"class-{label}-case-{index}-frame-2.jpg"),
                ]
                for index in range(4)
            }
            for label in (0, 1)
        }

        training, validation = split_cases(cases, validation_fraction=0.25, seed=7)
        training_cases = {record["case_id"] for record in training}
        validation_cases = {record["case_id"] for record in validation}

        self.assertFalse(training_cases.intersection(validation_cases))
        self.assertEqual({0, 1}, {record["label"] for record in training})
        self.assertEqual({0, 1}, {record["label"] for record in validation})
        self.assertEqual(2, len(validation_cases))
        self.assertEqual(4, len(validation))

    def test_collect_cases_reads_each_class_from_case_folders(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            dataset = Path(temp_dir)
            for class_name in ("Non-Thrombus", "Thrombus"):
                for case_index in range(3):
                    case_dir = dataset / class_name / f"case-{case_index}"
                    case_dir.mkdir(parents=True)
                    (case_dir / "frame.jpg").touch()

            cases = collect_cases(dataset)

        self.assertEqual(3, len(cases[0]))
        self.assertEqual(3, len(cases[1]))
        self.assertTrue(all(len(frames) == 1 for class_cases in cases.values() for frames in class_cases.values()))

    def test_quantization_must_be_smaller_and_preserve_every_metric(self):
        baseline = {
            "binary_crossentropy": 0.4,
            "sensitivity": 0.8,
            "specificity": 0.9,
            "balanced_accuracy": 0.85,
        }
        self.assertTrue(quantization_is_acceptable(baseline, baseline, baseline, baseline, 100, 50))
        self.assertFalse(
            quantization_is_acceptable(
                baseline,
                {**baseline, "sensitivity": 0.79},
                baseline,
                baseline,
                100,
                50,
            )
        )
        self.assertFalse(quantization_is_acceptable(baseline, baseline, baseline, baseline, 100, 100))

    def test_case_metrics_weight_cases_equally(self):
        records = [
            {"case_id": "many-frames", "label": 0},
            {"case_id": "many-frames", "label": 0},
            {"case_id": "one-frame", "label": 1},
        ]
        metrics = case_metrics(records, np.asarray([0.1, 0.1, 0.9]))

        self.assertEqual(1.0, metrics["accuracy"])


if __name__ == "__main__":
    unittest.main()
