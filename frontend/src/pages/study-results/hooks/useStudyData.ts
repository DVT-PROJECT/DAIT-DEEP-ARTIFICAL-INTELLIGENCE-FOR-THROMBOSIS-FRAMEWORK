import { useCallback, useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../../lib/api'
import type { Study, StudyNavigationEntry } from '../types'

export function useStudyData(studyId: number, version: number) {
  const [study, setStudy] = useState<Study | null>(null)
  const [navigation, setNavigation] = useState<StudyNavigationEntry[]>([])
  const [navigationError, setNavigationError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [newImagesNotice, setNewImagesNotice] = useState('')
  const lastLoadedStudyRef = useRef<{ id: number; imageCount: number } | null>(null)

  const updateLoadedStudy = useCallback((updated: Study) => {
    setStudy(updated)
    lastLoadedStudyRef.current = { id: updated.study_id, imageCount: updated.images.length }
  }, [])

  useEffect(() => {
    if (!Number.isFinite(studyId) || !studyId) return
    let cancelled = false
    async function load() {
      try {
        const { data } = await api.get<Study>(`/studies/${studyId}`)
        if (cancelled) return
        const previous = lastLoadedStudyRef.current
        if (previous?.id === data.study_id && data.images.length > previous.imageCount) {
          const count = data.images.length - previous.imageCount
          setNewImagesNotice(`${count} new image${count === 1 ? '' : 's'} loaded into this study.`)
        }
        setError(null)
        setStudy(data)
        lastLoadedStudyRef.current = { id: data.study_id, imageCount: data.images.length }
      } catch (cause: unknown) {
        if (!cancelled) setError(isAxiosError<{ detail?: string }>(cause)
          ? cause.response?.data?.detail ?? 'Failed to load study' : 'Failed to load study')
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [studyId, version])

  useEffect(() => {
    let cancelled = false
    api.get<StudyNavigationEntry[]>('/studies').then(({ data }) => {
      if (!cancelled) { setNavigation(data); setNavigationError(null) }
    }).catch((cause: unknown) => {
      if (!cancelled) setNavigationError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'Could not load case navigation.'
        : 'Could not load case navigation.')
    })
    return () => { cancelled = true }
  }, [studyId, version])

  return {
    study, setStudy, navigation, navigationError, error, setError, busy, setBusy,
    newImagesNotice, setNewImagesNotice, lastLoadedStudyRef, updateLoadedStudy,
  }
}
