import { useEffect } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../../lib/api'
import type { Study } from '../types'

export function useScanBatchMonitor(args: any) {
  const { currentStudy, studyId, nav, setStudy, setError, updateLoadedStudy,
    setBusy, setProgress, setDetail, continueRef } = args
  useEffect(() => {
    const jobId = currentStudy?.scan_job_id
    if (!jobId) return
    let cancelled = false
    let timer: number | undefined
    const check = async () => {
      try {
        const { data } = await api.get<any>(`/scan-batches/${jobId}`)
        if (cancelled) return
        if (data.status === 'processing') {
          setBusy(true)
          const total = data.progress?.total_frames ?? 0
          const done = data.progress?.completed_frames ?? 0
          setProgress(total ? Math.min(95, 10 + Math.round(done / total * 80)) : undefined)
          setDetail(total ? `Analyzing frames · ${Math.min(done, total)} of ${total} complete` : 'Resuming saved analysis…')
          if (!data.worker_active) {
            try {
              const { data: resumed } = await api.post<Study>(`/scan-batches/${jobId}/resume`)
              if (!cancelled) resumed.study_id === studyId ? updateLoadedStudy(resumed) : nav(`/study/${resumed.study_id}`)
            } catch (cause: unknown) {
              if ((!isAxiosError(cause) || cause.response?.status !== 409) && !cancelled) {
                setBusy(false)
                setError(isAxiosError<{ detail?: string }>(cause)
                  ? cause.response?.data?.detail ?? 'The saved analysis could not be resumed.'
                  : 'The saved analysis could not be resumed.')
              }
            }
          }
          if (!cancelled) timer = window.setTimeout(() => void check(), 700)
          return
        }
        setBusy(false); setProgress(undefined); setDetail('')
        setStudy((old: Study | null) => old?.study_id === studyId ? { ...old,
          scan_job_status: data.status, scan_current_study_id: data.current_study_id,
          scan_next_starts_new_study: data.next_starts_new_study,
          queued_frame_count: data.queued_frame_count } : old)
        if (data.current_study_id && data.current_study_id !== studyId) return nav(`/study/${data.current_study_id}`)
        if (data.status === 'awaiting_choice' && data.queued_frame_count > 0
          && !data.next_starts_new_study) await continueRef.current()
        else if (data.status === 'failed') setError(data.error ?? 'Analysis could not continue. Retry to continue.')
      } catch (cause: unknown) {
        if (!cancelled) setError(isAxiosError<{ detail?: string }>(cause)
          ? cause.response?.data?.detail ?? 'Could not check the saved scan queue.'
          : 'Could not check the saved scan queue.')
      }
    }
    void check()
    return () => { cancelled = true; if (timer !== undefined) window.clearTimeout(timer) }
  }, [currentStudy?.scan_job_id, currentStudy?.batch_number, nav, studyId, updateLoadedStudy])
}
