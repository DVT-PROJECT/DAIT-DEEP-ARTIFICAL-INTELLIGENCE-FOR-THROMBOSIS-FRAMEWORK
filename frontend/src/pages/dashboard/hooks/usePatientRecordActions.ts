import { api } from '../../../lib/api';

export function usePatientRecordActions(state: Record<string, any>) {
  function removePatient(patientId: number, patientName: string) {
    state.records.setPatientDeletion({ kind: 'single', patientId, patientName });
  }
  async function confirmPatientDeletion() {
    if (!state.records.patientDeletion) return;
    const request = state.records.patientDeletion;
    const patientIds = request.kind === 'single' ? [request.patientId] : request.patientIds;
    state.records.setPatientDeletion(null);
    state.status.setErr(null);
    state.status.setBusyLabel('Deleting patient records');
    state.status.setBusyProgress(undefined);
    state.status.setBusyDetail(`Deleting ${patientIds.length} patient record${patientIds.length === 1 ? '' : 's'}…`);
    state.status.setBusy(true);
    try {
      if (request.kind === 'single') await api.delete(`/patients/${request.patientId}`);
      else await api.post('/patients/delete-selected', request.patientIds);
      const active = patientIds.includes(state.patient.patientId ?? -1)
        || (state.scannerSession !== null && patientIds.includes(state.scannerSession.patientId));
      if (active) state.clearActivePatient();
      state.records.setSelectedPatientIds((current: number[]) => current.filter((id) => !patientIds.includes(id)));
      await state.refreshHistory();
      await state.refreshMetrics();
      state.status.setActionFeedback(patientIds.length === 1
        ? 'Patient record deleted.' : `${patientIds.length} patient records deleted.`);
    } catch (error: any) {
      if (!state.showBackendFailure(error, error?.response?.data?.detail ?? 'Failed to delete patient records.')) {
        state.status.setErr(error?.response?.data?.detail ?? 'Failed to delete patient records.');
      }
    } finally { state.status.setBusy(false); }
  }
  function deleteSelectedPatients() {
    const ids = state.records.selectedPatientIds;
    if (!ids.length) {
      state.records.setPatientActionMessage(state.records.historyRows.length
        ? 'Select at least one patient in the History table before deleting records.'
        : 'There are no patient records to delete.');
      return;
    }
    state.records.setPatientDeletion({ kind: 'selected', patientIds: [...ids] });
  }
  return { removePatient, confirmPatientDeletion, deleteSelectedPatients };
}
