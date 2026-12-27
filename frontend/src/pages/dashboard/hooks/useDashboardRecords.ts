import { useState } from 'react';
import type {
  HistoryRow,
  MissingReview,
  PatientDeletionRequest,
  StudyFilter,
  StudyListRow,
} from '../types/records';

export function useDashboardRecords() {
  const [historyRows, setHistoryRows] = useState<HistoryRow[]>([]);
  const [studyRows, setStudyRows] = useState<StudyListRow[]>([]);
  const [studyListLoading, setStudyListLoading] = useState(false);
  const [studyListError, setStudyListError] = useState('');
  const [studyListReload, setStudyListReload] = useState(0);
  const [studySearchInput, setStudySearchInput] = useState('');
  const [studySearch, setStudySearch] = useState('');
  const [studyPage, setStudyPage] = useState(0);
  const [studyFilter, setStudyFilter] = useState<StudyFilter>('all');
  const [studyFilterAnchor, setStudyFilterAnchor] = useState<HTMLElement | null>(null);
  const [selectedStudyIds, setSelectedStudyIds] = useState<number[]>([]);
  const [studyDeleteConfirmOpen, setStudyDeleteConfirmOpen] = useState(false);
  const [selectedPatientIds, setSelectedPatientIds] = useState<number[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [historyRangeStart, setHistoryRangeStart] = useState(0);
  const [historyFilterAnchor, setHistoryFilterAnchor] = useState<HTMLElement | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'male' | 'female'>('all');
  const [recordsMenuAnchor, setRecordsMenuAnchor] = useState<HTMLElement | null>(null);
  const [patientDeletion, setPatientDeletion] = useState<PatientDeletionRequest | null>(null);
  const [missingReview, setMissingReview] = useState<MissingReview | null>(null);
  const [patientActionMessage, setPatientActionMessage] = useState('');
  return {
    historyRows, setHistoryRows, studyRows, setStudyRows, studyListLoading, setStudyListLoading,
    studyListError, setStudyListError, studyListReload, setStudyListReload,
    studySearchInput, setStudySearchInput, studySearch, setStudySearch, studyPage, setStudyPage,
    studyFilter, setStudyFilter, studyFilterAnchor, setStudyFilterAnchor,
    selectedStudyIds, setSelectedStudyIds, studyDeleteConfirmOpen, setStudyDeleteConfirmOpen,
    selectedPatientIds, setSelectedPatientIds, historySearch, setHistorySearch,
    historyRangeStart, setHistoryRangeStart, historyFilterAnchor, setHistoryFilterAnchor,
    historyFilter, setHistoryFilter, recordsMenuAnchor, setRecordsMenuAnchor,
    patientDeletion, setPatientDeletion, missingReview, setMissingReview,
    patientActionMessage, setPatientActionMessage,
  };
}
