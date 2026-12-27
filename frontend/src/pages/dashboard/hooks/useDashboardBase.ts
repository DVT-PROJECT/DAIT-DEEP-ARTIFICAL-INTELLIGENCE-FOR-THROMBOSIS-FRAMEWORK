import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUserScopedStorageKey, type AuthState } from '../../../lib/auth';
import type { ScannerCaptureSession } from '../../../lib/scannerCapture';
import type { ScannerContinuationStatus } from '../../../app/scannerTypes';
import {
  ACTIVE_FOLDER_PATH_KEY, ACTIVE_PATIENT_KEY, FOLDER_PICKER_OPEN_KEY,
  PENDING_SCAN_JOB_KEY,
} from '../constants';
import { normalizeUpload } from '../utils/normalizeUpload';
import {
  useBrowseLocalPath, useDashboardAnalytics, useDashboardDataActions,
  useDashboardFiles, useDashboardRecords, useDashboardScannerState,
  useDashboardStatus, usePatientFormState,
} from './index';

type Props = {
  auth: AuthState;
  scannerSession: ScannerCaptureSession | null;
  continuationStatus: ScannerContinuationStatus;
};

export function useDashboardBase({ auth, scannerSession, continuationStatus }: Props) {
  const nav = useNavigate();
  const activePatientStorageKey = getUserScopedStorageKey(ACTIVE_PATIENT_KEY, auth.user.email);
  const pendingScanJobStorageKey = getUserScopedStorageKey(PENDING_SCAN_JOB_KEY, auth.user.email);
  const folderPickerOpenStorageKey = getUserScopedStorageKey(FOLDER_PICKER_OPEN_KEY, auth.user.email);
  const activeFolderPathStorageKey = getUserScopedStorageKey(ACTIVE_FOLDER_PATH_KEY, auth.user.email);
  const restoredPendingFrames = Array.isArray(scannerSession?.pendingFrames) ? scannerSession.pendingFrames : [];
  const restoredProcessedSignatures = scannerSession?.processedSignatures ?? {};
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'studies' ? 1 : 0);
  const patient = usePatientFormState(activePatientStorageKey, scannerSession);
  const fileBrowser = useDashboardFiles({
    activeFolder: activeFolderPathStorageKey, folderPicker: folderPickerOpenStorageKey,
    activePatient: activePatientStorageKey,
  });
  const localPathBrowser = useBrowseLocalPath({
    localPath: fileBrowser.localPath, localDirectory: fileBrowser.localDirectory,
    activeFolderPathStorageKey,
    setLocalPath: fileBrowser.setLocalPath, setLocalPathRequiredError: fileBrowser.setLocalPathRequiredError,
    setLocalBrowserBusy: fileBrowser.setLocalBrowserBusy, setLocalBrowserMessage: fileBrowser.setLocalBrowserMessage,
    setLocalDirectory: fileBrowser.setLocalDirectory, setLocalFileSearch: fileBrowser.setLocalFileSearch,
    setLocalRangeFilter: fileBrowser.setLocalRangeFilter, setLocalRangeStart: fileBrowser.setLocalRangeStart,
    setSelectedLocalPaths: fileBrowser.setSelectedLocalPaths,
  });
  const scanner = useDashboardScannerState(scannerSession, restoredPendingFrames, restoredProcessedSignatures);
  const records = useDashboardRecords();
  const analytics = useDashboardAnalytics(records.historyRows.length > 0);
  const status = useDashboardStatus();
  const dataActions = useDashboardDataActions({
    setMetrics: analytics.setMetrics, setTimeline: analytics.setTimeline,
    setGenderStudyDistribution: analytics.setGenderStudyDistribution,
    setHistoryRows: records.setHistoryRows, setNetworkErrorMessage: status.setNetworkErrorMessage,
    setNetworkErrorOpen: status.setNetworkErrorOpen, setErr: status.setErr,
  });
  async function resetAnalytics() {
    analytics.setAnalyticsRange('all');
    analytics.setAnalyticsYear('');
    analytics.setAnalyticsMonth('');
    analytics.setAnalyticsDate('');
    analytics.setAnalyticsPatientId('');
    analytics.setAppliedAnalyticsFilter({ range: 'all', year: '', month: '', date: '', patientId: '' });
    await dataActions.refreshMetrics();
  }
  return {
    auth, scannerSession, continuationStatus,
    nav, tab, setTab, activePatientStorageKey, pendingScanJobStorageKey,
    folderPickerOpenStorageKey, activeFolderPathStorageKey, restoredPendingFrames,
    restoredProcessedSignatures, patient, fileBrowser, scanner, records, analytics,
    status, browseLocalPath: localPathBrowser.browseLocalPath,
    browseParentLocalPath: localPathBrowser.browseParentPath,
    browseChildLocalPath: localPathBrowser.browseChildPath,
    normalizeUpload, ...patient, ...fileBrowser, ...scanner,
    ...records, ...analytics, ...status, ...dataActions, resetAnalytics,
  };
}
