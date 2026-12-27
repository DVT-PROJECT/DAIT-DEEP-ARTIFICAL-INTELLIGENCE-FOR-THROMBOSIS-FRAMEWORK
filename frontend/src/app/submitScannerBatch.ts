import { api } from '../lib/api'
import type { ScannerCaptureSession } from '../lib/scannerCapture'
import type { ScannerBatch, ScannerContinuationStatus } from './scannerTypes'

type StatusUpdater = (
  update: (current: ScannerContinuationStatus) => ScannerContinuationStatus,
) => void

export async function submitScannerBatch(
  session: ScannerCaptureSession,
  batch: ScannerBatch,
  setStatus: StatusUpdater,
): Promise<{ study_id: number }> {
  const scanId = crypto.randomUUID()
  let stopProgressPolling = false
  let progressPolling: Promise<void> = Promise.resolve()
  setStatus(() => ({
    active: true,
    progress: 0,
    detail: `Preparing ${batch.length} queued image${batch.length === 1 ? '' : 's'}…`,
    error: null,
  }))

  const form = new FormData()
  form.append('patient_id', String(session.patientId))
  if (session.studyId) form.append('study_id', String(session.studyId))
  batch.forEach(({ file }) => form.append('files', file))

  const request = api.post<{ study_id: number }>('/studies/predict', form, {
    headers: { 'X-Scan-Id': scanId },
    onUploadProgress: (event: { loaded: number; total?: number }) => {
      const progress = event.total ? Math.floor((event.loaded / event.total) * 15) : 0
      setStatus((current) => ({
        ...current,
        progress: Math.min(progress, 15),
        detail: `Uploading ${batch.length} queued image${batch.length === 1 ? '' : 's'}…`,
      }))
    },
  })

  progressPolling = (async () => {
    while (!stopProgressPolling) {
      try {
        const { data } = await api.get<{
          status: 'validating' | 'analyzing' | 'complete' | 'failed'
          current_frame: number
          completed_frames: number
          total_frames: number
        }>(`/studies/predict-progress/${scanId}`, { timeout: 4_000 })
        const total = data.total_frames || batch.length
        const completed = Math.min(data.completed_frames, total)
        setStatus((current) => ({
          ...current,
          progress: data.status === 'complete' ? 100 : 15 + Math.round((completed / total) * 80),
          detail: data.status === 'validating'
            ? `Checking image ${data.current_frame} of ${total}…`
            : data.status === 'analyzing'
              ? `Analyzing frames · ${Math.min(data.current_frame, total)} of ${total}…`
              : data.status === 'complete'
                ? `All ${total} images analyzed. Opening these results…`
                : 'The scan stopped. Your queued images are kept for retry.',
        }))
        if (data.status === 'complete' || data.status === 'failed') return
      } catch {
        setStatus((current) => ({ ...current, detail: 'Waiting for backend scan progress…' }))
      }
      await new Promise((resolve) => window.setTimeout(resolve, 700))
    }
  })()

  try {
    const { data } = await request
    stopProgressPolling = true
    await progressPolling
    return data
  } catch (error: unknown) {
    stopProgressPolling = true
    await progressPolling
    throw error
  }
}
