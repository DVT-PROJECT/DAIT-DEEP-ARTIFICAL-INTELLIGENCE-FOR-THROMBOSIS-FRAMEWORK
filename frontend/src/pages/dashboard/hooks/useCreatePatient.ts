import { api } from '../../../lib/api';
import { MAX_PATIENT_HEIGHT_CM } from '../constants';

export function useCreatePatient(state: Record<string, any>) {
  return async function createPatient() {
    const { validation: v, patient: p, status: s } = state;
    if (!v.canCreatePatient) {
      p.setPatientCreateAttempted(true);
      p.setPatientValidationMessages([
        !v.trimmedPatientName ? 'Patient name is required.'
          : v.isPatientNameTooLong ? `Patient name must be ${v.maxPatientNameLength} characters or fewer.`
            : !v.isPatientNameValid ? 'Enter a valid patient name.' : '',
        p.patientAge === '' ? 'Age is required.' : !v.isPatientAgeValid ? 'Enter a whole-number age from 1 to 120.' : '',
        !v.isPatientSexValid ? 'Gender is required. Choose Female or Male.' : '',
        !v.isHeightValid ? p.heightCm === '' ? 'Height is required.' : `Enter a height from 30 to ${MAX_PATIENT_HEIGHT_CM} cm.` : '',
        !v.isWeightValid ? p.weightKg === '' ? 'Weight is required.' : 'Enter a valid weight from 1 to 350 kg.' : '',
        !v.isDvtYearValid ? `Enter a previous DVT year from 1900 to ${v.currentYear}, or leave blank if none.` : '',
        !v.isNotesValid ? 'Clinical notes are required. Enter "No additional notes" if none are available.' : '',
      ].filter(Boolean));
      return;
    }
    s.setErr(null);
    s.setBusyLabel('Creating patient record');
    s.setBusyProgress(undefined);
    s.setBusyDetail('Saving the secure clinical record…');
    s.setBusy(true);
    try {
      const payload = {
        full_name: v.trimmedPatientName, age: p.patientAge, sex: p.patientSex,
        height_cm: p.heightCm === '' ? null : p.heightCm,
        height_unit: p.heightUnit,
        weight_kg: p.weightKg === '' ? null : p.weightKg,
        weight_unit: p.weightUnit,
        dvt_year: typeof p.dvtYear === 'number' && p.dvtYear > 0 ? p.dvtYear : null,
        notes: p.notes.trim(),
      };
      const { data } = await api.post('/patients', payload);
      state.onScannerSessionChange(null);
      window.localStorage.removeItem(state.pendingScanJobStorageKey);
      p.setPatientId(data.id);
      window.localStorage.setItem(state.activePatientStorageKey, JSON.stringify({
        id: data.id, ...payload,
      }));
      p.setPatientCreateAttempted(false);
      await state.refreshHistory();
      state.fileBrowser.setFolderPickerOpen(true);
      window.localStorage.setItem(state.folderPickerOpenStorageKey, 'true');
    } catch (error: any) {
      s.setErr(error?.response?.data?.detail ?? 'Failed to create patient');
    } finally {
      s.setBusy(false);
    }
  };
}
