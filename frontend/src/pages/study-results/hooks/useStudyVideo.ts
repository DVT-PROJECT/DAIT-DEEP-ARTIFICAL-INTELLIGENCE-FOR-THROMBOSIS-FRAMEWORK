import { useEffect, useRef } from 'react'
import type { Study } from '../types'
import { useFramePreview } from './useFramePreview'
import { useStudyVideoGeneration } from './useStudyVideoGeneration'
import { useVideoPlayback } from './useVideoPlayback'
import { useVideoState } from './useVideoState'

export function useStudyVideo(study: Study | null, complete: boolean) {
  const state = useVideoState()
  const generation = useStudyVideoGeneration(study, state)
  const playback = useVideoPlayback({
    videoRef: state.videoRef, containerRef: state.containerRef,
    frames: state.frames, fps: state.fps, playbackFrame: state.playbackFrame,
    setPlaybackFrame: state.setPlaybackFrame, setPlaybackError: state.setPlaybackError,
    pending: state.pendingPlaybackRef,
  })
  const count = study?.images.length ?? 0
  const previewImage = study?.images[Math.min(state.previewFrameNumber, count) - 1]
  const previewState = useFramePreview(previewImage?.image_id)
  const canPlay = Boolean(state.url && state.frames.length)
  const playbackFrames = study?.images.map((_, i) => i + 1) ?? []
  const autoStudyRef = useRef<string | null>(null)
  const activeStudyRef = useRef<number | null>(null)

  useEffect(() => {
    if (!study || activeStudyRef.current === study.study_id) return
    activeStudyRef.current = study.study_id
    state.abortRef.current?.abort()
    state.abortRef.current = null
    state.pendingPlaybackRef.current = null
    if (state.videoUrlRef.current) window.URL.revokeObjectURL(state.videoUrlRef.current)
    state.videoUrlRef.current = null
    state.setUrl(null); state.setBusy(false); state.setSourceImageCount(0); state.setError(null)
    state.setPlaybackError(''); state.setFpsSetting(20); state.setFps(20)
    state.setFrames([]); state.setPlaybackFrame(1)
    state.setPreviewFrameNumber(1)
  }, [study?.study_id])
  useEffect(() => {
    if (!study || !count) return
    const key = `${study.study_id}:${complete ? `complete:${count}` : 'preview'}:${state.fpsSetting}`
    if (autoStudyRef.current === key) return
    autoStudyRef.current = key
    if (state.sourceImageCount === count && state.fps === state.fpsSetting && state.frames.length === count) return
    if (state.timerRef.current !== null) window.clearTimeout(state.timerRef.current)
    const frames = study.images.map((_, i) => i + 1)
    state.timerRef.current = window.setTimeout(() => {
      state.timerRef.current = null
      void generation(frames, state.fpsSetting, true)
    }, 0)
  }, [study, count, complete, state.fps, state.fpsSetting, state.frames.length, state.sourceImageCount, generation, state.timerRef])

  return { ...state, ...playback, generation, count, canPlay, previewImage,
    framePreview: previewState.preview, framePreviewError: previewState.error, playbackFrames }
}
