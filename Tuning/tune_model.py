from __future__ import annotations
import argparse
import json
import math
import os
import random
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

import numpy as np # pyright: ignore[reportMissingImports]
import tensorflow as tf # type: ignore
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = Path(os.environ.get("DAIT_TUNING_DATASET", Path(__file__).resolve().parent / "dataset"))
DEFAULT_BASE_MODEL = PROJECT_ROOT / "backend" / "model" / "thrombus_model.keras"
DEFAULT_OUTPUT_MODEL = PROJECT_ROOT / "model" / "thrombus_model.keras"
DEFAULT_REPORT = Path(__file__).resolve().parent / "training_report.json"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".gif"}
CLASS_DIRECTORIES = (("Non-Thrombus", 0), ("Thrombus", 1))


def collect_cases(dataset_dir: Path) -> dict[int, dict[str, list[Path]]]:
    cases: dict[int, dict[str, list[Path]]] = {0: {}, 1: {}}
    for directory_name, label in CLASS_DIRECTORIES:
        class_dir = dataset_dir / directory_name
        if not class_dir.is_dir():
            raise FileNotFoundError(f"Expected class directory does not exist: {class_dir}")
        for case_dir in sorted(path for path in class_dir.iterdir() if path.is_dir()):
            images = sorted(
                path for path in case_dir.rglob("*")
                if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
            )
            if images:
                cases[label][str(case_dir.resolve())] = images

    if any(not class_cases for class_cases in cases.values()):
        raise ValueError("Both class folders must contain at least one case with supported images.")
    for label, class_cases in cases.items():
        if len(class_cases) < 3:
            class_name = "Thrombus" if label else "Non-Thrombus"
            raise ValueError(f"At least three case folders are required for {class_name}.")
    return cases


def split_cases(
    cases: dict[int, dict[str, list[Path]]],
    validation_fraction: float,
    seed: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    train_records: list[dict[str, Any]] = []
    validation_records: list[dict[str, Any]] = []
    rng = random.Random(seed)

    for label, class_cases in cases.items():
        case_ids = list(class_cases)
        rng.shuffle(case_ids)
        validation_count = min(
            len(case_ids) - 2,
            max(1, round(len(case_ids) * validation_fraction)),
        )
        validation_ids = set(case_ids[:validation_count])
        for case_id, image_paths in class_cases.items():
            target = validation_records if case_id in validation_ids else train_records
            target.extend({"case_id": case_id, "label": label, "path": path} for path in image_paths)

    return train_records, validation_records


def make_dataset(
    records: list[dict[str, Any]],
    image_size: int,
    batch_size: int,
    *,
    shuffle: bool,
    sample_weights: bool = False,
) -> tf.data.Dataset:
    def samples():
        for record in records:
            with Image.open(record["path"]) as source:
                image = source.convert("RGB").resize((image_size, image_size))
                pixels = np.asarray(image, dtype=np.float32) / 255.0
            label = np.float32(record["label"])
            if sample_weights:
                yield pixels, np.asarray([label], dtype=np.float32), np.float32(record["weight"])
            else:
                yield pixels, np.asarray([label], dtype=np.float32)

    output_signature: tuple[tf.TensorSpec, ...] = (
        tf.TensorSpec(shape=(image_size, image_size, 3), dtype=tf.float32),
        tf.TensorSpec(shape=(1,), dtype=tf.float32),
    )
    if sample_weights:
        output_signature += (tf.TensorSpec(shape=(), dtype=tf.float32),)

    dataset = tf.data.Dataset.from_generator(samples, output_signature=output_signature)
    if shuffle:
        dataset = dataset.shuffle(
            min(len(records), 4096),
            seed=20261017,
            reshuffle_each_iteration=True,
        )
    return dataset.batch(batch_size).prefetch(tf.data.AUTOTUNE)


def add_balanced_case_weights(records: list[dict[str, Any]]) -> None:
    case_labels = {
        record["case_id"]: int(record["label"])
        for record in records
    }
    cases_per_class = {
        label: sum(case_label == label for case_label in case_labels.values())
        for label in (0, 1)
    }
    if min(cases_per_class.values()) == 0:
        raise ValueError("The training split must include cases from both classes.")

    frames_per_case: dict[str, int] = defaultdict(int)
    for record in records:
        frames_per_case[record["case_id"]] += 1

    total_cases = len(case_labels)
    for record in records:
        label = int(record["label"])
        record["weight"] = (
            total_cases
            / (2 * cases_per_class[label] * frames_per_case[record["case_id"]])
        )


def binary_metrics(labels: np.ndarray, scores: np.ndarray) -> dict[str, float]:
    predicted = scores >= 0.5
    actual = labels.astype(bool)
    true_positive = int(np.logical_and(predicted, actual).sum())
    true_negative = int(np.logical_and(~predicted, ~actual).sum())
    positive_count = int(actual.sum())
    negative_count = len(actual) - positive_count
    clipped = np.clip(scores, 1e-7, 1 - 1e-7)
    loss = -np.mean(labels * np.log(clipped) + (1 - labels) * np.log(1 - clipped))
    sensitivity = true_positive / positive_count if positive_count else 0.0
    specificity = true_negative / negative_count if negative_count else 0.0
    return {
        "binary_crossentropy": float(loss),
        "accuracy": float(np.mean(predicted == actual)),
        "sensitivity": sensitivity,
        "specificity": specificity,
        "balanced_accuracy": (sensitivity + specificity) / 2,
    }


def case_metrics(records: list[dict[str, Any]], scores: np.ndarray) -> dict[str, float]:
    if len(records) != len(scores):
        raise ValueError("The number of prediction scores must match the number of records.")
    case_labels: dict[str, int] = {}
    case_scores: dict[str, list[float]] = defaultdict(list)
    for record, score in zip(records, scores):
        case_id = str(record["case_id"])
        label = int(record["label"])
        if case_id in case_labels and case_labels[case_id] != label:
            raise ValueError(f"Case {case_id} contains conflicting labels.")
        case_labels[case_id] = label
        case_scores[case_id].append(float(score))
    labels = np.asarray([case_labels[case_id] for case_id in case_labels], dtype=np.float32)
    averaged_scores = np.asarray(
        [np.mean(case_scores[case_id]) for case_id in case_labels],
        dtype=np.float32,
    )
    return binary_metrics(labels, averaged_scores)


def predict(model: tf.keras.Model, records: list[dict[str, Any]], image_size: int, batch_size: int) -> np.ndarray:
    dataset = make_dataset(records, image_size, batch_size, shuffle=False)
    predictions = model.predict(dataset, verbose=1)
    return np.asarray(predictions).reshape(-1)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fine-tune and validate a candidate DAIT model without replacing the active model."
    )
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET, help="Root containing the two class folders.")
    parser.add_argument("--base-model", type=Path, default=DEFAULT_BASE_MODEL, help="Source Keras model.")
    parser.add_argument("--candidate-model", type=Path, default=DEFAULT_OUTPUT_MODEL, help="Output path for a passing candidate.")
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT, help="JSON path for held-out validation metrics.")
    parser.add_argument("--image-size", type=int, default=224)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--validation-fraction", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=20261017)
    args = parser.parse_args()

    if not 0.05 <= args.validation_fraction <= 0.4:
        parser.error("--validation-fraction must be between 0.05 and 0.4.")
    if args.image_size <= 0 or args.batch_size <= 0 or args.epochs <= 0:
        parser.error("--image-size, --batch-size, and --epochs must be positive.")
    if not args.base_model.is_file():
        raise FileNotFoundError(f"Base Keras model does not exist: {args.base_model}")

    print(f"Scanning case folders in: {args.dataset}", flush=True)
    cases = collect_cases(args.dataset)
    train_records, validation_records = split_cases(cases, args.validation_fraction, args.seed)
    add_balanced_case_weights(train_records)
    train_case_ids = {record["case_id"] for record in train_records}
    validation_case_ids = {record["case_id"] for record in validation_records}
    if train_case_ids.intersection(validation_case_ids):
        raise RuntimeError("Case leakage detected between training and validation splits.")

    print(
        "Dataset: "
        f"{len(train_case_ids)} training cases / {len(train_records)} frames; "
        f"{len(validation_case_ids)} validation cases / {len(validation_records)} frames.",
        flush=True,
    )
    print(
        "Case folder labels are inherited by every frame in that case; "
        "this dataset does not provide frame-specific labels.",
        flush=True,
    )

    tf.keras.utils.set_random_seed(args.seed)
    base_model = tf.keras.models.load_model(args.base_model, compile=False)
    if len(base_model.output_shape) != 2 or base_model.output_shape[-1] != 1:
        raise ValueError(f"Expected one sigmoid output for binary labels, got {base_model.output_shape}.")
    expected_shape = tuple(base_model.input_shape[1:3])
    if expected_shape != (args.image_size, args.image_size):
        raise ValueError(
            f"Base model expects {expected_shape}, but --image-size is {args.image_size}."
        )

    validation_labels = np.asarray([record["label"] for record in validation_records], dtype=np.float32)
    validation_dataset = make_dataset(
        validation_records,
        args.image_size,
        args.batch_size,
        shuffle=False,
    )
    baseline_scores = np.asarray(base_model.predict(validation_dataset, verbose=1)).reshape(-1)
    baseline_frame_metrics = binary_metrics(validation_labels, baseline_scores)
    baseline_case_metrics = case_metrics(validation_records, baseline_scores)

    candidate = tf.keras.models.load_model(args.base_model, compile=False)
    for layer in candidate.layers:
        layer.trainable = False
    candidate.layers[-1].trainable = True
    candidate.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-5),
        loss="binary_crossentropy",
        metrics=[tf.keras.metrics.BinaryAccuracy(name="accuracy")],
    )
    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_loss",
            patience=2,
            restore_best_weights=True,
        )
    ]
    history = candidate.fit(
        make_dataset(
            train_records,
            args.image_size,
            args.batch_size,
            shuffle=True,
            sample_weights=True,
        ),
        validation_data=make_dataset(
            validation_records,
            args.image_size,
            args.batch_size,
            shuffle=False,
        ),
        epochs=args.epochs,
        callbacks=callbacks,
        verbose=1,
    )

    candidate_scores = predict(candidate, validation_records, args.image_size, args.batch_size)
    candidate_frame_metrics = binary_metrics(validation_labels, candidate_scores)
    candidate_case_metrics = case_metrics(validation_records, candidate_scores)
    passed = (
        candidate_case_metrics["binary_crossentropy"] < baseline_case_metrics["binary_crossentropy"]
        and candidate_case_metrics["sensitivity"] >= baseline_case_metrics["sensitivity"]
        and candidate_case_metrics["specificity"] >= baseline_case_metrics["specificity"]
    )
    report = {
        "passed": passed,
        "dataset": str(args.dataset.resolve()),
        "label_source": "case folder label applied to all frames in each case",
        "training_cases": len(train_case_ids),
        "validation_cases": len(validation_case_ids),
        "training_frames": len(train_records),
        "validation_frames": len(validation_records),
        "epochs_completed": len(history.epoch),
        "baseline_frame_metrics": baseline_frame_metrics,
        "candidate_frame_metrics": candidate_frame_metrics,
        "baseline_case_metrics": baseline_case_metrics,
        "candidate_case_metrics": candidate_case_metrics,
        "candidate_accuracy_by_epoch": [float(value) for value in history.history.get("accuracy", [])],
        "validation_accuracy_by_epoch": [float(value) for value in history.history.get("val_accuracy", [])],
        "active_model_changed": False,
        "activation": "manual review and clinical validation required",
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"Baseline validation case accuracy: {baseline_case_metrics['accuracy']:.4f}", flush=True)
    print(f"Candidate validation case accuracy: {candidate_case_metrics['accuracy']:.4f}", flush=True)
    print(f"Candidate balanced case accuracy: {candidate_case_metrics['balanced_accuracy']:.4f}", flush=True)
    print(f"Candidate accepted by software checks: {'yes' if passed else 'no'}", flush=True)
    print(f"Validation report: {args.report}", flush=True)

    if not passed:
        print("Candidate rejected; the active model was not changed.", file=sys.stderr, flush=True)
        return 3

    args.candidate_model.parent.mkdir(parents=True, exist_ok=True)
    candidate.save(args.candidate_model)
    print(f"Candidate model saved separately: {args.candidate_model}", flush=True)
    print("The active DAIT model was not changed.", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
