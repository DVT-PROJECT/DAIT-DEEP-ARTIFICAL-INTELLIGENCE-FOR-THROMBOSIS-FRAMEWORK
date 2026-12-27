import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../../lib/api'
import type { TrainingJob } from '../trainingTypes'

export function useTrainingJob(jobId: string | null, setError: (message: string | null) => void) {
  const [job, setJob] = useState<TrainingJob | null>(null)
  const [activating, setActivating] = useState(false)
  useEffect(() => {
    if (!jobId) { setJob(null); return }
    let cancelled = false
    let timer: number | undefined
    const load = async () => {
      try {
        const { data } = await api.get<TrainingJob>(`/model-training/jobs/${jobId}`)
        if (cancelled) return
        setJob(data)
        if (data.status === 'queued' || data.status === 'running') timer = window.setTimeout(() => void load(), 1500)
      } catch (cause: unknown) {
        if (!cancelled) setError(isAxiosError<{ detail?: string }>(cause)
          ? cause.response?.data?.detail ?? 'Failed to check candidate training status'
          : 'Failed to check candidate training status')
      }
    }
    void load()
    return () => { cancelled = true; if (timer !== undefined) window.clearTimeout(timer) }
  }, [jobId, setError])
  const activate = async () => {
    if (!jobId || !window.confirm('This model passed software checks but still needs separate clinical validation. Continue only if that validation and approval are complete. This changes future scans on your account.')) return
    setActivating(true); setError(null)
    try {
      const { data } = await api.post(`/model-training/jobs/${jobId}/activate`, { clinical_validation_confirmed: true })
      setJob((current) => current ? { ...current, status: data.status, detail: data.detail, candidate_available: false } : current)
    } catch (cause: unknown) {
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'Failed to activate candidate model' : 'Failed to activate candidate model')
    } finally { setActivating(false) }
  }
  return { job, activating, activate }
}
