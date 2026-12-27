import { useRef, useState } from 'react';
import type { CapturedScannerFrame, ScannerCaptureSession, ScannerFolderHandle } from '../../../lib/scannerCapture';

export function useDashboardScannerState(
  scannerSession: ScannerCaptureSession | null,
  restoredPendingFrames: CapturedScannerFrame[],
  restoredProcessedSignatures: Record<string, string>,
) {
  const [watchedFolder, setWatchedFolder] = useState<ScannerFolderHandle | null>(scannerSession?.folder ?? null);
  const [folderPendingCount, setFolderPendingCount] = useState(restoredPendingFrames.length);
  const observedFolderFiles = useRef(new Map<string, string>(Object.entries(restoredProcessedSignatures)));
  const seenFolderFiles = useRef(new Map<string, string>([
    ...Object.entries(restoredProcessedSignatures),
    ...restoredPendingFrames.map((frame) => [frame.path, frame.signature] as [string, string]),
  ]));
  const processedFolderFiles = useRef(new Map<string, string>(Object.entries(restoredProcessedSignatures)));
  const pendingFolderFiles = useRef<CapturedScannerFrame[]>(restoredPendingFrames);
  const folderCheckInProgress = useRef(false);
  const folderScanInProgress = useRef(false);
  const replacePendingFolderFrames = (frames: CapturedScannerFrame[]) => {
    pendingFolderFiles.current = frames;
    setFolderPendingCount(frames.length);
  };
  return {
    watchedFolder, setWatchedFolder, folderPendingCount, setFolderPendingCount,
    observedFolderFiles, seenFolderFiles, processedFolderFiles, pendingFolderFiles,
    folderCheckInProgress, folderScanInProgress, replacePendingFolderFrames,
  };
}
