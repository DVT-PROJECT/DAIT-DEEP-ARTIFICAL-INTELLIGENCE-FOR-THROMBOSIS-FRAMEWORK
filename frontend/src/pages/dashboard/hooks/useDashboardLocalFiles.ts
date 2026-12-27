import { useRef } from 'react';
import { isAxiosError } from 'axios';
import { api } from '../../../lib/api';
import type { ScannerCaptureSession } from '../../../lib/scannerCapture';
import type { LocalWatchListing } from '../../../lib/scannerCapture';
import { useAddSelectedLocalFiles } from './useAddSelectedLocalFiles';
import { useDashboardFolderWatch } from './useDashboardFolderWatch';
import { useDashboardInitialEffects } from './useDashboardInitialEffects';
import { useQueueSelectedFrames } from './useQueueSelectedFrames';
import type { useDashboardBase } from './useDashboardBase';
import type { LocalDirectoryEntry } from '../types/localFiles';

export function useDashboardLocalFiles(
  base: ReturnType<typeof useDashboardBase>,
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void,
) {
  const addingFolder = useRef(false);
  useDashboardInitialEffects({
    refreshMetrics: base.refreshMetrics, refreshHistory: base.refreshHistory,
    folderPickerOpen: base.folderPickerOpen, patientId: base.patientId,
    localPath: base.localPath, localDirectory: base.localDirectory,
    browseLocalPath: base.browseLocalPath, patientName: base.patientName,
    historyRows: base.historyRows, setPatientName: base.setPatientName,
    setPatientAge: base.setPatientAge, setPatientSex: base.setPatientSex,
    setHeightCm: base.setHeightCm, setWeightKg: base.setWeightKg,
    setNotes: base.setNotes, setDvtYear: base.setDvtYear,
  });
  useDashboardFolderWatch({
    watchedFolder: base.watchedFolder, patientId: base.patientId,
    busyRef: base.busyRef, folderCheckInProgress: base.folderCheckInProgress,
    observedFolderFiles: base.observedFolderFiles, seenFolderFiles: base.seenFolderFiles,
    processedFolderFiles: base.processedFolderFiles, pendingFolderFiles: base.pendingFolderFiles,
    setFolderPendingCount: base.setFolderPendingCount, setError: base.setErr,
    setWatchedFolder: base.setWatchedFolder, onScannerSessionChange,
  });
  const selectedFrameQueue = useQueueSelectedFrames({
      patientId: base.patientId, scannerSession: base.scannerSession,
      pendingFolderFiles: base.pendingFolderFiles,
      localFilePathByQueueItem: base.fileBrowser.localFilePathByQueueItem.current,
      replacePendingFolderFrames: base.replacePendingFolderFrames, onScannerSessionChange,
    });
  const addSelectedLocalFiles = useAddSelectedLocalFiles({
      localDirectory: base.localDirectory, localBrowserBusy: base.localBrowserBusy,
      busy: base.busy, queueRunning: base.queueRunning, preparingUpload: base.preparingUpload,
      watchedFolder: base.watchedFolder, folderPendingCount: base.folderPendingCount,
      scannerSession: base.scannerSession, pendingFolderFiles: base.pendingFolderFiles,
      selectedLocalPaths: base.selectedLocalPaths, files: base.files,
      localFilePathByQueueItem: base.fileBrowser.localFilePathByQueueItem.current,
      localStudyGroupByQueueItem: base.fileBrowser.localStudyGroupByQueueItem.current,
      setLocalBrowserMessage: base.setLocalBrowserMessage,
      setSelectedLocalPaths: base.setSelectedLocalPaths,
      setLocalBrowserBusy: base.setLocalBrowserBusy, setPreparingUpload: base.setPreparingUpload,
      setFiles: base.setFiles,
      queueSelectedFrames: selectedFrameQueue.queueSelectedFrames, normalizeUpload: base.normalizeUpload,
    });
  async function addLocalFolderFrames(folder: LocalDirectoryEntry): Promise<boolean> {
    if (folder.kind !== 'directory') return false;
    if (addingFolder.current || base.localBrowserBusy || base.busy || base.queueRunning
      || base.preparingUpload || base.watchedFolder || base.folderPendingCount > 0) {
      base.setLocalBrowserMessage('Wait for the current operation or folder scan to finish.');
      return false;
    }
    addingFolder.current = true;
    base.setLocalBrowserBusy(true);
    try {
      const { data } = await api.get<LocalWatchListing>('/local-files/watch', {
        params: { path: folder.path },
      });
      if (data.truncated) {
        base.setLocalBrowserMessage(`This folder exceeds the ${data.max_files}-file or ${data.max_entries}-entry limit. Choose a smaller folder.`);
        return false;
      }
      if (!data.files.length) {
        base.setLocalBrowserMessage(data.unsupported_files
          ? `No supported image, video, or DICOM files found. Skipped ${data.unsupported_files} unsupported file${data.unsupported_files === 1 ? '' : 's'}.`
          : 'This folder is empty.');
        return false;
      }
      const entries = data.files.map(({ name, path, kind, media_type, size }) => ({
        name, path, kind, media_type, size,
      }));
      const added = await addSelectedLocalFiles(entries, undefined, true);
      if (added && data.unsupported_files) {
        base.setLocalBrowserMessage(`Added supported files from this folder. Skipped ${data.unsupported_files} unsupported file${data.unsupported_files === 1 ? '' : 's'}.`);
      }
      return added;
    } catch (error: unknown) {
      const detail = isAxiosError(error) ? error.response?.data?.detail : null;
      base.setLocalBrowserMessage(typeof detail === 'string' ? detail
        : error instanceof Error ? error.message : 'Could not load this folder.');
      return false;
    } finally {
      addingFolder.current = false;
      base.setLocalBrowserBusy(false);
    }
  }
  return { addSelectedLocalFiles: () => addSelectedLocalFiles(undefined, undefined, false, true), addLocalFolderFrames };
}
