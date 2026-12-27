import { useCallback } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../../lib/api'

export function useReportDownload(args: any) {
  const { studyId, label, text, saved, setError, setValidationError, showDialog } = args
  return useCallback(async () => {
    if (label === null) {
      setValidationError('Select Thrombus or Non-thrombus before downloading the report.')
      showDialog('study-result', 'Choose Thrombus or Non-thrombus before downloading the report.')
      return
    }
    if (!text.trim()) {
      setValidationError('Prescription is required before downloading the report.')
      showDialog('prescription', 'Enter a prescription before downloading the report.')
      return
    }
    if (!saved) {
      setValidationError('Save the required prescription and study result before downloading the report.')
      showDialog('prescription', 'Save the required prescription and study result before downloading the report.')
      return
    }
    setError(null)
    try {
      const response = await api.get(`/studies/${studyId}/report.pdf`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = response.headers['content-disposition']?.match(/filename=\"?([^\";]+)\"?/i)?.[1] ?? 'DAIT-Study-Report.pdf'
      document.body.appendChild(link); link.click(); link.remove()
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1_000)
    } catch (cause: unknown) {
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'Failed to download report' : 'Failed to download report')
    }
  }, [studyId, label, text, saved, setError, setValidationError, showDialog])
}
