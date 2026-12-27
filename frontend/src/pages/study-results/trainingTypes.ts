export type TrainingJob = {
  job_id: string
  status: string
  detail: string
  candidate_available: boolean
  validation: {
    training_frames?: number
    validation_frames?: number
    baseline?: Record<string, number>
    candidate?: Record<string, number>
  } | null
}

export type RequiredField = 'prescription' | 'study-result'

export type StudyResultsProps = {
  userEmail: string
  studyDataVersion?: number
  onContinueCapture?: () => void | Promise<void>
  onScanBatchStudyChanged?: (studyId: number) => void
  onToggleFolderMonitoring?: () => void
  onStopFolderMonitoring?: () => void
  watchingFolder?: boolean
  queuedFrameCount?: number
  continueScanBusy?: boolean
  continueScanProgress?: number
  continueScanDetail?: string
  continueScanError?: string | null
}
