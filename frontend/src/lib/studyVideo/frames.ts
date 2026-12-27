export function abortError() {
  return new DOMException('Video creation was cancelled.', 'AbortError')
}

export function waitForFrame(signal: AbortSignal, durationMs: number) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError())
      return
    }

    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, durationMs)
    const cancel = () => {
      window.clearTimeout(timer)
      reject(abortError())
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

export function loadImage(source: string, signal: AbortSignal) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    const cleanup = () => {
      image.removeEventListener('load', onLoad)
      image.removeEventListener('error', onError)
      signal.removeEventListener('abort', onAbort)
    }
    const onLoad = () => {
      cleanup()
      resolve(image)
    }
    const onError = () => {
      cleanup()
      reject(new Error('A study frame could not be decoded for video playback.'))
    }
    const onAbort = () => {
      cleanup()
      image.src = ''
      reject(abortError())
    }
    if (signal.aborted) {
      reject(abortError())
      return
    }
    image.addEventListener('load', onLoad, { once: true })
    image.addEventListener('error', onError, { once: true })
    signal.addEventListener('abort', onAbort, { once: true })
    image.src = source
  })
}

export function drawContainedFrame(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
) {
  context.fillStyle = '#080b10'
  context.fillRect(0, 0, canvas.width, canvas.height)
  const scale = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
}
