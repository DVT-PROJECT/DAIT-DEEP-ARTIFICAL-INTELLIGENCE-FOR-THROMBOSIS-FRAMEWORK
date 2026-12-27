import { useEffect } from 'react';
import { isAxiosError } from 'axios';
import { api } from '../../../lib/api';

export function useDashboardScanRecovery(storageKey: string, navigate: (path: string) => void, setError: (message: string) => void) {
  useEffect(() => {
    const savedScanId = window.localStorage.getItem(storageKey);
    if (!savedScanId) return;
    let cancelled = false;
    let attemptedRecovery = false;
    async function restoreScanBatch() {
      while (!cancelled) {
        try {
          const { data } = await api.get<{
            status: string; current_study_id: number | null; worker_active: boolean; error: string | null;
          }>(`/scan-batches/${savedScanId}`);
          if (data.current_study_id && data.status !== 'processing') {
            window.localStorage.removeItem(storageKey);
            navigate(`/study/${data.current_study_id}`);
            return;
          }
          if (data.status === 'failed' && attemptedRecovery) {
            if (data.current_study_id) {
              window.localStorage.removeItem(storageKey);
              navigate(`/study/${data.current_study_id}`);
            } else setError(data.error ?? 'The saved analysis could not be resumed.');
            return;
          }
          if (!data.worker_active && ['queued', 'processing', 'failed'].includes(data.status)) {
            attemptedRecovery = true;
            await api.post(`/scan-batches/${savedScanId}/resume`);
          }
        } catch (error: unknown) {
          if (isAxiosError(error) && error.response?.status === 404) {
            window.localStorage.removeItem(storageKey);
            setError('The saved scan queue was not found. Add the files again to restart it.');
            return;
          }
          if (cancelled) return;
          setError('Reconnecting to the saved scan queue…');
        }
        await new Promise((resolve) => window.setTimeout(resolve, 800));
      }
    }
    void restoreScanBatch();
    return () => { cancelled = true; };
  }, [navigate]);
}
