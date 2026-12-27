import { useEffect, useRef, useState } from 'react'

export function useVideoState() {
  const [fullscreen, setFullscreen] = useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sourceImageCount, setSourceImageCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [playbackError, setPlaybackError] = useState('')
  const [frames, setFrames] = useState<number[]>([])
  const [previewFrameNumber, setPreviewFrameNumber] = useState(1)
  const [playbackFrame, setPlaybackFrame] = useState(1)
  const [fpsSetting, setFpsSetting] = useState(20)
  const [fps, setFps] = useState(20)
  const videoUrlRef = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const timerRef = useRef<number | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const pendingPlaybackRef = useRef<{ frames: number[] } | null>(null)

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === containerRef.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    abortRef.current?.abort()
    if (videoUrlRef.current) window.URL.revokeObjectURL(videoUrlRef.current)
  }, [])

  return {
    fullscreen, setFullscreen, url, setUrl, busy, setBusy, sourceImageCount, setSourceImageCount,
    error, setError, playbackError, setPlaybackError, frames, setFrames, previewFrameNumber,
    setPreviewFrameNumber, playbackFrame, setPlaybackFrame,
    fpsSetting, setFpsSetting, fps, setFps, videoUrlRef, abortRef,
    timerRef, videoRef, containerRef, pendingPlaybackRef,
  }
}
