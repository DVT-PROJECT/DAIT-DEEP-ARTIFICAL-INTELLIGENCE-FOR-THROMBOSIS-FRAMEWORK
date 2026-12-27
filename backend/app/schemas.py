from datetime import datetime
from typing import Literal
import re
import unicodedata

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    full_name: str
    email: EmailStr


class SignupOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    full_name: str
    email: EmailStr


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(pattern="^(radiologist|doctor|sonographer)$")
    pin: str = Field(pattern=r"^\d{4}$")

    @field_validator("full_name")
    @classmethod
    def remove_name_title(cls, value: str) -> str:
        return _normalize_account_name(value)


def _normalize_account_name(value: str) -> str:
    normalized = " ".join(value.split())
    normalized = re.sub(
        r"^(?:(?:dr|doctor|mr|mister|mrs|ms|miss|prof|professor|sir)\.?\s+)+",
        "",
        normalized,
        flags=re.IGNORECASE,
    ).strip()
    if len(normalized) < 2:
        raise ValueError("Enter your name without an honorific title")
    return normalized


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=200)
    pin: str | None = Field(default=None, pattern=r"^\d{4}$")

    @field_validator("full_name")
    @classmethod
    def normalize_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _normalize_account_name(value)


class PasswordChangeIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class RecoveryKeyRegistrationIn(BaseModel):
    security_key: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class RecoveryKeyStatusOut(BaseModel):
    configured: bool
    created_at: datetime | None = None


class PasswordResetWithSecurityKeyIn(BaseModel):
    security_key: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    new_password: str = Field(min_length=6, max_length=128)


class PasswordResetWithSecurityKeyOut(BaseModel):
    email: EmailStr


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    role: str
    created_at: datetime


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class PatientCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    age: int = Field(ge=1, le=120)
    sex: str = Field(pattern="^(M|F|O)$")
    height_cm: float | None = Field(default=None, ge=30, le=300)
    height_unit: Literal["ft", "in"] = "ft"
    weight_kg: float | None = Field(default=None, ge=1, le=350)
    weight_unit: Literal["kg", "lb"] = "kg"
    dvt_year: int | None = Field(default=None, ge=1900)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("full_name")
    @classmethod
    def normalize_patient_name(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if len(normalized) < 2 or not normalized[0].isalpha():
            raise ValueError("Enter a valid patient name")
        if any(
            not (
                character.isalpha()
                or unicodedata.category(character).startswith("M")
                or character in " .'’-"
            )
            for character in normalized
        ):
            raise ValueError("Patient name may contain letters, spaces, apostrophes, hyphens, and periods only")
        return normalized


class PatientOut(BaseModel):
    id: int
    patient_number: int
    full_name: str
    age: int
    sex: str | None
    height_cm: float | None
    height_unit: Literal["ft", "in"] = "ft"
    weight_kg: float | None
    weight_unit: Literal["kg", "lb"] = "kg"
    dvt_year: int | None
    notes: str | None
    visit_date: datetime


class Box(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float
    score: float


class ImagePredictionOut(BaseModel):
    image_id: int
    filename: str
    label: str
    score: float
    width: int | None = None
    height: int | None = None
    boxes: list[Box] = []
    feedback: int | None = None
    clinical_label: int | None = None
    has_dicom: bool = False


class StudyOut(BaseModel):
    study_id: int
    study_number: int
    patient_id: int
    patient_number: int
    created_at: datetime
    patient_name: str | None = None
    patient_age: int | None = None
    patient_sex: str | None = None
    patient_height_cm: float | None = None
    patient_height_unit: Literal["ft", "in"] = "ft"
    patient_weight_kg: float | None = None
    patient_weight_unit: Literal["kg", "lb"] = "kg"
    patient_dvt_year: int | None = None
    patient_visit_date: datetime | None = None
    patient_notes: str | None = None
    screening_complete: bool = False
    feedback_label: int | None = None
    feedback_text: str | None = None
    feedback_at: datetime | None = None
    training_job_id: str | None = None
    scan_job_id: str | None = None
    scan_job_status: str | None = None
    scan_current_study_id: int | None = None
    queued_frame_count: int = 0
    batch_number: int | None = None
    images: list[ImagePredictionOut]


class StudyListRow(BaseModel):
    study_id: int
    study_number: int
    patient_id: int
    patient_number: int
    patient_name: str
    dait_patient_id: str
    created_at: datetime
    frame_count: int
    queued_frame_count: int = 0
    screening_complete: bool = False
    feedback_label: int | None = None
    feedback_text: str | None = None


class FeedbackIn(BaseModel):
    image_id: int
    feedback: int = Field(ge=0, le=1)


class ClinicalImageFeedbackIn(BaseModel):
    clinical_label: int = Field(ge=0, le=1)


class StudyFeedbackIn(BaseModel):
    feedback_label: int | None = Field(default=None, ge=0, le=1)
    feedback_text: str = Field(default="", max_length=4000)
    study_complete: bool = False


class CandidateModelActivationIn(BaseModel):
    clinical_validation_confirmed: bool


class MetricsOut(BaseModel):
    total_predictions: int
    thrombus: int
    non_thrombus: int
    thumb_up: int
    thumb_down: int
    ai_study_thrombus: int = 0
    ai_study_non_thrombus: int = 0
    study_thrombus: int = 0
    study_non_thrombus: int = 0
    precision_from_feedback: float | None


class TimelinePoint(BaseModel):
    day: str
    total: int
    thrombus: int
    non_thrombus: int
    thumb_up: int = 0
    thumb_down: int = 0
    ai_study_thrombus: int = 0
    ai_study_non_thrombus: int = 0
    study_thrombus: int = 0
    study_non_thrombus: int = 0
    prescription_remarks: list[str] = Field(default_factory=list)
    precision: float | None = None


class AnalyticsOut(BaseModel):
    metrics: MetricsOut
    timeline: list[TimelinePoint]
    gender_distribution: dict[str, int] = Field(
        default_factory=lambda: {"male_patients": 0, "female_patients": 0}
    )
    gender_study_distribution: dict[str, int] = Field(
        default_factory=lambda: {
            "male_thrombus": 0,
            "male_non_thrombus": 0,
            "female_thrombus": 0,
            "female_non_thrombus": 0,
            "other_thrombus": 0,
            "other_non_thrombus": 0,
        }
    )


class PatientHistoryRow(BaseModel):
    patient_id: int
    patient_number: int
    dait_patient_id: str
    full_name: str
    age: int
    sex: str | None = None
    height_cm: float | None = None
    weight_kg: float | None = None
    notes: str | None = None
    dvt_year: int | None
    visit_date: datetime
    studies: int
    predictions: int
    last_study_at: datetime | None
    last_study_id: int | None = None
    last_study_number: int | None = None


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordWithPinIn(BaseModel):
    email: EmailStr
    pin: str = Field(pattern=r"^\d{4}$")
    new_password: str = Field(min_length=6, max_length=128)


class ForgotPasswordOut(BaseModel):
    message: str
    reset_token: str
