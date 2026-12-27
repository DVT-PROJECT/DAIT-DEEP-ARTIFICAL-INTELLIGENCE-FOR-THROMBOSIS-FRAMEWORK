import unittest
import uuid
from datetime import datetime

from fastapi.testclient import TestClient

from app.main import app


class AuthFlowTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_confirms_database_readiness(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {"ok": True, "database": "ready"})

    def test_signup_and_login_flow(self):
        email = f"user-{uuid.uuid4().hex[:8]}@dait.com"
        password = "StrongPass123!"
        signup_response = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Test User",
                "email": email,
                "password": password,
                "role": "doctor",
                "pin": "4826",
            },
        )
        self.assertEqual(signup_response.status_code, 200, signup_response.text)
        signup_data = signup_response.json()
        self.assertIn("access_token", signup_data)
        self.assertEqual(signup_data["email"], email)
        self.assertNotIn("pin", signup_data)

        login_response = self.client.post("/auth/login", data={"email": email, "password": password})
        self.assertEqual(login_response.status_code, 200, login_response.text)
        self.assertEqual(login_response.json()["email"], email)

    def test_signup_rejects_duplicate_email(self):
        email = f"dup-{uuid.uuid4().hex[:8]}@dait.com"
        payload = {
            "full_name": "Duplicate User",
            "email": email,
            "password": "StrongPass123!",
            "role": "radiologist",
            "pin": "4826",
        }
        self.assertEqual(self.client.post("/auth/signup", json=payload).status_code, 200)
        response = self.client.post("/auth/signup", json=payload)
        self.assertEqual(response.status_code, 400, response.text)
        self.assertIn("Email already registered", response.json()["detail"])

    def test_patient_creation_requires_token(self):
        response = self.client.post(
            "/patients",
            json={"full_name": "No Auth Patient", "age": 52, "sex": "M", "dvt_year": 2024, "notes": "Should fail"},
        )
        self.assertEqual(response.status_code, 401, response.text)
        self.assertIn("Missing bearer token", response.json()["detail"])

    def test_removed_manual_tuning_endpoint_is_not_exposed(self):
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Tuning Test",
                "email": f"tuning-{uuid.uuid4().hex[:8]}@dait.com",
                "password": "StrongPass123!",
                "role": "doctor",
                "pin": "4826",
            },
        )
        token = signup.json()["access_token"]

        response = self.client.post(
            "/tuning/run",
            json={"epochs": 1, "batch_size": 1},
            headers={"Authorization": f"Bearer {token}"},
        )

        self.assertEqual(response.status_code, 404, response.text)

    def test_create_patient_with_valid_token(self):
        email = f"patient-{uuid.uuid4().hex[:8]}@dait.com"
        password = "StrongPass123!"
        self.client.post(
            "/auth/signup",
            json={
                "full_name": "Patient Creator",
                "email": email,
                "password": password,
                "role": "sonographer",
                "pin": "4826",
            },
        )
        login_response = self.client.post("/auth/login", data={"email": email, "password": password})
        token = login_response.json()["access_token"]
        response = self.client.post(
            "/patients",
            json={
                "full_name": "  Created   Patient  ",
                "age": 47,
                "sex": "F",
                "dvt_year": datetime.now().year - 1,
                "notes": "Created by test",
            },
            headers={"Authorization": " ".join(("Bearer", token))},
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["full_name"], "Created Patient")
        self.assertEqual(response.json()["age"], 47)
        self.assertEqual(response.json()["sex"], "F")

        missing_gender = self.client.post(
            "/patients",
            json={"full_name": "Missing Gender", "age": 47},
            headers={"Authorization": " ".join(("Bearer", token))},
        )
        self.assertEqual(missing_gender.status_code, 422, missing_gender.text)

        invalid_age = self.client.post(
            "/patients",
            json={"full_name": "Invalid Age", "age": 0},
            headers={"Authorization": " ".join(("Bearer", token))},
        )
        self.assertEqual(invalid_age.status_code, 422, invalid_age.text)

        later_dvt_year = self.client.post(
            "/patients",
            json={"full_name": "Later History", "age": 47, "sex": "M", "dvt_year": datetime.now().year + 25},
            headers={"Authorization": " ".join(("Bearer", token))},
        )
        self.assertEqual(later_dvt_year.status_code, 200, later_dvt_year.text)

    def test_patient_numbers_are_per_account_and_restart_after_all_account_patients_are_deleted(self):
        password = "StrongPass123!"
        first = self.client.post(
            "/auth/signup",
            json={
                "full_name": "First Numbered User",
                "email": f"number-a-{uuid.uuid4().hex[:8]}@dait.com",
                "password": password,
                "role": "doctor",
                "pin": "4826",
            },
        ).json()
        second = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Second Numbered User",
                "email": f"number-b-{uuid.uuid4().hex[:8]}@dait.com",
                "password": password,
                "role": "doctor",
                "pin": "4826",
            },
        ).json()
        first_headers = {"Authorization": f"Bearer {first['access_token']}"}
        second_headers = {"Authorization": f"Bearer {second['access_token']}"}

        first_patient = self.client.post(
            "/patients",
            json={"full_name": "First Patient", "age": 40, "sex": "F"},
            headers=first_headers,
        ).json()
        second_patient = self.client.post(
            "/patients",
            json={"full_name": "Second Patient", "age": 42, "sex": "M"},
            headers=second_headers,
        ).json()
        self.assertEqual((first_patient["patient_number"], second_patient["patient_number"]), (1, 1))
        self.assertNotEqual(first_patient["id"], second_patient["id"])

        next_patient = self.client.post(
            "/patients",
            json={"full_name": "Another Patient", "age": 44, "sex": "O"},
            headers=first_headers,
        ).json()
        self.assertEqual(next_patient["patient_number"], 2)
        self.assertEqual(
            self.client.delete(f"/patients/{first_patient['id']}", headers=first_headers).status_code,
            200,
        )
        self.assertEqual(
            self.client.delete(f"/patients/{next_patient['id']}", headers=first_headers).status_code,
            200,
        )

        restarted_patient = self.client.post(
            "/patients",
            json={"full_name": "Restarted Patient", "age": 46, "sex": "F"},
            headers=first_headers,
        ).json()
        self.assertEqual(restarted_patient["patient_number"], 1)
        self.assertEqual(self.client.get("/patients/history", headers=second_headers).json()[0]["patient_number"], 1)

    def test_prediction_endpoint_rejects_video_uploads(self):
        email = f"scanner-{uuid.uuid4().hex[:8]}@dait.com"
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Scanner Test",
                "email": email,
                "password": "StrongPass123!",
                "role": "sonographer",
                "pin": "4826",
            },
        )
        token = signup.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        patient = self.client.post(
            "/patients",
            json={"full_name": "Scanner Test Patient", "age": 42, "sex": "F"},
            headers=headers,
        )
        self.assertEqual(patient.status_code, 200, patient.text)

        response = self.client.post(
            "/studies/predict",
            data={"patient_id": patient.json()["id"]},
            files=[("files", ("scan.mp4", b"video bytes", "video/mp4"))],
            headers=headers,
        )
        self.assertEqual(response.status_code, 415, response.text)
        self.assertIn("image frames only", response.json()["detail"])

    def test_prediction_endpoint_limits_scan_to_ten_frames(self):
        email = f"frame-limit-{uuid.uuid4().hex[:8]}@dait.com"
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Frame Limit Test",
                "email": email,
                "password": "StrongPass123!",
                "role": "sonographer",
                "pin": "4826",
            },
        )
        token = signup.json()["access_token"]
        response = self.client.post(
            "/studies/predict",
            data={"patient_id": "1"},
            files=[
                ("files", (f"frame-{index}.jpg", b"frame", "image/jpeg"))
                for index in range(11)
            ],
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(response.status_code, 413, response.text)
        self.assertIn("limited to 10 image frames", response.json()["detail"])

    def test_prediction_endpoint_rejects_invalid_image_bytes(self):
        email = f"frame-{uuid.uuid4().hex[:8]}@dait.com"
        signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Frame Test",
                "email": email,
                "password": "StrongPass123!",
                "role": "sonographer",
                "pin": "4826",
            },
        )
        token = signup.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        patient = self.client.post(
            "/patients",
            json={"full_name": "Frame Test Patient", "age": 42, "sex": "M"},
            headers=headers,
        )
        self.assertEqual(patient.status_code, 200, patient.text)

        response = self.client.post(
            "/studies/predict",
            data={"patient_id": patient.json()["id"]},
            files=[("files", ("frame.jpg", b"not an image", "image/jpeg"))],
            headers=headers,
        )
        self.assertEqual(response.status_code, 415, response.text)
        self.assertIn("not a readable", response.json()["detail"])

    def test_patient_data_is_private_between_doctor_accounts(self):
        password = "StrongPass123!"
        owner_email = f"owner-{uuid.uuid4().hex[:8]}@dait.com"
        other_email = f"other-{uuid.uuid4().hex[:8]}@dait.com"
        owner_signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "D. Abdullah Mohsin",
                "email": owner_email,
                "password": password,
                "role": "doctor",
                "pin": "4826",
            },
        )
        other_signup = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Other Doctor",
                "email": other_email,
                "password": password,
                "role": "doctor",
                "pin": "4826",
            },
        )
        owner_token = owner_signup.json()["access_token"]
        other_token = other_signup.json()["access_token"]

        patient_response = self.client.post(
            "/patients",
            json={"full_name": "Private Test Patient", "age": 45, "sex": "O", "dvt_year": None, "notes": "Owner-only test"},
            headers={"Authorization": f"Bearer {owner_token}"},
        )
        patient_id = patient_response.json()["id"]
        other_headers = {"Authorization": f"Bearer {other_token}"}

        self.assertEqual(patient_response.status_code, 200, patient_response.text)
        self.assertEqual(self.client.get("/patients/history", headers=other_headers).json(), [])
        self.assertEqual(self.client.get("/metrics", headers=other_headers).json()["total_predictions"], 0)
        analytics = self.client.get("/analytics", headers=other_headers)
        self.assertEqual(analytics.status_code, 200, analytics.text)
        self.assertEqual(analytics.json()["timeline"], [])
        self.assertEqual(self.client.get("/patients/reports.pdf", params={"selected_ids": patient_id}, headers=other_headers).status_code, 404)
        self.assertEqual(self.client.delete(f"/patients/{patient_id}", headers=other_headers).status_code, 403)


if __name__ == "__main__":
    unittest.main()
