import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { api } from '../lib/api';
import type { LocalWatchListing, ScannerCaptureSession } from '../lib/scannerCapture';
import { localFolderErrorMessage } from './localFolderError';
import {
  FILES_PER_POLL, isStableLocalWatchFile, loadLocalWatchFrames, POLL_INTERVAL_MS, pruneLocalWatchFiles,
  seedLocalWatchFiles, sourceAlreadyQueued,
} from './localFolderMonitor';

type Props = {
  session: ScannerCaptureSession | null;
  setSession: Dispatch<SetStateAction<ScannerCaptureSession | null>>;
  busy: boolean;
  paused: boolean;
};

export function useWatchLocalPath(state: Props) {
  const sessionRef = useRef(state.session);
  const observed = useRef(new Map<string, string>());
  const stablePolls = useRef(new Map<string, number>());
  const baselinePath = useRef<string | null>(null);
  const baselineReady = useRef(false);
  const { session, setSession, busy, paused } = state;
  const path = session?.localPath;

  useEffect(() => { sessionRef.current = session }, [session]);

  useEffect(() => {
    if (!path || session?.localWatchPaused || busy || paused) return;
    if (baselinePath.current !== path) {
      baselinePath.current = path;
      baselineReady.current = false;
      observed.current.clear();
      stablePolls.current.clear();
    }
    let stopped = false;
    let checking = false;
    const scan = async () => {
      if (stopped || checking) return;
      checking = true;
      try {
        const { data } = await api.get<LocalWatchListing>('/local-files/watch', { params: { path } });
        if (stopped) return;
        if (data.truncated) {
          throw new Error(`Folder monitoring reached its limit of ${data.max_entries} entries or ${data.max_files} supported files. Choose a smaller folder.`);
        }
        if (!baselineReady.current) {
          const signatures = seedLocalWatchFiles(data.files, observed.current, stablePolls.current);
          setSession((current) => current?.localPath === path
            ? {
              ...current,
              processedSourceSignatures: { ...current.processedSourceSignatures, ...signatures },
            }
            : current);
          baselineReady.current = true;
          return;
        }
        pruneLocalWatchFiles(data.files, observed.current, stablePolls.current);
        const queued: Awaited<ReturnType<typeof loadLocalWatchFrames>> = [];
        let loaded = 0;
        let current = sessionRef.current;
        if (!current || current.localPath !== path) return;
        for (const source of data.files) {
          if (stopped) return;
          if (source.size <= 0) continue;
          if (!isStableLocalWatchFile(source, observed.current, stablePolls.current)) continue;
          const signature = `${source.size}:${source.modified_ns}`;
          if (loaded >= FILES_PER_POLL) break;
          current = sessionRef.current;
          if (!current || current.localPath !== path || sourceAlreadyQueued(current, source.path, signature)) continue;
          const effectiveSession = { ...current, pendingFrames: [...current.pendingFrames, ...queued] };
          if (sourceAlreadyQueued(effectiveSession, source.path, signature)) continue;
          const frames = await loadLocalWatchFrames(source, signature, effectiveSession);
          if (stopped) return;
          queued.push(...frames);
          loaded += 1;
        }
        if (queued.length && !stopped) {
          setSession((latest) => latest?.localPath === path
            ? { ...latest, pendingFrames: [...latest.pendingFrames, ...queued] }
            : latest);
        }
      } catch (error: unknown) {
        if (stopped) return;
        const detail = localFolderErrorMessage(error);
        setSession((current) => current?.localPath === path
          ? { ...current, localWatchPaused: true, localMonitorError: detail }
          : current);
      } finally {
        checking = false;
      }
    };
    void scan();
    const timer = window.setInterval(() => void scan(), POLL_INTERVAL_MS);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [path, session?.localWatchPaused, busy, paused, setSession]);
}
