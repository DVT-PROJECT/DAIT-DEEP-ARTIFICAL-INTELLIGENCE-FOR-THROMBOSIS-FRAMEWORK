import { useCallback } from 'react'
import { api } from '../../../lib/api'
import type { Study } from '../types'
import { getVideoError } from './videoError'
import type { useVideoState } from './useVideoState'

type VideoState = ReturnType<typeof useVideoState>

export function useStudyVideoGeneration(study: Study | null, state: VideoState) {
  return useCallback(async (frames: number[], fps: number, autoplay: boolean) => {
    if (!study || !frames.length) return
    const controller = new AbortController()
    state.abortRef.current?.abort()
    state.videoRef.current?.pause()
    state.abortRef.current = controller
    state.pendingPlaybackRef.current = autoplay ? { frames } : null
    state.setBusy(true)
    state.setError(null)
    try {
      const { data } = await api.get<Blob>(`/studies/${study.study_id}/video.mp4`, {
        params: { fps, frames: frames.join(',') }, responseType: 'blob',
        timeout: 180_000, signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (!data.size) throw new Error('The backend returned an empty study video.')
      const next = window.URL.createObjectURL(data)
      if (state.videoUrlRef.current) window.URL.revokeObjectURL(state.videoUrlRef.current)
      state.videoUrlRef.current = next
      state.setFps(fps)
      state.setFrames(frames)
      state.setSourceImageCount(study.images.length)
      state.setUrl(next)
    } catch (cause: unknown) {
      state.pendingPlaybackRef.current = null
      if (!controller.signal.aborted) state.setError(await getVideoError(cause))
    } finally {
      if (state.abortRef.current === controller) {
        state.abortRef.current = null
        state.setBusy(false)
      }
    }
  }, [study, state.abortRef, state.videoRef, state.pendingPlaybackRef, state.setBusy, state.setError,
    state.videoUrlRef, state.setFps, state.setFrames, state.setSourceImageCount, state.setUrl])
}
