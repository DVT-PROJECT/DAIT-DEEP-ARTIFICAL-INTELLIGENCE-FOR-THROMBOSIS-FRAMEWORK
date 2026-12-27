import type { RefObject } from 'react'

type PlaybackOptions = {
  videoRef: RefObject<HTMLVideoElement | null>
  containerRef: RefObject<HTMLDivElement | null>
  frames: number[]
  fps: number
  playbackFrame: number
  setPlaybackFrame: (frame: number) => void
  setPlaybackError: (message: string) => void
  pending: RefObject<{ frames: number[] } | null>
}

export function useVideoPlayback(options: PlaybackOptions) {
  const start = async (frames: number[]) => {
    const video = options.videoRef.current
    if (!video || !frames.length) return
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      options.pending.current = { frames }
      return
    }
    video.pause()
    if (video.currentTime > 0) video.currentTime = 0
    options.setPlaybackFrame(frames[0])
    try { await video.play(); options.setPlaybackError('') }
    catch { options.setPlaybackError('The video is ready. Choose Play video again to start playback.') }
  }
  const handleLoaded = () => {
    const pending = options.pending.current
    if (!pending) return
    options.pending.current = null
    void start(pending.frames)
  }
  const handleTimeUpdate = () => {
    const video = options.videoRef.current
    if (!video || !options.frames.length) return
    const progress = Number.isFinite(video.duration) && video.duration > 0
      ? video.currentTime / video.duration : video.currentTime * options.fps / options.frames.length
    const frameIndex = Math.min(options.frames.length - 1, Math.floor(progress * options.frames.length))
    const frame = options.frames[frameIndex]
    options.setPlaybackFrame(frame)
  }
  const handlePlay = () => {
    const video = options.videoRef.current
    const ended = video && Number.isFinite(video.duration) && video.duration > 0
      && video.currentTime >= video.duration - 0.01
    if (video && (video.currentTime < 0 || ended)) {
      video.currentTime = 0
      options.setPlaybackFrame(options.frames[0] ?? 1)
    }
  }
  const toggleFullscreen = async () => {
    const container = options.containerRef.current
    if (!container) return
    try {
      if (document.fullscreenElement === container) await document.exitFullscreen()
      else await container.requestFullscreen()
    } catch { options.setPlaybackError('Fullscreen mode is not available in this browser.') }
  }
  return {
    start, handleLoaded, handleTimeUpdate, handlePlay, toggleFullscreen,
  }
}
