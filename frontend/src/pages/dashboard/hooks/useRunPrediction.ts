import { api } from '../../../lib/api';
import { MAX_LOCAL_SCAN_ITEMS, MAX_SCAN_FRAMES } from '../constants';
import { isSupportedDicomFile } from '../utils/fileFormats';
import { pollScanProgress } from '../utils/pollScanProgress';
import { handleScanFailure } from '../utils/handleScanFailure';

type Props = {
  patientId: number | null;
  pendingScanJobStorageKey: string;
  setError: (message: string | null) => void;
  setBusyLabel: (label: string) => void;
  setBusyProgress: (progress: number | undefined) => void;
  setBusyDetail: (detail: string) => void;
  setBusy: (busy: boolean) => void;
  refreshMetrics: () => Promise<void>;
  refreshHistory: () => Promise<void>;
  clearActivePatient: () => void;
  showBackendFailure: (error: unknown, fallback: string) => boolean;
};

export function useRunPrediction(state: Props) {
  return async function runPrediction(
    scanFiles: File[],
    loadingLabel = 'Analyzing ultrasound',
    existingStudyId?: number,
    persistentBatchQueue = false,
    sourceGroups?: string[],
  ): Promise<number | null> {
    if (!state.patientId || !scanFiles.length) return null;
    if (!persistentBatchQueue && scanFiles.length > MAX_SCAN_FRAMES) {
      state.setError(`A scan can contain up to ${MAX_SCAN_FRAMES} frames. Reduce the selected frames and retry.`);
      return null;
    }
    if (persistentBatchQueue && scanFiles.length > MAX_LOCAL_SCAN_ITEMS) {
      state.setError(`A scan queue can contain up to ${MAX_LOCAL_SCAN_ITEMS} source files.`);
      return null;
    }
    const oversized = scanFiles.find((file) => file.size > (isSupportedDicomFile(file) ? 100 : 20) * 1024 * 1024);
    if (oversized) {
      const limit = isSupportedDicomFile(oversized) ? '100 MB DICOM' : '20 MB image';
      state.setError(`${oversized.name} is larger than the ${limit} limit.`);
      return null;
    }
    state.setError(null); state.setBusyLabel(loadingLabel);
    state.setBusyProgress(undefined);
    state.setBusyDetail(`Starting analysis for ${scanFiles.length} captured frame${scanFiles.length === 1 ? '' : 's'}…`);
    state.setBusy(true);
    const scanId = crypto.randomUUID();
    let stop = false;
    let progress = Promise.resolve();
    try {
      const form = new FormData();
      form.append('patient_id', String(state.patientId));
      if (persistentBatchQueue) {
        form.append('scan_job_id', scanId);
        sourceGroups?.forEach((group) => form.append('source_groups', group));
        window.localStorage.setItem(state.pendingScanJobStorageKey, scanId);
      }
      if (existingStudyId) form.append('study_id', String(existingStudyId));
      scanFiles.forEach((file) => form.append('files', file));
      state.setBusyDetail(`Uploading ${scanFiles.length} scan item${scanFiles.length === 1 ? '' : 's'}…`);
      const request = api.post(persistentBatchQueue ? '/scan-batches/start' : '/studies/predict', form, {
        headers: { 'X-Scan-Id': scanId },
        onUploadProgress: (event: { loaded: number; total?: number }) => {
          state.setBusyProgress(event.total && event.loaded < event.total
            ? Math.floor((event.loaded / event.total) * 15) : 15);
          state.setBusyDetail(event.total && event.loaded < event.total
            ? `Uploading ${scanFiles.length} scan item${scanFiles.length === 1 ? '' : 's'}…`
            : 'Upload complete. Preparing analysis…');
        },
      });
      progress = pollScanProgress({
        scanId, fileCount: scanFiles.length, isStopped: () => stop,
        setProgress: state.setBusyProgress, setDetail: state.setBusyDetail,
      });
      const { data } = await request;
      stop = true;
      await progress;
      state.setBusyProgress(100);
      state.setBusyDetail('Analysis complete. Saving results…');
      await state.refreshMetrics();
      await state.refreshHistory();
      if (persistentBatchQueue) window.localStorage.removeItem(state.pendingScanJobStorageKey);
      return data.study_id as number;
    } catch (error: unknown) {
      stop = true;
      await progress;
      handleScanFailure({
        error, persistentBatchQueue, pendingScanJobStorageKey: state.pendingScanJobStorageKey,
        setError: state.setError, clearActivePatient: state.clearActivePatient,
        showBackendFailure: state.showBackendFailure,
      });
      return null;
    } finally {
      stop = true;
      state.setBusy(false); state.setBusyProgress(undefined); state.setBusyDetail('');
    }
  };
}
