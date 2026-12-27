import hashlib
import secrets
import unittest
import uuid

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import AccountRecoveryKey, User


class ProfileSecurityTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.email = f"profile-{uuid.uuid4().hex[:12]}@dait.com"
        self.password = "BeforePass123!"
        response = self.client.post(
            "/auth/signup",
            json={
                "full_name": "Profile User",
                "email": self.email,
                "password": self.password,
                "role": "doctor",
                "pin": "4826",
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
        self.user_id = self.client.get("/users/me", headers=self.headers).json()["id"]

    def test_profile_name_and_password_can_be_updated(self):
        response = self.client.patch(
            "/users/me",
            json={"full_name": "Dr. Updated Profile"},
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["full_name"], "Updated Profile")

        wrong_password = self.client.put(
            "/users/me/password",
            json={"current_password": "wrong", "new_password": "AfterPass123!"},
            headers=self.headers,
        )
        self.assertEqual(wrong_password.status_code, 400)
        changed = self.client.put(
            "/users/me/password",
            json={"current_password": self.password, "new_password": "AfterPass123!"},
            headers=self.headers,
        )
        self.assertEqual(changed.status_code, 200, changed.text)
        self.assertEqual(
            self.client.post("/auth/login", data={"email": self.email, "password": "AfterPass123!"}).status_code,
            200,
        )

    def test_recovery_pin_can_be_changed_from_authenticated_profile(self):
        updated = self.client.patch(
            "/users/me",
            json={"pin": "7391"},
            headers=self.headers,
        )
        self.assertEqual(updated.status_code, 200, updated.text)
        with SessionLocal() as db:
            self.assertEqual(db.get(User, self.user_id).pin, "7391")

    def test_recovery_key_is_hashed_rotated_and_single_use_without_username(self):
        first_key = secrets.token_urlsafe(32)
        second_key = secrets.token_urlsafe(32)
        for key in (first_key, second_key):
            response = self.client.put(
                "/users/me/security-key",
                json={"security_key": key},
                headers=self.headers,
            )
            self.assertEqual(response.status_code, 200, response.text)
            self.assertTrue(response.json()["configured"])

        with SessionLocal() as db:
            stored = db.query(AccountRecoveryKey).filter_by(user_id=self.user_id).one()
            self.assertEqual(stored.key_hash, hashlib.sha256(second_key.encode()).hexdigest())
            self.assertNotEqual(stored.key_hash, second_key)

        reset = self.client.post(
            "/auth/reset-password-with-security-key",
            json={"security_key": first_key, "new_password": "AfterPass123!"},
        )
        self.assertEqual(reset.status_code, 400)
        reset = self.client.post(
            "/auth/reset-password-with-security-key",
            json={"security_key": second_key, "new_password": "AfterPass123!"},
        )
        self.assertEqual(reset.status_code, 200, reset.text)
        self.assertEqual(reset.json()["email"], self.email)
        replay = self.client.post(
            "/auth/reset-password-with-security-key",
            json={"security_key": second_key, "new_password": "AnotherPass123!"},
        )
        self.assertEqual(replay.status_code, 400)
        self.assertEqual(
            self.client.post("/auth/login", data={"email": self.email, "password": "AfterPass123!"}).status_code,
            200,
        )


if __name__ == "__main__":
    unittest.main()
