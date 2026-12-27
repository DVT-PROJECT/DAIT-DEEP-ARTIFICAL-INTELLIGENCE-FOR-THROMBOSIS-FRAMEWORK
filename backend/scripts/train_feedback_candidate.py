#!/usr/bin/env python3
import argparse
import hashlib
import io
import json
import math
import os
from pathlib import Path

import numpy as np
import tensorflow as tf
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image


def load_image(path: str, image_size: int) -> np.ndarray:
    contents = Path(path).read_bytes()
    magic = b"DAITENC1"
    if contents.startswith(magic):
        secret = os.environ.get("DAIT_STORAGE_KEY") or os.environ.get("DAIT_DB_KEY")
        if not secret:
            raise RuntimeError("An encrypted reviewed image cannot be read without its storage key.")
        nonce_start = len(magic)
        nonce = contents[nonce_start:nonce_start + 12]
        contents = AESGCM(hashlib.sha256(secret.encode("utf-8")).digest()).decrypt(
            nonce,
            contents[nonce_start + 12:],
            magic,
        )
    with Image.open(io.BytesIO(contents)) as image:
        image = image.convert("RGB").resize((image_size, image_size))
        return np.asarray(image, dtype=np.float32) / 255.0


def dataset_for(
    records: list[dict],
    image_size: int,
    batch_size: int,
    shuffle: bool,
    weighted: bool = False,
):
    def samples():
        for record in records:
            image = load_image(record["path"], image_size)
            label = np.asarray([record["label"]], dtype=np.float32)
            if not weighted:
                yield image, label
            else:
                yield image, label, np.float32(record["sample_weight"])

    output_signature = [
        tf.TensorSpec(shape=(image_size, image_size, 3), dtype=tf.float32),
        tf.TensorSpec(shape=(1,), dtype=tf.float32),
    ]
    if weighted:
        output_signature.append(tf.TensorSpec(shape=(), dtype=tf.float32))
    dataset = tf.data.Dataset.from_generator(
        samples,
        output_signature=tuple(output_signature),
    )
    if shuffle:
        dataset = dataset.shuffle(min(len(records), 2048), seed=20261017, reshuffle_each_iteration=True)
    return (
        dataset.batch(batch_size)
        .apply(tf.data.experimental.assert_cardinality(math.ceil(len(records) / batch_size)))
        .prefetch(tf.data.AUTOTUNE)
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
    return {
        "binary_crossentropy": float(loss),
        "sensitivity": true_positive / positive_count if positive_count else 0.0,
        "specificity": true_negative / negative_count if negative_count else 0.0,
        "accuracy": float(np.mean(predicted == actual)),
    }


def predict(model, records: list[dict], image_size: int, batch_size: int) -> np.ndarray:
    return np.asarray(
        model.predict(dataset_for(records, image_size, batch_size, shuffle=False), verbose=0)
    ).reshape(-1)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--base-model", required=True)
    parser.add_argument("--candidate-model", required=True)
    parser.add_argument("--validation-report", required=True)
    parser.add_argument("--image-size", required=True, type=int)
    args = parser.parse_args()

    with Path(args.manifest).open(encoding="utf-8") as manifest_file:
        records = json.load(manifest_file)
    study_labels: dict[int, int] = {}
    for record in records:
        study_labels[int(record["study_id"])] = int(record.get("study_label", record["label"]))

    studies_by_class = {
        label: sorted(study_id for study_id, value in study_labels.items() if value == label)
        for label in (0, 1)
    }
    if any(len(studies) < 3 for studies in studies_by_class.values()):
        return 2

    validation_studies = {studies[-1] for studies in studies_by_class.values()}
    training_records = [record for record in records if int(record["study_id"]) not in validation_studies]
    validation_records = [record for record in records if int(record["study_id"]) in validation_studies]
    if not training_records or not validation_records:
        return 2

    tf.keras.utils.set_random_seed(20261017)
    base_model = tf.keras.models.load_model(args.base_model, compile=False)
    if len(base_model.output_shape) != 2 or base_model.output_shape[-1] != 1:
        raise ValueError(f"Expected one sigmoid output for binary labels, got {base_model.output_shape}.")

    batch_size = 16
    validation_dataset = dataset_for(validation_records, args.image_size, batch_size, shuffle=False)
    validation_labels = np.asarray([record["label"] for record in validation_records], dtype=np.float32)
    baseline_scores = np.asarray(base_model.predict(validation_dataset, verbose=0)).reshape(-1)
    baseline_metrics = binary_metrics(validation_labels, baseline_scores)

    candidate = tf.keras.models.load_model(args.base_model, compile=False)
    for layer in candidate.layers:
        layer.trainable = False
    candidate.layers[-1].trainable = True
    candidate.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-5),
        loss="binary_crossentropy",
    )
    training_study_labels = {
        int(record["study_id"]): int(record.get("study_label", record["label"]))
        for record in training_records
    }
    training_studies_per_class = {
        label: sum(value == label for value in training_study_labels.values())
        for label in (0, 1)
    }
    if min(training_studies_per_class.values()) == 0:
        return 2
    frames_per_study = {
        study_id: sum(int(record["study_id"]) == study_id for record in training_records)
        for study_id in training_study_labels
    }
    total_training_studies = len(training_study_labels)
    for record in training_records:
        label = int(record.get("study_label", record["label"]))
        study_id = int(record["study_id"])
        record["sample_weight"] = (
            total_training_studies
            / (2 * training_studies_per_class[label] * frames_per_study[study_id])
        )
    training_history = candidate.fit(
        dataset_for(
            training_records,
            args.image_size,
            batch_size,
            shuffle=True,
            weighted=True,
        ),
        epochs=5,
        verbose=0,
    )
    candidate_scores = predict(candidate, validation_records, args.image_size, batch_size)
    candidate_metrics = binary_metrics(validation_labels, candidate_scores)
    passed = (
        candidate_metrics["binary_crossentropy"] < baseline_metrics["binary_crossentropy"]
        and candidate_metrics["sensitivity"] >= baseline_metrics["sensitivity"]
        and candidate_metrics["specificity"] >= baseline_metrics["specificity"]
    )
    report = {
        "passed": passed,
        "label_source": "frame-specific radiologist result where available; otherwise the completed study result",
        "training_studies": sorted(set(int(record["study_id"]) for record in training_records)),
        "validation_studies": sorted(validation_studies),
        "training_frames": len(training_records),
        "validation_frames": len(validation_records),
        "training_epochs": len(training_history.epoch),
        "baseline": baseline_metrics,
        "candidate": candidate_metrics,
        "activation": "manual approval required; active model not changed",
    }
    report_path = Path(args.validation_report)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    if not passed:
        return 3

    candidate_path = Path(args.candidate_model)
    candidate_path.parent.mkdir(parents=True, exist_ok=True)
    candidate.save(candidate_path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
