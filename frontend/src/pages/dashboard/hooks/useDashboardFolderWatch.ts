import { useEffect } from 'react';
import { collectWatchFolderImages } from '../../../lib/scannerCapture';
import type { CapturedScannerFrame, ScannerCaptureSession, ScannerFolderHandle } from '../../../lib/scannerCapture';

type Props = {
  watchedFolder: ScannerFolderHandle | null;
  patientId: number | null;
  busyRef: { current: boolean };
  folderCheckInProgress: { current: boolean };
  observedFolderFiles: { current: Map<string, string> };
  seenFolderFiles: { current: Map<string, string> };
  processedFolderFiles: { current: Map<string, string> };
  pendingFolderFiles: { current: CapturedScannerFrame[] };
  setFolderPendingCount: (count: number) => void;
  setError: (message: string) => void;
  setWatchedFolder: (folder: ScannerFolderHandle | null) => void;
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void;
};

export function useDashboardFolderWatch(state: Props) {
  useEffect(() => {
    if (!state.watchedFolder || !state.patientId) return;
    let stopped = false;
    const scanFolder = async () => {
      if (stopped || state.folderCheckInProgress.current || state.busyRef.current) return;
      state.folderCheckInProgress.current = true;
      try {
        const images = await collectWatchFolderImages(state.watchedFolder!);
        let added = 0;
        for (const frame of images) {
          const observed = state.observedFolderFiles.current.get(frame.path);
          if (observed !== frame.signature) {
            state.observedFolderFiles.current.set(frame.path, frame.signature);
            continue;
          }
          if (state.seenFolderFiles.current.get(frame.path) === frame.signature) continue;
          state.seenFolderFiles.current.set(frame.path, frame.signature);
          state.pendingFolderFiles.current = state.pendingFolderFiles.current.filter(
            (captured) => captured.path !== frame.path,
          );
          state.pendingFolderFiles.current.push(frame);
          added += 1;
        }
        if (added) {
          state.setFolderPendingCount(state.pendingFolderFiles.current.length);
          state.onScannerSessionChange({
            patientId: state.patientId!,
            folder: state.watchedFolder,
            pendingFrames: [...state.pendingFolderFiles.current],
            processedSignatures: Object.fromEntries(state.processedFolderFiles.current),
          });
        }
      } catch (error) {
        if (!stopped) {
          state.setError(error instanceof Error ? error.message : 'Could not read the selected folder.');
          state.setWatchedFolder(null);
          state.onScannerSessionChange({
            patientId: state.patientId!,
            folder: null,
            pendingFrames: [...state.pendingFolderFiles.current],
            processedSignatures: Object.fromEntries(state.processedFolderFiles.current),
          });
        }
      } finally {
        state.folderCheckInProgress.current = false;
      }
    };
    void scanFolder();
    const timer = window.setInterval(() => void scanFolder(), 1_500);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [state.watchedFolder, state.patientId]);
}
