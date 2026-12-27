import { isAxiosError } from 'axios';
import { api } from '../../../lib/api';

type StudyActionState = {
  records: {
    selectedStudyIds: number[];
    setStudyDeleteConfirmOpen: (open: boolean) => void;
    setSelectedStudyIds: (ids: number[]) => void;
    setStudyListReload: (update: number | ((current: number) => number)) => void;
  };
  status: {
    setErr: (message: string | null) => void;
    setBusyLabel: (label: string) => void;
    setBusyProgress: (progress: number | undefined) => void;
    setBusyDetail: (detail: string) => void;
    setBusy: (busy: boolean) => void;
    setActionFeedback: (message: string | null) => void;
  };
  refreshHistory: () => Promise<void>;
  refreshMetrics: () => Promise<void>;
  showBackendFailure: (error: unknown, fallback: string) => boolean;
};

export function useStudyRecordActions(state: StudyActionState) {
  async function confirmStudyDeletion() {
    const studyIds: number[] = state.records.selectedStudyIds;
    state.records.setStudyDeleteConfirmOpen(false);
    if (!studyIds.length) return;

    state.status.setErr(null);
    state.status.setBusyLabel('Deleting studies');
    state.status.setBusyProgress(undefined);
    state.status.setBusyDetail(`Deleting ${studyIds.length} selected stud${studyIds.length === 1 ? 'y' : 'ies'}…`);
    state.status.setBusy(true);
    try {
      const { data } = await api.post<{ deleted: number }>('/studies/delete-selected', studyIds);
      state.records.setSelectedStudyIds([]);
      state.records.setStudyListReload((current: number) => current + 1);
      await Promise.all([state.refreshHistory(), state.refreshMetrics()]);
      state.status.setActionFeedback(
        `${data.deleted} stud${data.deleted === 1 ? 'y' : 'ies'} deleted.`,
      );
    } catch (error: unknown) {
      const detail = isAxiosError<{ detail?: string }>(error)
        ? error.response?.data?.detail
        : undefined;
      if (!state.showBackendFailure(error, 'Failed to delete selected studies.')) {
        state.status.setErr(detail ?? 'Failed to delete selected studies.');
      }
    } finally {
      state.status.setBusy(false);
    }
  }

  return { confirmStudyDeletion };
}
