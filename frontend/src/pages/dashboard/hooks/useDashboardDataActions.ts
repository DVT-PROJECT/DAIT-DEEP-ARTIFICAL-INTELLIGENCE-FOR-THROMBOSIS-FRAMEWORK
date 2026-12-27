import { isAxiosError } from 'axios';
import { api } from '../../../lib/api';
import type { AnalyticsOut } from '../types/analytics';
import type { HistoryRow } from '../types/records';

type Props = {
  setMetrics: (metrics: AnalyticsOut['metrics']) => void;
  setTimeline: (timeline: AnalyticsOut['timeline']) => void;
  setGenderStudyDistribution: (value: AnalyticsOut['gender_study_distribution']) => void;
  setHistoryRows: (rows: HistoryRow[]) => void;
  setNetworkErrorMessage: (message: string) => void;
  setNetworkErrorOpen: (open: boolean) => void;
  setErr: (message: string) => void;
};

export function useDashboardDataActions(state: Props) {
  function showBackendFailure(error: unknown, fallback: string): boolean {
    const response = isAxiosError(error) ? error.response : undefined;
    if (!response) {
      state.setNetworkErrorMessage(`${fallback} DAIT could not connect to its local analysis service. Try again, or restart DAIT if it remains unavailable.`);
      state.setNetworkErrorOpen(true);
      return true;
    }
    if (response.status >= 500) {
      state.setErr(`${fallback} The analysis service returned HTTP ${response.status}. Your records are saved; try again. Restarting is not required.`);
      return true;
    }
    state.setErr(fallback);
    return false;
  }
  async function refreshMetrics(filters?: {
    patientId?: number | '';
    year?: string;
    month?: string;
    date?: string;
  }) {
    try {
      const params: Record<string, string | number> = {};
      if (typeof filters?.patientId === 'number') params.patient_id = filters.patientId;
      if (filters?.date) params.day = filters.date;
      if (filters?.month) params.month = filters.month;
      else if (!filters?.date && filters?.year) params.year = filters.year;
      const { data } = await api.get('/analytics', { params });
      const out = data as AnalyticsOut;
      state.setMetrics(out.metrics);
      state.setTimeline(out.timeline || []);
      state.setGenderStudyDistribution(out.gender_study_distribution);
    } catch (error) {
      showBackendFailure(error, 'Could not load analytics.');
    }
  }
  async function refreshHistory() {
    try {
      const { data } = await api.get('/patients/history');
      state.setHistoryRows(data as HistoryRow[]);
    } catch (error) {
      showBackendFailure(error, 'Could not load patient history.');
    }
  }
  return { showBackendFailure, refreshMetrics, refreshHistory };
}
