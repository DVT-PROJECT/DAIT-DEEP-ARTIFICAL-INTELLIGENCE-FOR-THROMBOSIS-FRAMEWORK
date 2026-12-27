import { useEffect, useRef } from 'react'
import { collectWatchFolderImages, type ScannerCaptureSession } from '../lib/scannerCapture'
import type { ScannerContinuationStatus } from './scannerTypes'

type Options = {
  folder: ScannerCaptureSession['folder']
  pathname: string
  setScannerSession: React.Dispatch<React.SetStateAction<ScannerCaptureSession | null>>
  setStatus: React.Dispatch<React.SetStateAction<ScannerContinuationStatus>>
}

export function useWatchFolder({ folder, pathname, setScannerSession, setStatus }: Options) {
  const observedFolderSignatures = useRef(new Map<string, string>())

  useEffect(() => {
    if (!folder || !pathname.startsWith('/study/')) {
      observedFolderSignatures.current.clear()
      return
    }

    let stopped = false
    let checking = false
    const observedSignatures = observedFolderSignatures.current
    const scanFolder = async () => {
      if (stopped || checking) return
      checking = true
      try {
        const images = await collectWatchFolderImages(folder)
        if (stopped) return
        const stableImages = images.filter((frame) => {
          const previousSignature = observedSignatures.get(frame.path)
          observedSignatures.set(frame.path, frame.signature)
          return previousSignature === frame.signature
        })
        if (!stableImages.length) return
        setScannerSession((current) => {
          if (!current || current.folder !== folder) return current
          const currentFrames = Array.isArray(current.pendingFrames) ? current.pendingFrames : []
          const knownSignatures = new Map(currentFrames.map((frame) => [frame.path, frame.signature]))
          const additions = stableImages.filter((frame) => (
            current.processedSignatures[frame.path] !== frame.signature
            && knownSignatures.get(frame.path) !== frame.signature
          ))
          return additions.length ? { ...current, pendingFrames: [...currentFrames, ...additions] } : current
        })
      } catch (error: unknown) {
        if (!stopped) {
          const detail = error instanceof Error ? error.message : 'Folder access was interrupted.'
          setStatus((current) => ({
            ...current,
            error: `Folder monitoring stopped: ${detail} Reconnect the folder from the dashboard.`,
          }))
          setScannerSession((current) => current?.folder === folder ? { ...current, folder: null } : current)
        }
      } finally {
        checking = false
      }
    }

    void scanFolder()
    const timer = window.setInterval(() => void scanFolder(), 1_500)
    return () => {
      stopped = true
      window.clearInterval(timer)
      observedSignatures.clear()
    }
  }, [folder, pathname, setScannerSession, setStatus])
}
