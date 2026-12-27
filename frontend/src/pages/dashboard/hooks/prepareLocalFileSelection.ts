import type { CapturedScannerFrame, ScannerCaptureSession } from '../../../lib/scannerCapture'
import type { LocalDirectoryEntry } from '../types/localFiles'

type Options = {
  availableEntries: LocalDirectoryEntry[]
  entriesOverride?: LocalDirectoryEntry[]
  selectedPaths: Set<string>
  files: File[]
  localFilePathByQueueItem: WeakMap<File, string>
  pendingFolderFiles: { current: CapturedScannerFrame[] }
  scannerSession: ScannerCaptureSession | null
  activeFolderScan: boolean
}

export function prepareLocalFileSelection(state: Options) {
  const selected = (state.entriesOverride ?? state.availableEntries)
    .filter((entry) => entry.kind !== 'directory' && entry.kind !== 'unsupported'
      && (state.entriesOverride !== undefined || state.selectedPaths.has(entry.path)))
  const queued = new Set(state.files.map((file) => state.localFilePathByQueueItem.get(file))
    .filter((path): path is string => Boolean(path)))
  const pending = [...state.pendingFolderFiles.current, ...(state.scannerSession?.pendingFrames ?? [])]
  const queuedSources = new Set(pending.map((frame) => frame.sourcePath ?? frame.path.replace(/#\d+$/, '')))
  Object.keys(state.scannerSession?.processedSourceSignatures ?? {}).forEach((path) => queuedSources.add(path))
  const entries = selected.filter((entry) => !queued.has(entry.path)
    && (!state.activeFolderScan || !queuedSources.has(entry.path)))
  const queuedFiles = [...new Set([
    ...state.files,
    ...(state.activeFolderScan ? pending.map((frame) => frame.file) : []),
  ])]
  return { selected, entries, queuedFiles, duplicates: selected.length - entries.length }
}
