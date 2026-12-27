import { DEFAULT_FPS, MAX_FPS, MAX_VIDEO_DIMENSION, MIN_FPS, VIDEO_BITRATE } from './studyVideo/settings'
import { abortError, drawContainedFrame, loadImage, waitForFrame } from './studyVideo/frames'

export async function createCompressedStudyVideo(
  frameSources: string[],
  signal: AbortSignal,
  fps = DEFAULT_FPS,
): Promise<Blob> {
  if (!frameSources.length) throw new Error('There are no analyzed frames to include in the video.')
  if (!Number.isInteger(fps) || fps < MIN_FPS || fps > MAX_FPS) {
    throw new Error(`Choose a playback speed between ${MIN_FPS} and ${MAX_FPS} FPS.`)
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Compressed video playback is not supported by this browser.')
  }

  const playbackSupport = document.createElement('video')
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find((candidate) => MediaRecorder.isTypeSupported(candidate) && playbackSupport.canPlayType(candidate) !== '')
  if (!mimeType) throw new Error('This browser does not support compressed WebM video.')

  const images = await Promise.all(frameSources.map((source) => loadImage(source, signal)))
  if (signal.aborted) throw abortError()
  const largestDimension = Math.max(...images.map((image) => Math.max(image.naturalWidth, image.naturalHeight)))
  const scale = Math.min(1, MAX_VIDEO_DIMENSION / largestDimension)
  const canvas = document.createElement('canvas')
  canvas.width = evenDimension(Math.max(...images.map((image) => image.naturalWidth)) * scale)
  canvas.height = evenDimension(Math.max(...images.map((image) => image.naturalHeight)) * scale)

  const context = canvas.getContext('2d')
  if (!context) throw new Error('The browser could not prepare the video canvas.')
  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Compressed video playback is not supported by this browser.')
  }

  drawContainedFrame(context, canvas, images[0])
  const stream = canvas.captureStream(fps)
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: VIDEO_BITRATE })
  const chunks: Blob[] = []
  const recordingOutcome = watchRecording(recorder, chunks, mimeType)

  try {
    recorder.start()
    for (let index = 1; index < images.length; index += 1) {
      await waitForFrame(signal, 1000 / fps)
      if (signal.aborted) throw abortError()
      drawContainedFrame(context, canvas, images[index])
    }
    await waitForFrame(signal, 1000 / fps)
    if (signal.aborted) throw abortError()
    recorder.stop()
    const outcome = await recordingOutcome
    if ('error' in outcome) throw outcome.error
    return outcome.video
  } finally {
    if (recorder.state !== 'inactive') {
      const stopped = new Promise<void>((resolve) => {
        recorder.addEventListener('stop', () => resolve(), { once: true })
      })
      recorder.stop()
      await stopped
    }
    stream.getTracks().forEach((track) => track.stop())
  }
}

function evenDimension(value: number) {
  return Math.max(2, Math.floor(value / 2) * 2)
}

function watchRecording(recorder: MediaRecorder, chunks: Blob[], mimeType: string) {
  const recording = new Promise<Blob>((resolve, reject) => {
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size) chunks.push(event.data)
    })
    recorder.addEventListener('error', () => reject(new Error('The browser could not encode the study video.')), { once: true })
    recorder.addEventListener('stop', () => {
      const video = new Blob(chunks, { type: recorder.mimeType || mimeType })
      if (!video.size) reject(new Error('The browser produced an empty study video.'))
      else resolve(video)
    }, { once: true })
  })
  return recording.then(
    (video) => ({ video }),
    (error: unknown) => ({
      error: error instanceof Error ? error : new Error('The browser could not encode the study video.'),
    }),
  )
}
