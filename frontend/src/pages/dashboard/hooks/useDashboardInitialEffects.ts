import { useEffect } from 'react';
import type { HistoryRow } from '../types/records';

type Props = {
  refreshMetrics: () => void;
  refreshHistory: () => void;
  folderPickerOpen: boolean;
  patientId: number | null;
  localPath: string;
  localDirectory: unknown;
  browseLocalPath: (path?: string) => Promise<void>;
  patientName: string;
  historyRows: HistoryRow[];
  setPatientName: (name: string) => void;
  setPatientAge: (age: number | '') => void;
  setPatientSex: (sex: string) => void;
  setHeightCm: (height: number | '') => void;
  setWeightKg: (weight: number | '') => void;
  setNotes: (notes: string) => void;
  setDvtYear: (year: number | '') => void;
};

export function useDashboardInitialEffects(state: Props) {
  useEffect(() => {
    state.refreshMetrics();
    state.refreshHistory();
  }, []);
  useEffect(() => {
    if (state.folderPickerOpen && state.patientId && state.localPath && !state.localDirectory) {
      void state.browseLocalPath(state.localPath);
    }
  }, []);
  useEffect(() => {
    if (!state.patientId || state.patientName || !state.historyRows.length) return;
    const patient = state.historyRows.find((row) => row.patient_id === state.patientId);
    if (!patient) return;
    state.setPatientName(patient.full_name);
    state.setPatientAge(patient.age);
    state.setPatientSex(patient.sex ?? '');
    state.setHeightCm(patient.height_cm ?? '');
    state.setWeightKg(patient.weight_kg ?? '');
    state.setNotes(patient.notes ?? '');
    state.setDvtYear(patient.dvt_year ?? '');
  }, [state.patientId, state.patientName, state.historyRows]);
}
