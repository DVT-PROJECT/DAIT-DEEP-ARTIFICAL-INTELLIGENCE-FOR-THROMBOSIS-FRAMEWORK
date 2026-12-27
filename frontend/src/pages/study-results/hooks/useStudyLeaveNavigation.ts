import { useState } from 'react'

type Destination = 'dashboard' | 'previous' | 'next' | 'queued-next'
type Options = {
  nav: (path: string) => void
  previousStudyId?: number
  nextStudyId?: number
  continueBatch: () => void | Promise<void>
  reviewSaved: boolean
}

export function useStudyLeaveNavigation(options: Options) {
  const [open, setOpen] = useState(false)
  const [destination, setDestination] = useState<Destination>('dashboard')
  const perform = (target: Destination) => {
    if (target === 'dashboard') options.nav('/app')
    else if (target === 'previous' && options.previousStudyId) options.nav(`/study/${options.previousStudyId}`)
    else if (target === 'next' && options.nextStudyId) options.nav(`/study/${options.nextStudyId}`)
    else if (target === 'queued-next') void options.continueBatch()
  }
  const request = (target: Destination) => {
    if (!options.reviewSaved) {
      setDestination(target)
      setOpen(true)
      return
    }
    perform(target)
  }
  const confirm = () => {
    setOpen(false)
    perform(destination)
  }
  return {
    open, setOpen, destination, confirm,
    requestDashboard: () => request('dashboard'),
    requestPrevious: () => request('previous'),
    requestNext: () => request('next'),
    requestQueuedNext: () => request('queued-next'),
  }
}
