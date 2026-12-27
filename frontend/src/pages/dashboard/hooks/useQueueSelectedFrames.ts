import { useEffect, useRef } from 'react'
import type { CapturedScannerFrame, ScannerCaptureSession } from '../../../lib/scannerCapture'

type Props = {
  patientId: number | null
  scannerSession: ScannerCaptureSession | null
  pendingFolderFiles: { current: CapturedScannerFrame[] }
  localFilePathByQueueItem: WeakMap<File, string>
  replacePendingFolderFrames: (frames: CapturedScannerFrame[]) => void
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void
}

export function useQueueSelectedFrames(state: Props) {
  const sessionRef = useRef(state.scannerSession)
  useEffect(() => { sessionRef.current = state.scannerSession }, [state.scannerSession])

  const queueSelectedFrames = (files: File[]) => {
    const patientId = state.patientId
    if (!patientId) return 0
    const session = sessionRef.current?.patientId === patientId ? sessionRef.current : null
    const existing = [...(session?.pendingFrames ?? []), ...state.pendingFolderFiles.current]
    const uniqueExisting = [...new Map(existing.map((frame) => [
      `${frame.path}\u0000${frame.signature}`, frame,
    ])).values()]
    const queuedSources = new Set([
      ...uniqueExisting.map((frame) => frame.sourcePath ?? frame.path.replace(/#\d+$/, '')),
      ...Object.keys(session?.processedSourceSignatures ?? {}),
    ])
    const indexes = new Map<string, number>()
    const additions = files.flatMap((file) => {
      const sourcePath = state.localFilePathByQueueItem.get(file) ?? file.name
      if (queuedSources.has(sourcePath)) return []
      const index = indexes.get(sourcePath) ?? 0
      indexes.set(sourcePath, index + 1)
      const signature = `${file.size}:${file.lastModified}`
      return [{
        file, path: `${sourcePath}#${index}`, signature, sourcePath,
        sourceSignature: signature,
      }]
    })
    if (!additions.length) return 0
    const pendingFrames = [...uniqueExisting, ...additions]
    state.replacePendingFolderFrames(pendingFrames)
    const updated: ScannerCaptureSession = {
      ...(session ?? { patientId, folder: null, pendingFrames: [], processedSignatures: {} }),
      patientId, pendingFrames,
    }
    sessionRef.current = updated
    state.onScannerSessionChange(updated)
    return additions.length
  }

  return { queueSelectedFrames }
}
