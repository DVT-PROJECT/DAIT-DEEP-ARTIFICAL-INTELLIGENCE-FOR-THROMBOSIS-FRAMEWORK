import { api } from '../../../lib/api';
import { handlePatientExportError } from '../utils/handlePatientExportError';

export function usePatientExport(state: Record<string, any>) {
  return async function downloadPatientExport(format: 'zip' | 'pdf' | 'xlsx', patientIds = state.records.selectedPatientIds) {
    if (!patientIds.length) {
      state.records.setPatientActionMessage(format === 'pdf'
        ? state.records.historyRows.length
          ? 'Select a patient with a study containing analyzed images. Add a study and analyze at least one image before downloading a PDF report.'
          : 'There are no patient records to download. Create a patient record, add a study, and analyze at least one image first.'
        : state.records.historyRows.length
          ? 'Select at least one patient in the History table before downloading selected patient records.'
          : 'There are no patient records to download. Create a patient record first.');
      return;
    }
    if (format === 'pdf') {
      const eligible = new Set(state.records.historyRows
        .filter((row: any) => row.last_study_id && row.studies > 0 && row.predictions > 0)
        .map((row: any) => row.patient_id));
      if (patientIds.some((id: number) => !eligible.has(id))) {
        state.records.setPatientActionMessage('PDF reports are available only for patients with a study containing analyzed images. Add a study and analyze at least one image, or deselect patients without analyzed images.');
        return;
      }
    }
    state.status.setErr(null);
    state.status.setBusyLabel(format === 'pdf' ? 'Preparing PDF report'
      : format === 'xlsx' ? 'Preparing Excel report' : 'Preparing records ZIP');
    state.status.setBusyProgress(undefined);
    state.status.setBusyDetail('Preparing the selected patient records for download…');
    state.status.setBusy(true);
    try {
      const params = patientIds.map((id: number) => `selected_ids=${encodeURIComponent(id)}`).join('&');
      const endpoint = format === 'zip' ? '/patients/records.zip'
        : format === 'xlsx' ? '/patients/reports.xlsx' : '/patients/reports.pdf';
      const response = await api.get(`${endpoint}?${params}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = response.headers['content-disposition']?.match(/filename="?([^";]+)"?/i)?.[1]
        ?? (format === 'zip' ? 'dait-patient-records.zip'
          : format === 'xlsx' ? 'dait-patient-records.xlsx' : 'dait-patient-report.pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error: unknown) {
      await handlePatientExportError(error, {
        showBackendFailure: state.showBackendFailure, setMissingReview: state.records.setMissingReview,
        setError: state.status.setErr,
      });
    } finally { state.status.setBusy(false); }
  };
}
