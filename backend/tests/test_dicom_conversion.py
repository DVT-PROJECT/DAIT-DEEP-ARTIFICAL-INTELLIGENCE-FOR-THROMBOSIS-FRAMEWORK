import unittest
from datetime import datetime
from io import BytesIO
import json
from pathlib import Path
import tempfile
import uuid
import zipfile

import numpy as np
from PIL import Image
from pydicom import dcmread
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, SecondaryCaptureImageStorage, generate_uid
from fastapi.testclient import TestClient

from app.dicom_conversion import create_secondary_capture, dicom_to_png, dicom_to_png_frames
from app.db import SessionLocal
from app.main import _ensure_dicom_for_image, _scan_batch_root, app
from app.ml import PredictionResult
from app.models import Patient, ScanBatchJob, Study, StudyImage, User
from app.schemas import PatientCreate, UserCreate
from unittest.mock import patch


def _create_multiframe_dicom(frame_count: int = 2, rows: int = 2, columns: int = 3) -> bytes:
    file_meta = FileMetaDataset()
    file_meta.MediaStorageSOPClassUID = SecondaryCaptureImageStorage
    file_meta.MediaStorageSOPInstanceUID = generate_uid()
    file_meta.TransferSyntaxUID = ExplicitVRLittleEndian
    dataset = FileDataset(None, {}, file_meta=file_meta, preamble=b"\0" * 128)
    dataset.SOPClassUID = file_meta.MediaStorageSOPClassUID
    dataset.SOPInstanceUID = file_meta.MediaStorageSOPInstanceUID
    dataset.Modality = "OT"
    dataset.Rows = rows
    dataset.Columns = columns
    dataset.SamplesPerPixel = 1
    dataset.PhotometricInterpretation = "MONOCHROME2"
    dataset.BitsAllocated = 8
    dataset.BitsStored = 8
    dataset.HighBit = 7
    dataset.PixelRepresentation = 0
    dataset.NumberOfFrames = frame_count
    frame_values = np.linspace(0, 255, frame_count, dtype=np.uint8)
    pixels = np.broadcast_to(frame_values[:, None, None], (frame_count, rows, columns)).copy()
    dataset.PixelData = pixels.tobytes()
    output = BytesIO()
    dataset.save_as(output, enforce_file_format=True)
    return output.getvalue()


class DicomConversionTests(unittest.TestCase):
    def test_creates_secondary_capture_with_patient_metadata_and_pixels(self):
        source = BytesIO()
        Image.new("RGB", (2, 1), color=(12, 34, 56)).save(source, format="PNG")

        encoded = create_secondary_capture(
            source.getvalue(),
            patient_name="Example Patient",
            patient_id="SUBJECT-42",
            age=52,
            sex="F",
            height_cm=170,
            weight_kg=65.5,
            notes="Test notes",
            study_uid="1.2.826.0.1.3680043.10.543.1",
            series_uid="1.2.826.0.1.3680043.10.543.2",
            study_number=4,
            instance_number=8,
            source_filename="frame.png",
            created_at=datetime(2026, 6, 1, 12, 30),
        )

        dataset = dcmread(BytesIO(encoded))
        self.assertEqual(dataset.SOPClassUID, SecondaryCaptureImageStorage)
        self.assertEqual(dataset.PatientID, "SUBJECT-42")
        self.assertEqual(dataset.PatientAge, "052Y")
        self.assertEqual(dataset.PatientSex, "F")
        self.assertEqual(dataset.PatientSize, "1.700")
        self.assertEqual(dataset.PatientWeight, "65.50")
        self.assertEqual(dataset.Rows, 1)
        self.assertEqual(dataset.Columns, 2)
        self.assertEqual(
            np.frombuffer(dataset.PixelData, dtype=np.uint8).reshape((1, 2, 3))[0, 0].tolist(),
            [12, 34, 56],
        )
        private = dataset.private_block(0x0011, "DAIT_PATIENT_FIELDS")
        self.assertEqual(str(private[0x01].value), "Test notes")

    def test_reads_single_frame_dicom_as_an_rgb_png_preview(self):
        source = BytesIO()
        Image.new("RGB", (4, 3), color=(12, 34, 56)).save(source, format="PNG")
        dicom_bytes = create_secondary_capture(
            source.getvalue(),
            patient_name="Example Patient",
            patient_id="SUBJECT-42",
            age=52,
            sex="F",
            height_cm=None,
            weight_kg=None,
            notes=None,
            study_uid="1.2.826.0.1.3680043.10.543.1",
            series_uid="1.2.826.0.1.3680043.10.543.2",
            study_number=4,
            instance_number=8,
            source_filename="frame.png",
            created_at=datetime(2026, 6, 1, 12, 30),
        )

        png_bytes, width, height = dicom_to_png(dicom_bytes)
        with Image.open(BytesIO(png_bytes)) as preview:
            self.assertEqual(preview.mode, "RGB")
            self.assertEqual(preview.getpixel((0, 0)), (12, 34, 56))
        self.assertEqual((width, height), (4, 3))

    def test_reads_all_frames_from_multiframe_dicom(self):
        frames = dicom_to_png_frames(_create_multiframe_dicom())

        self.assertEqual(len(frames), 2)
        for png_bytes, width, height in frames:
            self.assertEqual((width, height), (3, 2))
            with Image.open(BytesIO(png_bytes)) as preview:
                self.assertEqual(preview.mode, "RGB")
                self.assertEqual(preview.size, (3, 2))
        with Image.open(BytesIO(frames[0][0])) as first_frame:
            self.assertEqual(first_frame.getpixel((0, 0)), (0, 0, 0))
        with Image.open(BytesIO(frames[1][0])) as second_frame:
            self.assertEqual(second_frame.getpixel((0, 0)), (255, 255, 255))

        with self.assertRaisesRegex(ValueError, "Multi-frame DICOM"):
            dicom_to_png(_create_multiframe_dicom())

    def test_decodes_multiframe_dicom_above_previous_aggregate_pixel_limit(self):
        frames = dicom_to_png_frames(
            _create_multiframe_dicom(frame_count=3, rows=3500, columns=3500),
        )

        self.assertEqual(len(frames), 3)
        self.assertTrue(all((width, height) == (3500, 3500) for _, width, height in frames))

    def test_rejects_converted_dicom_frames_over_output_budget(self):
        with self.assertRaisesRegex(ValueError, "output size limit"):
            dicom_to_png_frames(
                _create_multiframe_dicom(),
                max_total_output_bytes=1,
            )


class PatientMetadataValidationTests(unittest.TestCase):
    def test_accepts_optional_patient_metadata_and_rejects_invalid_measurement(self):
        payload = PatientCreate(
            full_name="Example Patient",
            age=52,
            sex="F",
            height_cm=170,
            weight_kg=65.5,
        )
        self.assertEqual(payload.sex, "F")
        tall_payload = PatientCreate(
            full_name="Tall Patient",
            age=52,
            sex="F",
            height_cm=274.32,
        )
        self.assertEqual(tall_payload.height_cm, 274.32)
        with self.assertRaises(ValueError):
            PatientCreate(full_name="Example Patient", age=52, height_cm=400)


class SignupNameNormalizationTests(unittest.TestCase):
    def test_removes_leading_honorifics_from_saved_name(self):
        user = UserCreate(
            full_name="Dr. Mr. Abdullah Mohsin",
            email="abdullah@example.com",
            password="StrongPass123!",
            role="radiologist",
            pin="4826",
        )
        self.assertEqual(user.full_name, "Abdullah Mohsin")


class DicomStudyApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, client=("127.0.0.1", 12345))
        self.patient_id = None
        email = f"dicom-{uuid.uuid4().hex[:12]}@dait.com"
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "DICOM Test User",
                "email": email,
                "password": "StrongPass123!",
                "role": "radiologist",
                "pin": "4826",
            },
        )
        self.assertEqual(signup.status_code, 200, signup.text)
        self.headers = {"Authorization": f"Bearer {signup.json()['access_token']}"}
        with SessionLocal() as db:
            self.user_id = db.query(User.id).filter(User.email == email).scalar()

    def tearDown(self):
        if self.patient_id is not None:
            self.client.delete(f"/patients/{self.patient_id}", headers=self.headers)
        with SessionLocal() as db:
            db.query(User).filter(User.id == self.user_id).delete(synchronize_session=False)
            db.commit()
        self.client.close()

    def test_predict_processes_multiframe_dicom_in_batches_over_ten_frames(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Multi-frame Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]

        scan_id = str(uuid.uuid4())
        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ) as predict_mock:
            response = self.client.post(
                "/studies/predict",
                headers={**self.headers, "X-Scan-Id": scan_id},
                data={"patient_id": str(self.patient_id)},
                files=[("files", ("ultrasound.dcm", _create_multiframe_dicom(12), "application/dicom"))],
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(predict_mock.call_count, 12)
        study = response.json()
        self.assertEqual(len(study["images"]), 12)
        self.assertEqual(
            [image["filename"] for image in study["images"]],
            [f"ultrasound_frame_{frame_number:03d}.png" for frame_number in range(1, 13)],
        )
        self.assertTrue(all(image["has_dicom"] for image in study["images"]))
        progress = self.client.get(f"/studies/predict-progress/{scan_id}", headers=self.headers)
        self.assertEqual(progress.status_code, 200, progress.text)
        self.assertEqual(progress.json()["total_frames"], 12)
        self.assertEqual(progress.json()["batch_number"], 2)
        self.assertEqual(progress.json()["total_batches"], 2)

        study_id = study["study_id"]
        review = self.client.put(
            f"/studies/{study_id}/feedback",
            json={"feedback_label": 0, "feedback_text": "No thrombus identified"},
            headers=self.headers,
        )
        self.assertEqual(review.status_code, 200, review.text)

        with SessionLocal() as db:
            study_record = db.get(Study, study_id)
            patient_record = db.get(Patient, self.patient_id)
            image_records = (
                db.query(StudyImage)
                .filter(StudyImage.study_id == study_id)
                .order_by(StudyImage.id.asc())
                .all()
            )
            frame_datasets = [
                dcmread(BytesIO(_ensure_dicom_for_image(image, patient_record, study_record)))
                for image in image_records
            ]
        self.assertEqual(len(frame_datasets), 12)
        self.assertTrue(all(int(getattr(dataset, "NumberOfFrames", 1)) == 1 for dataset in frame_datasets))
        self.assertEqual(len({str(dataset.SOPInstanceUID) for dataset in frame_datasets}), 12)

        archive_response = self.client.get(f"/studies/{study_id}/dicom.zip", headers=self.headers)
        self.assertEqual(archive_response.status_code, 200, archive_response.text)
        with zipfile.ZipFile(BytesIO(archive_response.content)) as archive:
            dicom_datasets = [
                dcmread(BytesIO(archive.read(name)))
                for name in archive.namelist()
                if name.endswith(".dcm")
            ]
        self.assertEqual(len(dicom_datasets), 1)
        self.assertEqual(int(dicom_datasets[0].NumberOfFrames), 12)

    def test_scan_queue_appends_ten_frame_batches_to_one_resumable_study(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Queued Batch Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        scan_job_id = str(uuid.uuid4())

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ) as predict_mock:
            first_response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={"patient_id": str(self.patient_id), "scan_job_id": scan_job_id},
                files=[("files", ("queued.dcm", _create_multiframe_dicom(12), "application/dicom"))],
            )
            self.assertEqual(first_response.status_code, 201, first_response.text)
            first_study = first_response.json()
            queue_status = self.client.get(
                f"/scan-batches/{scan_job_id}",
                headers=self.headers,
            )
            self.assertFalse(queue_status.json()["next_starts_new_study"])
            self.assertEqual(len(first_study["images"]), 10)
            self.assertEqual(first_study["scan_job_id"], scan_job_id)
            self.assertEqual(first_study["batch_number"], 1)
            self.assertEqual(first_study["queued_frame_count"], 2)

            resumed_job = self.client.get(f"/scan-batches/{scan_job_id}", headers=self.headers)
            self.assertEqual(resumed_job.status_code, 200, resumed_job.text)
            self.assertEqual(resumed_job.json()["status"], "awaiting_choice")
            self.assertEqual(resumed_job.json()["current_study_id"], first_study["study_id"])

            second_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )

        self.assertEqual(second_response.status_code, 200, second_response.text)
        second_study = second_response.json()
        self.assertEqual(first_study["study_id"], second_study["study_id"])
        self.assertEqual(len(second_study["images"]), 12)
        self.assertEqual(second_study["batch_number"], 2)
        self.assertEqual(second_study["queued_frame_count"], 0)
        self.assertEqual(predict_mock.call_count, 12)

        review = self.client.put(
            f"/studies/{second_study['study_id']}/feedback",
            headers=self.headers,
            json={"feedback_label": 0, "feedback_text": "No thrombus identified"},
        )
        self.assertEqual(review.status_code, 200, review.text)
        report = self.client.get(
            f"/studies/{second_study['study_id']}/report.pdf",
            headers=self.headers,
        )
        self.assertEqual(report.status_code, 200, report.text)
        self.assertEqual(report.headers["content-type"], "application/pdf")

    def test_scan_queue_accepts_bmp_tiff_and_webp_images(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Raster Format Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        files = []
        for name, image_format, media_type in (
            ("scan.bmp", "BMP", "image/bmp"),
            ("scan.tiff", "TIFF", "image/tiff"),
            ("scan.webp", "WEBP", "image/webp"),
        ):
            content = BytesIO()
            Image.new("RGB", (2, 2), color=(1, 2, 3)).save(content, format=image_format)
            files.append(("files", (name, content.getvalue(), media_type)))
        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ) as predict_mock:
            response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={"patient_id": str(patient.json()["id"]), "scan_job_id": str(uuid.uuid4())},
                files=files,
            )
        self.assertEqual(response.status_code, 201, response.text)
        first_study = response.json()
        self.assertEqual(len(first_study["images"]), 1)

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ) as next_predict_mock:
            second_response = self.client.post(
                f"/scan-batches/{first_study['scan_job_id']}/next",
                headers=self.headers,
            )
            self.assertEqual(second_response.status_code, 200, second_response.text)
            third_response = self.client.post(
                f"/scan-batches/{first_study['scan_job_id']}/next",
                headers=self.headers,
            )
        self.assertEqual(third_response.status_code, 200, third_response.text)
        final_study = third_response.json()
        self.assertEqual(final_study["study_id"], first_study["study_id"])
        self.assertEqual(len(final_study["images"]), 3)
        self.assertEqual(predict_mock.call_count, 1)
        self.assertEqual(next_predict_mock.call_count, 2)

    def test_scan_queue_creates_a_separate_study_for_each_source_file(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Separate File Studies Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        scan_job_id = str(uuid.uuid4())
        files = [
            ("files", (f"queued-{index}.dcm", _create_multiframe_dicom(1), "application/dicom"))
            for index in range(1, 4)
        ]

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ) as predict_mock:
            first_response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={"patient_id": str(self.patient_id), "scan_job_id": scan_job_id},
                files=files,
            )
            self.assertEqual(first_response.status_code, 201, first_response.text)
            first_study = first_response.json()
            self.assertEqual(len(first_study["images"]), 1)
            self.assertEqual(first_study["queued_frame_count"], 2)

            second_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )
            self.assertEqual(second_response.status_code, 200, second_response.text)
            second_study = second_response.json()
            self.assertNotEqual(first_study["study_id"], second_study["study_id"])
            self.assertEqual(len(second_study["images"]), 1)

            first_review = self.client.get(
                f"/studies/{first_study['study_id']}",
                headers=self.headers,
            )
            self.assertEqual(first_review.status_code, 200, first_review.text)
            self.assertIsNone(first_review.json()["scan_job_id"])
            self.assertEqual(first_review.json()["queued_frame_count"], 0)

            studies_response = self.client.get("/studies", headers=self.headers)
            self.assertEqual(studies_response.status_code, 200, studies_response.text)
            studies_by_id = {
                study["study_id"]: study
                for study in studies_response.json()
            }
            self.assertEqual(studies_by_id[first_study["study_id"]]["queued_frame_count"], 0)
            self.assertEqual(studies_by_id[second_study["study_id"]]["queued_frame_count"], 1)

            third_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )

        self.assertEqual(third_response.status_code, 200, third_response.text)
        third_study = third_response.json()
        self.assertNotEqual(second_study["study_id"], third_study["study_id"])
        self.assertEqual(third_study["queued_frame_count"], 0)
        self.assertEqual(third_study["scan_job_status"], "completed")
        self.assertEqual(predict_mock.call_count, 3)

    def test_scan_queue_groups_multiple_image_sources_into_one_study(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Image Set Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        scan_job_id = str(uuid.uuid4())
        files = []
        for index in range(1, 4):
            image = BytesIO()
            Image.new("RGB", (16, 16), color=(index * 20, 40, 60)).save(image, format="PNG")
            files.append(("files", (f"frame-{index}.png", image.getvalue(), "image/png")))

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ) as predict_mock:
            first_response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={"patient_id": str(self.patient_id), "scan_job_id": scan_job_id},
                files=files,
            )
            self.assertEqual(first_response.status_code, 201, first_response.text)
            first_study = first_response.json()
            self.assertEqual(len(first_study["images"]), 1)

            second_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )
            self.assertEqual(second_response.status_code, 200, second_response.text)
            second_study = second_response.json()
            self.assertEqual(second_study["study_id"], first_study["study_id"])
            self.assertEqual(len(second_study["images"]), 2)

            third_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )
            self.assertEqual(third_response.status_code, 200, third_response.text)

        final_study = third_response.json()
        self.assertEqual(final_study["study_id"], first_study["study_id"])
        self.assertEqual(len(final_study["images"]), 3)
        self.assertTrue(all(image["has_dicom"] for image in final_study["images"]))
        self.assertEqual(predict_mock.call_count, 3)

        studies = self.client.get("/studies", headers=self.headers)
        self.assertEqual(studies.status_code, 200, studies.text)
        self.assertEqual(
            [study["study_id"] for study in studies.json() if study["patient_id"] == self.patient_id],
            [first_study["study_id"]],
        )
        video = self.client.get(
            f"/studies/{first_study['study_id']}/video.mp4?fps=1",
            headers=self.headers,
        )
        self.assertEqual(video.status_code, 200, video.text)
        self.assertEqual(video.headers["content-type"], "video/mp4")
        self.assertGreater(len(video.content), 0)

    def test_scan_queue_groups_selected_frames_into_one_study(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Grouped Source Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        scan_job_id = str(uuid.uuid4())
        files = []
        for index in range(1, 4):
            image = BytesIO()
            Image.new("RGB", (16, 16), color=(index * 20, 40, 60)).save(image, format="PNG")
            files.append(("files", (f"frame-{index}.png", image.getvalue(), "image/png")))

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ):
            first_response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={
                    "patient_id": str(self.patient_id),
                    "scan_job_id": scan_job_id,
                    "source_groups": ["study-frames", "study-frames", "study-frames"],
                },
                files=files,
            )
            self.assertEqual(first_response.status_code, 201, first_response.text)
            first_study = first_response.json()

            second_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )
            self.assertEqual(second_response.status_code, 200, second_response.text)
            second_study = second_response.json()
            self.assertEqual(second_study["study_id"], first_study["study_id"])

            third_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )
        self.assertEqual(third_response.status_code, 200, third_response.text)
        third_study = third_response.json()
        self.assertEqual(third_study["study_id"], first_study["study_id"])
        self.assertEqual(len(third_study["images"]), 3)

    def test_scan_queue_marks_individual_sources_as_next_studies(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Separate Source Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        scan_job_id = str(uuid.uuid4())
        files = []
        for index in range(1, 3):
            image = BytesIO()
            Image.new("RGB", (16, 16), color=(index * 20, 40, 60)).save(image, format="PNG")
            files.append(("files", (f"source-{index}.png", image.getvalue(), "image/png")))

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ):
            first_response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={
                    "patient_id": str(self.patient_id),
                    "scan_job_id": scan_job_id,
                    "source_groups": ["source-1", "source-2"],
                },
                files=files,
            )
            self.assertEqual(first_response.status_code, 201, first_response.text)
            first_study = first_response.json()
            queue_status = self.client.get(
                f"/scan-batches/{scan_job_id}",
                headers=self.headers,
            )
            self.assertTrue(queue_status.json()["next_starts_new_study"])

            next_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )
        self.assertEqual(next_response.status_code, 200, next_response.text)
        self.assertNotEqual(next_response.json()["study_id"], first_study["study_id"])

    def test_deleting_patient_removes_pending_scan_job_and_sources(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Pending Scan Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        scan_job_id = str(uuid.uuid4())

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ):
            response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={"patient_id": str(self.patient_id), "scan_job_id": scan_job_id},
                files=[("files", ("queued.dcm", _create_multiframe_dicom(12), "application/dicom"))],
            )
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(response.json()["queued_frame_count"], 2)
        source_root = _scan_batch_root(scan_job_id)
        self.assertTrue(source_root.exists())

        deleted = self.client.delete(f"/patients/{self.patient_id}", headers=self.headers)
        self.assertEqual(deleted.status_code, 200, deleted.text)
        self.patient_id = None
        self.assertFalse(source_root.exists())
        with SessionLocal() as db:
            self.assertIsNone(db.get(ScanBatchJob, scan_job_id))

    def test_scan_queue_accepts_one_dicom_over_1000_frames_in_ten_frame_batches(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={"full_name": "Large Queued Patient", "age": 46, "sex": "F"},
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        scan_job_id = str(uuid.uuid4())

        with patch(
            "app.main.predict",
            return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[]),
        ) as predict_mock:
            first_response = self.client.post(
                "/scan-batches/start",
                headers=self.headers,
                data={"patient_id": str(self.patient_id), "scan_job_id": scan_job_id},
                files=[("files", ("large-queue.dcm", _create_multiframe_dicom(1001), "application/dicom"))],
            )
            self.assertEqual(first_response.status_code, 201, first_response.text)
            first_study = first_response.json()
            self.assertEqual(len(first_study["images"]), 10)
            self.assertEqual(first_study["queued_frame_count"], 991)

            second_response = self.client.post(
                f"/scan-batches/{scan_job_id}/next",
                headers=self.headers,
            )
            self.assertEqual(second_response.status_code, 200, second_response.text)
            second_study = second_response.json()
            self.assertEqual(first_study["study_id"], second_study["study_id"])
            self.assertEqual(len(second_study["images"]), 20)
            self.assertEqual(second_study["batch_number"], 2)
            self.assertEqual(second_study["queued_frame_count"], 981)

            finish_response = self.client.post(
                f"/scan-batches/{scan_job_id}/finish",
                headers=self.headers,
            )

        self.assertEqual(finish_response.status_code, 200, finish_response.text)
        self.assertEqual(finish_response.json()["status"], "finished")
        self.assertEqual(finish_response.json()["queued_frame_count"], 0)
        self.assertEqual(predict_mock.call_count, 20)

    def test_patient_fields_are_persisted_and_study_exports_dicom(self):
        patient = self.client.post(
            "/patients",
            headers=self.headers,
            json={
                "full_name": "DICOM Test Patient",
                "age": 46,
                "sex": "F",
                "height_cm": 168,
                "weight_kg": 63.5,
                "dvt_year": 2021,
                "notes": "Clinical notes for DICOM.",
            },
        )
        self.assertEqual(patient.status_code, 200, patient.text)
        self.patient_id = patient.json()["id"]
        self.assertEqual(patient.json()["sex"], "F")

        source = BytesIO()
        Image.new("RGB", (16, 16), color=(20, 40, 60)).save(source, format="PNG")
        with patch("app.main.predict", return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[])):
            study = self.client.post(
                "/studies/predict",
                headers=self.headers,
                data={"patient_id": str(self.patient_id)},
                files=[("files", ("frame.png", source.getvalue(), "image/png"))],
            )
        self.assertEqual(study.status_code, 200, study.text)
        study_id = study.json()["study_id"]
        image_id = study.json()["images"][0]["image_id"]
        self.assertTrue(study.json()["images"][0]["has_dicom"])

        unreviewed_archive_response = self.client.get(
            f"/studies/{study_id}/dicom.zip",
            headers=self.headers,
        )
        self.assertEqual(unreviewed_archive_response.status_code, 409, unreviewed_archive_response.text)
        thumb_feedback = self.client.post(
            "/feedback",
            json={"image_id": image_id, "feedback": 1},
            headers=self.headers,
        )
        self.assertEqual(thumb_feedback.status_code, 200, thumb_feedback.text)
        with SessionLocal() as db:
            study_record = db.get(Study, study_id)
            study_record.feedback_text = "Prescription without result label"
            db.commit()
        prescription_only_archive = self.client.get(
            f"/studies/{study_id}/dicom.zip",
            headers=self.headers,
        )
        self.assertEqual(prescription_only_archive.status_code, 200, prescription_only_archive.text)
        with zipfile.ZipFile(BytesIO(prescription_only_archive.content)) as archive:
            prescription_only_dataset = dcmread(BytesIO(archive.read(archive.namelist()[0])))
        self.assertIn("Study result: Not provided", prescription_only_dataset.StudyComments)

        review = self.client.put(
            f"/studies/{study_id}/feedback",
            json={"feedback_label": 1, "feedback_text": "Reviewed complete study"},
            headers=self.headers,
        )
        self.assertEqual(review.status_code, 200, review.text)
        archive_response = self.client.get(f"/studies/{study_id}/dicom.zip", headers=self.headers)
        self.assertEqual(archive_response.status_code, 200, archive_response.text)
        with zipfile.ZipFile(BytesIO(archive_response.content)) as archive:
            dataset = dcmread(BytesIO(archive.read(archive.namelist()[0])))
        self.assertTrue(dataset.PatientID.startswith("DAIT-"))
        self.assertEqual(dataset.PatientSex, "F")
        self.assertEqual(dataset.PatientSize, "1.680")
        self.assertEqual(dataset.PatientWeight, "63.50")
        self.assertEqual(dataset.TimezoneOffsetFromUTC, "+0500")
        self.assertEqual(dataset.StudyDate, dataset.ContentDate)
        self.assertIn("Previous DVT year: 2021", dataset.AdditionalPatientHistory)
        self.assertIn("Clinical notes: Clinical notes for DICOM.", dataset.AdditionalPatientHistory)
        self.assertEqual(dataset.PatientComments, "Clinical notes for DICOM.")
        self.assertEqual(int(dataset.NumberOfFrames), 1)
        self.assertIn("Study result: Thrombus", dataset.StudyComments)
        self.assertIn("Prescription: Reviewed complete study", dataset.StudyComments)
        self.assertIn("thumbs up: 1", dataset.ImageComments)
        review_metadata = json.loads(
            str(dataset.private_block(0x0011, "DAIT_REVIEW_METADATA")[0x01].value)
        )
        self.assertEqual(review_metadata["study_result"], "Thrombus")
        self.assertEqual(review_metadata["prescription"], "Reviewed complete study")
        self.assertEqual(review_metadata["frames"][0]["thumb_feedback"], "Thumbs up")
        self.assertEqual(str(dataset.private_block(0x0011, "DAIT_PATIENT_FIELDS")[0x01].value), "Clinical notes for DICOM.")
        patient_archive_response = self.client.get(
            "/patients/records.zip",
            params={"selected_ids": self.patient_id},
            headers=self.headers,
        )
        self.assertEqual(patient_archive_response.status_code, 200, patient_archive_response.text)
        with zipfile.ZipFile(BytesIO(patient_archive_response.content)) as archive:
            dicom_files = [name for name in archive.namelist() if name.endswith(".dcm")]
            self.assertEqual(len(dicom_files), 1)
            patient_dataset = dcmread(BytesIO(archive.read(dicom_files[0])))
            self.assertEqual(int(patient_dataset.NumberOfFrames), 1)
            self.assertIn("Study result: Thrombus", patient_dataset.StudyComments)
            self.assertIn("Prescription: Reviewed complete study", patient_dataset.StudyComments)

        original_dicom = create_secondary_capture(
            source.getvalue(),
            patient_name="Existing DICOM Patient",
            patient_id="EXISTING-77",
            age=40,
            sex="O",
            height_cm=None,
            weight_kg=None,
            notes=None,
            study_uid="1.2.826.0.1.3680043.10.543.7",
            series_uid="1.2.826.0.1.3680043.10.543.8",
            study_number=7,
            instance_number=1,
            source_filename="source.png",
            created_at=datetime(2026, 6, 1, 12, 30),
        )
        original_dataset = dcmread(BytesIO(original_dicom))
        self.assertEqual(original_dataset.StudyDate, "20260601")
        self.assertEqual(original_dataset.StudyTime[:6], "173000")
        self.assertEqual(original_dataset.TimezoneOffsetFromUTC, "+0500")
        with patch("app.main.predict", return_value=PredictionResult(label="non-thrombus", score=0.8, boxes=[])):
            dicom_study = self.client.post(
                "/studies/predict",
                headers=self.headers,
                data={"patient_id": str(self.patient_id)},
                files=[("files", ("source.dcm", original_dicom, "application/dicom"))],
            )
        self.assertEqual(dicom_study.status_code, 200, dicom_study.text)
        dicom_study_id = dicom_study.json()["study_id"]
        dicom_image = dicom_study.json()["images"][0]
        self.assertTrue(dicom_image["has_dicom"])
        preview = self.client.get(f"/study-images/{dicom_image['image_id']}/file", headers=self.headers)
        self.assertEqual(preview.status_code, 200, preview.text)
        self.assertEqual(preview.headers["content-type"], "image/png")
        dicom_study_review = self.client.put(
            f"/studies/{dicom_study_id}/feedback",
            json={"feedback_label": 0, "feedback_text": "No thrombus identified"},
            headers=self.headers,
        )
        self.assertEqual(dicom_study_review.status_code, 200, dicom_study_review.text)
        with zipfile.ZipFile(BytesIO(self.client.get(
            f"/studies/{dicom_study_id}/dicom.zip",
            headers=self.headers,
        ).content)) as archive:
            preserved = dcmread(BytesIO(archive.read(archive.namelist()[0])))
        self.assertEqual(preserved.PatientID, f"DAIT-{self.user_id}-{1}")
        self.assertTrue(preserved.StudyInstanceUID)

    def test_local_file_browser_lists_supported_and_unsupported_files_and_rejects_lan_clients(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            nested = root / "nested" / "deep"
            nested.mkdir(parents=True)
            Image.new("RGB", (2, 2), color=(1, 2, 3)).save(nested / "inside.png")
            unsupported_only = root / "unsupported-only"
            unsupported_only.mkdir()
            (unsupported_only / "notes.txt").write_text("not media")
            image_bytes = BytesIO()
            Image.new("RGB", (2, 2), color=(1, 2, 3)).save(image_bytes, format="PNG")
            png_bytes = image_bytes.getvalue()
            (root / "scan.png").write_bytes(png_bytes)
            (root / "scan.dcm").write_bytes(b"dicom bytes")
            for name, image_format in (
                ("scan.bmp", "BMP"),
                ("scan.dib", "BMP"),
                ("scan.tif", "TIFF"),
                ("scan.tiff", "TIFF"),
                ("scan.webp", "WEBP"),
            ):
                image_bytes = BytesIO()
                Image.new("RGB", (2, 2), color=(1, 2, 3)).save(image_bytes, format=image_format)
                (root / name).write_bytes(image_bytes.getvalue())
            (root / "ignore.txt").write_text("not media")

            listing = self.client.get(
                "/local-files/browse",
                params={"path": str(root)},
                headers=self.headers,
            )
            self.assertEqual(listing.status_code, 200, listing.text)
            self.assertEqual(
                {entry["name"] for entry in listing.json()["entries"]},
                {
                    "nested", "scan.png", "scan.dcm", "scan.bmp", "scan.dib",
                    "scan.tif", "scan.tiff", "scan.webp", "ignore.txt", "unsupported-only",
                },
            )
            supported_folder = next(
                entry for entry in listing.json()["entries"] if entry["name"] == "nested"
            )
            self.assertEqual(supported_folder["supported_files"], 1)
            self.assertEqual(supported_folder["unsupported_files"], 0)
            self.assertFalse(supported_folder["summary_truncated"])
            unsupported_folder = next(
                entry for entry in listing.json()["entries"] if entry["name"] == "unsupported-only"
            )
            self.assertEqual(unsupported_folder["supported_files"], 0)
            self.assertEqual(unsupported_folder["unsupported_files"], 1)
            self.assertFalse(unsupported_folder["summary_truncated"])
            with patch("app.main._MAX_LOCAL_DIRECTORY_SUMMARY_ENTRIES", 1):
                limited_listing = self.client.get(
                    "/local-files/browse",
                    params={"path": str(root / "nested")},
                    headers=self.headers,
                )
            deep_folder = next(
                entry for entry in limited_listing.json()["entries"] if entry["name"] == "deep"
            )
            self.assertTrue(deep_folder["summary_truncated"])
            self.assertEqual(deep_folder["summary_limit"], 1)
            self.assertEqual(deep_folder["summary_depth_limit"], 10)
            file_as_folder = self.client.get(
                "/local-files/browse",
                params={"path": str(root / "scan.png")},
                headers=self.headers,
            )
            self.assertEqual(file_as_folder.status_code, 400, file_as_folder.text)
            unsupported = next(
                entry for entry in listing.json()["entries"] if entry["name"] == "ignore.txt"
            )
            self.assertEqual(unsupported["kind"], "unsupported")
            self.assertEqual(listing.json()["unsupported_files"], 1)
            fetched = self.client.get(
                "/local-files/content",
                params={"path": str(root / "scan.png")},
                headers=self.headers,
            )
            self.assertEqual(fetched.status_code, 200, fetched.text)
            self.assertEqual(fetched.content, png_bytes)

            remote_client = TestClient(app, client=("192.168.1.50", 12345))
            try:
                remote = remote_client.get(
                    "/local-files/browse",
                    params={"path": str(root)},
                    headers=self.headers,
                )
            finally:
                remote_client.close()
            self.assertEqual(remote.status_code, 403, remote.text)

    def test_local_folder_watch_lists_nested_media_and_reports_limits(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            empty = root / "empty"
            empty.mkdir()
            nested = root / "nested"
            nested.mkdir()
            Image.new("RGB", (2, 2), color=(1, 2, 3)).save(nested / "frame.png")
            (root / "notes.txt").write_text("unsupported")

            response = self.client.get(
                "/local-files/watch",
                params={"path": str(root)},
                headers=self.headers,
            )
            self.assertEqual(response.status_code, 200, response.text)
            listing = response.json()
            self.assertEqual([entry["name"] for entry in listing["files"]], ["frame.png"])
            self.assertEqual(listing["files"][0]["kind"], "image")
            self.assertEqual(listing["unsupported_files"], 1)
            self.assertFalse(listing["truncated"])

            empty_listing = self.client.get(
                "/local-files/watch",
                params={"path": str(empty)},
                headers=self.headers,
            )
            self.assertEqual(empty_listing.status_code, 200, empty_listing.text)
            self.assertEqual(empty_listing.json()["files"], [])

            with patch("app.main._MAX_LOCAL_WATCH_FILES", 0):
                limited = self.client.get(
                    "/local-files/watch",
                    params={"path": str(root)},
                    headers=self.headers,
                )
            self.assertEqual(limited.status_code, 200, limited.text)
            self.assertTrue(limited.json()["truncated"])

            file_as_folder = self.client.get(
                "/local-files/watch",
                params={"path": str(nested / "frame.png")},
                headers=self.headers,
            )
            self.assertEqual(file_as_folder.status_code, 400, file_as_folder.text)


if __name__ == "__main__":
    unittest.main()
