import type { MutableRefObject } from 'react';
import type { CapturedScannerFrame, ScannerCaptureSession } from '../../../lib/scannerCapture';
import { MAX_SCAN_FRAMES } from '../constants';
import { mergeCapturedFrames } from './mergeCapturedFrames';

type Props = {
  patientId: number | null;
  scannerSession: ScannerCaptureSession | null;
  files: File[];
  localFilePathByQueueItem: WeakMap<File, string>;
  localStudyGroupByQueueItem: WeakMap<File, string>;
  queueRunning: boolean;
  completedBatchCount: number;
  pendingFolderFiles: MutableRefObject<CapturedScannerFrame[]>;
  processedFolderFiles: MutableRefObject<Map<string, string>>;
  folderScanInProgress: MutableRefObject<boolean>;
  runPrediction: (
    files: File[], label?: string, existingStudyId?: number, persistentQueue?: boolean, sourceGroups?: string[],
  ) => Promise<number | null>;
  setQueueRunning: (running: boolean) => void;
  setCompletedBatches: (update: (current: { studyId: number; itemCount: number }[]) => { studyId: number; itemCount: number }[]) => void;
  setFiles: (files: File[]) => void;
  setFolderPendingCount: (count: number) => void;
  replacePendingFolderFrames: (frames: CapturedScannerFrame[]) => void;
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void;
  navigate: (path: string) => void;
  watchedFolder: ScannerCaptureSession['folder'] | null;
};

export function useDashboardScanActions(state: Props) {
  async function runQueuedPredictions() {
    if (!state.patientId || !state.files.length || state.queueRunning) return;
    state.setQueueRunning(true);
    const queuedFiles = [...state.files];
    const activeMonitor = state.scannerSession?.patientId === state.patientId
      && state.scannerSession.localPath ? state.scannerSession : null;
    if (activeMonitor) state.onScannerSessionChange({ ...activeMonitor, localWatchPaused: true });
    let monitorResumed = false;
    try {
      const groupedSources = new Map<string, File[]>();
      queuedFiles.forEach((file, index) => {
        const key = state.localStudyGroupByQueueItem.get(file)
          ?? state.localFilePathByQueueItem.get(file) ?? `queued-file-${index}`;
        const group = groupedSources.get(key) ?? [];
        group.push(file);
        groupedSources.set(key, group);
      });
      const imageSequence = groupedSources.get('image-sequence');
      const orderedSources = new Map<string, File[]>(imageSequence ? [['image-sequence', imageSequence]] : []);
      groupedSources.forEach((group, key) => { if (key !== 'image-sequence') orderedSources.set(key, group); });
      const scanFiles = [...orderedSources.values()].flat();
      const sourceGroups = [...orderedSources.values()].flatMap((group, index) => group.map(() => `source-${index + 1}`));
      const studyId = await state.runPrediction(
        scanFiles, `Analyzing image set ${state.completedBatchCount + 1}`,
        undefined, true, sourceGroups,
      );
      if (studyId === null) return;
      state.setCompletedBatches((current) => [...current, { studyId, itemCount: scanFiles.length }]);
      state.setFiles([]);
      state.onScannerSessionChange(activeMonitor
        ? { ...activeMonitor, studyId, localWatchPaused: false, localMonitorError: null }
        : null);
      monitorResumed = true;
      state.navigate(`/study/${studyId}`);
    } finally {
      if (activeMonitor && !monitorResumed) {
        state.onScannerSessionChange({ ...activeMonitor, localWatchPaused: false });
      }
      state.setQueueRunning(false);
    }
  }
  async function scanCapturedFolderFrames() {
    if (state.folderScanInProgress.current || !state.patientId || !state.pendingFolderFiles.current.length) return;
    const patientId = state.patientId;
    state.folderScanInProgress.current = true;
    const batch = state.pendingFolderFiles.current.slice(0, MAX_SCAN_FRAMES);
    try {
      const existingStudyId = state.scannerSession?.patientId === patientId
        ? state.scannerSession.studyId : undefined;
      const studyId = await state.runPrediction(batch.map(({ file }) => file), 'Scanning captured images', existingStudyId);
      if (studyId === null) return;
      const processed = new Map(state.processedFolderFiles.current);
      batch.forEach((frame) => processed.set(frame.path, frame.signature));
      state.processedFolderFiles.current = processed;
      const keys = new Set(batch.map((frame) => `${frame.path}\u0000${frame.signature}`));
      const currentSession = state.scannerSession?.patientId === patientId ? state.scannerSession : null;
      const pendingFrames = mergeCapturedFrames(
        state.pendingFolderFiles.current, currentSession?.pendingFrames ?? [], keys,
      );
      state.replacePendingFolderFrames(pendingFrames);
      state.onScannerSessionChange({
        ...currentSession, patientId, studyId, folder: state.watchedFolder ?? currentSession?.folder ?? null,
        pendingFrames,
        processedSignatures: { ...currentSession?.processedSignatures, ...Object.fromEntries(processed) },
      });
      state.navigate(`/study/${studyId}`);
    } finally { state.folderScanInProgress.current = false; }
  }
  return { runQueuedPredictions, scanCapturedFolderFrames };
}
