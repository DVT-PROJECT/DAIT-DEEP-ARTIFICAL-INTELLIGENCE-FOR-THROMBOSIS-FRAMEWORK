import { isAxiosError } from 'axios';
import type { CapturedScannerFrame, ScannerCaptureSession } from '../../../lib/scannerCapture';
import type { LocalDirectoryEntry, LocalDirectoryListing } from '../types/localFiles';
import { MAX_LOCAL_SELECTION_BYTES, MAX_LOCAL_SELECTION_FILES } from '../constants';
import { loadSelectedLocalFrames } from './loadSelectedLocalFrames';
import { prepareLocalFileSelection } from './prepareLocalFileSelection';
import { addFramesToActiveScan } from './addFramesToActiveScan';

type Props = {
  localDirectory: LocalDirectoryListing | null;
  localBrowserBusy: boolean; busy: boolean; queueRunning: boolean; preparingUpload: boolean;
  watchedFolder: unknown;
  folderPendingCount: number;
  scannerSession: ScannerCaptureSession | null;
  pendingFolderFiles: { current: CapturedScannerFrame[] };
  selectedLocalPaths: Set<string>;
  files: File[];
  localFilePathByQueueItem: WeakMap<File, string>;
  localStudyGroupByQueueItem: WeakMap<File, string>;
  setLocalBrowserMessage: (message: string) => void; setSelectedLocalPaths: (paths: Set<string>) => void;
  setLocalBrowserBusy: (busy: boolean) => void; setPreparingUpload: (busy: boolean) => void;
  setFiles: (update: (current: File[]) => File[]) => void;
  queueSelectedFrames: (files: File[]) => number;
  normalizeUpload: (file: File) => Promise<File[]>;
};

export function useAddSelectedLocalFiles(state: Props) {
  return async function addSelectedLocalFiles(
    entriesOverride?: LocalDirectoryEntry[], studyGroup?: string, allowBusy = false,
    queueWithActiveScan = false,
  ): Promise<boolean> {
    const message = state.setLocalBrowserMessage;
    if (!state.localDirectory) { message('Browse a folder before adding files.'); return false; }
    if ((!allowBusy && state.localBrowserBusy) || state.busy || state.queueRunning || state.preparingUpload) {
      message('Wait for the current operation to finish before adding files.'); return false;
    }
    const activeFolderScan = Boolean(state.watchedFolder || state.folderPendingCount > 0);
    if (activeFolderScan && !queueWithActiveScan) {
      message('Finish the active folder scan before adding files manually.'); return false;
    }
    const selection = prepareLocalFileSelection({
      availableEntries: state.localDirectory.entries, entriesOverride,
      selectedPaths: state.selectedLocalPaths, files: state.files,
      localFilePathByQueueItem: state.localFilePathByQueueItem,
      pendingFolderFiles: state.pendingFolderFiles, scannerSession: state.scannerSession, activeFolderScan,
    });
    const { selected, entries, queuedFiles, duplicates } = selection;
    if (!selected.length) { message('Select one or more supported files first.'); return false; }
    if (!entries.length) {
      state.setSelectedLocalPaths(new Set());
      message(activeFolderScan
        ? 'The selected files are already queued or analyzed by the active folder scan.'
        : 'The selected file is already in the scan queue.'); return false;
    }
    if (entries.length > MAX_LOCAL_SELECTION_FILES) {
      message(`Select no more than ${MAX_LOCAL_SELECTION_FILES} files at a time.`); return false;
    }
    const queuedBytes = queuedFiles.reduce((total, file) => total + file.size, 0);
    const selectedBytes = entries.reduce((sum, entry) => sum + (entry.size ?? 0), 0);
    if (selectedBytes > MAX_LOCAL_SELECTION_BYTES) { message('The selected files total more than 250 MB. Select a smaller group.'); return false; }
    if (queuedBytes + selectedBytes > MAX_LOCAL_SELECTION_BYTES) { message('The scan queue is limited to 250 MB. Remove queued files before adding this group.'); return false; }
    state.setLocalBrowserBusy(true);
    state.setPreparingUpload(true);
    message('Loading selected files into the scan queue…');
    try {
      const frames = await loadSelectedLocalFrames({
        entries,
        queuedFiles,
        pathByFile: state.localFilePathByQueueItem,
        studyGroupByFile: state.localStudyGroupByQueueItem,
        setMessage: message,
        normalizeUpload: state.normalizeUpload,
      });
      if (!frames.length) { message('No scan items could be created from the selected files.'); return false; }
      if (activeFolderScan) return addFramesToActiveScan(state, frames, duplicates);
      if (studyGroup) frames.forEach((frame) => state.localStudyGroupByQueueItem.set(frame, studyGroup));
      state.setFiles((current) => {
        const paths = new Set(current.map((file) => state.localFilePathByQueueItem.get(file))
          .filter((path): path is string => Boolean(path)));
        const additions = frames.filter((frame) => {
          const path = state.localFilePathByQueueItem.get(frame);
          return !path || !paths.has(path);
        });
        return [...current, ...additions];
      });
      state.setSelectedLocalPaths(new Set());
      message(`${frames.length} scan item${frames.length === 1 ? '' : 's'} added from ${entries.length} file${entries.length === 1 ? '' : 's'}.${duplicates ? ` Skipped ${duplicates} already queued file${duplicates === 1 ? '' : 's'}.` : ''}`);
      return true;
    } catch (error: unknown) {
      const detail = isAxiosError(error) ? error.response?.data?.detail : null;
      message(typeof detail === 'string' ? detail
        : error instanceof Error ? error.message : 'Could not load the selected local files.');
      return false;
    } finally {
      state.setPreparingUpload(false);
      state.setLocalBrowserBusy(false);
    }
  };
}
