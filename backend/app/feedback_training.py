import json
import logging
import os
import shutil
import subprocess
import tempfile
import threading
from datetime import datetime
from pathlib import Path
from typing import Any

from cryptography.exceptions import InvalidTag
from sqlalchemy.exc import SQLAlchemyError

from .db import SessionLocal
from .models import ModelTrainingJob, Patient, Role, Study, StudyImage, User
from .settings import settings

_training_locks: dict[int, threading.Lock] = {}
_training_locks_guard = threading.Lock()
_logger = logging.getLogger(__name__)


def _backend_dir() -> Path:
    return Path(__file__).resolve().parents[1]


def _storage_root() -> Path:
    return (_backend_dir() / settings.storage_dir).resolve()


def _child_environment() -> dict[str, str]:
    allowed_keys = (
        "PATH",
        "HOME",
        "TMPDIR",
        "TEMP",
        "TMP",
        "LD_LIBRARY_PATH",
        "CUDA_VISIBLE_DEVICES",
        "OMP_NUM_THREADS",
        "TF_NUM_INTRAOP_THREADS",
        "TF_NUM_INTEROP_THREADS",
    )
    return {
        key: os.environ[key]
        for key in allowed_keys
        if key in os.environ
    }


def _verify_runtime(executable: str, modules: tuple[str, ...], setup_file: str) -> None:
    check = subprocess.run(
        [executable, "-c", f"import {', '.join(modules)}"],
        check=False,
        capture_output=True,
        text=True,
        env=_child_environment(),
        timeout=120,
    )
    if check.returncode != 0:
        raise RuntimeError(
            f"Required packages are missing from {executable}. "
            f"Install them using backend/{setup_file}."
        )


def _set_job(
    job_id: str,
    *,
    status: str,
    detail: str,
    candidate_path: str | None = None,
    validation_json: str | None = None,
) -> None:
    with SessionLocal() as db:
        job = db.query(ModelTrainingJob).filter(ModelTrainingJob.id == job_id).first()
        if job is None:
            return
        job.status = status
        job.detail = detail
        job.candidate_path = candidate_path
        job.validation_json = validation_json
        job.updated_at = datetime.utcnow()
        db.commit()


def _stored_image_path(image: StudyImage) -> Path | None:
    if not image.file_path:
        return None
    stored = Path(image.file_path)
    if stored.is_file():
        return stored
    safe_name = "".join(
        char if char.isalnum() or char in ("-", "_", ".", " ") else "_"
        for char in (image.filename or "image").replace("\\", "_").replace("/", "_")
    )[:200] or "image"
    candidates = (
        _storage_root() / "studies" / str(image.study_id) / stored.name,
        _storage_root() / "studies" / str(image.study_id) / f"{image.id}_{safe_name}",
    )
    return next((candidate for candidate in candidates if candidate.is_file()), None)


def run_feedback_training(job_id: str, user_id: int) -> None:
    with _training_locks_guard:
        user_lock = _training_locks.setdefault(user_id, threading.Lock())
    with user_lock:
        _run_feedback_training(job_id, user_id)


def _run_feedback_training(job_id: str, user_id: int) -> None:
    staging_dir: Path | None = None
    try:
        with SessionLocal() as db:
            job = (
                db.query(ModelTrainingJob)
                .filter(ModelTrainingJob.id == job_id, ModelTrainingJob.user_id == user_id)
                .first()
            )
            if job is None:
                return
            job.status = "running"
            job.detail = "Preparing an updated model from saved study feedback."
            job.updated_at = datetime.utcnow()
            db.commit()

            reviewed = (
                db.query(Study, StudyImage)
                .join(Patient, Patient.id == Study.patient_id)
                .join(StudyImage, StudyImage.study_id == Study.id)
                .join(User, User.id == Study.feedback_by_user_id)
                .filter(
                    Patient.created_by_user_id == user_id,
                    Study.feedback_by_user_id == user_id,
                    Study.feedback_label.isnot(None),
                    Study.screening_complete.is_(True),
                    User.role == Role.radiologist,
                )
                .order_by(Study.id, StudyImage.id)
                .all()
            )

            study_labels: dict[int, int] = {}
            for study, _ in reviewed:
                if study.feedback_label is not None:
                    study_labels[study.id] = int(study.feedback_label)
            studies_by_class = {
                label: sum(value == label for value in study_labels.values())
                for label in (0, 1)
            }
            if any(count < 3 for count in studies_by_class.values()):
                _set_job(
                    job_id,
                    status="waiting_for_data",
                    detail=(
                        "Waiting for reviewed studies: "
                        f"{studies_by_class[1]}/3 Thrombus and "
                        f"{studies_by_class[0]}/3 No thrombus. "
                        "Feedback is saved; the active model has not changed."
                    ),
                )
                return

            image_rows: list[tuple[int, int, int, StudyImage]] = [
                (
                    study.id,
                    int(study.feedback_label),
                    int(image.clinical_label)
                    if image.clinical_label is not None
                    else int(study.feedback_label),
                    image,
                )
                for study, image in reviewed
                if study.feedback_label is not None
            ]
            if not image_rows:
                _set_job(
                    job_id,
                    status="waiting_for_data",
                    detail="Feedback saved. No radiologist-labeled study images are available yet.",
                )
                return

            secret = settings.storage_key or settings.db_key
            if settings.storage_encryption_required and not secret:
                raise RuntimeError("Storage encryption is enabled but no storage key is configured.")

            storage_root = _storage_root()
            storage_root.mkdir(parents=True, exist_ok=True)
            staging_dir = Path(tempfile.mkdtemp(prefix=f"training-{job_id}-", dir=storage_root))
            manifest: list[dict[str, Any]] = []
            for study_id, study_label, frame_label, image in image_rows:
                image_path = _stored_image_path(image)
                if image_path is None:
                    raise FileNotFoundError(f"Stored image for reviewed frame {image.id} is unavailable.")
                manifest.append(
                    {
                        "study_id": study_id,
                        "study_label": study_label,
                        "label": frame_label,
                        "path": str(image_path),
                    }
                )

            manifest_path = staging_dir / "manifest.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

        project_root = _backend_dir().parent
        training_script = _backend_dir() / "scripts" / "train_feedback_candidate.py"
        source_model = project_root / "model" / "thrombus_model.keras"
        candidate_dir = _storage_root() / "models" / f"user-{user_id}" / "candidates" / job_id
        candidate_dir.mkdir(parents=True, exist_ok=True)
        candidate_keras = candidate_dir / "thrombus_model.keras"
        candidate_onnx = candidate_dir / "thrombus_model.onnx"
        report_path = candidate_dir / "validation.json"
        training_python = shutil.which(settings.training_python)
        converter_python = shutil.which(settings.converter_python)
        if training_python is None:
            raise RuntimeError(
                f"Training runtime '{settings.training_python}' is unavailable. "
                "Install backend/feedback-training-requirements.txt in that interpreter."
            )
        if converter_python is None:
            raise RuntimeError(
                f"ONNX converter runtime '{settings.converter_python}' is unavailable."
            )
        _verify_runtime(
            training_python,
            ("tensorflow", "numpy", "PIL", "cryptography"),
            "feedback-training-requirements.txt",
        )
        _verify_runtime(
            converter_python,
            ("tensorflow", "onnx", "onnxruntime", "tf2onnx"),
            "onnx-conversion-requirements.txt",
        )
        if not source_model.is_file():
            raise FileNotFoundError(
                "Feedback tuning requires the original Keras training artifact at "
                f"{source_model}. This trainer does not fine-tune exported ONNX or "
                "TorchScript/Lite artifacts. Tuning those requires a compatible trainable "
                "framework model, its training implementation, and the matching weights."
            )

        training_env = _child_environment()
        if secret:
            training_env["DAIT_STORAGE_KEY"] = secret
        training = subprocess.run(
            [
                training_python,
                str(training_script),
                "--manifest",
                str(manifest_path),
                "--base-model",
                str(source_model),
                "--candidate-model",
                str(candidate_keras),
                "--validation-report",
                str(report_path),
                "--image-size",
                str(settings.image_size),
            ],
            check=False,
            capture_output=True,
            text=True,
            env=training_env,
            timeout=7200,
        )
        report = report_path.read_text(encoding="utf-8") if report_path.is_file() else None
        if training.returncode == 2:
            _set_job(
                job_id,
                status="waiting_for_data",
                detail="Feedback saved. More reviewed studies in both classes are needed before training can proceed.",
                validation_json=report,
            )
            return
        if training.returncode == 3:
            _set_job(
                job_id,
                status="rejected",
                detail="Candidate did not pass the held-out study checks; the active model was not changed.",
                validation_json=report,
            )
            return
        if training.returncode != 0:
            raise RuntimeError(
                training.stderr.strip()[-2000:]
                or training.stdout.strip()[-2000:]
                or f"Candidate training exited with code {training.returncode}."
            )

        converter_env = _child_environment()
        converter_env.update(
            {
                "DAIT_KERAS_MODEL": str(candidate_keras),
                "DAIT_ONNX_MODEL": str(candidate_onnx),
                "DAIT_EXPORT_PYTHON": settings.training_python,
                "DAIT_CONVERTER_PYTHON": settings.converter_python,
                "DAIT_UPDATE_BACKEND_MODEL": "false",
            }
        )
        conversion = subprocess.run(
            ["bash", str(_backend_dir() / "scripts" / "convert_model_to_onnx.sh")],
            cwd=project_root,
            env=converter_env,
            check=False,
            capture_output=True,
            text=True,
            timeout=7200,
        )
        if conversion.returncode != 0:
            raise RuntimeError(
                conversion.stderr.strip()[-2000:]
                or conversion.stdout.strip()[-2000:]
                or f"Candidate ONNX conversion exited with code {conversion.returncode}."
            )
        _set_job(
            job_id,
            status="candidate_ready",
            detail=(
                "An updated model trained from the original Keras source passed software checks "
                "and was exported to ONNX with output-parity verification. It is not active; "
                "confirm separate clinical validation before using it."
            ),
            candidate_path=str(candidate_onnx),
            validation_json=report,
        )
    except (OSError, RuntimeError, subprocess.TimeoutExpired, InvalidTag, SQLAlchemyError, ValueError) as exc:
        _logger.exception("Feedback model training job %s failed", job_id)
        _set_job(job_id, status="failed", detail=f"Candidate training failed: {exc}")
    finally:
        if staging_dir is not None:
            shutil.rmtree(staging_dir, ignore_errors=True)
