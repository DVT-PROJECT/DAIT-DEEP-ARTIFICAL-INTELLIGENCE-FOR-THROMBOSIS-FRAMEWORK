import enum
from datetime import datetime

from sqlalchemy import Boolean, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class Role(str, enum.Enum):
    radiologist = "radiologist"
    doctor = "doctor"
    sonographer = "sonographer"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    pin: Mapped[str] = mapped_column(String(10))  # 4-digit PIN for password recovery
    role: Mapped[Role] = mapped_column(Enum(Role), index=True)
    sex: Mapped[str | None] = mapped_column(String(12), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    patient_sequence: Mapped[int] = mapped_column(Integer, default=0)
    study_sequence: Mapped[int] = mapped_column(Integer, default=0)

    patients: Mapped[list["Patient"]] = relationship(back_populates="created_by")
    password_resets: Mapped[list["PasswordReset"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(200))
    age: Mapped[int] = mapped_column(Integer)
    sex: Mapped[str | None] = mapped_column(String(1), nullable=True)
    height_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    height_unit: Mapped[str] = mapped_column(String(4), default="ft", nullable=False)
    weight_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    weight_unit: Mapped[str] = mapped_column(String(4), default="kg", nullable=False)
    visit_date: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    dvt_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    patient_number: Mapped[int] = mapped_column(Integer, default=0)
    study_sequence: Mapped[int] = mapped_column(Integer, default=0)

    created_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_by: Mapped["User"] = relationship(back_populates="patients")

    studies: Mapped[list["Study"]] = relationship(back_populates="patient", cascade="all, delete-orphan")


class Study(Base):
    __tablename__ = "studies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    study_number: Mapped[int] = mapped_column(Integer, default=0)
    study_instance_uid: Mapped[str | None] = mapped_column(String(64), nullable=True)
    series_instance_uid: Mapped[str | None] = mapped_column(String(64), nullable=True)
    screening_complete: Mapped[bool] = mapped_column(Boolean, default=False)
    feedback_label: Mapped[int | None] = mapped_column(Integer, nullable=True)
    feedback_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    feedback_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    feedback_by_user_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    scan_batch_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    scan_batch_number: Mapped[int | None] = mapped_column(Integer, nullable=True)

    patient: Mapped["Patient"] = relationship(back_populates="studies")
    images: Mapped[list["StudyImage"]] = relationship(back_populates="study", cascade="all, delete-orphan")


class StudyImage(Base):
    __tablename__ = "study_images"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    study_id: Mapped[int] = mapped_column(ForeignKey("studies.id"), index=True)

    filename: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(80))
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    file_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    dicom_path: Mapped[str | None] = mapped_column(Text, nullable=True)

    prediction_label: Mapped[str] = mapped_column(String(40))
    prediction_score: Mapped[float] = mapped_column(Float)
    boxes_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    feedback: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1=looks right, 0=needs review
    feedback_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    clinical_label: Mapped[int | None] = mapped_column(Integer, nullable=True)
    clinical_feedback_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    clinical_feedback_by_user_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    study: Mapped["Study"] = relationship(back_populates="images")


class ScanBatchJob(Base):
    __tablename__ = "scan_batch_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    status: Mapped[str] = mapped_column(String(32), default="processing", index=True)
    sources_json: Mapped[str] = mapped_column(Text)
    source_index: Mapped[int] = mapped_column(Integer, default=0)
    frame_offset: Mapped[int] = mapped_column(Integer, default=0)
    total_frames: Mapped[int] = mapped_column(Integer, default=0)
    processed_frames: Mapped[int] = mapped_column(Integer, default=0)
    batch_number: Mapped[int] = mapped_column(Integer, default=0)
    current_study_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class ModelTrainingJob(Base):
    __tablename__ = "model_training_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    study_id: Mapped[int] = mapped_column(ForeignKey("studies.id"), index=True)
    status: Mapped[str] = mapped_column(String(32), index=True)
    detail: Mapped[str] = mapped_column(Text)
    candidate_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    validation_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    clinical_validation_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    activated_by_user_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    activated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class PasswordReset(Base):
    __tablename__ = "password_resets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    reset_token: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    verification_code: Mapped[str] = mapped_column(String(10))
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="password_resets")


class AccountRecoveryKey(Base):
    __tablename__ = "account_recovery_keys"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    key_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
