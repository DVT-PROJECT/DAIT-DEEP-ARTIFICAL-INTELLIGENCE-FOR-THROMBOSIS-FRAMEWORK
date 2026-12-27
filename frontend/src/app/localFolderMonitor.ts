import { api } from '../lib/api';
import type { CapturedScannerFrame, LocalWatchFile, ScannerCaptureSession } from '../lib/scannerCapture';
import { MAX_LOCAL_SCAN_ITEMS, MAX_LOCAL_SELECTION_BYTES } from '../pages/dashboard/constants';
import { normalizeUpload } from '../pages/dashboard/utils/normalizeUpload';

export const POLL_INTERVAL_MS = 2_000;
export const FILES_PER_POLL = 10;

export function localWatchSignature(file: LocalWatchFile) {
  return `${file.size}:${file.modified_ns}`;
}

export function seedLocalWatchFiles(
  files: LocalWatchFile[],
  observed: Map<string, string>,
  stablePolls: Map<string, number>,
): Record<string, string> {
  const signatures: Record<string, string> = {};
  files.forEach((file) => {
    const signature = localWatchSignature(file);
    observed.set(file.path, signature);
    stablePolls.set(file.path, 3);
    signatures[file.path] = signature;
  });
  return signatures;
}

export function pruneLocalWatchFiles(
  files: LocalWatchFile[],
  observed: Map<string, string>,
  stablePolls: Map<string, number>,
) {
  const present = new Set(files.map((file) => file.path));
  for (const path of observed.keys()) {
    if (!present.has(path)) {
      observed.delete(path);
      stablePolls.delete(path);
    }
  }
}

export function isStableLocalWatchFile(
  file: LocalWatchFile,
  observed: Map<string, string>,
  stablePolls: Map<string, number>,
) {
  const signature = localWatchSignature(file);
  if (observed.get(file.path) !== signature) {
    observed.set(file.path, signature);
    stablePolls.set(file.path, 1);
    return false;
  }
  const count = (stablePolls.get(file.path) ?? 1) + 1;
  stablePolls.set(file.path, count);
  return count >= 3;
}

export function sourceAlreadyQueued(
  session: ScannerCaptureSession,
  path: string,
  signature: string,
) {
  return session.processedSourceSignatures?.[path] === signature
    || session.pendingFrames.some((frame) => (
      frame.sourcePath === path && frame.sourceSignature === signature
    ));
}

export async function loadLocalWatchFrames(
  source: LocalWatchFile,
  signature: string,
  session: ScannerCaptureSession,
): Promise<CapturedScannerFrame[]> {
  const pendingBytes = session.pendingFrames.reduce((total, frame) => total + frame.file.size, 0);
  const totalFrames = Object.keys(session.processedSignatures).length + session.pendingFrames.length;
  if (pendingBytes + source.size > MAX_LOCAL_SELECTION_BYTES) {
    throw new Error('Pending monitored frames reached the 250 MB limit. Let analysis finish before resuming the folder.');
  }
  const { data } = await api.get<Blob>('/local-files/content', {
    params: { path: source.path },
    responseType: 'blob',
  });
  const file = new File([data], source.name, { type: source.media_type });
  const frames = await normalizeUpload(file);
  const addedBytes = frames.reduce((total, frame) => total + frame.size, 0);
  if (totalFrames + frames.length > MAX_LOCAL_SCAN_ITEMS) {
    throw new Error(`The monitor queue is limited to ${MAX_LOCAL_SCAN_ITEMS} image frames.`);
  }
  if (pendingBytes + addedBytes > MAX_LOCAL_SELECTION_BYTES) {
    throw new Error('Pending monitored image data reached the 250 MB limit.');
  }
  return frames.map((frame, index) => ({
    file: frame,
    path: `${source.path}#${index}`,
    signature: `${signature}#${index}`,
    sourcePath: source.path,
    sourceSignature: signature,
  }));
}
