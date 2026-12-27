import {
  useClearActivePatient, useCreatePatient, useDashboardLogout,
  useDashboardRecordSelectors, useDashboardScanActions, useDashboardScanRecovery,
  useDashboardShortcuts, useDashboardStudiesEffect, usePatientExport,
  usePatientInputHandlers, usePatientRecordActions, usePatientValidation,
  useRunPrediction, useStudyRecordActions, useStudyReportDownload,
} from './index';
import type { useDashboardBase } from './useDashboardBase';
import type { ScannerCaptureSession } from '../../../lib/scannerCapture';
import { useDashboardLocalFiles } from './useDashboardLocalFiles';

export function useDashboardOperations(
  base: ReturnType<typeof useDashboardBase>,
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void,
  onLogout: () => void,
) {
  const logout = useDashboardLogout(base.activePatientStorageKey, base.folderPickerOpenStorageKey, onLogout);
  const clearActivePatient = useClearActivePatient({
    patient: base.patient, files: base.fileBrowser, scanner: base.scanner,
    storageKeys: {
      activePatient: base.activePatientStorageKey, pendingJob: base.pendingScanJobStorageKey,
      folderPicker: base.folderPickerOpenStorageKey,
    },
    onScannerSessionChange,
  });
  const runPrediction = useRunPrediction({
    patientId: base.patientId, pendingScanJobStorageKey: base.pendingScanJobStorageKey,
    setError: base.setErr, setBusyLabel: base.setBusyLabel, setBusyProgress: base.setBusyProgress,
    setBusyDetail: base.setBusyDetail, setBusy: base.setBusy, refreshMetrics: base.refreshMetrics,
    refreshHistory: base.refreshHistory, clearActivePatient, showBackendFailure: base.showBackendFailure,
  });
  const { runQueuedPredictions, scanCapturedFolderFrames } = useDashboardScanActions({
    patientId: base.patientId, scannerSession: base.scannerSession, files: base.files,
    localFilePathByQueueItem: base.fileBrowser.localFilePathByQueueItem.current,
    localStudyGroupByQueueItem: base.fileBrowser.localStudyGroupByQueueItem.current,
    queueRunning: base.queueRunning, completedBatchCount: base.completedBatches.length,
    pendingFolderFiles: base.pendingFolderFiles, processedFolderFiles: base.processedFolderFiles,
    folderScanInProgress: base.folderScanInProgress, runPrediction, setQueueRunning: base.setQueueRunning,
    setCompletedBatches: base.setCompletedBatches, setFiles: base.setFiles,
    setFolderPendingCount: base.setFolderPendingCount,
    replacePendingFolderFrames: base.replacePendingFolderFrames, onScannerSessionChange,
    navigate: base.nav, watchedFolder: base.watchedFolder,
  });
  const recordActions = usePatientRecordActions({
    records: base.records, status: base.status, patient: base.patient,
    scannerSession: base.scannerSession, clearActivePatient,
    refreshHistory: base.refreshHistory, refreshMetrics: base.refreshMetrics,
    showBackendFailure: base.showBackendFailure,
  });
  const studyActions = useStudyRecordActions(base);
  const validation = usePatientValidation(base.patient);
  const selectors = useDashboardRecordSelectors({
    historyRows: base.historyRows, historyFilter: base.historyFilter,
    historySearch: base.historySearch, historyRangeStart: base.historyRangeStart,
    studyRows: base.studyRows, studySearch: base.studySearch,
    studyFilter: base.studyFilter, studyPage: base.studyPage,
  });
  const localFiles = useDashboardLocalFiles(base, onScannerSessionChange);
  useDashboardStudiesEffect(base.tab, base.studyListReload, base.setStudyListLoading,
    base.setStudyListError, base.setStudyRows, base.setSelectedStudyIds);
  useDashboardScanRecovery(base.pendingScanJobStorageKey, base.nav, base.setErr);
  useDashboardShortcuts(
    base.setTab,
    () => void (base.folderPendingCount > 0 ? scanCapturedFolderFrames() : runQueuedPredictions()),
    base.tab === 0,
    Boolean(base.patientId && !base.folderPickerOpen && !base.busy && !base.preparingUpload && !base.queueRunning
      && !base.localBrowserBusy && !base.continuationStatus?.active
      && !(base.scannerSession?.pendingFrames.length)
      && (base.folderPendingCount > 0 || base.files.length > 0)),
    base.folderPickerOpen,
  );
  return {
    clearActivePatient, runPrediction, runQueuedPredictions, scanCapturedFolderFrames,
    recordActions, ...recordActions, ...studyActions,
    downloadStudyReport: useStudyReportDownload(base.setErr, base.setMissingReview, base.showBackendFailure),
    downloadPatientExport: usePatientExport({ records: base.records, status: base.status, showBackendFailure: base.showBackendFailure }),
    logout,
    ...localFiles,
    validation, ...validation,
    ...usePatientInputHandlers(base.setPatientAge, base.setDvtYear),
    createPatient: useCreatePatient({
      validation, patient: base.patient, status: base.status, fileBrowser: base.fileBrowser,
      onScannerSessionChange, pendingScanJobStorageKey: base.pendingScanJobStorageKey,
      activePatientStorageKey: base.activePatientStorageKey,
      folderPickerOpenStorageKey: base.folderPickerOpenStorageKey, refreshHistory: base.refreshHistory,
    }),
    recordSelectors: selectors, ...selectors,
  };
}
