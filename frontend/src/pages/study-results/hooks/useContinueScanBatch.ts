import { useCallback } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../../lib/api'
import type { Study } from '../types'

type Options = {
  currentStudy: Study | null
  studyId: number
  nav: (path: string) => void
  pendingFrameCount: number
  scanBatchBusy: boolean
  setScanBatchBusy: (busy: boolean) => void
  setScanBatchProgress: (progress: number | undefined) => void
  setScanBatchDetail: (detail: string) => void
  setError: (message: string | null) => void
  updateLoadedStudy: (study: Study) => void
  onContinueCapture?: () => void | Promise<void>
  onStudyChanged?: (studyId: number) => void
  queuedFrameCount: number
}

export function useContinueScanBatch(args: Options) {
  const { currentStudy, studyId, nav, pendingFrameCount, scanBatchBusy, setScanBatchBusy,
    setScanBatchProgress, setScanBatchDetail, setError, updateLoadedStudy, onContinueCapture,
    onStudyChanged, queuedFrameCount } = args
  return useCallback(async () => {
    const jobId = currentStudy?.scan_job_id
    if ((!jobId && onContinueCapture && queuedFrameCount > 0)) { await onContinueCapture(); return }
    if (!jobId || !pendingFrameCount || scanBatchBusy) return
    setScanBatchBusy(true); setScanBatchProgress(0); setScanBatchDetail('Preparing analysis…'); setError(null)
    let stop = false
    let polling: Promise<void> = Promise.resolve()
    try {
      const request = api.post<Study>(`/scan-batches/${jobId}/next`)
      polling = (async () => {
        while (!stop) {
          try {
            const { data } = await api.get<{ progress?: { completed_frames?: number; total_frames?: number } }>(`/scan-batches/${jobId}`)
            const total = data.progress?.total_frames ?? 0
            const done = data.progress?.completed_frames ?? 0
            setScanBatchProgress(total ? Math.min(95, 10 + Math.round(done / total * 80)) : undefined)
            setScanBatchDetail(total ? `Analyzing frames · ${Math.min(done, total)} of ${total} complete` : 'Preparing analysis…')
          } catch { setScanBatchDetail('Waiting for analysis progress…') }
          await new Promise((resolve) => window.setTimeout(resolve, 700))
        }
      })()
      const { data } = await request
      stop = true; await polling
      if (data.study_id === studyId) updateLoadedStudy(data)
      else {
        onStudyChanged?.(data.study_id)
        nav(`/study/${data.study_id}`)
      }
    } catch (cause: unknown) {
      stop = true; await polling
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'The study analysis could not continue.'
        : 'The study analysis could not continue.')
    } finally { stop = true; setScanBatchBusy(false); setScanBatchProgress(undefined); setScanBatchDetail('') }
  }, [currentStudy, studyId, nav, pendingFrameCount, scanBatchBusy, setScanBatchBusy,
    setScanBatchProgress, setScanBatchDetail, setError, updateLoadedStudy, onContinueCapture,
    onStudyChanged, queuedFrameCount])
}
