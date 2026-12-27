import { useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../../lib/api'
import type { FramePreview } from '../types'

export function useFramePreview(imageId?: number) {
  const [preview, setPreview] = useState<FramePreview | null>(null)
  const [error, setError] = useState<{ imageId: number; message: string } | null>(null)
  const previewRef = useRef<FramePreview | null>(null)
  useEffect(() => {
    if (imageId === undefined) return
    const controller = new AbortController()
    api.get<Blob>(`/study-images/${imageId}/file`, {
      responseType: 'blob', signal: controller.signal,
    }).then(({ data }) => {
      if (controller.signal.aborted) return
      const next = { imageId, url: window.URL.createObjectURL(data) }
      if (previewRef.current) window.URL.revokeObjectURL(previewRef.current.url)
      previewRef.current = next
      setPreview(next)
      setError(null)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError({
        imageId,
        message: isAxiosError<{ detail?: string }>(cause)
          ? cause.response?.data?.detail ?? 'Could not load this analyzed frame.'
          : 'Could not load this analyzed frame.',
      })
    })
    return () => controller.abort()
  }, [imageId])
  useEffect(() => () => {
    if (previewRef.current) window.URL.revokeObjectURL(previewRef.current.url)
  }, [])
  return { preview, error }
}
