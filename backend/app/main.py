import hashlib
import ipaddress
import json
import mimetypes
import os
import shutil
import subprocess
import threading
import tempfile
import time
import uuid
import zipfile
from pathlib import Path
from datetime import date, datetime, timedelta, timezone
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import BackgroundTasks, Body, Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile # type: ignore
from fastapi.concurrency import run_in_threadpool # type: ignore
from fastapi.middleware.cors import CORSMiddleware # type: ignore
from fastapi.staticfiles import StaticFiles # type: ignore # type: ignore
from fastapi.responses import FileResponse, Response, StreamingResponse # type: ignore
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from sqlalchemy.orm import Session # type: ignore
from sqlalchemy import func, text, update # pyright: ignore[reportMissingImports]

import imageio_ffmpeg
from PIL import Image
import io
from pydicom import dcmread
from pydicom.errors import InvalidDicomError
from pydicom.uid import generate_uid

from .db import Base, SessionLocal, engine, get_db
from .dicom_conversion import create_secondary_capture, dicom_to_png, dicom_to_png_frames
from .deps import get_current_user
from .ml import boxes_to_json, discard_model, predict
from .feedback_training import run_feedback_training
from .models import AccountRecoveryKey, ModelTrainingJob, Patient, PasswordReset, Role, ScanBatchJob, Study, StudyImage, User
from .reporting import build_collection_report_pdf, build_study_report_pdf
from .schemas import (
    AnalyticsOut,
    CandidateModelActivationIn,
    ClinicalImageFeedbackIn,
    FeedbackIn,
    ForgotPasswordIn,
    ForgotPasswordOut,
    PasswordChangeIn,
    PasswordResetWithSecurityKeyIn,
    PasswordResetWithSecurityKeyOut,
    ProfileUpdate,
    RecoveryKeyRegistrationIn,
    RecoveryKeyStatusOut,
    MetricsOut,
    PatientHistoryRow,
    PatientCreate,
    PatientOut,
    ResetPasswordWithPinIn,
    SignupOut,
    StudyFeedbackIn,
    StudyListRow,
    StudyOut,
    TimelinePoint,
    TokenOut,
    UserCreate,
    UserOut,
)
from .security import create_access_token, hash_password, verify_password
from .settings import settings
from .storage_crypto import decrypt_bytes, encrypt_bytes
from . import idle_shutdown

Base.metadata.create_all(bind=engine)

MAX_STUDY_PRESCRIPTION_WORDS = 31
_scan_progress: dict[str, dict[str, object]] = {}
_scan_progress_lock = threading.Lock()
_scan_batch_lock = threading.Lock()
_active_scan_batches: set[str] = set()


def _update_scan_progress(scan_id: str | None, **updates: object) -> None:
    if not scan_id:
        return
    with _scan_progress_lock:
        progress = _scan_progress.get(scan_id)
        if progress is not None:
            progress.update(updates)
            progress["updated_at"] = time.time()


def _start_scan_progress(scan_id: str, user_id: int, total_frames: int) -> None:
    now = time.time()
    with _scan_progress_lock:
        expired = [
            key for key, value in _scan_progress.items()
            if now - float(value.get("updated_at", now)) > 600
        ]
        for key in expired:
            _scan_progress.pop(key, None)
        _scan_progress[scan_id] = {
            "user_id": user_id,
            "status": "validating",
            "current_frame": 0,
            "completed_frames": 0,
            "total_frames": total_frames,
            "batch_number": 0,
            "total_batches": 1,
            "filename": "",
            "updated_at": now,
        }


def _local_datetime(value: datetime | None) -> str:
    """Render stored UTC-naive timestamps in DAIT's configured application timezone."""
    if value is None:
        return "-"
    aware = value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value
    return aware.astimezone(ZoneInfo(settings.app_timezone)).strftime("%Y-%m-%d %H:%M:%S %Z")


def _patient_report_lines(patient: Patient) -> list[str]:
    sex_labels = {"M": "Male", "F": "Female", "O": "Other"}
    if patient.height_cm is None:
        height = "Not recorded"
    elif patient.height_unit == "ft":
        height = f"{patient.height_cm / 30.48:.2f} ft"
    elif patient.height_unit == "in":
        height = f"{patient.height_cm / 2.54:.1f} in"
    else:
        height = f"{patient.height_cm:g} cm"
    if patient.weight_kg is None:
        weight = "Not recorded"
    elif patient.weight_unit == "lb":
        weight = f"{patient.weight_kg * 2.2046226218:.1f} lb"
    else:
        weight = f"{patient.weight_kg:g} kg"
    return [
        f"Name: {patient.full_name}",
        f"Age: {patient.age}",
        f"Gender: {sex_labels.get(patient.sex or '', 'Not recorded')}",
        f"Height: {height}",
        f"Weight: {weight}",
        f"Visit time (local): {_local_datetime(patient.visit_date)}",
        f"DVT year: {patient.dvt_year or '-'}",
    ]


def _study_screening_impression(images: list[StudyImage]) -> str:
    if not images:
        return "No AI prediction is available because no images were analyzed."

    flagged_images = sum(image.prediction_label == "thrombus" for image in images)
    if flagged_images:
        return (
            f"Possible thrombus signal in {flagged_images} of {len(images)} analyzed images. "
            "Review with the complete examination."
        )
    return f"No thrombus signal flagged in {len(images)} analyzed images."


def _ensure_schema():
    # lightweight migration for existing sqlite db
    with engine.begin() as conn:
        training_job_columns = {
            column[1] for column in conn.execute(text("PRAGMA table_info('model_training_jobs')")).fetchall()
        }
        training_job_migrations = {
            "clinical_validation_confirmed": "BOOLEAN NOT NULL DEFAULT 0",
            "activated_by_user_id": "INTEGER",
            "activated_at": "DATETIME",
        }
        for column_name, column_type in training_job_migrations.items():
            if column_name not in training_job_columns:
                conn.execute(
                    text(f"ALTER TABLE model_training_jobs ADD COLUMN {column_name} {column_type}")
                )

        cols = conn.execute(text("PRAGMA table_info('study_images')")).fetchall()
        col_names = {c[1] for c in cols}  # (cid, name, type, notnull, dflt_value, pk)
        if "file_path" not in col_names:
            conn.execute(text("ALTER TABLE study_images ADD COLUMN file_path TEXT"))
        if "dicom_path" not in col_names:
            conn.execute(text("ALTER TABLE study_images ADD COLUMN dicom_path TEXT"))
        clinical_feedback_columns = {
            "clinical_label": "INTEGER",
            "clinical_feedback_at": "DATETIME",
            "clinical_feedback_by_user_id": "INTEGER",
        }
        for column_name, column_type in clinical_feedback_columns.items():
            if column_name not in col_names:
                conn.execute(text(f"ALTER TABLE study_images ADD COLUMN {column_name} {column_type}"))
        user_cols = conn.execute(text("PRAGMA table_info('users')")).fetchall()
        user_col_names = {c[1] for c in user_cols}
        if "sex" not in user_col_names:
            conn.execute(text("ALTER TABLE users ADD COLUMN sex VARCHAR(12)"))
        patient_cols = {
            c[1] for c in conn.execute(text("PRAGMA table_info('patients')")).fetchall()
        }
        study_cols = {
            c[1] for c in conn.execute(text("PRAGMA table_info('studies')")).fetchall()
        }
        patient_migrations = {
            "sex": "VARCHAR(1)",
            "height_cm": "FLOAT",
            "height_unit": "VARCHAR(4) NOT NULL DEFAULT 'ft'",
            "weight_kg": "FLOAT",
            "weight_unit": "VARCHAR(4) NOT NULL DEFAULT 'kg'",
        }
        for column_name, column_type in patient_migrations.items():
            if column_name not in patient_cols:
                conn.execute(text(f"ALTER TABLE patients ADD COLUMN {column_name} {column_type}"))
        study_feedback_columns = {
            "screening_complete": "BOOLEAN NOT NULL DEFAULT 0",
            "feedback_label": "INTEGER",
            "feedback_text": "TEXT",
            "feedback_at": "DATETIME",
            "feedback_by_user_id": "INTEGER",
            "study_instance_uid": "VARCHAR(64)",
            "series_instance_uid": "VARCHAR(64)",
            "scan_batch_id": "VARCHAR(36)",
            "scan_batch_number": "INTEGER",
        }
        for column_name, column_type in study_feedback_columns.items():
            if column_name not in study_cols:
                conn.execute(text(f"ALTER TABLE studies ADD COLUMN {column_name} {column_type}"))
        patient_number_added = "patient_number" not in patient_cols
        patient_study_sequence_added = "study_sequence" not in patient_cols
        study_number_added = "study_number" not in study_cols
        patient_sequence_added = "patient_sequence" not in user_col_names
        study_sequence_added = "study_sequence" not in user_col_names
        if patient_number_added:
            conn.execute(text("ALTER TABLE patients ADD COLUMN patient_number INTEGER NOT NULL DEFAULT 0"))
        if patient_study_sequence_added:
            conn.execute(text("ALTER TABLE patients ADD COLUMN study_sequence INTEGER NOT NULL DEFAULT 0"))
        if study_number_added:
            conn.execute(text("ALTER TABLE studies ADD COLUMN study_number INTEGER NOT NULL DEFAULT 0"))
        if patient_sequence_added:
            conn.execute(text("ALTER TABLE users ADD COLUMN patient_sequence INTEGER NOT NULL DEFAULT 0"))
        if study_sequence_added:
            conn.execute(text("ALTER TABLE users ADD COLUMN study_sequence INTEGER NOT NULL DEFAULT 0"))

        if patient_number_added:
            patient_rows = conn.execute(
                text("SELECT id, created_by_user_id FROM patients ORDER BY created_by_user_id, id")
            ).fetchall()
            numbers: dict[int, int] = {}
            for patient_id, user_id in patient_rows:
                numbers[user_id] = numbers.get(user_id, 0) + 1
                conn.execute(
                    text("UPDATE patients SET patient_number = :number WHERE id = :patient_id"),
                    {"number": numbers[user_id], "patient_id": patient_id},
                )
        if study_number_added or patient_study_sequence_added:
            study_rows = conn.execute(
                text(
                    "SELECT id, patient_id FROM studies "
                    "ORDER BY patient_id, created_at, id"
                )
            ).fetchall()
            numbers = {}
            for study_id, patient_id in study_rows:
                numbers[patient_id] = numbers.get(patient_id, 0) + 1
                conn.execute(
                    text("UPDATE studies SET study_number = :number WHERE id = :study_id"),
                    {"number": numbers[patient_id], "study_id": study_id},
                )
            for patient_id, number in numbers.items():
                conn.execute(
                    text("UPDATE patients SET study_sequence = :number WHERE id = :patient_id"),
                    {"number": number, "patient_id": patient_id},
                )
        if patient_sequence_added:
            conn.execute(
                text(
                    "UPDATE users SET patient_sequence = "
                    "COALESCE((SELECT MAX(patient_number) FROM patients "
                    "WHERE patients.created_by_user_id = users.id), 0)"
                )
            )
        if study_sequence_added:
            conn.execute(
                text(
                    "UPDATE users SET study_sequence = "
                    "COALESCE((SELECT MAX(studies.study_number) FROM studies "
                    "JOIN patients ON patients.id = studies.patient_id "
                    "WHERE patients.created_by_user_id = users.id), 0)"
                )
            )


_ensure_schema()


def _reset_clinical_id_sequences_if_empty(db: Session) -> None:
    if any(db.query(model.id).first() is not None for model in (Patient, Study, StudyImage)):
        return
    if db.bind is None or db.bind.dialect.name != "sqlite":
        return
    sequence_table = db.execute(
        text("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'")
    ).first()
    if sequence_table:
        db.execute(
            text("DELETE FROM sqlite_sequence WHERE name IN ('patients', 'studies', 'study_images')")
        )


def _next_account_sequence(db: Session, user_id: int, sequence_name: str) -> int:
    if sequence_name not in {"patient_sequence", "study_sequence"}:
        raise ValueError("Unsupported account sequence")
    value = db.execute(
        text(
            f"UPDATE users SET {sequence_name} = {sequence_name} + 1 "
            f"WHERE id = :user_id RETURNING {sequence_name}"
        ),
        {"user_id": user_id},
    ).scalar_one_or_none()
    if value is None:
        raise RuntimeError(f"Cannot allocate {sequence_name} for missing user {user_id}")
    return int(value)


def _next_patient_study_sequence(db: Session, patient_id: int) -> int:
    value = db.execute(
        text(
            "UPDATE patients SET study_sequence = study_sequence + 1 "
            "WHERE id = :patient_id RETURNING study_sequence"
        ),
        {"patient_id": patient_id},
    ).scalar_one_or_none()
    if value is None:
        raise RuntimeError(f"Cannot allocate study number for missing patient {patient_id}")
    return int(value)


def _reset_account_sequences_if_empty(db: Session, user_id: int) -> None:
    if db.query(Patient.id).filter(Patient.created_by_user_id == user_id).first() is None:
        db.execute(
            text("UPDATE users SET patient_sequence = 0 WHERE id = :user_id"),
            {"user_id": user_id},
        )
    if (
        db.query(Study.id)
        .join(Patient, Patient.id == Study.patient_id)
        .filter(Patient.created_by_user_id == user_id)
        .first()
        is None
    ):
        db.execute(
            text("UPDATE users SET study_sequence = 0 WHERE id = :user_id"),
            {"user_id": user_id},
        )


def _storage_root() -> Path:
    # resolved relative to backend/ (one level above this file's directory)
    backend_dir = Path(__file__).resolve().parents[1]
    return (backend_dir / settings.storage_dir).resolve()


def _user_model_path(user_id: int) -> Path:
    return _storage_root() / "models" / f"user-{user_id}" / "thrombus_model.onnx"


def _remove_user_model(user_id: int) -> None:
    model_path = _user_model_path(user_id)
    discard_model(str(model_path))
    if model_path.parent.exists():
        shutil.rmtree(model_path.parent)


def _resolve_study_image_path(img: StudyImage) -> Path | None:
    if img.file_path:
        stored = Path(img.file_path)
        if stored.is_file():
            return stored

        filename = stored.name
        candidates = [
            _storage_root() / "studies" / str(img.study_id) / filename,
            _storage_root() / "studies" / str(img.study_id) / f"{img.id}_{_safe_filename(img.filename)}",
        ]
        for candidate in candidates:
            if candidate.is_file():
                return candidate
    return None


def _resolve_study_dicom_path(img: StudyImage) -> Path | None:
    if not img.dicom_path:
        return None
    stored = Path(img.dicom_path)
    if stored.is_file():
        return stored
    candidate = _storage_root() / "studies" / str(img.study_id) / stored.name
    return candidate if candidate.is_file() else None


def _stored_file_contents(path: Path) -> bytes:
    content = path.read_bytes()
    if content.startswith(b"DAITENC1"):
        content = decrypt_bytes(content, _storage_secret())
    return content


def _store_study_dicom(image: StudyImage, dicom_bytes: bytes) -> None:
    study_dir = _storage_root() / "studies" / str(image.study_id)
    study_dir.mkdir(parents=True, exist_ok=True)
    safe_stem = _safe_filename(Path(image.filename).stem)
    dicom_path = study_dir / f"{image.id}_{safe_stem}.dcm"
    secret = _storage_secret()
    temporary_path = dicom_path.with_name(f".{dicom_path.name}.{uuid.uuid4().hex}.tmp")
    try:
        temporary_path.write_bytes(encrypt_bytes(dicom_bytes, secret) if secret else dicom_bytes)
        os.replace(temporary_path, dicom_path)
    finally:
        temporary_path.unlink(missing_ok=True)
    image.dicom_path = str(dicom_path)


def _ensure_dicom_for_image(
    image: StudyImage,
    patient: Patient,
    study: Study,
    source_bytes: bytes | None = None,
) -> bytes:
    dicom_path = _resolve_study_dicom_path(image)
    if dicom_path is not None:
        return _stored_file_contents(dicom_path)

    if source_bytes is None:
        source_path = _resolve_study_image_path(image)
        if source_path is None:
            raise HTTPException(status_code=404, detail=f"Source image unavailable: {image.filename}")
        source_bytes = _stored_file_contents(source_path)

    study.study_instance_uid = study.study_instance_uid or generate_uid()
    study.series_instance_uid = study.series_instance_uid or generate_uid()
    dicom_bytes = create_secondary_capture(
        source_bytes,
        patient_name=patient.full_name,
        patient_id=f"DAIT-{patient.created_by_user_id}-{patient.patient_number}",
        age=patient.age,
        sex=patient.sex,
        height_cm=patient.height_cm,
        weight_kg=patient.weight_kg,
        notes=patient.notes,
        study_uid=study.study_instance_uid,
        series_uid=study.series_instance_uid,
        study_number=study.study_number,
        instance_number=image.id,
        source_filename=image.filename,
        created_at=study.created_at,
    )
    _store_study_dicom(image, dicom_bytes)
    return dicom_bytes


def _storage_secret() -> str:
    secret = settings.storage_key or settings.db_key
    if settings.storage_encryption_required and not secret:
        raise RuntimeError("DAIT_STORAGE_KEY or DAIT_DB_KEY is required for encrypted file storage")
    return secret


def _encrypt_existing_study_files() -> None:
    if not settings.storage_encryption_required:
        return

    secret = _storage_secret()
    db = SessionLocal()
    try:
        for image in db.query(StudyImage).yield_per(100):
            for stored_path in (image.file_path, image.dicom_path):
                if not stored_path:
                    continue
                path = Path(stored_path)
                if not path.is_file():
                    continue
                contents = path.read_bytes()
                if contents.startswith(b"DAITENC1"):
                    continue

                temporary_path = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
                try:
                    temporary_path.write_bytes(encrypt_bytes(contents, secret))
                    os.replace(temporary_path, path)
                finally:
                    temporary_path.unlink(missing_ok=True)
    finally:
        db.close()


def _safe_filename(name: str) -> str:
    name = (name or "image").strip().replace("\\", "_").replace("/", "_")
    return "".join(ch if ch.isalnum() or ch in ("-", "_", ".", " ") else "_" for ch in name)[:200] or "image"


def _normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def _validate_dait_email(email: str):
    if not email.endswith("@dait.com"):
        raise HTTPException(status_code=400, detail="Only @dait.com email addresses are allowed")


def _frontend_dist_dir() -> Path | None:
    backend_dir = Path(__file__).resolve().parents[1]
    candidates = [
        backend_dir / "app" / "static",          # copied build for packaging
        backend_dir.parent / "frontend" / "dist" # dev/local build output
    ]
    for path in candidates:
        if (path / "index.html").exists():
            return path
    return None

app = FastAPI(title=settings.app_name)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_LOCAL_MEDIA_TYPES = {
    ".jpg": ("image/jpeg", "image"),
    ".jpeg": ("image/jpeg", "image"),
    ".png": ("image/png", "image"),
    ".gif": ("image/gif", "image"),
    ".bmp": ("image/bmp", "image"),
    ".dib": ("image/bmp", "image"),
    ".tif": ("image/tiff", "image"),
    ".tiff": ("image/tiff", "image"),
    ".webp": ("image/webp", "image"),
    ".mp4": ("video/mp4", "video"),
    ".webm": ("video/webm", "video"),
    ".mov": ("video/quicktime", "video"),
    ".m4v": ("video/x-m4v", "video"),
    ".dcm": ("application/dicom", "dicom"),
    ".dicom": ("application/dicom", "dicom"),
}
_MAX_LOCAL_DIRECTORY_ENTRIES = 5000
_MAX_LOCAL_DIRECTORY_SUMMARY_ENTRIES = 10000
_MAX_LOCAL_DIRECTORY_SUMMARY_DEPTH = 10
_MAX_LOCAL_WATCH_ENTRIES = 10000
_MAX_LOCAL_WATCH_FILES = 3000
_MAX_LOCAL_IMAGE_BYTES = 20 * 1024 * 1024
_MAX_LOCAL_VIDEO_BYTES = 250 * 1024 * 1024
_MAX_LOCAL_DICOM_BYTES = 100 * 1024 * 1024
_MAX_SCAN_UPLOAD_BYTES = 250 * 1024 * 1024
_MAX_SCAN_FRAMES = 10
_MAX_SCAN_BATCH_SOURCES = 3000
_MAX_DIRECT_SCAN_FRAMES = 1000


def _require_local_file_access(request: Request) -> None:
    client_host = request.client.host if request.client else ""
    try:
        is_loopback = ipaddress.ip_address(client_host).is_loopback
    except ValueError:
        is_loopback = False
    if not is_loopback:
        raise HTTPException(
            status_code=403,
            detail="Local folder browsing is only available from this computer.",
        )


async def _analyze_prepared_frames(
    prepared_frames: list[tuple[str, str, int, int, bytes, bytes, bool]],
    patient: Patient,
    current_user: User,
    db: Session,
    *,
    scan_id: str | None,
    existing_study_id: int | None = None,
    scan_batch_id: str | None = None,
    scan_batch_number: int | None = None,
) -> dict:
    _update_scan_progress(
        scan_id,
        current_frame=0,
        completed_frames=0,
        total_frames=len(prepared_frames),
        batch_number=0,
        total_batches=(len(prepared_frames) + _MAX_SCAN_FRAMES - 1) // _MAX_SCAN_FRAMES,
        filename="",
    )
    created_study = existing_study_id is None
    if existing_study_id is not None:
        study = db.query(Study).filter(Study.id == existing_study_id).first()
        if not study:
            raise HTTPException(status_code=404, detail="Study not found")
        if study.patient_id != patient.id:
            raise HTTPException(status_code=400, detail="Study does not belong to the selected patient")
        if not db.query(StudyImage.id).filter(StudyImage.study_id == study.id).first():
            raise HTTPException(status_code=409, detail="Cannot continue a study without analyzed images")
        study.screening_complete = False
        study.scan_batch_id = scan_batch_id or study.scan_batch_id
        study.scan_batch_number = scan_batch_number or study.scan_batch_number
    else:
        study_number = _next_patient_study_sequence(db, patient.id)
        study = Study(
            patient_id=patient.id,
            study_number=study_number,
            study_instance_uid=generate_uid(),
            series_instance_uid=generate_uid(),
            scan_batch_id=scan_batch_id,
            scan_batch_number=scan_batch_number,
        )
        db.add(study)
        db.flush()

    study.study_instance_uid = study.study_instance_uid or generate_uid()
    study.series_instance_uid = study.series_instance_uid or generate_uid()
    study_dir = _storage_root() / "studies" / str(study.id)
    written_paths: list[Path] = []
    total_batches = (len(prepared_frames) + _MAX_SCAN_FRAMES - 1) // _MAX_SCAN_FRAMES
    try:
        for frame_index, (filename, content_type, w, h, source_bytes, prediction_bytes, is_dicom) in enumerate(prepared_frames, start=1):
            batch_number = (frame_index - 1) // _MAX_SCAN_FRAMES + 1
            _update_scan_progress(
                scan_id,
                status="analyzing",
                current_frame=frame_index,
                completed_frames=frame_index - 1,
                batch_number=batch_number,
                total_batches=total_batches,
                filename=filename,
            )
            try:
                res = await run_in_threadpool(
                    predict,
                    prediction_bytes,
                    str(_user_model_path(current_user.id)),
                )
            except FileNotFoundError as exc:
                raise HTTPException(status_code=500, detail=f"Model file not found: {exc}") from exc
            except Exception as exc:
                import traceback
                traceback.print_exc()
                raise HTTPException(status_code=500, detail=f"Model prediction failed: {exc}") from exc

            img = StudyImage(
                study_id=study.id,
                filename=filename,
                content_type="image/png" if is_dicom else content_type,
                width=w,
                height=h,
                prediction_label=res.label,
                prediction_score=float(res.score),
                boxes_json=boxes_to_json(res.boxes) if res.boxes else None,
            )
            db.add(img)
            db.flush()

            study_dir.mkdir(parents=True, exist_ok=True)
            safe = _safe_filename(Path(img.filename).stem) + ".png" if is_dicom else _safe_filename(img.filename)
            path = study_dir / f"{img.id}_{safe}"
            written_paths.append(path)
            stored_image_bytes = prediction_bytes if is_dicom else source_bytes
            path.write_bytes(
                encrypt_bytes(stored_image_bytes, _storage_secret()) if _storage_secret() else stored_image_bytes
            )
            img.file_path = str(path)
            if is_dicom:
                _store_study_dicom(img, source_bytes)
            else:
                _ensure_dicom_for_image(img, patient, study, source_bytes)
            if img.dicom_path:
                written_paths.append(Path(img.dicom_path))

            _update_scan_progress(
                scan_id,
                status="analyzing",
                current_frame=frame_index,
                completed_frames=frame_index,
                batch_number=batch_number,
                total_batches=total_batches,
                filename=filename,
            )

        db.commit()
    except Exception:
        _update_scan_progress(scan_id, status="failed")
        db.rollback()
        for path in written_paths:
            path.unlink(missing_ok=True)
        if created_study and study_dir.exists():
            shutil.rmtree(study_dir, ignore_errors=True)
        raise

    db.refresh(study)
    _update_scan_progress(
        scan_id,
        status="complete",
        current_frame=len(prepared_frames),
        completed_frames=len(prepared_frames),
        filename="",
    )
    return get_study(study.id, db, current_user)


def _resolve_local_path(path: str) -> Path:
    try:
        return Path(path).expanduser().resolve(strict=True)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="The requested local path was not found.") from exc
    except (OSError, RuntimeError) as exc:
        raise HTTPException(status_code=400, detail="The requested local path could not be opened.") from exc


def _summarize_local_directory(
    directory: Path,
    remaining_entries: list[int],
    summary_limit: int,
) -> dict[str, object]:
    pending = [(directory, 0)]
    supported_files = 0
    unsupported_files = 0
    truncated = False
    while pending:
        current, depth = pending.pop()
        try:
            with os.scandir(current) as children:
                for child in children:
                    if remaining_entries[0] <= 0:
                        truncated = True
                        break
                    remaining_entries[0] -= 1
                    if child.is_file(follow_symlinks=False):
                        if Path(child.name).suffix.lower() in _LOCAL_MEDIA_TYPES:
                            supported_files += 1
                        elif child.name and not child.name.startswith("."):
                            unsupported_files += 1
                    elif child.is_dir(follow_symlinks=False):
                        if depth >= _MAX_LOCAL_DIRECTORY_SUMMARY_DEPTH:
                            truncated = True
                        else:
                            pending.append((Path(child.path), depth + 1))
        except OSError:
            truncated = True
        if remaining_entries[0] <= 0:
            truncated = True
            break
    return {
        "supported_files": supported_files,
        "unsupported_files": unsupported_files,
        "summary_truncated": truncated,
        "summary_limit": summary_limit,
        "summary_depth_limit": _MAX_LOCAL_DIRECTORY_SUMMARY_DEPTH,
    }


@app.get("/local-files/browse")
def browse_local_files(
    path: Annotated[str, Query(min_length=1, max_length=4096)],
    request: Request,
    current_user: User = Depends(get_current_user),
):
    _require_local_file_access(request)
    directory = _resolve_local_path(path)
    if not directory.is_dir():
        raise HTTPException(status_code=400, detail="Enter a folder path to browse.")

    entries: list[dict[str, object]] = []
    truncated = False
    total_files = 0
    total_folders = 0
    unsupported_files = 0
    try:
        with os.scandir(directory) as children:
            for index, child in enumerate(children):
                if index >= _MAX_LOCAL_DIRECTORY_ENTRIES:
                    truncated = True
                    break
                if child.is_dir(follow_symlinks=False):
                    total_folders += 1
                    entry: dict[str, object] = {
                        "name": child.name,
                        "path": child.path,
                        "kind": "directory",
                    }
                elif child.is_file(follow_symlinks=False):
                    suffix = Path(child.name).suffix.lower()
                    supported = _LOCAL_MEDIA_TYPES.get(suffix)
                    if supported is None:
                        if child.name and not child.name.startswith("."):
                            unsupported_files += 1
                            entries.append({
                                "name": child.name,
                                "path": child.path,
                                "kind": "unsupported",
                                "size": child.stat(follow_symlinks=False).st_size,
                            })
                        continue
                    total_files += 1
                    entry = {
                        "name": child.name,
                        "path": child.path,
                        "kind": supported[1],
                        "media_type": supported[0],
                        "size": child.stat(follow_symlinks=False).st_size,
                    }
                else:
                    continue
                entries.append(entry)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail="The backend cannot read this folder.") from exc
    except OSError as exc:
        raise HTTPException(status_code=400, detail="The folder contents could not be read.") from exc

    directories = [entry for entry in entries if entry["kind"] == "directory"]
    if directories:
        summary_limit = max(1, _MAX_LOCAL_DIRECTORY_SUMMARY_ENTRIES // len(directories))
        for entry in directories:
            entry.update(_summarize_local_directory(
                Path(str(entry["path"])),
                [summary_limit],
                summary_limit,
            ))
    entries.sort(key=lambda entry: (entry["kind"] != "directory", str(entry["name"]).casefold()))
    return {
        "path": str(directory),
        "parent": str(directory.parent) if directory.parent != directory else None,
        "entries": entries,
        "truncated": truncated,
        "total_files": total_files,
        "total_folders": total_folders,
        "unsupported_files": unsupported_files,
    }


@app.get("/local-files/watch")
def list_local_watch_files(
    path: Annotated[str, Query(min_length=1, max_length=4096)],
    request: Request,
    current_user: User = Depends(get_current_user),
):
    _require_local_file_access(request)
    directory = _resolve_local_path(path)
    if not directory.is_dir():
        raise HTTPException(status_code=400, detail="Choose a folder to monitor, not a file.")

    files: list[dict[str, object]] = []
    pending = [(directory, 0)]
    scanned_entries = 0
    unsupported_files = 0
    truncated = False
    while pending:
        current, depth = pending.pop()
        try:
            with os.scandir(current) as children:
                for child in children:
                    if scanned_entries >= _MAX_LOCAL_WATCH_ENTRIES:
                        truncated = True
                        break
                    scanned_entries += 1
                    if not child.name or child.name.startswith("."):
                        continue
                    if child.is_dir(follow_symlinks=False):
                        if depth >= _MAX_LOCAL_DIRECTORY_SUMMARY_DEPTH:
                            truncated = True
                            break
                        pending.append((Path(child.path), depth + 1))
                        continue
                    if not child.is_file(follow_symlinks=False):
                        continue
                    supported = _LOCAL_MEDIA_TYPES.get(Path(child.name).suffix.lower())
                    if supported is None:
                        unsupported_files += 1
                        continue
                    if len(files) >= _MAX_LOCAL_WATCH_FILES:
                        truncated = True
                        break
                    stat = child.stat(follow_symlinks=False)
                    files.append({
                        "name": child.name,
                        "path": child.path,
                        "kind": supported[1],
                        "media_type": supported[0],
                        "size": stat.st_size,
                        "modified_ns": str(stat.st_mtime_ns),
                    })
        except OSError:
            truncated = True
            break
        if truncated:
            break

    files.sort(key=lambda entry: str(entry["path"]).casefold())
    return {
        "path": str(directory),
        "files": files,
        "scanned_entries": scanned_entries,
        "unsupported_files": unsupported_files,
        "truncated": truncated,
        "max_entries": _MAX_LOCAL_WATCH_ENTRIES,
        "max_files": _MAX_LOCAL_WATCH_FILES,
    }


@app.get("/local-files/content")
def read_local_file(
    path: Annotated[str, Query(min_length=1, max_length=4096)],
    request: Request,
    current_user: User = Depends(get_current_user),
):
    _require_local_file_access(request)
    candidate = Path(path).expanduser()
    if candidate.is_symlink():
        raise HTTPException(status_code=403, detail="Symbolic-link files cannot be loaded.")
    file_path = _resolve_local_path(path)
    if not file_path.is_file():
        raise HTTPException(status_code=400, detail="Select a supported media file.")

    supported = _LOCAL_MEDIA_TYPES.get(file_path.suffix.lower())
    if supported is None:
        raise HTTPException(status_code=415, detail="Only image, video, and DICOM files are supported.")
    media_type, file_kind = supported
    max_bytes = {
        "image": _MAX_LOCAL_IMAGE_BYTES,
        "video": _MAX_LOCAL_VIDEO_BYTES,
        "dicom": _MAX_LOCAL_DICOM_BYTES,
    }[file_kind]
    try:
        file_size = file_path.stat().st_size
    except OSError as exc:
        raise HTTPException(status_code=400, detail="The selected file could not be read.") from exc
    if file_size > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"The selected {file_kind} file exceeds the {max_bytes // (1024 * 1024)} MB limit.",
        )
    return FileResponse(file_path, media_type=media_type, filename=file_path.name)


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Backend database is not ready") from exc
    return {"ok": True, "database": "ready"}


@app.on_event("startup")
def _startup_idle_monitor():
    _encrypt_existing_study_files()
    idle_shutdown.start()


@app.get("/api/runtime")
def api_runtime():
    """LAN URL + share code + ping secret for desktop bundle (run_desktop)."""
    port = int(os.environ.get("DAIT_PORT", "8000"))
    lan = os.environ.get("DAIT_LAN_IP", "127.0.0.1")
    token = (settings.shutdown_token or "").strip()
    share = None
    if token:
        share = hashlib.sha256(f"{lan}:{port}:{token}".encode()).hexdigest()[:12]
    return {
        "port": port,
        "lan_ip": lan,
        "lan_url": f"http://{lan}:{port}",
        "loopback_url": f"http://127.0.0.1:{port}",
        "ping_token": token or None,
        "ping_interval_ms": 20_000,
        "share_code": share,
    }


@app.post("/internal/ping")
def internal_ping(x_dait_session: str | None = Header(default=None, alias="X-DAIT-Session")):
    if not settings.shutdown_token:
        raise HTTPException(status_code=404, detail="Not available")
    if not x_dait_session or x_dait_session != settings.shutdown_token:
        raise HTTPException(status_code=403, detail="Invalid session")
    idle_shutdown.mark_ping()
    return {"ok": True}


@app.post("/auth/signup", response_model=SignupOut)
def signup(payload: UserCreate, db: Session = Depends(get_db)):
    normalized_email = _normalize_email(payload.email)
    _validate_dait_email(normalized_email)
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    _reset_clinical_id_sequences_if_empty(db)
    
    user = User(
        full_name=payload.full_name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        pin=payload.pin,
        role=Role(payload.role),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(subject=str(user.id), role=user.role.value)
    return SignupOut(
        access_token=token,
        role=user.role.value,
        full_name=user.full_name,
        email=user.email,
    )


@app.post("/auth/login", response_model=TokenOut)
def login(email: Annotated[str, Form()], password: Annotated[str, Form()], db: Session = Depends(get_db)):
    normalized_email = _normalize_email(email)
    _validate_dait_email(normalized_email)
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token(subject=str(user.id), role=user.role.value)
    return TokenOut(
        access_token=token,
        role=user.role.value,
        full_name=user.full_name,
        email=user.email,
    )


@app.post("/auth/forgot-password", response_model=ForgotPasswordOut)
def forgot_password(payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    normalized_email = _normalize_email(payload.email)
    _validate_dait_email(normalized_email)
    
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return ForgotPasswordOut(
        message="Enter the 4-digit recovery PIN you chose during signup to reset your password.",
        reset_token=""
    )


@app.post("/auth/reset-password-with-pin", response_model=TokenOut)
def reset_password_with_pin(payload: ResetPasswordWithPinIn, db: Session = Depends(get_db)):
    normalized_email = _normalize_email(payload.email)
    _validate_dait_email(normalized_email)
    
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Verify PIN
    if user.pin != payload.pin:
        raise HTTPException(status_code=400, detail="Invalid recovery PIN.")
    
    # Update password
    user.password_hash = hash_password(payload.new_password)
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Generate new token
    token = create_access_token(subject=str(user.id), role=user.role.value)
    return TokenOut(
        access_token=token,
        role=user.role.value,
        full_name=user.full_name,
        email=user.email,
    )


@app.get("/users/me", response_model=UserOut)
def get_my_profile(current_user: User = Depends(get_current_user)):
    return current_user


@app.patch("/users/me", response_model=UserOut)
def update_my_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.full_name is None and payload.pin is None:
        raise HTTPException(status_code=400, detail="Provide a name or recovery PIN to update.")
    if payload.pin is not None:
        current_user.pin = payload.pin
    if payload.full_name is not None:
        current_user.full_name = payload.full_name
    db.commit()
    db.refresh(current_user)
    return current_user


@app.put("/users/me/password")
def change_my_password(
    payload: PasswordChangeIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password changed successfully."}


@app.put("/users/me/security-key", response_model=RecoveryKeyStatusOut)
def register_security_key(
    payload: RecoveryKeyRegistrationIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    key_hash = hashlib.sha256(payload.security_key.encode("ascii")).hexdigest()
    recovery_key = db.get(AccountRecoveryKey, current_user.id)
    if recovery_key is None:
        recovery_key = AccountRecoveryKey(
            user_id=current_user.id,
            key_hash=key_hash,
            created_at=datetime.utcnow(),
        )
        db.add(recovery_key)
    else:
        recovery_key.key_hash = key_hash
        recovery_key.created_at = datetime.utcnow()
        recovery_key.used_at = None
    db.commit()
    return RecoveryKeyStatusOut(configured=True, created_at=recovery_key.created_at)


@app.post(
    "/auth/reset-password-with-security-key",
    response_model=PasswordResetWithSecurityKeyOut,
)
def reset_password_with_security_key(
    payload: PasswordResetWithSecurityKeyIn,
    db: Session = Depends(get_db),
):
    key_hash = hashlib.sha256(payload.security_key.encode("ascii")).hexdigest()
    user_id = db.execute(
        update(AccountRecoveryKey)
        .where(
            AccountRecoveryKey.key_hash == key_hash,
            AccountRecoveryKey.used_at.is_(None),
        )
        .values(used_at=datetime.utcnow())
        .returning(AccountRecoveryKey.user_id)
    ).scalar_one_or_none()
    if user_id is None:
        raise HTTPException(status_code=400, detail="Invalid or already-used recovery key.")

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid or already-used recovery key.")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return PasswordResetWithSecurityKeyOut(email=user.email)


@app.post("/patients", response_model=PatientOut)
def create_patient(
    payload: PatientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patient_number = _next_account_sequence(db, current_user.id, "patient_sequence")
    patient = Patient(
        full_name=payload.full_name,
        age=payload.age,
        sex=payload.sex,
        height_cm=payload.height_cm,
        height_unit=payload.height_unit,
        weight_kg=payload.weight_kg,
        weight_unit=payload.weight_unit,
        dvt_year=payload.dvt_year,
        notes=payload.notes,
        patient_number=patient_number,
        created_by_user_id=current_user.id,
        visit_date=datetime.utcnow(),
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return PatientOut(
        id=patient.id,
        patient_number=patient.patient_number,
        full_name=patient.full_name,
        age=patient.age,
        sex=patient.sex,
        height_cm=patient.height_cm,
        height_unit=patient.height_unit,
        weight_kg=patient.weight_kg,
        weight_unit=patient.weight_unit,
        dvt_year=patient.dvt_year,
        notes=patient.notes,
        visit_date=patient.visit_date,
    )
def _scan_batch_root(job_id: str) -> Path:
    return _storage_root() / "scan-batches" / job_id


def _scan_batch_payload(job: ScanBatchJob) -> dict[str, object]:
    with _scan_batch_lock:
        worker_active = job.id in _active_scan_batches
    with _scan_progress_lock:
        progress = _scan_progress.get(job.id, {})
        progress_data = {
            key: value
            for key, value in progress.items()
            if key not in {"user_id", "updated_at"}
        }
    return {
        "scan_job_id": job.id,
        "status": job.status,
        "current_study_id": job.current_study_id,
        "total_frames": job.total_frames,
        "processed_frames": job.processed_frames,
        "queued_frame_count": max(0, job.total_frames - job.processed_frames)
        if job.status not in {"completed", "finished"}
        else 0,
        "next_starts_new_study": job.status == "awaiting_choice"
        and job.current_study_id is not None
        and _scan_batch_existing_study_id(job) is None,
        "batch_number": job.batch_number,
        "error": job.error,
        "worker_active": worker_active,
        "progress": progress_data,
    }


def _scan_batch_existing_study_id(job: ScanBatchJob) -> int | None:
    if job.current_study_id is None:
        return None
    if job.frame_offset > 0:
        return job.current_study_id

    sources = json.loads(job.sources_json)
    if job.source_index <= 0 or job.source_index >= len(sources):
        return None
    previous_source = sources[job.source_index - 1]
    current_source = sources[job.source_index]
    if "study_group" in current_source or "study_group" in previous_source:
        previous_group = previous_source.get("study_group")
        current_group = current_source.get("study_group")
        return job.current_study_id if previous_group == current_group else None
    if not previous_source.get("is_dicom") and not current_source.get("is_dicom"):
        return job.current_study_id
    return None


def _delete_patient_scan_batches(db: Session, patient_ids: list[int]) -> None:
    jobs = db.query(ScanBatchJob).filter(ScanBatchJob.patient_id.in_(patient_ids)).all()
    with _scan_batch_lock:
        active_jobs = [job.id for job in jobs if job.id in _active_scan_batches]
    if active_jobs:
        raise HTTPException(
            status_code=409,
            detail="A scan for this patient is still processing. Wait for it to finish before deleting the patient.",
        )

    for job in jobs:
        shutil.rmtree(_scan_batch_root(job.id), ignore_errors=True)
        with _scan_progress_lock:
            _scan_progress.pop(job.id, None)
    if jobs:
        db.query(ScanBatchJob).filter(
            ScanBatchJob.patient_id.in_(patient_ids)
        ).delete(synchronize_session=False)


def _prepare_scan_job_batch(
    job: ScanBatchJob,
) -> tuple[list[tuple[str, str, int, int, bytes, bytes, bool]], int, int]:
    sources = json.loads(job.sources_json)
    prepared_frames: list[tuple[str, str, int, int, bytes, bytes, bool]] = []
    source_index = job.source_index
    frame_offset = job.frame_offset
    converted_output_bytes = 0
    source_root = _scan_batch_root(job.id)

    while source_index < len(sources) and len(prepared_frames) < _MAX_SCAN_FRAMES:
        source = sources[source_index]
        source_path = source_root / f"{source_index:04d}.bin"
        if not source_path.is_file():
            raise HTTPException(status_code=410, detail="A queued scan source is no longer available.")
        contents = _stored_file_contents(source_path)
        filename = str(source["filename"])
        content_type = str(source["content_type"])
        if source["is_dicom"]:
            remaining_output_bytes = _MAX_SCAN_UPLOAD_BYTES - converted_output_bytes
            try:
                decoded_frames = dicom_to_png_frames(
                    contents,
                    max_frames=int(source["frame_count"]),
                    max_total_output_bytes=remaining_output_bytes,
                    frame_offset=frame_offset,
                    frame_limit=_MAX_SCAN_FRAMES - len(prepared_frames),
                )
            except ValueError as exc:
                if "pixel limit" in str(exc) or "output size limit" in str(exc):
                    raise HTTPException(status_code=413, detail=f"{filename}: {exc}") from exc
                raise HTTPException(status_code=415, detail=f"{filename}: {exc}") from exc

            converted_output_bytes += sum(len(frame_bytes) for frame_bytes, _, _ in decoded_frames)
            source_frame_count = int(source["frame_count"])
            source_stem = Path(filename).stem
            for frame_index, (png_bytes, width, height) in enumerate(decoded_frames, start=frame_offset + 1):
                if source_frame_count == 1:
                    prepared_frames.append(
                        (filename, content_type, width, height, contents, png_bytes, True)
                    )
                else:
                    frame_filename = f"{source_stem}_frame_{frame_index:03d}.png"
                    prepared_frames.append(
                        (frame_filename, "image/png", width, height, png_bytes, png_bytes, False)
                    )

            frame_offset += len(decoded_frames)
            if frame_offset >= source_frame_count:
                source_index += 1
                frame_offset = 0
        else:
            try:
                with Image.open(io.BytesIO(contents)) as image:
                    width, height = image.size
                    image.verify()
            except Exception as exc:
                raise HTTPException(
                    status_code=415,
                    detail=f"{filename} is not a readable JPG, PNG, or GIF image frame.",
                ) from exc
            prepared_frames.append(
                (filename, content_type, width, height, contents, contents, False)
            )
            source_index += 1
            frame_offset = 0

        break

    if not prepared_frames:
        raise HTTPException(status_code=409, detail="The scan queue has no remaining frames.")
    return prepared_frames, source_index, frame_offset


async def _run_scan_batch(job_id: str, db: Session, current_user: User) -> dict:
    with _scan_batch_lock:
        if job_id in _active_scan_batches:
            raise HTTPException(status_code=409, detail="This scan batch is already running.")
        _active_scan_batches.add(job_id)

    try:
        job = (
            db.query(ScanBatchJob)
            .filter(ScanBatchJob.id == job_id, ScanBatchJob.user_id == current_user.id)
            .first()
        )
        if not job:
            raise HTTPException(status_code=404, detail="Scan batch not found.")
        if job.status in {"completed", "finished"}:
            raise HTTPException(status_code=409, detail="This scan queue has already been completed.")

        patient = db.query(Patient).filter(Patient.id == job.patient_id).first()
        if not patient or patient.created_by_user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Patient not found.")

        job.status = "processing"
        job.error = None
        job.updated_at = datetime.utcnow()
        db.commit()
        _start_scan_progress(
            job.id,
            current_user.id,
            min(_MAX_SCAN_FRAMES, job.total_frames - job.processed_frames),
        )
        prepared_frames, next_source_index, next_frame_offset = _prepare_scan_job_batch(job)
        result = await _analyze_prepared_frames(
            prepared_frames,
            patient,
            current_user,
            db,
            scan_id=job.id,
            existing_study_id=_scan_batch_existing_study_id(job),
            scan_batch_id=job.id,
            scan_batch_number=job.batch_number + 1,
        )

        job = db.query(ScanBatchJob).filter(ScanBatchJob.id == job_id).first()
        if not job:
            raise HTTPException(status_code=500, detail="The scan queue disappeared during processing.")
        job.source_index = next_source_index
        job.frame_offset = next_frame_offset
        job.processed_frames += len(prepared_frames)
        job.batch_number += 1
        job.current_study_id = int(result["study_id"])
        job.status = "awaiting_choice" if job.processed_frames < job.total_frames else "completed"
        job.updated_at = datetime.utcnow()
        db.commit()

        if job.status == "completed":
            shutil.rmtree(_scan_batch_root(job.id), ignore_errors=True)
        _update_scan_progress(job.id, status="complete", completed_frames=len(prepared_frames))
        return get_study(job.current_study_id, db, current_user)
    except Exception as exc:
        db.rollback()
        job = (
            db.query(ScanBatchJob)
            .filter(ScanBatchJob.id == job_id, ScanBatchJob.user_id == current_user.id)
            .first()
        )
        if job:
            job.status = "failed"
            job.error = str(exc.detail) if isinstance(exc, HTTPException) else str(exc)
            job.updated_at = datetime.utcnow()
            db.commit()
        _update_scan_progress(job_id, status="failed")
        raise
    finally:
        with _scan_batch_lock:
            _active_scan_batches.discard(job_id)


@app.post("/scan-batches/start", status_code=201)
async def start_scan_batch(
    scan_job_id: Annotated[str, Form()],
    patient_id: Annotated[int, Form()],
    files: list[UploadFile] = File(...),
    source_groups: Annotated[list[str] | None, Form()] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        uuid.UUID(scan_job_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid scan queue ID.") from exc
    if not files:
        raise HTTPException(status_code=400, detail="Select at least one file to scan.")
    if len(files) > _MAX_SCAN_BATCH_SOURCES:
        raise HTTPException(
            status_code=413,
            detail=f"A scan queue can contain at most {_MAX_SCAN_BATCH_SOURCES} source files.",
        )
    source_group_values = source_groups or []
    if source_group_values and len(source_group_values) != len(files):
        raise HTTPException(status_code=400, detail="Each source file must have exactly one study group.")
    if db.query(ScanBatchJob.id).filter(ScanBatchJob.id == scan_job_id).first():
        raise HTTPException(status_code=409, detail="This scan queue already exists.")

    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient or patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Patient not found.")

    source_root = _scan_batch_root(scan_job_id)
    source_root.mkdir(parents=True, exist_ok=False)
    sources: list[dict[str, object]] = []
    total_upload_bytes = 0
    total_frames = 0
    try:
        for source_index, upload in enumerate(files):
            filename = Path(upload.filename or f"image-{source_index + 1}").name
            is_dicom = Path(filename).suffix.lower() in {".dcm", ".dicom"}
            source_limit = _MAX_LOCAL_DICOM_BYTES if is_dicom else _MAX_LOCAL_IMAGE_BYTES
            contents = await upload.read(source_limit + 1)
            if len(contents) > source_limit:
                limit_mb = source_limit // (1024 * 1024)
                raise HTTPException(
                    status_code=413,
                    detail=f"{filename} is larger than the {limit_mb} MB per-file limit.",
                )
            total_upload_bytes += len(contents)
            if total_upload_bytes > _MAX_SCAN_UPLOAD_BYTES:
                raise HTTPException(status_code=413, detail="A scan queue cannot exceed 250 MB of source files.")

            source_frame_count = 1
            width = height = 0
            if is_dicom:
                try:
                    dataset = dcmread(io.BytesIO(contents))
                    source_frame_count = int(getattr(dataset, "NumberOfFrames", 1))
                    rows = int(dataset.Rows)
                    columns = int(dataset.Columns)
                    samples = int(getattr(dataset, "SamplesPerPixel", 1))
                except (InvalidDicomError, AttributeError, TypeError, ValueError) as exc:
                    raise HTTPException(status_code=415, detail=f"{filename} is not a readable DICOM image.") from exc
                if "PixelData" not in dataset or source_frame_count < 1:
                    raise HTTPException(status_code=415, detail=f"{filename} does not contain readable DICOM pixels.")
                if rows < 1 or columns < 1 or samples < 1 or rows * columns * samples > 16_000_000:
                    raise HTTPException(status_code=413, detail=f"{filename} exceeds the supported per-frame pixel limit.")
            else:
                try:
                    with Image.open(io.BytesIO(contents)) as image:
                        image_format = (image.format or "").upper()
                        if image_format not in {"JPEG", "PNG", "GIF", "BMP", "TIFF", "WEBP"}:
                            raise HTTPException(
                                status_code=415,
                                detail=f"{filename} is not a supported image frame. Use JPG, PNG, GIF, BMP, TIFF, or WebP.",
                            )
                        width, height = image.size
                        image.verify()
                except HTTPException:
                    raise
                except Exception as exc:
                    raise HTTPException(
                        status_code=415,
                        detail=f"{filename} is not a readable supported image frame.",
                    ) from exc
                if width < 1 or height < 1 or width * height > 16_000_000:
                    raise HTTPException(status_code=413, detail=f"{filename} exceeds the supported pixel limit.")

            total_frames += source_frame_count
            source_path = source_root / f"{source_index:04d}.bin"
            secret = _storage_secret()
            source_path.write_bytes(encrypt_bytes(contents, secret) if secret else contents)
            sources.append(
                {
                    "filename": filename,
                    "content_type": upload.content_type or "application/octet-stream",
                    "is_dicom": is_dicom,
                    "frame_count": source_frame_count,
                    **({"study_group": source_group_values[source_index]} if source_group_values else {}),
                }
            )

        job = ScanBatchJob(
            id=scan_job_id,
            user_id=current_user.id,
            patient_id=patient_id,
            status="queued",
            sources_json=json.dumps(sources),
            total_frames=total_frames,
        )
        db.add(job)
        db.commit()
    except Exception:
        db.rollback()
        shutil.rmtree(source_root, ignore_errors=True)
        raise

    return await _run_scan_batch(scan_job_id, db, current_user)


@app.get("/scan-batches/{scan_job_id}")
def get_scan_batch(
    scan_job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = (
        db.query(ScanBatchJob)
        .filter(ScanBatchJob.id == scan_job_id, ScanBatchJob.user_id == current_user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=404, detail="Scan batch not found.")
    return _scan_batch_payload(job)


@app.post("/scan-batches/{scan_job_id}/next")
@app.post("/scan-batches/{scan_job_id}/resume")
async def continue_scan_batch(
    scan_job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await _run_scan_batch(scan_job_id, db, current_user)


@app.post("/scan-batches/{scan_job_id}/finish")
def finish_scan_batch(
    scan_job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    with _scan_batch_lock:
        if scan_job_id in _active_scan_batches:
            raise HTTPException(status_code=409, detail="The current batch is still processing.")
    job = (
        db.query(ScanBatchJob)
        .filter(ScanBatchJob.id == scan_job_id, ScanBatchJob.user_id == current_user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=404, detail="Scan batch not found.")
    if job.status == "completed":
        return _scan_batch_payload(job)
    job.status = "finished"
    job.error = None
    job.updated_at = datetime.utcnow()
    db.commit()
    shutil.rmtree(_scan_batch_root(job.id), ignore_errors=True)
    return _scan_batch_payload(job)


@app.post("/studies/predict", response_model=StudyOut)
async def predict_study(
    patient_id: Annotated[int, Form()],
    files: list[UploadFile] = File(...),
    study_id: Annotated[int | None, Form()] = None,
    scan_id: Annotated[str | None, Header(alias="X-Scan-Id")] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not files:
        raise HTTPException(status_code=400, detail="Select at least one image or video frame to scan")
    if len(files) > _MAX_SCAN_FRAMES:
        raise HTTPException(
            status_code=413,
            detail=f"A scan is limited to {_MAX_SCAN_FRAMES} image frames. Submit the next batch separately.",
        )
    if scan_id:
        try:
            uuid.UUID(scan_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid scan progress ID") from exc

    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")

    _start_scan_progress(scan_id, current_user.id, len(files))
    prepared_frames: list[tuple[str, str, int, int, bytes, bytes, bool]] = []
    total_upload_bytes = 0
    total_converted_output_bytes = 0
    for frame_index, f in enumerate(files, start=1):
        filename = f.filename or "image"
        _update_scan_progress(
            scan_id,
            status="validating",
            current_frame=frame_index,
            completed_frames=frame_index - 1,
            filename=filename,
        )
        if (f.content_type or "").lower().startswith("video/"):
            raise HTTPException(
                status_code=415,
                detail=f"{filename} is a video. Upload image frames only; video must be converted to frames in the browser.",
            )

        is_dicom = Path(filename).suffix.lower() in {".dcm", ".dicom"}
        if is_dicom:
            contents = await f.read(_MAX_LOCAL_DICOM_BYTES + 1)
            if len(contents) > _MAX_LOCAL_DICOM_BYTES:
                raise HTTPException(status_code=413, detail=f"{filename} is larger than the 100 MB DICOM limit")
            total_upload_bytes += len(contents)
            if total_upload_bytes > _MAX_SCAN_UPLOAD_BYTES:
                raise HTTPException(status_code=413, detail="A scan cannot exceed 250 MB of source files.")
            remaining_frame_capacity = _MAX_DIRECT_SCAN_FRAMES - len(prepared_frames)
            if remaining_frame_capacity < 1:
                raise HTTPException(
                    status_code=413,
                    detail=f"A direct scan can contain at most {_MAX_DIRECT_SCAN_FRAMES} frames.",
                )
            remaining_output_capacity = _MAX_SCAN_UPLOAD_BYTES - total_converted_output_bytes
            if remaining_output_capacity < 1:
                raise HTTPException(
                    status_code=413,
                    detail="Converted DICOM frames exceed the 250 MB scan output limit.",
                )
            try:
                dicom_frames = dicom_to_png_frames(
                    contents,
                    max_frames=remaining_frame_capacity,
                    max_total_output_bytes=remaining_output_capacity,
                )
            except ValueError as exc:
                if "maximum supported frame count" in str(exc):
                    raise HTTPException(
                        status_code=413,
                        detail=(
                            f"{filename}: a scan can contain at most "
                            f"{_MAX_DIRECT_SCAN_FRAMES} frames. Split the DICOM into smaller files."
                        ),
                    ) from exc
                if "dimensions exceed the supported pixel limit" in str(exc) or "output size limit" in str(exc):
                    raise HTTPException(status_code=413, detail=f"{filename}: {exc}") from exc
                raise HTTPException(status_code=415, detail=f"{filename}: {exc}") from exc
            total_converted_output_bytes += sum(len(png_bytes) for png_bytes, _, _ in dicom_frames)
            if len(dicom_frames) == 1:
                png_bytes, width, height = dicom_frames[0]
                prepared_frames.append(
                    (filename, f.content_type or "application/dicom", width, height, contents, png_bytes, True)
                )
            else:
                source_stem = Path(filename).stem
                for frame_number, (png_bytes, width, height) in enumerate(dicom_frames, start=1):
                    frame_filename = f"{source_stem}_frame_{frame_number:03d}.png"
                    prepared_frames.append(
                        (frame_filename, "image/png", width, height, png_bytes, png_bytes, False)
                    )
            continue

        contents = await f.read(_MAX_LOCAL_IMAGE_BYTES + 1)
        if len(contents) > _MAX_LOCAL_IMAGE_BYTES:
            raise HTTPException(status_code=413, detail=f"{filename} is larger than the 20 MB limit")
        total_upload_bytes += len(contents)
        if total_upload_bytes > _MAX_SCAN_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="A scan cannot exceed 250 MB of source files.")

        try:
            with Image.open(io.BytesIO(contents)) as image:
                image_format = (image.format or "").upper()
                if image_format not in {"JPEG", "PNG", "GIF", "BMP", "TIFF", "WEBP"}:
                    raise HTTPException(
                        status_code=415,
                        detail=f"{filename} is not a supported image frame. Use JPG, PNG, GIF, BMP, TIFF, or WebP.",
                    )
                width, height = image.size
                image.verify()
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=415,
                detail=f"{filename} is not a readable supported image frame.",
            ) from exc

        if len(prepared_frames) >= _MAX_DIRECT_SCAN_FRAMES:
            raise HTTPException(
                status_code=413,
                detail=f"A direct scan can contain at most {_MAX_DIRECT_SCAN_FRAMES} frames.",
            )
        prepared_frames.append((filename, f.content_type or "application/octet-stream", width, height, contents, contents, False))

    return await _analyze_prepared_frames(
        prepared_frames,
        patient,
        current_user,
        db,
        scan_id=scan_id,
        existing_study_id=study_id,
    )


@app.get("/studies/predict-progress/{scan_id}")
def predict_study_progress(
    scan_id: str,
    current_user: User = Depends(get_current_user),
):
    try:
        uuid.UUID(scan_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid scan progress ID") from exc

    with _scan_progress_lock:
        progress = _scan_progress.get(scan_id)
        if not progress or progress.get("user_id") != current_user.id:
            raise HTTPException(status_code=404, detail="Scan progress not found")
        return {key: value for key, value in progress.items() if key != "user_id" and key != "updated_at"}


@app.get("/study-images/{image_id}/file")
def get_study_image_file(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    img = db.query(StudyImage).filter(StudyImage.id == image_id).first()
    if not img:
        raise HTTPException(status_code=404, detail="Image not found")
    study = db.query(Study).filter(Study.id == img.study_id).first()
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first() if study else None
    if not patient:
        raise HTTPException(status_code=404, detail="Study/patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    path = _resolve_study_image_path(img)
    if path is None:
        raise HTTPException(status_code=404, detail="Image file not available")
    if img.file_path != str(path):
        img.file_path = str(path)
        db.commit()
    content = path.read_bytes()
    if content.startswith(b"DAITENC1"):
        content = decrypt_bytes(content, _storage_secret())
    safe_download_name = _safe_filename(img.filename)
    return Response(
        content=content,
        media_type=img.content_type,
        headers={"Content-Disposition": f'inline; filename="{safe_download_name}"'},
    )


def _ffmpeg_executable() -> str | None:
    try:
        bundled_executable = imageio_ffmpeg.get_ffmpeg_exe()
    except (OSError, RuntimeError):
        bundled_executable = None
    if bundled_executable and Path(bundled_executable).is_file():
        return bundled_executable
    return shutil.which("ffmpeg")


@app.get("/studies/{study_id}/video.mp4")
def study_video_mp4(
    study_id: int,
    fps: int = Query(default=20, ge=1, le=60),
    start_frame: int = Query(default=1, ge=1),
    end_frame: int | None = Query(default=None, ge=1),
    frames: str | None = Query(default=None, max_length=4000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ffmpeg_path = _ffmpeg_executable()
    if not ffmpeg_path:
        raise HTTPException(status_code=503, detail="Bundled video encoder is unavailable")

    study = db.query(Study).filter(Study.id == study_id).first()
    if not study:
        raise HTTPException(status_code=404, detail="Study not found")
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")

    images = (
        db.query(StudyImage)
        .filter(StudyImage.study_id == study.id)
        .order_by(StudyImage.id.asc())
        .all()
    )
    if not images:
        raise HTTPException(status_code=409, detail="Analyze at least one image before creating a study video")

    if frames is not None:
        try:
            selected_frame_numbers = [int(value.strip()) for value in frames.split(",")]
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Choose valid study frame numbers") from exc
        if (
            not selected_frame_numbers
            or len(selected_frame_numbers) != len(set(selected_frame_numbers))
            or any(number < 1 or number > len(images) for number in selected_frame_numbers)
        ):
            raise HTTPException(status_code=422, detail="Choose valid, unique frame numbers within this study")
        selected_frame_numbers.sort()
        selected_images = [images[number - 1] for number in selected_frame_numbers]
    else:
        last_frame = len(images) if end_frame is None else end_frame
        if start_frame > len(images) or last_frame > len(images) or start_frame > last_frame:
            raise HTTPException(status_code=422, detail="Choose a valid frame range within this study")
        selected_frame_numbers = list(range(start_frame, last_frame + 1))
        selected_images = images[start_frame - 1:last_frame]

    def load_frame(image: StudyImage, frame_number: int) -> Image.Image:
        path = _resolve_study_image_path(image)
        if path is None:
            raise HTTPException(status_code=404, detail=f"Frame #{frame_number} is not available")
        content = path.read_bytes()
        if content.startswith(b"DAITENC1"):
            content = decrypt_bytes(content, _storage_secret())
        try:
            with Image.open(io.BytesIO(content)) as source:
                source.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                return source.convert("RGB")
        except (OSError, ValueError) as exc:
            raise HTTPException(status_code=422, detail=f"Frame #{frame_number} could not be decoded") from exc

    dimensions: list[tuple[int, int]] = []
    for frame_number, image in zip(selected_frame_numbers, selected_images):
        frame = load_frame(image, frame_number)
        dimensions.append(frame.size)
        frame.close()

    width = max(size[0] for size in dimensions)
    height = max(size[1] for size in dimensions)
    video_width = width + width % 2
    video_height = height + height % 2

    with tempfile.TemporaryDirectory(prefix="dait-study-video-") as temp_dir:
        temp_path = Path(temp_dir)
        for index, (frame_number, image) in enumerate(zip(selected_frame_numbers, selected_images), start=1):
            frame = load_frame(image, frame_number)
            canvas = Image.new("RGB", (video_width, video_height), (8, 11, 16))
            canvas.paste(frame, ((video_width - frame.width) // 2, (video_height - frame.height) // 2))
            canvas.save(temp_path / f"frame_{index:06d}.jpg", format="JPEG", quality=88)
            frame.close()
            canvas.close()

        output_path = temp_path / "study.mp4"
        command = [
            ffmpeg_path,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-framerate",
            str(fps),
            "-start_number",
            "1",
            "-i",
            str(temp_path / "frame_%06d.jpg"),
            "-frames:v",
            str(len(selected_images)),
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-crf",
            "28",
            "-pix_fmt",
            "yuv420p",
            "-threads",
            "1",
            "-movflags",
            "+faststart",
            str(output_path),
        ]
        try:
            subprocess.run(command, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=503, detail="Bundled video encoder could not be started") from exc
        except subprocess.TimeoutExpired as exc:
            raise HTTPException(status_code=504, detail="Study video encoding timed out") from exc
        except subprocess.CalledProcessError as exc:
            raise HTTPException(status_code=500, detail="Could not encode the study video") from exc
        if not output_path.is_file() or output_path.stat().st_size == 0:
            raise HTTPException(status_code=500, detail="FFmpeg produced an empty study video")
        video_bytes = output_path.read_bytes()

    return Response(
        content=video_bytes,
        media_type="video/mp4",
        headers={"Content-Disposition": f'inline; filename="dait-study-{study.study_number}.mp4"'},
    )


@app.get("/studies/{study_id}/dicom.zip")
def download_study_dicom(
    study_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    study = db.query(Study).filter(Study.id == study_id).first()
    if not study:
        raise HTTPException(status_code=404, detail="Study not found")
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    if not (study.feedback_text or "").strip():
        raise HTTPException(
            status_code=409,
            detail="Add a prescription before exporting DICOM.",
        )

    images = db.query(StudyImage).filter(StudyImage.study_id == study.id).order_by(StudyImage.id.asc()).all()
    if not images:
        raise HTTPException(status_code=404, detail="No analyzed images are available for this study")

    archive_file = tempfile.TemporaryFile(mode="w+b")
    try:
        with zipfile.ZipFile(archive_file, "w", compression=zipfile.ZIP_STORED) as archive:
            dicom_bytes = _create_study_multiframe_dicom(patient, study, images)
            archive_name = f"Study_{study.study_number:03d}_multiframe.dcm"
            archive.writestr(archive_name, dicom_bytes)
        db.commit()
        archive_file.seek(0)
    except Exception:
        archive_file.close()
        raise

    def stream_archive():
        try:
            while chunk := archive_file.read(1024 * 1024):
                yield chunk
        finally:
            archive_file.close()

    return StreamingResponse(
        stream_archive(),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="dait-study-{study.study_number}-dicom.zip"'},
    )


@app.post("/feedback")
def set_feedback(
    payload: FeedbackIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    img = db.query(StudyImage).filter(StudyImage.id == payload.image_id).first()
    if not img:
        raise HTTPException(status_code=404, detail="Image not found")
    study = db.query(Study).filter(Study.id == img.study_id).first()
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first() if study else None
    if not patient:
        raise HTTPException(status_code=404, detail="Study/patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    img.feedback = int(payload.feedback)
    img.feedback_at = datetime.utcnow()
    db.commit()
    return {
        "ok": True,
        "feedback": img.feedback,
        "model_updated": False,
    }


@app.put("/study-images/{image_id}/clinical-feedback")
def save_clinical_image_feedback(
    image_id: int,
    payload: ClinicalImageFeedbackIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != Role.radiologist:
        raise HTTPException(status_code=403, detail="Only radiologists can save image findings")
    image = db.query(StudyImage).filter(StudyImage.id == image_id).first()
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")
    study = db.query(Study).filter(Study.id == image.study_id).first()
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first() if study else None
    if not patient:
        raise HTTPException(status_code=404, detail="Study/patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")

    image.clinical_label = payload.clinical_label
    image.clinical_feedback_at = datetime.utcnow()
    image.clinical_feedback_by_user_id = current_user.id
    db.commit()
    return {
        "ok": True,
        "clinical_label": image.clinical_label,
        "clinical_feedback_at": image.clinical_feedback_at,
        "model_updated": False,
    }


@app.put("/studies/{study_id}/feedback")
def save_study_feedback(
    study_id: int,
    payload: StudyFeedbackIn,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    study = db.query(Study).filter(Study.id == study_id).first()
    if not study:
        raise HTTPException(status_code=404, detail="Study not found")
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    if not db.query(StudyImage.id).filter(StudyImage.study_id == study.id).first():
        raise HTTPException(status_code=409, detail="Analyze at least one image before saving study feedback")
    if payload.feedback_label is None:
        raise HTTPException(status_code=422, detail="Select Thrombus or Non-thrombus before saving the study review")
    if not payload.feedback_text.strip():
        raise HTTPException(status_code=422, detail="Prescription is required")
    if len(payload.feedback_text.split()) > MAX_STUDY_PRESCRIPTION_WORDS:
        raise HTTPException(
            status_code=422,
            detail=f"Prescription must be {MAX_STUDY_PRESCRIPTION_WORDS} words or fewer",
        )

    feedback_label_changed = study.feedback_label != payload.feedback_label
    screening_was_complete = study.screening_complete
    if payload.study_complete:
        study.screening_complete = True
    study.feedback_label = payload.feedback_label
    study.feedback_text = payload.feedback_text.strip()
    study.feedback_at = datetime.utcnow()
    study.feedback_by_user_id = current_user.id
    db.commit()
    training_job = None
    if current_user.role == Role.radiologist:
        should_queue_training = (
            study.feedback_label is not None
            and payload.study_complete
            and (feedback_label_changed or not screening_was_complete)
        )
        if should_queue_training:
            training_job = ModelTrainingJob(
                id=str(uuid.uuid4()),
                user_id=current_user.id,
                study_id=study.id,
                status="queued",
                detail="Study feedback saved. Candidate training is queued.",
            )
            db.add(training_job)
            db.commit()
            background_tasks.add_task(run_feedback_training, training_job.id, current_user.id)
        if training_job is None:
            training_job = (
                db.query(ModelTrainingJob)
                .filter(
                    ModelTrainingJob.user_id == current_user.id,
                    ModelTrainingJob.study_id == study.id,
                )
                .order_by(ModelTrainingJob.created_at.desc())
                .first()
            )
    return {
        "ok": True,
        "feedback_label": study.feedback_label,
        "feedback_text": study.feedback_text,
        "feedback_at": study.feedback_at,
        "screening_complete": study.screening_complete,
        "model_updated": False,
        "training_job_id": training_job.id if training_job else None,
    }


@app.get("/model-training/jobs/{job_id}")
def get_model_training_job(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = (
        db.query(ModelTrainingJob)
        .filter(ModelTrainingJob.id == job_id, ModelTrainingJob.user_id == current_user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=404, detail="Training job not found")
    detail = job.detail
    if job.status == "waiting_for_data":
        reviewed_counts = (
            db.query(Study.feedback_label, func.count(Study.id))
            .join(Patient, Patient.id == Study.patient_id)
            .join(User, User.id == Study.feedback_by_user_id)
            .filter(
                Patient.created_by_user_id == current_user.id,
                Study.feedback_by_user_id == current_user.id,
                Study.feedback_label.isnot(None),
                Study.screening_complete.is_(True),
                User.role == Role.radiologist,
            )
            .group_by(Study.feedback_label)
            .all()
        )
        studies_by_class = {int(label): int(count) for label, count in reviewed_counts}
        detail = (
            "Waiting for reviewed studies: "
            f"{studies_by_class.get(1, 0)}/3 Thrombus and "
            f"{studies_by_class.get(0, 0)}/3 No thrombus. "
            "Feedback is saved; the active model has not changed."
        )
    return {
        "job_id": job.id,
        "status": job.status,
        "detail": detail,
        "validation": json.loads(job.validation_json) if job.validation_json else None,
        "candidate_available": job.status == "candidate_ready",
        "model_updated": False,
    }


@app.post("/model-training/jobs/{job_id}/activate")
def activate_model_training_job(
    job_id: str,
    payload: CandidateModelActivationIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != Role.radiologist:
        raise HTTPException(status_code=403, detail="Only radiologists can activate a candidate model")
    if not payload.clinical_validation_confirmed:
        raise HTTPException(
            status_code=422,
            detail="Separate clinical validation must be confirmed before activating a candidate model",
        )
    job = (
        db.query(ModelTrainingJob)
        .filter(ModelTrainingJob.id == job_id, ModelTrainingJob.user_id == current_user.id)
        .first()
    )
    if not job or job.status != "candidate_ready" or not job.candidate_path:
        raise HTTPException(status_code=409, detail="No model update is ready to activate")

    candidate_path = Path(job.candidate_path).resolve()
    candidate_root = (
        _storage_root() / "models" / f"user-{current_user.id}" / "candidates" / job.id
    ).resolve()
    if candidate_path.parent != candidate_root or not candidate_path.is_file():
        raise HTTPException(status_code=404, detail="Candidate model file is unavailable")

    active_path = _user_model_path(current_user.id)
    active_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = active_path.with_name(f".{active_path.name}.{uuid.uuid4().hex}.tmp")
    try:
        shutil.copy2(candidate_path, temporary_path)
        os.replace(temporary_path, active_path)
    finally:
        temporary_path.unlink(missing_ok=True)
    discard_model(str(active_path))
    job.status = "activated"
    job.detail = "Updated model activated for future scans on this account. Existing results were not changed."
    job.clinical_validation_confirmed = True
    job.activated_by_user_id = current_user.id
    job.activated_at = datetime.utcnow()
    job.updated_at = datetime.utcnow()
    db.commit()
    return {
        "ok": True,
        "status": job.status,
        "detail": job.detail,
        "model_updated": True,
    }


@app.get("/metrics", response_model=MetricsOut)
def metrics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = (
        db.query(StudyImage)
        .join(Study, Study.id == StudyImage.study_id)
        .join(Patient, Patient.id == Study.patient_id)
        .filter(Patient.created_by_user_id == current_user.id)
    )
    total = q.count()
    thrombus = q.filter(StudyImage.prediction_label == "thrombus").count()
    non_thrombus = q.filter(StudyImage.prediction_label == "non-thrombus").count()
    thumb_up = q.filter(StudyImage.feedback == 1).count()
    thumb_down = q.filter(StudyImage.feedback == 0).count()
    study_feedback = (
        db.query(Study)
        .join(Patient, Patient.id == Study.patient_id)
        .filter(Patient.created_by_user_id == current_user.id)
    )
    study_thrombus = study_feedback.filter(Study.feedback_label == 1).count()
    study_non_thrombus = study_feedback.filter(Study.feedback_label == 0).count()
    ai_study_counts = db.execute(
        text("""
            SELECT
                COALESCE(SUM(CASE WHEN has_thrombus = 1 THEN 1 ELSE 0 END), 0) AS thrombus,
                COALESCE(SUM(CASE WHEN frame_count > 0 AND has_thrombus = 0 THEN 1 ELSE 0 END), 0) AS non_thrombus
            FROM (
                SELECT
                    studies.id,
                    COUNT(study_images.id) AS frame_count,
                    MAX(CASE WHEN study_images.prediction_label = 'thrombus' THEN 1 ELSE 0 END) AS has_thrombus
                FROM studies
                JOIN patients ON patients.id = studies.patient_id
                LEFT JOIN study_images ON study_images.study_id = studies.id
                WHERE patients.created_by_user_id = :user_id
                GROUP BY studies.id
            ) AS per_study
            """
        ),
        {"user_id": current_user.id},
    ).mappings().one()
    precision = None
    if (thumb_up + thumb_down) > 0:
        precision = thumb_up / float(thumb_up + thumb_down)
    return {
        "total_predictions": total,
        "thrombus": thrombus,
        "non_thrombus": non_thrombus,
        "thumb_up": thumb_up,
        "thumb_down": thumb_down,
        "ai_study_thrombus": int(ai_study_counts["thrombus"] or 0),
        "ai_study_non_thrombus": int(ai_study_counts["non_thrombus"] or 0),
        "study_thrombus": study_thrombus,
        "study_non_thrombus": study_non_thrombus,
        "precision_from_feedback": precision,
    }


@app.get("/analytics", response_model=AnalyticsOut)
def analytics(
    patient_id: int | None = None,
    year: int | None = None,
    month: str | None = None,
    day: date | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    m = metrics(db, current_user)
    patient_filter = ""
    date_filter = ""
    params = {"user_id": current_user.id}
    if patient_id is not None:
        patient = db.query(Patient).filter(Patient.id == patient_id).first()
        if not patient or patient.created_by_user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Patient not found")
        patient_filter = " AND patients.id = :patient_id"
        params["patient_id"] = patient_id
    if day is not None:
        date_filter = " AND date(studies.created_at) = :day_value"
        params["day_value"] = day.isoformat()
    elif month:
        month_value = month.strip()
        if len(month_value) != 7 or month_value[4] != "-":
            raise HTTPException(status_code=422, detail="Month must use YYYY-MM format")
        date_filter = " AND substr(studies.created_at, 1, 7) = :month_value"
        params["month_value"] = month_value
    elif year is not None:
        date_filter = " AND substr(studies.created_at, 1, 4) = :year_value"
        params["year_value"] = str(year)
    rows = db.execute(
        text(f"""
            SELECT
                date(studies.created_at) AS day,
                count(study_images.id) AS total,
                sum(CASE WHEN study_images.prediction_label='thrombus' THEN 1 ELSE 0 END) AS thrombus,
                sum(CASE WHEN study_images.prediction_label='non-thrombus' THEN 1 ELSE 0 END) AS non_thrombus,
                sum(CASE WHEN study_images.feedback=1 THEN 1 ELSE 0 END) AS thumb_up,
                sum(CASE WHEN study_images.feedback=0 THEN 1 ELSE 0 END) AS thumb_down
            FROM study_images
            JOIN studies ON studies.id = study_images.study_id
            JOIN patients ON patients.id = studies.patient_id
            WHERE patients.created_by_user_id = :user_id
            {patient_filter}
            {date_filter}
            GROUP BY date(studies.created_at)
            ORDER BY date(studies.created_at)
            """
        ),
        params,
    ).mappings().all()
    study_feedback_by_day = db.execute(
        text(f"""
            SELECT
                date(studies.created_at) AS day,
                sum(CASE WHEN studies.feedback_label=1 THEN 1 ELSE 0 END) AS study_thrombus,
                sum(CASE WHEN studies.feedback_label=0 THEN 1 ELSE 0 END) AS study_non_thrombus
            FROM studies
            JOIN patients ON patients.id = studies.patient_id
            WHERE patients.created_by_user_id = :user_id
            {patient_filter}
            {date_filter}
            GROUP BY date(studies.created_at)
            """
        ),
        params,
    ).mappings().all()
    study_feedback_counts = {
        str(row["day"]): {
            "study_thrombus": int(row["study_thrombus"] or 0),
            "study_non_thrombus": int(row["study_non_thrombus"] or 0),
        }
        for row in study_feedback_by_day
    }
    ai_study_by_day_rows = db.execute(
        text(f"""
            SELECT
                day,
                SUM(CASE WHEN has_thrombus = 1 THEN 1 ELSE 0 END) AS ai_study_thrombus,
                SUM(CASE WHEN frame_count > 0 AND has_thrombus = 0 THEN 1 ELSE 0 END) AS ai_study_non_thrombus
            FROM (
                SELECT
                    date(studies.created_at) AS day,
                    studies.id,
                    COUNT(study_images.id) AS frame_count,
                    MAX(CASE WHEN study_images.prediction_label = 'thrombus' THEN 1 ELSE 0 END) AS has_thrombus
                FROM studies
                JOIN patients ON patients.id = studies.patient_id
                LEFT JOIN study_images ON study_images.study_id = studies.id
                WHERE patients.created_by_user_id = :user_id
                {patient_filter}
                {date_filter}
                GROUP BY studies.id, date(studies.created_at)
            ) AS per_study
            GROUP BY day
            """
        ),
        params,
    ).mappings().all()
    ai_study_counts_by_day = {
        str(row["day"]): {
            "ai_study_thrombus": int(row["ai_study_thrombus"] or 0),
            "ai_study_non_thrombus": int(row["ai_study_non_thrombus"] or 0),
        }
        for row in ai_study_by_day_rows
    }
    prescription_rows = db.execute(
        text(f"""
            SELECT
                date(studies.created_at) AS day,
                studies.feedback_label,
                studies.feedback_text
            FROM studies
            JOIN patients ON patients.id = studies.patient_id
            WHERE patients.created_by_user_id = :user_id
                AND studies.feedback_text IS NOT NULL
                AND trim(studies.feedback_text) != ''
                {patient_filter}
                {date_filter}
            ORDER BY studies.created_at, studies.study_number
            """
        ),
        params,
    ).mappings().all()
    prescription_remarks_by_day: dict[str, list[str]] = {}
    for row in prescription_rows:
        day = str(row["day"])
        result = "Thrombus" if row["feedback_label"] == 1 else "Non-thrombus"
        prescription_remarks_by_day.setdefault(day, []).append(
            f"{result}: {str(row['feedback_text']).strip()}"
        )
    rows_by_day = {str(row["day"]): row for row in rows}
    timeline_days = sorted(
        set(rows_by_day)
        | set(ai_study_counts_by_day)
        | set(study_feedback_counts)
        | set(prescription_remarks_by_day)
    )
    timeline = []
    for day in timeline_days:
        row = rows_by_day.get(day)
        thumb_up = int(row["thumb_up"] or 0) if row else 0
        thumb_down = int(row["thumb_down"] or 0) if row else 0
        timeline.append({
            "day": day,
            "total": int(row["total"] or 0) if row else 0,
            "thrombus": int(row["thrombus"] or 0) if row else 0,
            "non_thrombus": int(row["non_thrombus"] or 0) if row else 0,
            "thumb_up": thumb_up,
            "thumb_down": thumb_down,
            "ai_study_thrombus": ai_study_counts_by_day.get(day, {}).get("ai_study_thrombus", 0),
            "ai_study_non_thrombus": ai_study_counts_by_day.get(day, {}).get("ai_study_non_thrombus", 0),
            "study_thrombus": study_feedback_counts.get(day, {}).get("study_thrombus", 0),
            "study_non_thrombus": study_feedback_counts.get(day, {}).get("study_non_thrombus", 0),
            "prescription_remarks": prescription_remarks_by_day.get(day, []),
            "precision": (thumb_up / float(thumb_up + thumb_down))
            if thumb_up + thumb_down > 0
            else None,
        })
    gender_join = "JOIN studies ON studies.patient_id = patients.id" if date_filter else ""
    gender_rows = db.execute(
        text(f"""
            SELECT patients.sex, COUNT(DISTINCT patients.id) AS patient_count
            FROM patients
            {gender_join}
            WHERE patients.created_by_user_id = :user_id
            {patient_filter}
            {date_filter}
            GROUP BY patients.sex
            """
        ),
        params,
    ).mappings().all()
    gender_distribution = {"male_patients": 0, "female_patients": 0}
    for row in gender_rows:
        if row["sex"] == "M":
            gender_distribution["male_patients"] = int(row["patient_count"])
        elif row["sex"] == "F":
            gender_distribution["female_patients"] = int(row["patient_count"])
    gender_study_rows = db.execute(
        text(f"""
            SELECT
                patients.sex,
                SUM(CASE WHEN per_study.has_thrombus = 1 THEN 1 ELSE 0 END) AS thrombus_studies,
                SUM(CASE WHEN per_study.frame_count > 0 AND per_study.has_thrombus = 0 THEN 1 ELSE 0 END) AS non_thrombus_studies
            FROM (
                SELECT
                    studies.id,
                    studies.patient_id,
                    COUNT(study_images.id) AS frame_count,
                    MAX(CASE WHEN study_images.prediction_label = 'thrombus' THEN 1 ELSE 0 END) AS has_thrombus
                FROM studies
                JOIN patients ON patients.id = studies.patient_id
                LEFT JOIN study_images ON study_images.study_id = studies.id
                WHERE patients.created_by_user_id = :user_id
                {patient_filter}
                {date_filter}
                GROUP BY studies.id, studies.patient_id
            ) AS per_study
            JOIN patients ON patients.id = per_study.patient_id
            GROUP BY patients.sex
            """
        ),
        params,
    ).mappings().all()
    gender_study_distribution = {
        "male_thrombus": 0,
        "male_non_thrombus": 0,
        "female_thrombus": 0,
        "female_non_thrombus": 0,
        "other_thrombus": 0,
        "other_non_thrombus": 0,
    }
    for row in gender_study_rows:
        sex_prefix = "male" if row["sex"] == "M" else "female" if row["sex"] == "F" else "other"
        gender_study_distribution[f"{sex_prefix}_thrombus"] = int(row["thrombus_studies"] or 0)
        gender_study_distribution[f"{sex_prefix}_non_thrombus"] = int(row["non_thrombus_studies"] or 0)
    return {
        "metrics": m,
        "timeline": timeline,
        "gender_distribution": gender_distribution,
        "gender_study_distribution": gender_study_distribution,
    }


@app.get("/patients/history", response_model=list[PatientHistoryRow])
def patient_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    patients = (
        db.query(Patient)
        .filter(Patient.created_by_user_id == current_user.id)
        .order_by(Patient.visit_date.desc())
        .all()
    )
    out = []
    for p in patients:
        studies = db.query(Study).filter(Study.patient_id == p.id).order_by(Study.created_at.asc()).all()
        study_ids = [s.id for s in studies]
        pred_count = 0
        if study_ids:
            pred_count = db.query(StudyImage).filter(StudyImage.study_id.in_(study_ids)).count()
        last_study_at = studies[-1].created_at if studies else None
        last_study_id = studies[-1].id if studies else None
        last_study_number = studies[-1].study_number if studies else None
        out.append(
            {
                "patient_id": p.id,
                "patient_number": p.patient_number,
                "dait_patient_id": _export_patient_id(p),
                "full_name": p.full_name,
                "age": p.age,
                "sex": p.sex,
                "height_cm": p.height_cm,
                "weight_kg": p.weight_kg,
                "notes": p.notes,
                "dvt_year": p.dvt_year,
                "visit_date": p.visit_date,
                "studies": len(studies),
                "predictions": pred_count,
                "last_study_at": last_study_at,
                "last_study_id": last_study_id,
                "last_study_number": last_study_number,
            }
        )
    return out


@app.delete("/patients/{patient_id}")
def delete_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")

    _delete_patient_scan_batches(db, [patient.id])
    studies = db.query(Study).filter(Study.patient_id == patient.id).all()
    study_ids = [study.id for study in studies]
    if study_ids:
        db.query(ModelTrainingJob).filter(
            ModelTrainingJob.user_id == current_user.id,
            ModelTrainingJob.study_id.in_(study_ids),
        ).delete(synchronize_session=False)
    # remove stored files first
    root = _storage_root()
    for s in studies:
        study_dir = root / "studies" / str(s.id)
        if study_dir.exists():
            shutil.rmtree(study_dir, ignore_errors=True)

    db.delete(patient)  # cascades delete studies/images via ORM relationship
    db.flush()
    _reset_account_sequences_if_empty(db, current_user.id)
    _reset_clinical_id_sequences_if_empty(db)
    db.commit()
    _remove_user_model(current_user.id)
    return {"ok": True}


@app.post("/patients/delete-selected")
def delete_selected_patients(
    patient_ids: list[int] = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not patient_ids:
        raise HTTPException(status_code=400, detail="Select at least one patient record")
    patients = db.query(Patient).filter(Patient.id.in_(patient_ids)).all()
    if len(patients) != len(set(patient_ids)):
        raise HTTPException(status_code=404, detail="One or more patient records were not found")
    if any(patient.created_by_user_id != current_user.id for patient in patients):
        raise HTTPException(status_code=403, detail="Not allowed")

    _delete_patient_scan_batches(db, [patient.id for patient in patients])
    root = _storage_root()
    study_ids: list[int] = []
    for patient in patients:
        studies = db.query(Study).filter(Study.patient_id == patient.id).all()
        study_ids.extend(study.id for study in studies)
        for study in studies:
            study_dir = root / "studies" / str(study.id)
            if study_dir.exists():
                shutil.rmtree(study_dir, ignore_errors=True)
        db.delete(patient)
    if study_ids:
        db.query(ModelTrainingJob).filter(
            ModelTrainingJob.user_id == current_user.id,
            ModelTrainingJob.study_id.in_(study_ids),
        ).delete(synchronize_session=False)
    db.flush()
    _reset_account_sequences_if_empty(db, current_user.id)
    _reset_clinical_id_sequences_if_empty(db)
    db.commit()
    _remove_user_model(current_user.id)
    return {"ok": True, "deleted": len(patients)}


@app.get("/studies/{study_id}/report.pdf")
def study_report_pdf(
    study_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    study = db.query(Study).filter(Study.id == study_id).first()
    if not study:
        raise HTTPException(status_code=404, detail="Study not found")
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    if study.feedback_label is None or not (study.feedback_text or "").strip():
        raise HTTPException(
            status_code=409,
            detail="Complete the doctor-reviewed study result and prescription before downloading the report.",
        )

    images = (
        db.query(StudyImage)
        .filter(StudyImage.study_id == study.id)
        .order_by(StudyImage.id.asc())
        .all()
    )
    patient_lines = _patient_report_lines(patient)
    screening_result = _study_screening_impression(images)
    report_filename = f"dait-patient-{patient.id}-study-{study.id}-screening-report.pdf"
    user_feedback = [
        f"Doctor's final result: {'Thrombus' if study.feedback_label == 1 else 'No thrombus'}",
        f"Doctor's prescription: {study.feedback_text.strip()}",
    ]
    if study.feedback_at is not None:
        user_feedback.append(f"Doctor review recorded: {_local_datetime(study.feedback_at)}")
    report_generated_at = _local_datetime(datetime.now(timezone.utc))
    summary_lines = [
        f"Patient record: {patient.patient_number} | Study record: {study.study_number}",
        f"Scan time (local): {_local_datetime(study.created_at)}",
        f"Report generated (local): {report_generated_at}",
        f"Images analyzed: {len(images)}",
    ]
    pdf_bytes = build_study_report_pdf(
        patient_lines=patient_lines,
        notes=patient.notes,
        summary_lines=summary_lines,
        screening_result=screening_result,
        user_feedback=user_feedback,
        reported_by=current_user.full_name,
        reporter_role=current_user.role.value,
        report_date=report_generated_at,
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{report_filename}"'},
    )


def _patient_export_records(
    requested_ids: list[int],
    current_user: User,
    db: Session,
) -> tuple[list[Patient], list[Study]]:
    patient_ids = list(dict.fromkeys(requested_ids))
    if not patient_ids:
        raise HTTPException(status_code=400, detail="Select at least one patient")

    patients = (
        db.query(Patient)
        .filter(
            Patient.id.in_(patient_ids),
            Patient.created_by_user_id == current_user.id,
        )
        .order_by(Patient.visit_date.desc())
        .all()
    )
    if not patients or len(patients) != len(patient_ids):
        raise HTTPException(status_code=404, detail="No accessible patients selected")

    studies = (
        db.query(Study)
        .filter(Study.patient_id.in_([patient.id for patient in patients]))
        .order_by(Study.patient_id, Study.created_at, Study.id)
        .all()
    )
    patient_by_id = {patient.id: patient for patient in patients}
    missing_feedback: list[tuple[Study, list[str]]] = []
    for study in studies:
        missing: list[str] = []
        if study.feedback_label is None:
            missing.append("study result")
        if not study.feedback_text or not study.feedback_text.strip():
            missing.append("prescription")
        if missing:
            missing_feedback.append((study, missing))

    if missing_feedback:
        missing_studies = []
        for study, missing in missing_feedback:
            patient = patient_by_id[study.patient_id]
            missing_studies.append(
                f"Patient #{patient.patient_number} ({patient.full_name}), "
                f"Study #{study.study_number}: missing {', '.join(missing)}"
            )
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Complete the doctor-reviewed result and prescription for every study before exporting.",
                "missing_studies": missing_studies,
                "study_id": missing_feedback[0][0].id,
            },
        )

    return patients, studies


def _export_patient_id(patient: Patient) -> str:
    return f"DAIT-{patient.created_by_user_id}-{patient.patient_number}"


def _export_patient_folder(patient: Patient) -> str:
    return (
        f"Patient_{_safe_filename(_export_patient_id(patient))}_"
        f"{_safe_filename(patient.full_name)}"
    )


def _images_by_study(
    studies: list[Study],
    db: Session,
) -> dict[int, list[StudyImage]]:
    study_ids = [study.id for study in studies]
    images = (
        db.query(StudyImage)
        .filter(StudyImage.study_id.in_(study_ids))
        .order_by(StudyImage.study_id, StudyImage.id)
        .all()
        if study_ids
        else []
    )
    grouped: dict[int, list[StudyImage]] = {}
    for image in images:
        grouped.setdefault(image.study_id, []).append(image)
    return grouped


def _build_patient_export_workbook(
    patients: list[Patient],
    studies: list[Study],
    images_by_study: dict[int, list[StudyImage]],
    archive_paths: dict[tuple[int, int], str] | None = None,
) -> bytes:
    archive_paths = archive_paths or {}
    workbook = Workbook()
    header_fill = PatternFill("solid", fgColor="123C68")
    header_font = Font(color="FFFFFF", bold=True)
    cell_alignment = Alignment(vertical="top", wrap_text=True)

    def add_sheet(
        title: str,
        headers: list[str],
        rows: list[list[object]],
    ) -> None:
        sheet = workbook.create_sheet(title)
        sheet.sheet_view.showGridLines = False
        sheet.append(headers)
        for cell in sheet[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = cell_alignment
        for row in rows:
            row_index = sheet.max_row + 1
            for column, value in enumerate(row, start=1):
                cell = sheet.cell(row=row_index, column=column)
                cell.value = value
                if isinstance(value, str):
                    cell.data_type = "s"
                cell.alignment = cell_alignment
        sheet.freeze_panes = "A2"
        sheet.auto_filter.ref = sheet.dimensions
        for column in range(1, len(headers) + 1):
            values = (
                len(str(sheet.cell(row=row, column=column).value or ""))
                for row in range(1, sheet.max_row + 1)
            )
            sheet.column_dimensions[get_column_letter(column)].width = min(max(max(values, default=10) + 2, 12), 48)

    sex_labels = {"M": "Male", "F": "Female", "O": "Other"}
    patients_by_id = {patient.id: patient for patient in patients}
    patients_rows = [
        [
            _export_patient_id(patient),
            patient.patient_number,
            patient.full_name,
            patient.age,
            sex_labels.get(patient.sex or "", "Not recorded"),
            patient.height_cm,
            patient.weight_kg,
            _local_datetime(patient.visit_date),
            patient.dvt_year,
        ]
        for patient in patients
    ]
    add_sheet(
        "Patients",
        [
            "Patient ID", "Patient number", "Name", "Age", "Gender", "Height (cm)",
            "Weight (kg)", "Visit time", "Previous DVT year",
        ],
        patients_rows,
    )

    studies_rows = []
    frames_rows = []
    for study in studies:
        patient = patients_by_id[study.patient_id]
        result = (
            "Thrombus" if study.feedback_label == 1
            else "No thrombus" if study.feedback_label == 0
            else "Not provided"
        )
        frames = images_by_study.get(study.id, [])
        screening_impression = _study_screening_impression(frames)
        studies_rows.append(
            [
                _export_patient_id(patient),
                patient.full_name,
                study.study_number,
                _local_datetime(study.created_at),
                result,
                screening_impression,
                study.feedback_text.strip(),
                len(frames),
            ]
        )
        for frame_number, image in enumerate(frames, start=1):
            clinical_label = (
                "Thrombus" if image.clinical_label == 1
                else "Non-Thrombus" if image.clinical_label == 0
                else "Not reviewed"
            )
            image_feedback = (
                "Thumbs up" if image.feedback == 1
                else "Thumbs down" if image.feedback == 0
                else "Not rated"
            )
            thumb_label = (
                "Thrombus" if image.feedback == 1
                else "Non-thrombus" if image.feedback == 0
                else "Not rated"
            )
            frames_rows.append(
                [
                    _export_patient_id(patient),
                    patient.full_name,
                    study.study_number,
                    frame_number,
                    image.filename,
                    result,
                    screening_impression,
                    study.feedback_text.strip(),
                    image.prediction_label,
                    image.prediction_score,
                    clinical_label,
                    image_feedback,
                    thumb_label,
                    archive_paths.get((study.id, image.id), ""),
                ]
            )

    add_sheet(
        "Studies",
        [
            "Patient ID", "Patient name", "Study number", "Study time", "Doctor's final result",
            "AI screening impression", "Doctor's prescription", "Images analyzed",
        ],
        studies_rows,
    )
    add_sheet(
        "Frames",
        [
            "Patient ID", "Patient name", "Study number", "Frame number", "Source filename",
            "Doctor's final result", "AI screening impression", "Doctor's prescription", "AI label", "AI score",
            "Radiologist frame result", "Thumb feedback", "Thumb-based label", "DICOM archive path",
        ],
        frames_rows,
    )
    workbook.remove(workbook["Sheet"])
    output = io.BytesIO()
    workbook.save(output)
    return output.getvalue()


def _dicom_with_review_metadata(
    dicom_bytes: bytes,
    patient: Patient,
    study: Study,
    image: StudyImage,
) -> bytes:
    try:
        dataset = dcmread(io.BytesIO(dicom_bytes))
    except InvalidDicomError as exc:
        raise HTTPException(status_code=422, detail="An analyzed frame is not a readable DICOM file.") from exc

    result = (
        "Thrombus" if study.feedback_label == 1
        else "Non-Thrombus" if study.feedback_label == 0
        else "Not provided"
    )
    prescription = study.feedback_text.strip() if study.feedback_text and study.feedback_text.strip() else "Not provided"
    thumb_feedback = (
        "Thumbs up" if image.feedback == 1
        else "Thumbs down" if image.feedback == 0
        else "Not rated"
    )
    clinical_result = (
        "Thrombus" if image.clinical_label == 1
        else "Non-Thrombus" if image.clinical_label == 0
        else "Not reviewed"
    )
    study.study_instance_uid = study.study_instance_uid or getattr(dataset, "StudyInstanceUID", None) or generate_uid()
    study.series_instance_uid = study.series_instance_uid or getattr(dataset, "SeriesInstanceUID", None) or generate_uid()
    dataset.SpecificCharacterSet = "ISO_IR 192"
    dataset.PatientName = patient.full_name
    dataset.PatientID = _export_patient_id(patient)
    dataset.PatientAge = f"{patient.age:03d}Y"
    if patient.sex in {"M", "F", "O"}:
        dataset.PatientSex = patient.sex
    if patient.height_cm is not None:
        dataset.PatientSize = f"{patient.height_cm / 100:.3f}"
    if patient.weight_kg is not None:
        dataset.PatientWeight = f"{patient.weight_kg:.2f}"
    dataset.StudyInstanceUID = study.study_instance_uid
    dataset.SeriesInstanceUID = study.series_instance_uid
    dataset.StudyID = str(study.study_number)
    dataset.StudyDescription = f"DAIT {result} vascular screening"
    dataset.SeriesDescription = f"{result} reviewed study"
    dataset.StudyComments = f"Study result: {result}; Prescription: {prescription}"
    dataset.ImageComments = (
        f"Study result: {result}; Prescription: {prescription}; "
        f"AI prediction: {image.prediction_label} ({image.prediction_score:.3f}); "
        f"Thumb feedback: {thumb_feedback}; Radiologist frame result: {clinical_result}"
    )[:1024]
    review_private = dataset.private_block(
        0x0011,
        "DAIT_REVIEW_METADATA",
        create=True,
    )
    review_private.add_new(
        0x01,
        "UT",
        json.dumps(
            {
                "study_result": result,
                "prescription": prescription,
                "frame": 1,
                "ai_prediction": image.prediction_label,
                "ai_score": round(float(image.prediction_score), 6),
                "thumb_feedback": thumb_feedback,
                "radiologist_result": clinical_result,
            },
            separators=(",", ":"),
        ),
    )

    output = io.BytesIO()
    dataset.save_as(output, enforce_file_format=True)
    return output.getvalue()


def _create_study_multiframe_dicom(
    patient: Patient,
    study: Study,
    images: list[StudyImage],
) -> bytes:
    if not images:
        raise HTTPException(status_code=422, detail="The study has no frames to export.")

    frame_images: list[Image.Image] = []
    base_dataset = None
    for image in images:
        source_dicom = _ensure_dicom_for_image(image, patient, study)
        try:
            source_dataset = dcmread(io.BytesIO(source_dicom))
        except InvalidDicomError as exc:
            raise HTTPException(status_code=422, detail="An analyzed frame is not a readable DICOM file.") from exc
        if base_dataset is None:
            base_dataset = source_dataset

        try:
            png_bytes, _, _ = dicom_to_png(source_dicom)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        with Image.open(io.BytesIO(png_bytes)) as frame:
            frame_images.append(frame.convert("RGB").copy())

    if base_dataset is None:
        raise HTTPException(status_code=422, detail="The study has no frames to export.")

    width, height = frame_images[0].size
    normalized_frames = []
    for frame in frame_images:
        if frame.size != (width, height):
            frame = frame.resize((width, height), Image.Resampling.LANCZOS)
        normalized_frames.append(frame.tobytes("raw", "RGB"))

    result = (
        "Thrombus" if study.feedback_label == 1
        else "Non-Thrombus" if study.feedback_label == 0
        else "Not provided"
    )
    base_dataset.SpecificCharacterSet = "ISO_IR 192"
    base_dataset.PatientName = patient.full_name
    base_dataset.PatientID = _export_patient_id(patient)
    base_dataset.PatientAge = f"{patient.age:03d}Y"
    base_dataset.PatientSex = patient.sex or ""
    base_dataset.PatientSize = f"{patient.height_cm / 100:.3f}" if patient.height_cm is not None else ""
    base_dataset.PatientWeight = f"{patient.weight_kg:.2f}" if patient.weight_kg is not None else ""
    base_dataset.PatientComments = patient.notes or ""
    history_parts = [f"Patient visit time: {_local_datetime(patient.visit_date)}"]
    if patient.dvt_year is not None:
        history_parts.append(f"Previous DVT year: {patient.dvt_year}")
    if patient.notes and patient.notes.strip():
        history_parts.append(f"Clinical notes: {patient.notes.strip()}")
    if history_parts:
        base_dataset.AdditionalPatientHistory = "; ".join(history_parts)[:1024]
    base_dataset.StudyInstanceUID = study.study_instance_uid or getattr(base_dataset, "StudyInstanceUID", None) or generate_uid()
    base_dataset.SeriesInstanceUID = study.series_instance_uid or getattr(base_dataset, "SeriesInstanceUID", None) or generate_uid()
    base_dataset.Modality = "OT"
    base_dataset.ConversionType = "WSD"
    base_dataset.ImageType = ["DERIVED", "SECONDARY"]
    base_dataset.StudyID = str(study.study_number)
    base_dataset.StudyDescription = f"DAIT {result} vascular screening"
    base_dataset.SeriesDescription = f"{result} reviewed study"
    base_dataset.NumberOfFrames = str(len(normalized_frames))
    base_dataset.SamplesPerPixel = 3
    base_dataset.PhotometricInterpretation = "RGB"
    base_dataset.PlanarConfiguration = 0
    base_dataset.Rows = height
    base_dataset.Columns = width
    base_dataset.BitsAllocated = 8
    base_dataset.BitsStored = 8
    base_dataset.HighBit = 7
    base_dataset.PixelRepresentation = 0
    base_dataset.PixelData = b"".join(normalized_frames)
    prescription = study.feedback_text.strip() if study.feedback_text and study.feedback_text.strip() else "Not provided"
    base_dataset.StudyComments = (
        f"Study result: {result}; Prescription: {prescription} | "
        f"{len(normalized_frames)} frame{'s' if len(normalized_frames) != 1 else ''}"
    )[:1024]
    thumb_up_count = sum(image.feedback == 1 for image in images)
    thumb_down_count = sum(image.feedback == 0 for image in images)
    not_rated_count = len(images) - thumb_up_count - thumb_down_count
    base_dataset.ImageComments = (
        f"DAIT multiframe; study result: {result}; "
        f"thumbs up: {thumb_up_count}; thumbs down: {thumb_down_count}; "
        f"not rated: {not_rated_count}"
    )[:1024]
    review_metadata = {
        "study_result": result,
        "prescription": prescription,
        "frames": [
            {
                "frame": frame_number,
                "ai_prediction": image.prediction_label,
                "ai_score": round(float(image.prediction_score), 6),
                "thumb_feedback": (
                    "Thumbs up" if image.feedback == 1
                    else "Thumbs down" if image.feedback == 0
                    else "Not rated"
                ),
                "radiologist_result": (
                    "Thrombus" if image.clinical_label == 1
                    else "Non-Thrombus" if image.clinical_label == 0
                    else "Not reviewed"
                ),
            }
            for frame_number, image in enumerate(images, start=1)
        ],
    }
    review_private = base_dataset.private_block(
        0x0011,
        "DAIT_REVIEW_METADATA",
        create=True,
    )
    review_private.add_new(
        0x01,
        "UT",
        json.dumps(review_metadata, separators=(",", ":")),
    )
    base_dataset.BurnedInAnnotation = "YES"

    output = io.BytesIO()
    base_dataset.save_as(output, enforce_file_format=True)
    study.study_instance_uid = str(base_dataset.StudyInstanceUID)
    study.series_instance_uid = str(base_dataset.SeriesInstanceUID)
    return output.getvalue()


@app.get("/patients/records.zip")
def download_patient_records_zip(
    selected_ids: list[int] = Query(default=[]),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patients, studies = _patient_export_records(selected_ids, current_user, db)
    images_by_study = _images_by_study(studies, db)
    patients_by_id = {patient.id: patient for patient in patients}
    archive_paths: dict[tuple[int, int], str] = {}
    archive_file = tempfile.TemporaryFile(mode="w+b")
    try:
        with zipfile.ZipFile(archive_file, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for study in studies:
                patient = patients_by_id[study.patient_id]
                result_folder = (
                    "Thrombus" if study.feedback_label == 1
                    else "Non-Thrombus" if study.feedback_label == 0
                    else "Not provided"
                )
                study_folder = (
                    f"{result_folder}/{_export_patient_folder(patient)}"
                    f"/Study_{study.study_number:03d}"
                )
                images = images_by_study.get(study.id, [])
                if not images:
                    continue
                reviewed_dicom = _create_study_multiframe_dicom(patient, study, images)
                filename = f"Study_{study.study_number:03d}_{result_folder}_multiframe.dcm"
                archive_path = f"{study_folder}/{filename}"
                for image in images:
                    archive_paths[(study.id, image.id)] = archive_path
                archive.writestr(archive_path, reviewed_dicom)

            workbook_bytes = _build_patient_export_workbook(
                patients,
                studies,
                images_by_study,
                archive_paths,
            )
            archive.writestr("Patient Records.xlsx", workbook_bytes)
        db.commit()
        archive_file.seek(0)
    except Exception:
        archive_file.close()
        raise

    def stream_archive():
        try:
            while chunk := archive_file.read(1024 * 1024):
                yield chunk
        finally:
            archive_file.close()

    return StreamingResponse(
        stream_archive(),
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="dait-patient-records.zip"'},
    )


@app.get("/patients/reports.xlsx")
def patient_collection_excel(
    selected_ids: list[int] = Query(default=[]),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patients, studies = _patient_export_records(selected_ids, current_user, db)
    workbook_bytes = _build_patient_export_workbook(
        patients,
        studies,
        _images_by_study(studies, db),
    )
    return Response(
        content=workbook_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="dait-patient-records.xlsx"'},
    )


@app.api_route("/patients/reports.pdf", methods=["GET", "POST"])
def patient_collection_report(
    patient_ids: list[int] | None = Body(default=None),
    selected_ids: list[int] = Query(default=[]),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    requested_ids = patient_ids or selected_ids
    patients, studies = _patient_export_records(requested_ids, current_user, db)
    studies_by_patient: dict[int, list[Study]] = {}
    for study in studies:
        studies_by_patient.setdefault(study.patient_id, []).append(study)
    sections = []
    for patient in patients:
        patient_lines = [
            f"Patient record: {patient.patient_number}",
            *_patient_report_lines(patient),
        ]
        study_summaries: list[dict[str, str]] = []
        for study in studies_by_patient.get(patient.id, []):
            images = (
                db.query(StudyImage)
                .filter(StudyImage.study_id == study.id)
                .order_by(StudyImage.id.asc())
                .all()
            )
            study_summaries.append({
                "details": (
                    f"Study {study.study_number} | Scan time: {_local_datetime(study.created_at)}"
                ),
                "screening": _study_screening_impression(images),
                "result": "Thrombus" if study.feedback_label == 1 else "No thrombus",
                "prescription": study.feedback_text.strip(),
            })
        sections.append({
            "patient_lines": patient_lines,
            "notes": patient.notes,
            "studies": study_summaries,
        })
    pdf_bytes = build_collection_report_pdf(
        title="DAIT Complete Patient Report",
        generated_at=_local_datetime(datetime.now(timezone.utc)),
        generated_by=current_user.full_name,
        reporter_role=current_user.role.value,
        sections=sections,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="dait-complete-patient-report.pdf"'},
    )


@app.get("/studies", response_model=list[StudyListRow])
def list_studies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    study_rows = (
        db.query(Study, Patient)
        .join(Patient, Patient.id == Study.patient_id)
        .filter(Patient.created_by_user_id == current_user.id)
        .order_by(Study.created_at.desc(), Study.study_number.desc())
        .all()
    )
    if not study_rows:
        return []

    study_ids = [study.id for study, _patient in study_rows]
    frame_counts = dict(
        db.query(StudyImage.study_id, func.count(StudyImage.id))
        .filter(StudyImage.study_id.in_(study_ids))
        .group_by(StudyImage.study_id)
        .all()
    )
    scan_batch_ids = {
        study.scan_batch_id for study, _patient in study_rows if study.scan_batch_id
    }
    scan_jobs = (
        db.query(ScanBatchJob)
        .filter(
            ScanBatchJob.user_id == current_user.id,
            ScanBatchJob.id.in_(scan_batch_ids),
        )
        .all()
        if scan_batch_ids
        else []
    )
    scan_jobs_by_id = {job.id: job for job in scan_jobs}

    return [
        {
            "study_id": study.id,
            "study_number": study.study_number,
            "patient_id": patient.id,
            "patient_number": patient.patient_number,
            "patient_name": patient.full_name,
            "dait_patient_id": _export_patient_id(patient),
            "created_at": study.created_at,
            "frame_count": frame_counts.get(study.id, 0),
            "queued_frame_count": (
                max(0, job.total_frames - job.processed_frames)
                if (job := scan_jobs_by_id.get(study.scan_batch_id))
                and job.current_study_id == study.id
                and job.status not in {"completed", "finished"}
                else 0
            ),
            "screening_complete": study.screening_complete,
            "feedback_label": study.feedback_label,
            "feedback_text": study.feedback_text,
        }
        for study, patient in study_rows
    ]


@app.post("/studies/delete-selected")
def delete_selected_studies(
    study_ids: list[int] = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not study_ids:
        raise HTTPException(status_code=400, detail="Select at least one study")
    if len(study_ids) != len(set(study_ids)):
        raise HTTPException(status_code=400, detail="Duplicate study IDs are not allowed")

    study_rows = (
        db.query(Study, Patient)
        .join(Patient, Patient.id == Study.patient_id)
        .filter(Study.id.in_(study_ids))
        .all()
    )
    if len(study_rows) != len(study_ids):
        raise HTTPException(status_code=404, detail="One or more studies were not found")
    if any(patient.created_by_user_id != current_user.id for _study, patient in study_rows):
        raise HTTPException(status_code=403, detail="Not allowed")

    selected_ids = set(study_ids)
    selected_studies = [study for study, _patient in study_rows]
    scan_batch_ids = {study.scan_batch_id for study in selected_studies if study.scan_batch_id}
    scan_jobs = (
        db.query(ScanBatchJob)
        .filter(
            ScanBatchJob.user_id == current_user.id,
            ScanBatchJob.id.in_(scan_batch_ids),
        )
        .all()
        if scan_batch_ids
        else []
    )
    with _scan_batch_lock:
        active_selected_scan = any(
            job.id in _active_scan_batches and job.current_study_id in selected_ids
            for job in scan_jobs
        )
    if active_selected_scan:
        raise HTTPException(
            status_code=409,
            detail="A selected study is still processing. Wait for its scan to finish before deleting it.",
        )

    active_training = (
        db.query(ModelTrainingJob.id)
        .filter(
            ModelTrainingJob.user_id == current_user.id,
            ModelTrainingJob.study_id.in_(selected_ids),
            ModelTrainingJob.status.in_(("queued", "running")),
        )
        .first()
    )
    if active_training:
        raise HTTPException(
            status_code=409,
            detail="A selected study is being used for model training. Wait for training to finish before deleting it.",
        )

    storage_root = _storage_root()
    for study in selected_studies:
        shutil.rmtree(storage_root / "studies" / str(study.id), ignore_errors=True)
    db.query(ModelTrainingJob).filter(
        ModelTrainingJob.user_id == current_user.id,
        ModelTrainingJob.study_id.in_(selected_ids),
    ).delete(synchronize_session=False)
    for study in selected_studies:
        db.delete(study)
    db.flush()

    for job in scan_jobs:
        remaining_study = db.query(Study.id).filter(Study.scan_batch_id == job.id).first()
        if remaining_study is None:
            shutil.rmtree(_scan_batch_root(job.id), ignore_errors=True)
            with _scan_progress_lock:
                _scan_progress.pop(job.id, None)
            db.delete(job)

    db.commit()
    return {"ok": True, "deleted": len(selected_studies)}


@app.get("/studies/{study_id}", response_model=StudyOut)
def get_study(
    study_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    study = db.query(Study).filter(Study.id == study_id).first()
    if not study:
        raise HTTPException(status_code=404, detail="Study not found")
    patient = db.query(Patient).filter(Patient.id == study.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if patient.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed")

    images = (
        db.query(StudyImage)
        .filter(StudyImage.study_id == study.id)
        .order_by(StudyImage.id.asc())
        .all()
    )
    out_images = []
    for img in images:
        boxes = []
        if img.boxes_json:
            try:
                boxes = json.loads(img.boxes_json)
            except Exception:
                boxes = []
        out_images.append(
            {
                "image_id": img.id,
                "filename": img.filename,
                "label": img.prediction_label,
                "score": img.prediction_score,
                "width": img.width,
                "height": img.height,
                "boxes": boxes,
                "feedback": img.feedback,
                "clinical_label": img.clinical_label,
                "has_dicom": bool(_resolve_study_dicom_path(img)),
            }
        )

    training_job = (
        db.query(ModelTrainingJob)
        .filter(
            ModelTrainingJob.user_id == current_user.id,
            ModelTrainingJob.study_id == study.id,
        )
        .order_by(ModelTrainingJob.created_at.desc())
        .first()
    )
    scan_job = (
        db.query(ScanBatchJob)
        .filter(
            ScanBatchJob.id == study.scan_batch_id,
            ScanBatchJob.user_id == current_user.id,
            ScanBatchJob.current_study_id == study.id,
        )
        .first()
        if study.scan_batch_id
        else None
    )
    return {
        "study_id": study.id,
        "study_number": study.study_number,
        "patient_id": patient.id,
        "patient_number": patient.patient_number,
        "created_at": study.created_at,
        "patient_name": patient.full_name,
        "patient_age": patient.age,
        "patient_sex": patient.sex,
        "patient_height_cm": patient.height_cm,
        "patient_height_unit": patient.height_unit,
        "patient_weight_kg": patient.weight_kg,
        "patient_weight_unit": patient.weight_unit,
        "patient_dvt_year": patient.dvt_year,
        "patient_visit_date": patient.visit_date,
        "patient_notes": patient.notes,
        "screening_complete": study.screening_complete,
        "feedback_label": study.feedback_label,
        "feedback_text": study.feedback_text,
        "feedback_at": study.feedback_at,
        "training_job_id": training_job.id if training_job else None,
        "scan_job_id": scan_job.id if scan_job else None,
        "scan_job_status": scan_job.status if scan_job else None,
        "scan_current_study_id": scan_job.current_study_id if scan_job else None,
        "queued_frame_count": (
            max(0, scan_job.total_frames - scan_job.processed_frames)
            if scan_job and scan_job.status not in {"completed", "finished"}
            else 0
        ),
        "batch_number": study.scan_batch_number,
        "images": out_images,
    }


_frontend_dir = _frontend_dist_dir()
if _frontend_dir:
    assets_dir = _frontend_dir / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/")
    def spa_root():
        return FileResponse(str(_frontend_dir / "index.html"))

    @app.get("/{full_path:path}")
    def spa_fallback(full_path: str):
        # Keep API/report endpoints untouched; only fallback for frontend routes.
        if full_path.startswith(
            ("auth", "patients", "studies", "study-images", "feedback", "metrics", "analytics", "tuning", "health", "api", "internal")
        ):
            raise HTTPException(status_code=404, detail="Not found")
        target = _frontend_dir / full_path
        if target.exists() and target.is_file():
            return FileResponse(str(target))
        return FileResponse(str(_frontend_dir / "index.html"))
