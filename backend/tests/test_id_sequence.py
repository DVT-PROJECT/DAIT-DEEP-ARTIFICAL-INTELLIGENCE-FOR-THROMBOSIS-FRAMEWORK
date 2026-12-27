import unittest

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.db import Base
from app.main import (
    _next_patient_study_sequence,
    _next_account_sequence,
    _reset_account_sequences_if_empty,
    _reset_clinical_id_sequences_if_empty,
    signup,
)
from app.models import Patient, Role, Study, StudyImage, User
from app.schemas import UserCreate


class ClinicalIdSequenceTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.session = Session(self.engine)
        self.session.execute(text("CREATE TABLE sequence_seed (id INTEGER PRIMARY KEY AUTOINCREMENT)"))
        self.session.execute(
            text(
                "INSERT INTO sqlite_sequence (name, seq) VALUES "
                "('patients', 41), ('studies', 62), ('study_images', 83)"
            )
        )
        self.session.commit()

    def tearDown(self):
        self.session.close()
        self.engine.dispose()

    def create_patient(self, email: str, name: str) -> Patient:
        user = User(
            full_name=name,
            email=email,
            password_hash="test",
            pin="1234",
            role=Role.radiologist,
        )
        self.session.add(user)
        self.session.flush()
        patient = Patient(full_name=f"{name} Patient", age=40, created_by_user_id=user.id)
        self.session.add(patient)
        self.session.flush()
        return patient

    def sequence_values(self) -> dict[str, int]:
        rows = self.session.execute(text("SELECT name, seq FROM sqlite_sequence")).all()
        return {name: sequence for name, sequence in rows}

    def test_sequences_reset_after_all_patients_studies_and_images_are_deleted(self):
        patient = self.create_patient("first@dait.com", "First")
        study = Study(patient_id=patient.id)
        self.session.add(study)
        self.session.flush()
        self.session.add(
            StudyImage(
                study_id=study.id,
                filename="frame.jpg",
                content_type="image/jpeg",
                prediction_label="non-thrombus",
                prediction_score=0.9,
            )
        )
        self.session.flush()

        self.session.delete(patient)
        self.session.flush()
        _reset_clinical_id_sequences_if_empty(self.session)
        self.session.commit()
        self.assertFalse({"patients", "studies", "study_images"} & self.sequence_values().keys())

        next_patient = self.create_patient("second@dait.com", "Second")
        next_study = Study(patient_id=next_patient.id)
        self.session.add(next_study)
        self.session.flush()
        next_image = StudyImage(
            study_id=next_study.id,
            filename="next.jpg",
            content_type="image/jpeg",
            prediction_label="non-thrombus",
            prediction_score=0.9,
        )
        self.session.add(next_image)
        self.session.flush()
        self.assertEqual((next_patient.id, next_study.id, next_image.id), (1, 1, 1))

    def test_sequences_are_preserved_while_any_patients_remain(self):
        first_patient = self.create_patient("first@dait.com", "First")
        self.create_patient("second@dait.com", "Second")

        self.session.delete(first_patient)
        self.session.flush()
        _reset_clinical_id_sequences_if_empty(self.session)

        self.assertEqual(
            self.sequence_values(),
            {"patients": 41, "studies": 62, "study_images": 83},
        )

    def test_sequences_reset_for_a_new_account_when_clinical_records_are_empty(self):
        signup(
            UserCreate(
                full_name="New Account",
                email="new-account@dait.com",
                password="test-password",
                role="doctor",
                pin="4826",
            ),
            self.session,
        )
        user = self.session.query(User).filter_by(email="new-account@dait.com").one()
        patient = Patient(full_name="New Account Patient", age=40, created_by_user_id=user.id)
        self.session.add(patient)
        self.session.flush()
        study = Study(patient_id=patient.id)
        self.session.add(study)
        self.session.flush()
        image = StudyImage(
            study_id=study.id,
            filename="frame.jpg",
            content_type="image/jpeg",
            prediction_label="non-thrombus",
            prediction_score=0.9,
        )
        self.session.add(image)
        self.session.flush()

        self.assertEqual((patient.id, study.id, image.id), (1, 1, 1))

    def test_account_numbers_are_isolated_and_reset_after_account_records_are_deleted(self):
        first_patient = self.create_patient("account-a@dait.com", "Account A")
        first_patient.patient_number = _next_account_sequence(
            self.session, first_patient.created_by_user_id, "patient_sequence"
        )
        first_study = Study(
            patient_id=first_patient.id,
            study_number=_next_account_sequence(
                self.session, first_patient.created_by_user_id, "study_sequence"
            ),
        )
        self.session.add(first_study)

        second_patient = self.create_patient("account-b@dait.com", "Account B")
        second_patient.patient_number = _next_account_sequence(
            self.session, second_patient.created_by_user_id, "patient_sequence"
        )
        second_study = Study(
            patient_id=second_patient.id,
            study_number=_next_account_sequence(
                self.session, second_patient.created_by_user_id, "study_sequence"
            ),
        )
        self.session.add(second_study)
        self.session.flush()
        self.assertEqual(
            (first_patient.patient_number, first_study.study_number),
            (second_patient.patient_number, second_study.study_number),
        )
        self.assertEqual((first_patient.patient_number, first_study.study_number), (1, 1))

        first_user_id = first_patient.created_by_user_id
        self.session.delete(first_patient)
        self.session.flush()
        _reset_account_sequences_if_empty(self.session, first_user_id)
        self.session.flush()
        restarted_patient_number = _next_account_sequence(
            self.session, first_user_id, "patient_sequence"
        )
        restarted_study_number = _next_account_sequence(
            self.session, first_user_id, "study_sequence"
        )
        self.assertEqual((restarted_patient_number, restarted_study_number), (1, 1))
        self.assertEqual(
            _next_account_sequence(self.session, second_patient.created_by_user_id, "study_sequence"),
            2,
        )

    def test_study_numbers_restart_for_each_patient_and_increment_within_patient(self):
        first_patient = self.create_patient("study-one@dait.com", "Study One")
        user = self.session.get(User, first_patient.created_by_user_id)
        user.study_sequence = 8
        self.session.flush()

        first_study = Study(
            patient_id=first_patient.id,
            study_number=_next_patient_study_sequence(self.session, first_patient.id),
        )
        second_study = Study(
            patient_id=first_patient.id,
            study_number=_next_patient_study_sequence(self.session, first_patient.id),
        )
        second_patient = Patient(
            full_name="Second Patient",
            age=40,
            created_by_user_id=first_patient.created_by_user_id,
        )
        self.session.add_all([first_study, second_study, second_patient])
        self.session.flush()

        first_study_for_second_patient = Study(
            patient_id=second_patient.id,
            study_number=_next_patient_study_sequence(self.session, second_patient.id),
        )
        self.session.add(first_study_for_second_patient)
        self.session.flush()

        self.assertEqual(
            (first_study.study_number, second_study.study_number),
            (1, 2),
        )
        self.assertEqual(first_study_for_second_patient.study_number, 1)


if __name__ == "__main__":
    unittest.main()
