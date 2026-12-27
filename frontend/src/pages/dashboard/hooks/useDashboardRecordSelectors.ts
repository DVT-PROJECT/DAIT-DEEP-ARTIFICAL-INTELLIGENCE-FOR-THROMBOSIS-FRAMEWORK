import type { HistoryRow, StudyFilter, StudyListRow } from '../types/records';

export function useDashboardRecordSelectors({
  historyRows, historyFilter, historySearch, historyRangeStart,
  studyRows, studySearch, studyFilter, studyPage,
}: {
  historyRows: HistoryRow[];
  historyFilter: 'all' | 'male' | 'female';
  historySearch: string;
  historyRangeStart: number;
  studyRows: StudyListRow[];
  studySearch: string;
  studyFilter: StudyFilter;
  studyPage: number;
}) {
  const normalizedHistorySearch = historySearch.trim().toLowerCase();
  const filteredHistoryRows = historyRows.filter((row) => (
    (historyFilter === 'all' || (historyFilter === 'male' && row.sex === 'M')
      || (historyFilter === 'female' && row.sex === 'F'))
    && (!normalizedHistorySearch || row.dait_patient_id.toLowerCase().includes(normalizedHistorySearch)
      || row.full_name.toLowerCase().includes(normalizedHistorySearch)
      || String(row.age).includes(normalizedHistorySearch)
      || (row.sex ?? '').toLowerCase().includes(normalizedHistorySearch))
  ));
  const historyRangeCount = Math.ceil(filteredHistoryRows.length / 10);
  const historyRangeIndex = Math.floor(historyRangeStart / 10);
  const visibleHistoryRows = filteredHistoryRows.slice(historyRangeStart, historyRangeStart + 10);
  const normalizedStudySearch = studySearch.trim().toLowerCase();
  const filteredStudyRows = studyRows.filter((row) => {
    const result = row.queued_frame_count > 0 ? 'in-progress' : row.feedback_label === 1
      ? 'thrombus' : row.feedback_label === 0 ? 'non-thrombus' : 'review-needed';
    if (studyFilter !== 'all' && result !== studyFilter) return false;
    if (!normalizedStudySearch) return true;
    const searchable = [`study ${row.study_number}`, String(row.study_number), row.patient_name,
      row.dait_patient_id, String(row.patient_number), row.created_at, result.replace('-', ' ')]
      .join(' ').toLowerCase();
    return searchable.includes(normalizedStudySearch);
  });
  const studyPageCount = Math.ceil(filteredStudyRows.length / 5);
  const studyPageIndex = Math.min(studyPage, Math.max(studyPageCount - 1, 0));
  const visibleStudyRows = filteredStudyRows.slice(studyPageIndex * 5, (studyPageIndex + 1) * 5);
  return {
    hasUserHistory: historyRows.length > 0, filteredHistoryRows, historyRangeCount,
    historyRangeIndex, visibleHistoryRows, filteredStudyRows, studyPageCount,
    studyPageIndex, visibleStudyRows,
  };
}
