import base64
import io
import json
import re
import tempfile
import unittest
import uuid
import zlib
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
from openpyxl import load_workbook
from PIL import Image
from pydicom import dcmread
from pydicom.uid import generate_uid

from app.db import SessionLocal
from app.dicom_conversion import create_secondary_capture
from app.main import _ffmpeg_executable, _local_datetime, _patient_report_lines, _study_screening_impression, app
from app.ml import PredictionResult
from app.models import ModelTrainingJob, Patient, Role, Study, StudyImage, User
from app.reporting import _report_asset_path, build_collection_report_pdf, build_study_report_pdf


class ReportAssetResolutionTests(unittest.TestCase):
    def test_frozen_backend_uses_bundled_report_assets(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            report_assets = Path(temp_dir) / "report_assets"
            report_assets.mkdir()
            (report_assets / "body.jpg").write_bytes(b"background")
            with (
                patch("app.reporting.sys.frozen", True, create=True),
                patch("app.reporting.sys._MEIPASS", temp_dir, create=True),
            ):
                self.assertEqual(
                    _report_asset_path("body.jpg"),
                    report_assets / "body.jpg",
                )


def _decoded_pdf_streams(pdf: bytes) -> list[bytes]:
    decoded_streams = []
    for match in re.finditer(rb"stream\r?\n(.*?)~>endstream", pdf, re.DOTALL):
        try:
            decoded_streams.append(zlib.decompress(base64.a85decode(match.group(1))))
        except (ValueError, zlib.error):
            continue
    return decoded_streams


def _decoded_pdf_content(pdf: bytes) -> bytes:
    return b"\n".join(_decoded_pdf_streams(pdf))


class CollectionReportLayoutTests(unittest.TestCase):
    def _build_report(self, sections):
        return build_collection_report_pdf(
            title="DAIT Complete Patient Report",
            generated_at="2026-03-03 12:00:00 PKT",
            generated_by="Report Doctor",
            reporter_role="doctor",
            sections=sections,
        )

    def _section(self, patient_name, study_prefix, study_count):
        return {
            "patient_lines": [f"Name: {patient_name}", "Age: 45", "Gender: Female"],
            "notes": "Clinical indication recorded.",
            "studies": [
                {
                    "details": f"Study {study_prefix}-{index}",
                    "screening": f"No thrombus signal flagged in {index} analyzed images.",
                    "result": "No thrombus",
                    "prescription": "Clinical follow-up as indicated.",
                }
                for index in range(1, study_count + 1)
            ],
        }

    def test_five_studies_for_one_patient_fit_on_one_page(self):
        report = self._build_report([self._section("Patient One", "ONE", 5)])

        self.assertEqual(len(re.findall(rb"/Type\s*/Page\b", report)), 1)
        decoded = _decoded_pdf_content(report)
        for index in range(1, 6):
            self.assertIn(f"Study ONE-{index}".encode(), decoded)
            self.assertIn(
                f"AI PREDICTION: No thrombus signal flagged in {index} analyzed images.".encode(),
                decoded,
            )
        self.assertIn(b"Patient 1 of 1", decoded)
        self.assertIn(b"SIGNATURE", decoded)

    def test_each_patient_report_starts_on_its_own_page(self):
        report = self._build_report([
            self._section("Patient One", "ONE", 2),
            self._section("Patient Two", "TWO", 2),
        ])

        pages = _decoded_pdf_streams(report)
        self.assertEqual(len(re.findall(rb"/Type\s*/Page\b", report)), 2)
        first_patient_page = next(page for page in pages if b"Patient 1 of 2" in page)
        second_patient_page = next(page for page in pages if b"Patient 2 of 2" in page)
        self.assertIn(b"Study ONE-1", first_patient_page)
        self.assertIn(b"Study ONE-2", first_patient_page)
        self.assertNotIn(b"Study TWO-", first_patient_page)
        self.assertIn(b"Study TWO-1", second_patient_page)
        self.assertIn(b"Study TWO-2", second_patient_page)
        self.assertNotIn(b"Study ONE-", second_patient_page)

    def test_single_study_signature_follows_clinical_note(self):
        report = build_study_report_pdf(
            patient_lines=["Name: Patient One"],
            notes="Clinical history recorded.",
            summary_lines=["Study record: 1"],
            screening_result="Possible thrombus signal in 1 of 1 analyzed images. Review with the complete examination.",
            user_feedback=[
                "Doctor's final result: No thrombus",
                "Doctor's prescription: Clinical follow-up as indicated.",
            ],
            reported_by="Dr. Report Doctor",
            reporter_role="doctor",
            report_date="2026-12-16 12:00:00 PKT",
        )
        page = next(
            page
            for page in _decoded_pdf_streams(report)
            if b"IMPORTANT CLINICAL NOTE" in page and b"REPORTED BY" in page
        )

        def text_y(text):
            match = re.search(
                rb"1 0 0 1 [-\d.]+ ([-\d.]+) Tm \(" + re.escape(text) + rb"\)",
                page,
            )
            self.assertIsNotNone(match, f"Could not find {text.decode()} in PDF text")
            return float(match.group(1))

        note_y = text_y(b"IMPORTANT CLINICAL NOTE")
        signature_y = text_y(b"REPORTED BY")
        self.assertGreater(note_y, signature_y)
        self.assertLess(note_y - signature_y, 100)


class StudyScreeningSummaryTests(unittest.TestCase):
    def test_prediction_summary_counts_all_images_in_the_study(self):
        images = [
            SimpleNamespace(prediction_label="non-thrombus"),
            SimpleNamespace(prediction_label="thrombus"),
            SimpleNamespace(prediction_label="non-thrombus"),
            SimpleNamespace(prediction_label="non-thrombus"),
            SimpleNamespace(prediction_label="non-thrombus"),
        ]

        self.assertEqual(
            _study_screening_impression(images),
            "Possible thrombus signal in 1 of 5 analyzed images. Review with the complete examination.",
        )


class StudyFeedbackTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        email = f"study-feedback-{uuid.uuid4().hex[:8]}@dait.com"
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Study Feedback User",
                "email": email,
                "password": "StrongPass123!",
                "role": "radiologist",
                "pin": "1234",
            },
        )
        self.assertEqual(signup.status_code, 200, signup.text)
        self.headers = {"Authorization": f"Bearer {signup.json()['access_token']}"}
        with SessionLocal() as db:
            self.user_id = db.query(User.id).filter(User.email == email).scalar()
        patient_response = self.client.post(
            "/patients",
            json={"full_name": "Feedback Patient", "age": 45, "sex": "F"},
            headers=self.headers,
        )
        self.assertEqual(patient_response.status_code, 200, patient_response.text)
        self.patient_id = patient_response.json()["id"]

        with SessionLocal() as db:
            study = Study(patient_id=self.patient_id, study_number=1)
            db.add(study)
            db.flush()
            db.add(
                StudyImage(
                    study_id=study.id,
                    filename="frame.png",
                    content_type="image/png",
                    prediction_label="thrombus",
                    prediction_score=0.8,
                )
            )
            db.commit()
            self.study_id = study.id

    def tearDown(self):
        self.client.delete(f"/patients/{self.patient_id}", headers=self.headers)

    def test_application_timestamps_use_configured_pakistan_timezone(self):
        self.assertEqual(
            _local_datetime(datetime(2026, 12, 12, 3, 53, 36, tzinfo=timezone.utc)),
            "2026-12-12 08:53:36 PKT",
        )

    def test_patient_report_uses_gender_label(self):
        with SessionLocal() as db:
            patient = db.query(Patient).filter(Patient.id == self.patient_id).one()
            patient.height_cm = 168.5
            patient.height_unit = "in"
            patient.weight_kg = 62.4
            patient.weight_unit = "lb"
            db.commit()
            report_lines = _patient_report_lines(patient)

        self.assertIn("Gender: Female", report_lines)
        self.assertIn("Height: 66.3 in", report_lines)
        self.assertIn("Weight: 137.6 lb", report_lines)
        self.assertFalse(any(line.startswith("Sex:") for line in report_lines))

    def test_patient_creation_preserves_selected_units_for_reports(self):
        response = self.client.post(
            "/patients",
            json={
                "full_name": "Unit Selection Patient",
                "age": 46,
                "sex": "F",
                "height_cm": 177.8,
                "height_unit": "in",
                "weight_kg": 70,
                "weight_unit": "lb",
                "notes": "No additional notes.",
            },
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        patient_id = response.json()["id"]
        self.assertEqual(response.json()["height_unit"], "in")
        self.assertEqual(response.json()["weight_unit"], "lb")
        with SessionLocal() as db:
            report_lines = _patient_report_lines(db.get(Patient, patient_id))
        self.assertIn("Height: 70.0 in", report_lines)
        self.assertIn("Weight: 154.3 lb", report_lines)
        self.client.delete(f"/patients/{patient_id}", headers=self.headers)

    def test_new_patient_requires_gender(self):
        response = self.client.post(
            "/patients",
            json={"full_name": "Missing Gender Patient", "age": 45},
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 422, response.text)

        unsupported_gender = self.client.post(
            "/patients",
            json={"full_name": "Unrecorded Gender Patient", "age": 45, "sex": "N"},
            headers=self.headers,
        )
        self.assertEqual(unsupported_gender.status_code, 422, unsupported_gender.text)

    def test_study_details_include_all_patient_information(self):
        with SessionLocal() as db:
            patient = db.get(Patient, self.patient_id)
            patient.sex = "F"
            patient.height_cm = 168.5
            patient.height_unit = "in"
            patient.weight_kg = 62.4
            patient.weight_unit = "lb"
            patient.dvt_year = 2020
            patient.notes = "Previous lower-limb discomfort"
            db.commit()

        response = self.client.get(f"/studies/{self.study_id}", headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["patient_name"], "Feedback Patient")
        self.assertEqual(response.json()["patient_age"], 45)
        self.assertEqual(response.json()["patient_sex"], "F")
        self.assertEqual(response.json()["patient_height_cm"], 168.5)
        self.assertEqual(response.json()["patient_height_unit"], "in")
        self.assertEqual(response.json()["patient_weight_kg"], 62.4)
        self.assertEqual(response.json()["patient_weight_unit"], "lb")
        self.assertEqual(response.json()["patient_dvt_year"], 2020)
        self.assertIsNotNone(response.json()["patient_visit_date"])
        self.assertEqual(response.json()["patient_notes"], "Previous lower-limb discomfort")

        incomplete_report = self.client.get(
            f"/studies/{self.study_id}/report.pdf",
            headers=self.headers,
        )
        self.assertEqual(incomplete_report.status_code, 409, incomplete_report.text)
        with SessionLocal() as db:
            study = db.get(Study, self.study_id)
            study.feedback_text = "Prescription only"
            db.commit()
        prescription_only_report = self.client.get(
            f"/studies/{self.study_id}/report.pdf",
            headers=self.headers,
        )
        self.assertEqual(prescription_only_report.status_code, 409, prescription_only_report.text)
        self.assertIn("study result and prescription", prescription_only_report.json()["detail"])

        saved_feedback = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={"feedback_label": 0, "feedback_text": "Review of the full study"},
            headers=self.headers,
        )
        self.assertEqual(saved_feedback.status_code, 200, saved_feedback.text)
        study_report = self.client.get(
            f"/studies/{self.study_id}/report.pdf",
            headers=self.headers,
        )
        self.assertEqual(study_report.status_code, 200, study_report.text)
        self.assertIn(b"Previous lower-limb discomfort", _decoded_pdf_content(study_report.content))
        history = self.client.get("/patients/history", headers=self.headers)
        self.assertEqual(history.status_code, 200, history.text)
        self.assertEqual(history.json()[0]["dait_patient_id"], f"DAIT-{self.user_id}-1")
        self.assertEqual(history.json()[0]["sex"], "F")
        self.assertEqual(history.json()[0]["height_cm"], 168.5)
        self.assertEqual(history.json()[0]["weight_kg"], 62.4)

    def test_study_video_allows_up_to_60_fps(self):
        with (
            patch("app.main.shutil.which", return_value=None),
            patch("app.main.imageio_ffmpeg.get_ffmpeg_exe", side_effect=RuntimeError("not bundled")),
        ):
            supported_limit = self.client.get(
                f"/studies/{self.study_id}/video.mp4?fps=60",
                headers=self.headers,
            )
        over_limit = self.client.get(
            f"/studies/{self.study_id}/video.mp4?fps=61",
            headers=self.headers,
        )

        self.assertEqual(supported_limit.status_code, 503)
        self.assertEqual(over_limit.status_code, 422)

    def test_video_encoder_uses_bundled_ffmpeg_when_system_install_is_missing(self):
        expected_path = str(Path(__file__).resolve())
        with (
            patch("app.main.shutil.which", return_value=None),
            patch("app.main.imageio_ffmpeg.get_ffmpeg_exe", return_value=expected_path),
        ):
            self.assertEqual(_ffmpeg_executable(), expected_path)

    def test_video_encoder_prefers_bundled_ffmpeg_when_system_install_is_present(self):
        bundled_path = str(Path(__file__).resolve())
        with (
            patch("app.main.shutil.which", return_value="system-ffmpeg"),
            patch("app.main.imageio_ffmpeg.get_ffmpeg_exe", return_value=bundled_path),
        ):
            self.assertEqual(_ffmpeg_executable(), bundled_path)

    def test_study_video_encodes_without_a_system_ffmpeg_install(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            frame_path = Path(temp_dir) / "frame.png"
            Image.new("RGB", (32, 32), color="white").save(frame_path)
            with (
                patch("app.main.shutil.which", return_value=None),
                patch("app.main._resolve_study_image_path", return_value=frame_path),
            ):
                response = self.client.get(
                    f"/studies/{self.study_id}/video.mp4?fps=1",
                    headers=self.headers,
                )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.content[4:8], b"ftyp")

    def test_studies_list_includes_all_studies_and_frame_counts(self):
        with SessionLocal() as db:
            second_study = Study(
                patient_id=self.patient_id,
                study_number=2,
                screening_complete=True,
                feedback_label=0,
                feedback_text="No thrombus identified",
            )
            db.add(second_study)
            db.flush()
            db.add_all(
                [
                    StudyImage(
                        study_id=second_study.id,
                        filename=f"frame-{index}.png",
                        content_type="image/png",
                        prediction_label="non-thrombus",
                        prediction_score=0.9,
                    )
                    for index in range(2)
                ]
            )
            db.commit()

        response = self.client.get("/studies", headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        studies_by_number = {row["study_number"]: row for row in response.json()}
        self.assertEqual(set(studies_by_number), {1, 2})
        self.assertEqual(studies_by_number[1]["frame_count"], 1)
        self.assertEqual(studies_by_number[1]["patient_name"], "Feedback Patient")
        self.assertEqual(studies_by_number[2]["frame_count"], 2)
        self.assertEqual(studies_by_number[2]["feedback_label"], 0)

    def test_selected_study_deletion_removes_images_but_keeps_patient(self):
        response = self.client.post(
            "/studies/delete-selected",
            json=[self.study_id],
            headers=self.headers,
        )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["deleted"], 1)
        with SessionLocal() as db:
            self.assertIsNone(db.query(Study).filter(Study.id == self.study_id).first())
            self.assertEqual(
                db.query(StudyImage).filter(StudyImage.study_id == self.study_id).count(),
                0,
            )
            self.assertIsNotNone(db.query(Patient).filter(Patient.id == self.patient_id).first())

    def test_selected_study_deletion_is_scoped_to_owner(self):
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Other Study User",
                "email": f"other-study-{uuid.uuid4().hex[:8]}@dait.com",
                "password": "StrongPass123!",
                "role": "doctor",
                "pin": "4826",
            },
        )
        other_headers = {"Authorization": f"Bearer {signup.json()['access_token']}"}

        response = self.client.post(
            "/studies/delete-selected",
            json=[self.study_id],
            headers=other_headers,
        )

        self.assertEqual(response.status_code, 403, response.text)
        with SessionLocal() as db:
            self.assertIsNotNone(db.query(Study).filter(Study.id == self.study_id).first())

    def test_analytics_includes_prescriptions_without_image_rows(self):
        with SessionLocal() as db:
            db.add(
                Study(
                    patient_id=self.patient_id,
                    study_number=2,
                    created_at=datetime(2020, 1, 1),
                    feedback_label=1,
                    feedback_text="Clinical follow-up requested",
                )
            )
            db.commit()

        response = self.client.get("/analytics", headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        day = next(point for point in response.json()["timeline"] if point["day"] == "2020-01-01")
        self.assertEqual(day["total"], 0)
        self.assertEqual(day["prescription_remarks"], ["Thrombus: Clinical follow-up requested"])

    def test_study_feedback_is_persisted_and_included_in_reports(self):
        response = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={
                "feedback_label": 0,
                "feedback_text": "Review of the full study",
                "study_complete": True,
            },
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["feedback_label"], 0)
        self.assertFalse(response.json()["model_updated"])
        self.assertIsNotNone(response.json()["training_job_id"])
        training_job = self.client.get(
            f"/model-training/jobs/{response.json()['training_job_id']}",
            headers=self.headers,
        )
        self.assertEqual(training_job.status_code, 200, training_job.text)
        self.assertEqual(training_job.json()["status"], "waiting_for_data")
        self.assertIn("0/3 Thrombus", training_job.json()["detail"])
        self.assertIn("1/3 No thrombus", training_job.json()["detail"])
        self.assertIn("active model has not changed", training_job.json()["detail"])

        study = self.client.get(f"/studies/{self.study_id}", headers=self.headers)
        self.assertEqual(study.status_code, 200, study.text)
        self.assertEqual(study.json()["feedback_text"], "Review of the full study")

        image_id = study.json()["images"][0]["image_id"]
        image_feedback = self.client.post(
            "/feedback",
            json={"image_id": image_id, "feedback": 1},
            headers=self.headers,
        )
        self.assertEqual(image_feedback.status_code, 200, image_feedback.text)

        report = self.client.get(f"/studies/{self.study_id}/report.pdf", headers=self.headers)
        self.assertEqual(report.status_code, 200, report.text)
        self.assertTrue(report.content.startswith(b"%PDF"))
        decoded_report = _decoded_pdf_content(report.content)
        self.assertIn(b"DOCTOR'S FINAL RESULT", decoded_report)
        self.assertIn(b"No thrombus", decoded_report)
        self.assertIn(b"DOCTOR'S PRESCRIPTION", decoded_report)
        self.assertIn(b"Review of the full study", decoded_report)
        self.assertIn(b"AI PREDICTION ACROSS ANALYZED IMAGES", decoded_report)
        self.assertIn(b"Possible thrombus signal in 1 of 1 analyzed images", decoded_report)
        self.assertNotIn(b"Frame thumb labels", decoded_report)
        self.assertEqual(len(re.findall(rb"/Type\s*/Page\b", report.content)), 1)
        self.assertTrue(
            any(
                b"IMPORTANT CLINICAL NOTE" in page and b"REPORTED BY" in page and b"SIGNATURE" in page
                for page in _decoded_pdf_streams(report.content)
            )
        )
        self.assertIn(b"REPORTED BY", decoded_report)
        self.assertIn(b"Dr. Study Feedback User", decoded_report)
        self.assertIn(b"REPORT DATE & TIME", decoded_report)
        self.assertIn(b"SIGNATURE", decoded_report)
        self.assertNotIn(b"Confidential clinical report", decoded_report)

        collection_report = self.client.get(
            "/patients/reports.pdf",
            params={"selected_ids": self.patient_id},
            headers=self.headers,
        )
        self.assertEqual(collection_report.status_code, 200, collection_report.text)
        self.assertTrue(collection_report.content.startswith(b"%PDF"))
        decoded_collection = _decoded_pdf_content(collection_report.content)
        self.assertIn(b"DOCTOR'S FINAL RESULT", decoded_collection)
        self.assertIn(b"No thrombus", decoded_collection)
        self.assertIn(b"DOCTOR'S PRESCRIPTION", decoded_collection)
        self.assertIn(b"Review of the full study", decoded_collection)
        self.assertIn(b"AI PREDICTION: Possible thrombus signal in 1 of 1 analyzed images", decoded_collection)
        self.assertNotIn(b"Frame thumb labels", decoded_collection)
        self.assertTrue(
            any(
                b"IMPORTANT CLINICAL NOTE" in page and b"REPORTED BY" in page and b"SIGNATURE" in page
                for page in _decoded_pdf_streams(collection_report.content)
            )
        )

    def test_study_feedback_requires_a_saved_image_result_and_prescription(self):
        with SessionLocal() as db:
            empty_study = Study(patient_id=self.patient_id, study_number=2)
            db.add(empty_study)
            db.commit()
            empty_study_id = empty_study.id

        no_images = self.client.put(
            f"/studies/{empty_study_id}/feedback",
            json={"feedback_label": 1, "feedback_text": "Reviewed"},
            headers=self.headers,
        )
        self.assertEqual(no_images.status_code, 409, no_images.text)

        result_without_prescription = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={"feedback_label": 1, "feedback_text": "   "},
            headers=self.headers,
        )
        self.assertEqual(result_without_prescription.status_code, 422, result_without_prescription.text)
        self.assertEqual(result_without_prescription.json()["detail"], "Prescription is required")

        over_limit_prescription = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={
                "feedback_label": 1,
                "feedback_text": " ".join(["clinical"] * 32),
            },
            headers=self.headers,
        )
        self.assertEqual(over_limit_prescription.status_code, 422, over_limit_prescription.text)
        self.assertEqual(
            over_limit_prescription.json()["detail"],
            "Prescription must be 31 words or fewer",
        )

        report_without_prescription = self.client.get(
            f"/studies/{self.study_id}/report.pdf",
            headers=self.headers,
        )
        self.assertEqual(report_without_prescription.status_code, 409, report_without_prescription.text)
        self.assertIn("prescription", report_without_prescription.json()["detail"].lower())

        max_words_prescription = " ".join(["clinical"] * 31)
        completed = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={
                "feedback_label": 1,
                "feedback_text": max_words_prescription,
                "study_complete": True,
            },
            headers=self.headers,
        )
        self.assertEqual(completed.status_code, 200, completed.text)
        self.assertTrue(completed.json()["screening_complete"])
        self.assertIsNotNone(completed.json()["training_job_id"])
        job = self.client.get(
            f"/model-training/jobs/{completed.json()['training_job_id']}",
            headers=self.headers,
        )
        self.assertEqual(job.json()["status"], "waiting_for_data")
        repeated_completion = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={
                "feedback_label": 1,
                "feedback_text": max_words_prescription,
                "study_complete": True,
            },
            headers=self.headers,
        )
        self.assertEqual(
            repeated_completion.json()["training_job_id"],
            completed.json()["training_job_id"],
        )

        no_result_or_comment = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={"feedback_text": "   "},
            headers=self.headers,
        )
        self.assertEqual(no_result_or_comment.status_code, 422, no_result_or_comment.text)

    def test_non_radiologist_study_feedback_is_saved_without_training(self):
        with SessionLocal() as db:
            db.query(User).filter(User.id == self.user_id).update({"role": Role.doctor})
            db.commit()

        response = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={"feedback_label": 1, "feedback_text": "Continue clinical assessment"},
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIsNone(response.json()["training_job_id"])

    def test_bulk_exports_require_review_and_include_patient_workbook_and_reviewed_dicom(self):
        temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(temporary_directory.cleanup)
        source_image = Path(temporary_directory.name) / "frame.png"
        Image.new("RGB", (4, 4), color=(12, 34, 56)).save(source_image, format="PNG")

        with SessionLocal() as db:
            patient = db.get(Patient, self.patient_id)
            patient.height_cm = 168.5
            patient.weight_kg = 62.4
            patient.dvt_year = 2020
            patient.notes = "Previous lower-limb discomfort"
            first_image = db.query(StudyImage).filter(
                StudyImage.study_id == self.study_id,
                StudyImage.filename == "frame.png",
            ).one()
            first_image.file_path = str(source_image)
            db.add(
                Study(
                    patient_id=self.patient_id,
                    study_number=2,
                    feedback_label=0,
                    feedback_text="No thrombus identified",
                )
            )
            db.commit()

        for endpoint in (
            "/patients/reports.pdf",
            "/patients/reports.xlsx",
            "/patients/records.zip",
        ):
            response = self.client.get(
                endpoint,
                params={"selected_ids": self.patient_id},
                headers=self.headers,
            )
            self.assertEqual(response.status_code, 422, response.text)
            detail = response.json()["detail"]
            self.assertEqual(detail["study_id"], self.study_id)
            self.assertIn("prescription", detail["missing_studies"][0])

        with SessionLocal() as db:
            study = db.get(Study, self.study_id)
            study.feedback_text = "Prescription without result label"
            db.commit()

        for endpoint in (
            "/patients/reports.pdf",
            "/patients/reports.xlsx",
            "/patients/records.zip",
        ):
            response = self.client.get(
                endpoint,
                params={"selected_ids": self.patient_id},
                headers=self.headers,
            )
            self.assertEqual(response.status_code, 422, response.text)
            detail = response.json()["detail"]
            self.assertEqual(detail["study_id"], self.study_id)
            self.assertIn("study result", detail["missing_studies"][0])

        feedback = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={
                "feedback_label": 1,
                "feedback_text": "Reviewed complete study",
            },
            headers=self.headers,
        )
        self.assertEqual(feedback.status_code, 200, feedback.text)
        with SessionLocal() as db:
            image_id = db.query(StudyImage.id).filter(StudyImage.study_id == self.study_id).order_by(StudyImage.id).scalar()
        thumb_response = self.client.post(
            "/feedback",
            json={"image_id": image_id, "feedback": 1},
            headers=self.headers,
        )
        self.assertEqual(thumb_response.status_code, 200, thumb_response.text)

        excel = self.client.get(
            "/patients/reports.xlsx",
            params={"selected_ids": self.patient_id},
            headers=self.headers,
        )
        self.assertEqual(excel.status_code, 200, excel.text)
        workbook = load_workbook(io.BytesIO(excel.content), read_only=True, data_only=True)
        self.assertEqual(workbook["Studies"]["E2"].value, "Thrombus")
        self.assertEqual(
            workbook["Studies"]["F2"].value,
            "Possible thrombus signal in 1 of 1 analyzed images. "
            "Review with the complete examination.",
        )
        self.assertEqual(workbook["Studies"]["G2"].value, "Reviewed complete study")
        self.assertEqual(
            workbook["Frames"]["G2"].value,
            "Possible thrombus signal in 1 of 1 analyzed images. "
            "Review with the complete examination.",
        )
        self.assertEqual(workbook["Frames"]["L2"].value, "Thumbs up")
        self.assertEqual(workbook["Frames"]["M2"].value, "Thrombus")
        self.assertEqual(workbook["Frames"]["E2"].value, "frame.png")

        source_image_bytes = io.BytesIO()
        Image.new("RGB", (4, 4), color=(12, 34, 56)).save(source_image_bytes, format="PNG")
        dicom_bytes = create_secondary_capture(
            source_image_bytes.getvalue(),
            patient_name="Original DICOM Name",
            patient_id="ORIGINAL-ID",
            age=20,
            sex=None,
            height_cm=None,
            weight_kg=None,
            notes=None,
            study_uid=generate_uid(),
            series_uid=generate_uid(),
            study_number=1,
            instance_number=1,
            source_filename="frame.png",
            created_at=datetime.now(timezone.utc),
        )
        with SessionLocal() as db:
            first_image = db.query(StudyImage).filter(
                StudyImage.study_id == self.study_id,
                StudyImage.filename == "frame.png",
            ).one()
            first_image.feedback = 1
            db.add(
                StudyImage(
                    study_id=self.study_id,
                    filename="frame-2.png",
                    content_type="image/png",
                    prediction_label="thrombus",
                    prediction_score=0.9,
                    feedback=0,
                )
            )
            db.commit()
        with patch("app.main._ensure_dicom_for_image", return_value=dicom_bytes):
            archive_response = self.client.get(
                "/patients/records.zip",
                params={"selected_ids": self.patient_id},
                headers=self.headers,
            )
        self.assertEqual(archive_response.status_code, 200, archive_response.text)
        with zipfile.ZipFile(io.BytesIO(archive_response.content)) as archive:
            dicom_paths = [name for name in archive.namelist() if name.endswith(".dcm")]
            self.assertEqual(len(dicom_paths), 1)
            self.assertTrue(dicom_paths[0].startswith("Thrombus/Patient_DAIT-"))
            self.assertFalse(any(path.startswith("Non-Thrombus/") for path in archive.namelist()))
            self.assertIn("Patient Records.xlsx", archive.namelist())
            archive_workbook = load_workbook(
                io.BytesIO(archive.read("Patient Records.xlsx")),
                read_only=True,
                data_only=True,
            )
            patient_sheet = archive_workbook["Patients"]
            self.assertEqual(patient_sheet["A2"].value, f"DAIT-{self.user_id}-1")
            self.assertEqual(patient_sheet["C2"].value, "Feedback Patient")
            self.assertEqual(patient_sheet["E2"].value, "Female")
            self.assertEqual(patient_sheet["F2"].value, 168.5)
            self.assertEqual(patient_sheet["G2"].value, 62.4)
            self.assertEqual(patient_sheet["I2"].value, 2020)
            patient_headers = [cell.value for cell in patient_sheet[1]]
            self.assertEqual(patient_sheet.max_column, 9)
            self.assertIn("Gender", patient_headers)
            self.assertNotIn("Sex", patient_headers)
            self.assertNotIn("Clinical notes", patient_headers)
            self.assertEqual(archive_workbook["Frames"]["L2"].value, "Thumbs up")
            self.assertEqual(archive_workbook["Frames"]["L3"].value, "Thumbs down")
            self.assertEqual(archive_workbook["Frames"]["N2"].value, dicom_paths[0])
            exported_dataset = dcmread(io.BytesIO(archive.read(dicom_paths[0])))
            self.assertEqual(exported_dataset.PatientID, f"DAIT-{self.user_id}-1")
            self.assertEqual(exported_dataset.PatientName, "Feedback Patient")
            self.assertEqual(exported_dataset.PatientSex, "F")
            self.assertEqual(exported_dataset.PatientSize, "1.685")
            self.assertEqual(exported_dataset.PatientWeight, "62.40")
            self.assertIn("Patient visit time:", exported_dataset.AdditionalPatientHistory)
            self.assertIn("Previous DVT year: 2020", exported_dataset.AdditionalPatientHistory)
            self.assertIn("Clinical notes: Previous lower-limb discomfort", exported_dataset.AdditionalPatientHistory)
            self.assertEqual(exported_dataset.PatientComments, "Previous lower-limb discomfort")
            self.assertEqual(exported_dataset.StudyDescription, "DAIT Thrombus vascular screening")
            self.assertIn("Prescription: Reviewed complete study", exported_dataset.StudyComments)
            self.assertEqual(int(exported_dataset.NumberOfFrames), 2)
            self.assertIn("thumbs up: 1", exported_dataset.ImageComments)
            self.assertIn("thumbs down: 1", exported_dataset.ImageComments)
            review_metadata = json.loads(
                str(exported_dataset.private_block(0x0011, "DAIT_REVIEW_METADATA")[0x01].value)
            )
            self.assertEqual(review_metadata["study_result"], "Thrombus")
            self.assertEqual(review_metadata["prescription"], "Reviewed complete study")
            self.assertEqual(
                [frame["thumb_feedback"] for frame in review_metadata["frames"]],
                ["Thumbs up", "Thumbs down"],
            )

    def test_multi_patient_exports_are_single_files_with_patient_and_thumb_labels(self):
        feedback = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={"feedback_label": 1, "feedback_text": "Review the full study"},
            headers=self.headers,
        )
        self.assertEqual(feedback.status_code, 200, feedback.text)
        with SessionLocal() as db:
            first_image_id = db.query(StudyImage.id).filter(
                StudyImage.study_id == self.study_id
            ).scalar()
        first_thumb = self.client.post(
            "/feedback",
            json={"image_id": first_image_id, "feedback": 1},
            headers=self.headers,
        )
        self.assertEqual(first_thumb.status_code, 200, first_thumb.text)

        second_patient_response = self.client.post(
            "/patients",
            json={"full_name": "Second Feedback Patient", "age": 52, "sex": "M"},
            headers=self.headers,
        )
        self.assertEqual(second_patient_response.status_code, 200, second_patient_response.text)
        second_patient_id = second_patient_response.json()["id"]
        try:
            with SessionLocal() as db:
                second_study = Study(
                    patient_id=second_patient_id,
                    study_number=1,
                    feedback_label=0,
                    feedback_text="No thrombus identified",
                )
                db.add(second_study)
                db.flush()
                db.add(
                    StudyImage(
                        study_id=second_study.id,
                        filename="second-frame.png",
                        content_type="image/png",
                        prediction_label="non-thrombus",
                        prediction_score=0.2,
                        feedback=0,
                    )
                )
                db.commit()

            selected_ids = [self.patient_id, second_patient_id]
            excel = self.client.get(
                "/patients/reports.xlsx",
                params=[("selected_ids", patient_id) for patient_id in selected_ids],
                headers=self.headers,
            )
            self.assertEqual(excel.status_code, 200, excel.text)
            self.assertIn("dait-patient-records.xlsx", excel.headers["content-disposition"])
            workbook = load_workbook(io.BytesIO(excel.content), read_only=True, data_only=True)
            self.assertEqual(workbook["Patients"].max_row, 3)
            self.assertEqual(workbook["Studies"].max_row, 3)
            self.assertEqual(workbook["Frames"].max_row, 3)
            self.assertEqual(
                {workbook["Patients"].cell(row, 3).value for row in (2, 3)},
                {"Feedback Patient", "Second Feedback Patient"},
            )
            self.assertEqual(
                {workbook["Studies"].cell(row, 5).value for row in (2, 3)},
                {"Thrombus", "No thrombus"},
            )
            self.assertEqual(
                {workbook["Frames"].cell(row, 13).value for row in (2, 3)},
                {"Thrombus", "Non-thrombus"},
            )
            workbook.close()

            pdf = self.client.get(
                "/patients/reports.pdf",
                params=[("selected_ids", patient_id) for patient_id in selected_ids],
                headers=self.headers,
            )
            self.assertEqual(pdf.status_code, 200, pdf.text)
            self.assertIn("dait-complete-patient-report.pdf", pdf.headers["content-disposition"])
            decoded_pdf = _decoded_pdf_content(pdf.content)
            self.assertIn(b"Feedback Patient", decoded_pdf)
            self.assertIn(b"Second Feedback Patient", decoded_pdf)
            self.assertIn(b"DOCTOR'S FINAL RESULT", decoded_pdf)
            self.assertIn(b"Thrombus", decoded_pdf)
            self.assertIn(b"No thrombus", decoded_pdf)
            self.assertIn(b"DOCTOR'S PRESCRIPTION", decoded_pdf)
            self.assertIn(b"Review the full study", decoded_pdf)
            self.assertIn(b"No thrombus identified", decoded_pdf)
            self.assertNotIn(b"Frame thumb labels", decoded_pdf)
        finally:
            self.client.delete(f"/patients/{second_patient_id}", headers=self.headers)

    def test_continuing_a_study_appends_frames_instead_of_creating_a_new_study(self):
        image_buffer = io.BytesIO()
        Image.new("RGB", (16, 16), color=(20, 40, 60)).save(image_buffer, format="PNG")
        image_bytes = image_buffer.getvalue()
        prediction = PredictionResult(label="non-thrombus", score=0.8, boxes=[])

        with SessionLocal() as db:
            db.query(Study).filter(Study.id == self.study_id).update(
                {"screening_complete": True}
            )
            db.commit()

        with patch("app.main.predict", return_value=prediction):
            response = self.client.post(
                "/studies/predict",
                data={"patient_id": str(self.patient_id), "study_id": str(self.study_id)},
                files=[("files", ("next-frame.png", image_bytes, "image/png"))],
                headers=self.headers,
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["study_id"], self.study_id)
        self.assertEqual(len(response.json()["images"]), 2)
        self.assertEqual(
            self.client.get(f"/studies/{self.study_id}", headers=self.headers).json()["images"][-1]["filename"],
            "next-frame.png",
        )
        self.assertFalse(
            self.client.get(f"/studies/{self.study_id}", headers=self.headers).json()["screening_complete"]
        )

    def test_per_image_feedback_is_saved_without_updating_the_model(self):
        with SessionLocal() as db:
            image_id = db.query(StudyImage.id).filter(StudyImage.study_id == self.study_id).scalar()

        response = self.client.post(
            "/feedback",
            json={"image_id": image_id, "feedback": 0},
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertFalse(response.json()["model_updated"])
        study = self.client.get(f"/studies/{self.study_id}", headers=self.headers)
        self.assertEqual(study.json()["images"][0]["feedback"], 0)

    def test_radiologist_image_review_is_saved_without_exposing_internal_labels_in_patient_report(self):
        study = self.client.get(f"/studies/{self.study_id}", headers=self.headers).json()
        image_id = study["images"][0]["image_id"]
        response = self.client.put(
            f"/study-images/{image_id}/clinical-feedback",
            json={"clinical_label": 1},
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["clinical_label"], 1)
        self.assertFalse(response.json()["model_updated"])

        saved_study = self.client.get(f"/studies/{self.study_id}", headers=self.headers)
        self.assertEqual(saved_study.json()["images"][0]["clinical_label"], 1)

        study_feedback = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={"feedback_label": 1, "feedback_text": "Reviewed complete study"},
            headers=self.headers,
        )
        self.assertEqual(study_feedback.status_code, 200, study_feedback.text)
        report = self.client.get(f"/studies/{self.study_id}/report.pdf", headers=self.headers)
        self.assertEqual(report.status_code, 200, report.text)
        decoded_report = _decoded_pdf_content(report.content)
        self.assertNotIn(b"Radiologist image review", decoded_report)
        self.assertNotIn(b"Frame thumb labels", decoded_report)

    def test_non_radiologist_cannot_save_clinical_image_finding(self):
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Non Radiologist",
                "email": f"non-radiologist-{uuid.uuid4().hex[:8]}@dait.com",
                "password": "StrongPass123!",
                "role": "doctor",
                "pin": "1234",
            },
        )
        self.assertEqual(signup.status_code, 200, signup.text)
        doctor_headers = {"Authorization": f"Bearer {signup.json()['access_token']}"}
        with SessionLocal() as db:
            image_id = db.query(StudyImage.id).filter(StudyImage.study_id == self.study_id).scalar()

        response = self.client.put(
            f"/study-images/{image_id}/clinical-feedback",
            json={"clinical_label": 0},
            headers=doctor_headers,
        )
        self.assertEqual(response.status_code, 403, response.text)

    def test_candidate_activation_requires_clinical_validation_confirmation(self):
        job_id = str(uuid.uuid4())
        with tempfile.TemporaryDirectory() as temporary_directory:
            storage_root = Path(temporary_directory)
            candidate_path = (
                storage_root
                / "models"
                / f"user-{self.user_id}"
                / "candidates"
                / job_id
                / "thrombus_model.onnx"
            )
            candidate_path.parent.mkdir(parents=True)
            candidate_path.write_bytes(b"candidate")
            with SessionLocal() as db:
                db.add(
                    ModelTrainingJob(
                        id=job_id,
                        user_id=self.user_id,
                        study_id=self.study_id,
                        status="candidate_ready",
                        detail="Ready",
                        candidate_path=str(candidate_path),
                    )
                )
                db.commit()

            with patch("app.main._storage_root", return_value=storage_root):
                not_confirmed = self.client.post(
                    f"/model-training/jobs/{job_id}/activate",
                    json={"clinical_validation_confirmed": False},
                    headers=self.headers,
                )
                self.assertEqual(not_confirmed.status_code, 422, not_confirmed.text)

                activated = self.client.post(
                    f"/model-training/jobs/{job_id}/activate",
                    json={"clinical_validation_confirmed": True},
                    headers=self.headers,
                )
                self.assertEqual(activated.status_code, 200, activated.text)
                self.assertTrue(activated.json()["model_updated"])
                self.assertTrue(
                    (storage_root / "models" / f"user-{self.user_id}" / "thrombus_model.onnx").is_file()
                )

    def test_analytics_separates_ai_findings_and_user_feedback(self):
        with SessionLocal() as db:
            image_id = db.query(StudyImage.id).filter(StudyImage.study_id == self.study_id).scalar()

        image_feedback = self.client.post(
            "/feedback",
            json={"image_id": image_id, "feedback": 1},
            headers=self.headers,
        )
        self.assertEqual(image_feedback.status_code, 200, image_feedback.text)
        study_feedback = self.client.put(
            f"/studies/{self.study_id}/feedback",
            json={"feedback_label": 0, "feedback_text": "No thrombus for this study"},
            headers=self.headers,
        )
        self.assertEqual(study_feedback.status_code, 200, study_feedback.text)

        response = self.client.get("/analytics", headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        metrics = response.json()["metrics"]
        self.assertEqual(metrics["thrombus"], 1)
        self.assertEqual(metrics["non_thrombus"], 0)
        self.assertEqual(metrics["thumb_up"], 1)
        self.assertEqual(metrics["thumb_down"], 0)
        self.assertEqual(metrics["study_thrombus"], 0)
        self.assertEqual(metrics["study_non_thrombus"], 1)

        timeline_point = response.json()["timeline"][-1]
        self.assertEqual(timeline_point["thrombus"], 1)
        self.assertEqual(timeline_point["thumb_up"], 1)
        self.assertEqual(timeline_point["study_non_thrombus"], 1)
        self.assertIn("Non-thrombus: No thrombus for this study", timeline_point["prescription_remarks"])

    def test_analytics_counts_ai_prediction_once_per_study_when_any_frame_is_positive(self):
        with SessionLocal() as db:
            db.add(
                StudyImage(
                    study_id=self.study_id,
                    filename="second-frame.png",
                    content_type="image/png",
                    prediction_label="non-thrombus",
                    prediction_score=0.9,
                )
            )
            db.commit()

        response = self.client.get("/analytics", headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        metrics = response.json()["metrics"]
        self.assertEqual(metrics["ai_study_thrombus"], 1)
        self.assertEqual(metrics["ai_study_non_thrombus"], 0)

        timeline_point = response.json()["timeline"][-1]
        self.assertEqual(timeline_point["ai_study_thrombus"], 1)
        self.assertEqual(timeline_point["ai_study_non_thrombus"], 0)

    def test_analytics_cross_tabs_ai_study_results_by_gender_once_per_study(self):
        male_patient = self.client.post(
            "/patients",
            json={"full_name": "Male Analytics Patient", "age": 52, "sex": "M"},
            headers=self.headers,
        )
        self.assertEqual(male_patient.status_code, 200, male_patient.text)
        male_patient_id = male_patient.json()["id"]

        try:
            with SessionLocal() as db:
                female_non_thrombus_study = Study(patient_id=self.patient_id, study_number=2)
                male_thrombus_study = Study(patient_id=male_patient_id, study_number=1)
                male_non_thrombus_study = Study(patient_id=male_patient_id, study_number=2)
                db.add_all([
                    female_non_thrombus_study,
                    male_thrombus_study,
                    male_non_thrombus_study,
                ])
                db.flush()
                db.add_all([
                    StudyImage(
                        study_id=female_non_thrombus_study.id,
                        filename="female-non-thrombus.png",
                        content_type="image/png",
                        prediction_label="non-thrombus",
                        prediction_score=0.9,
                    ),
                    *[
                        StudyImage(
                            study_id=male_thrombus_study.id,
                            filename=f"male-thrombus-{index}.png",
                            content_type="image/png",
                            prediction_label=label,
                            prediction_score=0.9,
                        )
                        for index, label in enumerate(
                            ["non-thrombus", "thrombus", "non-thrombus", "non-thrombus"],
                            start=1,
                        )
                    ],
                    *[
                        StudyImage(
                            study_id=male_non_thrombus_study.id,
                            filename=f"male-non-thrombus-{index}.png",
                            content_type="image/png",
                            prediction_label="non-thrombus",
                            prediction_score=0.9,
                        )
                        for index in range(1, 5)
                    ],
                ])
                db.commit()

            response = self.client.get("/analytics", headers=self.headers)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(
                response.json()["gender_study_distribution"],
                {
                    "male_thrombus": 1,
                    "male_non_thrombus": 1,
                    "female_thrombus": 1,
                    "female_non_thrombus": 1,
                    "other_thrombus": 0,
                    "other_non_thrombus": 0,
                },
            )
        finally:
            self.client.delete(f"/patients/{male_patient_id}", headers=self.headers)

    def test_analytics_filters_timeline_and_gender_distribution(self):
        response = self.client.get("/analytics", headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()
        self.assertEqual(payload["gender_distribution"]["female_patients"], 1)
        self.assertEqual(payload["gender_distribution"]["male_patients"], 0)
        self.assertEqual(
            payload["gender_study_distribution"]["female_thrombus"],
            1,
        )
        self.assertTrue(payload["timeline"])

        day = payload["timeline"][0]["day"]
        filters = [
            {"patient_id": self.patient_id},
            {"year": int(day[:4])},
            {"month": day[:7]},
            {"day": day},
            {"patient_id": self.patient_id, "month": day[:7]},
        ]
        for params in filters:
            with self.subTest(params=params):
                filtered = self.client.get("/analytics", params=params, headers=self.headers)
                self.assertEqual(filtered.status_code, 200, filtered.text)
                self.assertEqual(filtered.json()["timeline"], payload["timeline"])
                self.assertEqual(
                    filtered.json()["gender_distribution"]["female_patients"],
                    1,
                )
                self.assertEqual(
                    filtered.json()["gender_study_distribution"]["female_thrombus"],
                    1,
                )
