export type HistoryRow = {
  patient_id: number;
  patient_number: number;
  dait_patient_id: string;
  full_name: string;
  age: number;
  sex?: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  notes?: string | null;
  dvt_year: number | null;
  visit_date: string;
  studies: number;
  predictions: number;
  last_study_at: string | null;
  last_study_id?: number | null;
  last_study_number?: number | null;
};

export type PatientDeletionRequest =
  | { kind: 'single'; patientId: number; patientName: string }
  | { kind: 'selected'; patientIds: number[] };

export type StudyListRow = {
  study_id: number;
  study_number: number;
  patient_id: number;
  patient_number: number;
  patient_name: string;
  dait_patient_id: string;
  created_at: string;
  frame_count: number;
  queued_frame_count: number;
  screening_complete: boolean;
  feedback_label: 0 | 1 | null;
  feedback_text: string | null;
};

export type StudyFilter = 'all' | 'in-progress' | 'review-needed' | 'thrombus' | 'non-thrombus';
export type MissingReview = { message: string; missingStudies: string[]; studyId: number };
export type CompletedScanBatch = { studyId: number; itemCount: number };
