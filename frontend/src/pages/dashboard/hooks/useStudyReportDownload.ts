import { api } from '../../../lib/api';

export function useStudyReportDownload(setError: (message: string | null) => void, setMissingReview: (value: any) => void, showBackendFailure: (error: unknown, fallback: string) => boolean) {
  return async function downloadStudyReport(studyId: number) {
    setError(null);
    try {
      const response = await api.get(`/studies/${studyId}/report.pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = response.headers['content-disposition']?.match(/filename="?([^";]+)"?/i)?.[1]
        ?? 'DAIT-Study-Report.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1_000);
    } catch (error: any) {
      if (error?.response?.status === 409) {
        setMissingReview({
          message: 'Complete the doctor-reviewed study result and prescription before downloading this report.',
          missingStudies: [], studyId,
        });
        return;
      }
      showBackendFailure(error, 'Failed to download report.');
    }
  };
}
