from __future__ import annotations

import argparse
import json
import shutil
import sys
import tempfile
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
from onnxruntime.quantization import (
    CalibrationDataReader,
    CalibrationMethod,
    QuantFormat,
    QuantType,
    quantize_static,
)
from PIL import Image

from tune_model import (
    DEFAULT_DATASET,
    PROJECT_ROOT,
    binary_metrics,
    case_metrics,
    collect_cases,
    split_cases,
)

DEFAULT_SOURCE_MODEL = PROJECT_ROOT / "backend" / "model" / "thrombus_model.onnx"
DEFAULT_OUTPUT_MODEL = Path(__file__).resolve().parent / "thrombus_model.int8.onnx"
DEFAULT_REPORT = Path(__file__).resolve().parent / "quantization_report.json"


class FrameCalibrationReader(CalibrationDataReader):
    def __init__(self, records: list[dict[str, object]], input_name: str, image_size: int):
        self.records = records
        self.input_name = input_name
        self.image_size = image_size
        self.index = 0

    def get_next(self) -> dict[str, np.ndarray] | None:
        if self.index >= len(self.records):
            return None
        record = self.records[self.index]
        self.index += 1
        with Image.open(record["path"]) as source:
            image = source.convert("RGB").resize((self.image_size, self.image_size))
            pixels = np.asarray(image, dtype=np.float32) / 255.0
        return {self.input_name: np.expand_dims(pixels, axis=0)}

    def rewind(self) -> None:
        self.index = 0


def select_calibration_records(
    records: list[dict[str, object]],
    maximum_frames: int,
) -> list[dict[str, object]]:
    if maximum_frames < 2:
        raise ValueError("The calibration frame limit must be at least two.")
    if len(records) <= maximum_frames:
        return records
    label_groups: dict[int, list[dict[str, object]]] = {}
    for record in records:
        label_groups.setdefault(int(record["label"]), []).append(record)
    if maximum_frames < len(label_groups):
        raise ValueError("The calibration frame limit must include both classes.")
    selected: list[dict[str, object]] = []
    labels = sorted(label_groups)
    base_count, remainder = divmod(maximum_frames, len(labels))
    for label_index, label in enumerate(labels):
        group = label_groups[label]
        count = min(len(group), base_count + (label_index < remainder))
        selected.extend(
            group[index * len(group) // count]
            for index in range(count)
        )
    return selected


def model_scores(model_path: Path, records: list[dict[str, object]], image_size: int) -> np.ndarray:
    session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    scores: list[float] = []
    for record in records:
        with Image.open(record["path"]) as source:
            image = source.convert("RGB").resize((image_size, image_size))
            pixels = np.asarray(image, dtype=np.float32) / 255.0
        outputs = np.asarray(
            session.run(None, {input_name: np.expand_dims(pixels, axis=0)})[0]
        )
        if outputs.ndim == 2 and outputs.shape[1] == 2:
            scores.append(float(outputs[0, 1]))
        else:
            scores.append(float(np.squeeze(outputs)))
    return np.asarray(scores, dtype=np.float32)


def quantization_is_acceptable(
    baseline_frame: dict[str, float],
    quantized_frame: dict[str, float],
    baseline_case: dict[str, float],
    quantized_case: dict[str, float],
    source_size: int,
    candidate_size: int,
) -> bool:
    metrics_do_not_regress = all(
        candidate["binary_crossentropy"] <= baseline["binary_crossentropy"]
        and candidate["sensitivity"] >= baseline["sensitivity"]
        and candidate["specificity"] >= baseline["specificity"]
        and candidate["balanced_accuracy"] >= baseline["balanced_accuracy"]
        for baseline, candidate in (
            (baseline_frame, quantized_frame),
            (baseline_case, quantized_case),
        )
    )
    return candidate_size < source_size and metrics_do_not_regress


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Create an INT8 ONNX candidate only when held-out metrics do not regress."
    )
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--model", type=Path, default=DEFAULT_SOURCE_MODEL)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_MODEL)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT)
    parser.add_argument("--image-size", type=int, default=224)
    parser.add_argument("--calibration-frames", type=int, default=512)
    parser.add_argument("--validation-fraction", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=20261017)
    args = parser.parse_args()

    if not 0.05 <= args.validation_fraction <= 0.4:
        parser.error("--validation-fraction must be between 0.05 and 0.4.")
    if args.image_size <= 0 or args.calibration_frames < 2:
        parser.error("--image-size must be positive and --calibration-frames must be at least two.")
    if not args.model.is_file():
        raise FileNotFoundError(f"Source ONNX model does not exist: {args.model}")
    if args.model.resolve() == args.output.resolve():
        parser.error("The quantized candidate must not overwrite the source model.")

    cases = collect_cases(args.dataset)
    training_records, validation_records = split_cases(
        cases,
        args.validation_fraction,
        args.seed,
    )
    calibration_records = select_calibration_records(
        training_records,
        args.calibration_frames,
    )
    labels = np.asarray([record["label"] for record in validation_records], dtype=np.float32)

    source_session = ort.InferenceSession(
        str(args.model),
        providers=["CPUExecutionProvider"],
    )
    input_name = source_session.get_inputs()[0].name
    with tempfile.TemporaryDirectory(prefix="dait-onnx-int8-") as temp_dir:
        candidate_path = Path(temp_dir) / "candidate.int8.onnx"
        quantize_static(
            str(args.model),
            str(candidate_path),
            FrameCalibrationReader(
                calibration_records,
                input_name,
                args.image_size,
            ),
            quant_format=QuantFormat.QDQ,
            activation_type=QuantType.QInt8,
            weight_type=QuantType.QInt8,
            calibrate_method=CalibrationMethod.MinMax,
            per_channel=True,
            op_types_to_quantize=["Conv", "Gemm", "MatMul"],
        )
        onnx.checker.check_model(onnx.load(str(candidate_path)))
        baseline_scores = model_scores(args.model, validation_records, args.image_size)
        candidate_scores = model_scores(candidate_path, validation_records, args.image_size)
        baseline_frame_metrics = binary_metrics(labels, baseline_scores)
        candidate_frame_metrics = binary_metrics(labels, candidate_scores)
        baseline_case_metrics = case_metrics(validation_records, baseline_scores)
        candidate_case_metrics = case_metrics(validation_records, candidate_scores)
        source_size = args.model.stat().st_size
        candidate_size = candidate_path.stat().st_size
        passed = quantization_is_acceptable(
            baseline_frame_metrics,
            candidate_frame_metrics,
            baseline_case_metrics,
            candidate_case_metrics,
            source_size,
            candidate_size,
        )

        report = {
            "passed": passed,
            "source_model": str(args.model.resolve()),
            "dataset": str(args.dataset.resolve()),
            "training_cases": len({record["case_id"] for record in training_records}),
            "validation_cases": len({record["case_id"] for record in validation_records}),
            "calibration_frames": len(calibration_records),
            "validation_frames": len(validation_records),
            "source_size_bytes": source_size,
            "candidate_size_bytes": candidate_size,
            "baseline_frame_metrics": baseline_frame_metrics,
            "quantized_frame_metrics": candidate_frame_metrics,
            "baseline_case_metrics": baseline_case_metrics,
            "quantized_case_metrics": candidate_case_metrics,
            "active_model_changed": False,
            "activation": "manual review and clinical validation required",
        }
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, indent=2), encoding="utf-8")
        if not passed:
            print(
                "Quantized candidate rejected; the source model was not changed.",
                file=sys.stderr,
                flush=True,
            )
            print(f"Quantization report: {args.report}", flush=True)
            return 3

        args.output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(candidate_path, args.output)

    print(f"Quantized candidate saved separately: {args.output}", flush=True)
    print(f"Quantization report: {args.report}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
