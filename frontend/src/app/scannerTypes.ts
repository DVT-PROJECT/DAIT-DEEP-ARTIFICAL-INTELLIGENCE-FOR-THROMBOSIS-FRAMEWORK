import type { ScannerCaptureSession } from '../lib/scannerCapture'

export type ScannerContinuationStatus = {
  active: boolean
  progress?: number
  detail: string
  error: string | null
}

export type ScannerBatch = ScannerCaptureSession['pendingFrames']
