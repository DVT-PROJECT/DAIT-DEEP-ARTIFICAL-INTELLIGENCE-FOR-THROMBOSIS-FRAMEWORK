import { useCallback, useRef, type Dispatch, type SetStateAction } from 'react'
import { isAxiosError } from 'axios'
import { useLocation, useNavigate } from 'react-router-dom'
import { getUserScopedStorageKey } from '../lib/auth'
import { ACTIVE_PATIENT_KEY, MAX_SCAN_FRAMES, PENDING_SCAN_JOB_KEY } from '../pages/Dashboard'
import type { ScannerCaptureSession } from '../lib/scannerCapture'
import type { ScannerContinuationStatus } from './scannerTypes'
import { submitScannerBatch } from './submitScannerBatch'

type Options = {
  auth: { user: { email: string } } | null
  scannerSession: ScannerCaptureSession | null
  setScannerSession: Dispatch<SetStateAction<ScannerCaptureSession | null>>
  setStatus: Dispatch<SetStateAction<ScannerContinuationStatus>>
  onStudyCompleted: () => void
}

export function useScannerContinuation({
  auth, scannerSession, setScannerSession, setStatus, onStudyCompleted,
}: Options) {
  const navigate = useNavigate()
  const location = useLocation()
  const inProgress = useRef(false)

  return useCallback(async () => {
    if (inProgress.current || !scannerSession || !Array.isArray(scannerSession.pendingFrames)
      || scannerSession.pendingFrames.length === 0) return
    inProgress.current = true
    const batch = scannerSession.pendingFrames.slice(0, MAX_SCAN_FRAMES)
    try {
      const data = await submitScannerBatch(scannerSession, batch, setStatus)
      setScannerSession((current) => {
        if (!current || current.patientId !== scannerSession.patientId) return current
        const processedSignatures = { ...current.processedSignatures }
        const processedSourceSignatures = { ...current.processedSourceSignatures }
        const completedFrames = new Set(batch.map((frame) => `${frame.path}\u0000${frame.signature}`))
        batch.forEach((frame) => {
          processedSignatures[frame.path] = frame.signature
          if (frame.sourcePath && frame.sourceSignature) {
            processedSourceSignatures[frame.sourcePath] = frame.sourceSignature
          }
        })
        const currentFrames = Array.isArray(current.pendingFrames) ? current.pendingFrames : []
        const pendingFrames = currentFrames.filter(
          (frame) => !completedFrames.has(`${frame.path}\u0000${frame.signature}`),
        )
        if (!current.folder && !current.localPath && pendingFrames.length === 0) return null
        return {
          ...current, studyId: data.study_id, pendingFrames,
          processedSignatures, processedSourceSignatures,
        }
      })
      setStatus({ active: false, detail: '', error: null })
      onStudyCompleted()
      const nextStudyPath = `/study/${data.study_id}`
      if (location.pathname !== nextStudyPath) navigate(nextStudyPath)
    } catch (error: unknown) {
      const response = isAxiosError<{ detail?: string }>(error) ? error.response : undefined
      const detail = response?.data?.detail
      if (response?.status === 404 && typeof detail === 'string' && /patient not found/i.test(detail)) {
        if (auth) {
          window.localStorage.removeItem(getUserScopedStorageKey(ACTIVE_PATIENT_KEY, auth.user.email))
          window.localStorage.removeItem(getUserScopedStorageKey(PENDING_SCAN_JOB_KEY, auth.user.email))
        }
        setScannerSession(null)
        setStatus({
          active: false,
          detail: '',
          error: 'This patient record no longer exists. Return to the dashboard and select or create a patient before scanning.',
        })
        return
      }
      setStatus({
        active: false,
        detail: '',
        error: typeof detail === 'string'
          ? detail
          : response
            ? `Analysis could not continue (HTTP ${response.status}). Your queued images are kept for retry.`
            : 'Could not reach the backend. Your queued images are kept for retry.',
      })
    } finally {
      inProgress.current = false
    }
  }, [auth, location.pathname, navigate, onStudyCompleted, scannerSession, setScannerSession, setStatus])
}
