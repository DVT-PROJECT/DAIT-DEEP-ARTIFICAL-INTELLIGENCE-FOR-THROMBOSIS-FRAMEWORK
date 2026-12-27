export type ImageRow = {
  image_id: number
  filename: string
  label: string
  score: number
}

export type FramePreview = { imageId: number; url: string }

export type Study = {
  study_id: number
  study_number: number
  patient_id: number
  patient_number: number
  created_at: string
  patient_name?: string | null
  patient_age?: number | null
  patient_sex?: string | null
  patient_height_cm?: number | null
  patient_height_unit?: 'ft' | 'in'
  patient_weight_kg?: number | null
  patient_weight_unit?: 'kg' | 'lb'
  patient_dvt_year?: number | null
  patient_visit_date?: string | null
  patient_notes?: string | null
  screening_complete: boolean
  feedback_label: 0 | 1 | null
  feedback_text: string | null
  feedback_at: string | null
  training_job_id?: string | null
  scan_job_id?: string | null
  scan_job_status?: string | null
  scan_current_study_id?: number | null
  scan_next_starts_new_study?: boolean
  queued_frame_count?: number
  batch_number?: number | null
  images: ImageRow[]
}

export type StudyNavigationEntry = Pick<Study, 'study_id' | 'study_number' | 'patient_id'>
