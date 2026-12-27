import { isAxiosError } from 'axios'

export async function getVideoError(cause: unknown): Promise<string> {
  if (!isAxiosError(cause)) {
    return cause instanceof Error ? cause.message : 'Could not create the compressed study video.'
  }
  const data: unknown = cause.response?.data
  if (data instanceof Blob) {
    const text = await data.text()
    try {
      const parsed: unknown = JSON.parse(text)
      if (typeof parsed === 'object' && parsed !== null && 'detail' in parsed
        && typeof parsed.detail === 'string') return parsed.detail
    } catch { return text || cause.message }
    return text || cause.message
  }
  return cause.message
}
