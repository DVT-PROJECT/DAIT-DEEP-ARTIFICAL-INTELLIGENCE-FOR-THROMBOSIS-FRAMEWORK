import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import type { AuthState } from '../lib/auth'
import type { ScannerCaptureSession } from '../lib/scannerCapture'
import type { ScannerContinuationStatus } from './scannerTypes'
import { useScannerContinuation } from './useScannerContinuation'
import { useWatchFolder } from './useWatchFolder'
import { useWatchLocalPath } from './useWatchLocalPath'

export function useScannerCapture(auth: AuthState | null) {
  const location = useLocation()
  const [scannerSession, setScannerSession] = useState<ScannerCaptureSession | null>(null)
  const [studyDataVersion, setStudyDataVersion] = useState(0)
  const [continuationStatus, setContinuationStatus] = useState<ScannerContinuationStatus>({
    active: false, detail: '', error: null,
  })
  const onStudyCompleted = useCallback(() => setStudyDataVersion((version) => version + 1), [])
  const continueScannerCapture = useScannerContinuation({
    auth, scannerSession, setScannerSession, setStatus: setContinuationStatus, onStudyCompleted,
  })
  useWatchFolder({
    folder: scannerSession?.folder ?? null,
    pathname: location.pathname,
    setScannerSession,
    setStatus: setContinuationStatus,
  })
  useWatchLocalPath({
    session: scannerSession,
    setSession: setScannerSession,
    busy: continuationStatus.active,
    paused: !auth?.token || Boolean(continuationStatus.error),
  })
  useEffect(() => {
    if ((!scannerSession?.localPath && !scannerSession?.localWatchPaused) || !scannerSession.pendingFrames.length
      || continuationStatus.active || continuationStatus.error) return
    void continueScannerCapture()
  }, [
    scannerSession?.localPath, scannerSession?.localWatchPaused, scannerSession?.pendingFrames.length,
    continuationStatus.active, continuationStatus.error, continueScannerCapture,
  ])
  const handleScannerSessionChange = useCallback((session: ScannerCaptureSession | null) => {
    setScannerSession(session)
    if (session?.folder || (session?.localPath && !session.localWatchPaused)) {
      setContinuationStatus((current) => ({ ...current, error: null }))
    }
  }, [])
  const toggleLocalPathMonitoring = useCallback(() => {
    if (!scannerSession?.localPath) return
    const resume = Boolean(scannerSession.localWatchPaused
      || scannerSession.localMonitorError || continuationStatus.error)
    setScannerSession({
      ...scannerSession,
      localWatchPaused: !resume,
      localMonitorError: resume ? null : scannerSession.localMonitorError,
    })
    if (resume) setContinuationStatus((current) => ({ ...current, error: null }))
  }, [continuationStatus.error, scannerSession])
  const stopLocalPathMonitoring = useCallback(() => {
    setScannerSession((current) => {
      if (!current) return current
      if (!current.pendingFrames.length) return null
      return { ...current, localPath: null, localWatchPaused: true, localMonitorError: null }
    })
    setContinuationStatus((current) => ({ ...current, error: null }))
  }, [])
  const setScannerStudyId = useCallback((studyId: number) => {
    setScannerSession((current) => current ? { ...current, studyId } : current)
  }, [])
  return {
    scannerSession, studyDataVersion, continuationStatus,
    continueScannerCapture, handleScannerSessionChange, toggleLocalPathMonitoring,
    stopLocalPathMonitoring, setScannerStudyId,
  }
}
