import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../../lib/api'
import type { Study } from '../types'
import type { RequiredField } from '../trainingTypes'

const MAX_WORDS = 31
export function countWords(value: string) {
  const text = value.trim()
  return text ? text.split(/\s+/).length : 0
}

export function useStudyFeedback(study: Study | null, complete: boolean, setError: (v: string | null) => void,
  showDialog: (f: RequiredField, message: string) => void, setStudy: (fn: (value: Study | null) => Study | null) => void,
  setTrainingJobId: (id: string | null) => void) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveSuccessOpen, setSaveSuccessOpen] = useState(false)
  const [label, setLabel] = useState<0 | 1 | null>(null)
  const [text, setText] = useState('')
  const [validationError, setValidationError] = useState('')
  const words = countWords(text)
  useEffect(() => {
    if (!study) return
    setLabel(study.feedback_label); setText(study.feedback_text ?? ''); setSaved(study.feedback_at !== null)
  }, [study?.study_id, study?.feedback_at, study?.feedback_label, study?.feedback_text])
  const changed = () => { setSaved(false); setValidationError('') }
  const save = async () => {
    if (!study || !complete || saving) return
    if (label === null) {
      setValidationError('Select Thrombus or Non-thrombus before saving this study review.')
      showDialog('study-result', 'Choose Thrombus or Non-thrombus before saving.')
      return
    }
    if (!text.trim() || words > MAX_WORDS) {
      const message = words > MAX_WORDS ? `Prescription must be ${MAX_WORDS} words or fewer.` : 'Prescription is required before saving this study review.'
      setValidationError(message)
      showDialog('prescription', words > MAX_WORDS ? `Keep the prescription to ${MAX_WORDS} words or fewer before saving.` : 'Enter a prescription before saving this study review.')
      return
    }
    setSaving(true); setError(null)
    try {
      const { data } = await api.put(`/studies/${study.study_id}/feedback`, {
        feedback_label: label, feedback_text: text.trim(), study_complete: true,
      })
      setStudy((previous) => previous ? {
        ...previous, feedback_label: data.feedback_label, feedback_text: data.feedback_text,
        feedback_at: data.feedback_at, screening_complete: data.screening_complete,
      } : previous)
      setSaved(true)
      setSaveSuccessOpen(true)
      setTrainingJobId(data.training_job_id ?? null)
    } catch (cause: unknown) {
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'Failed to save study feedback' : 'Failed to save study feedback')
    } finally { setSaving(false) }
  }
  return {
    saving, saved, saveSuccessOpen, setSaveSuccessOpen, label, setLabel, text, setText,
    validationError, setValidationError, words, changed, save, maxWords: MAX_WORDS,
  }
}
