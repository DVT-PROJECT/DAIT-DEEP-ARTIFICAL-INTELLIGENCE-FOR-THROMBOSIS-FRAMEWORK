import { useEffect } from 'react';
import { isAxiosError } from 'axios';
import { api } from '../../../lib/api';
import type { StudyListRow } from '../types/records';

export function useDashboardStudiesEffect(
  tab: number,
  reload: number,
  setLoading: (loading: boolean) => void,
  setError: (message: string) => void,
  setRows: (rows: StudyListRow[]) => void,
  setSelectedStudyIds: (update: number[] | ((current: number[]) => number[])) => void,
) {
  useEffect(() => {
    if (tab !== 1) return;
    let cancelled = false;
    async function loadStudies() {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get<StudyListRow[]>('/studies');
        if (!cancelled) {
          setRows(data);
          const studyIds = new Set(data.map((row) => row.study_id));
          setSelectedStudyIds((current) => current.filter((id) => studyIds.has(id)));
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setError(isAxiosError<{ detail?: string }>(error)
            ? error.response?.data?.detail ?? 'Could not load saved studies.'
            : 'Could not load saved studies.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadStudies();
    return () => { cancelled = true; };
  }, [reload, tab, setError, setLoading, setRows, setSelectedStudyIds]);
}
