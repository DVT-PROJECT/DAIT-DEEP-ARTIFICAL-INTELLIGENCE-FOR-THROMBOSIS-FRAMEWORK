type State = {
  queueSelectedFrames: (files: File[]) => number
  setSelectedLocalPaths: (paths: Set<string>) => void
  setLocalBrowserMessage: (message: string) => void
}

export function addFramesToActiveScan(state: State, frames: File[], duplicates: number) {
  const added = state.queueSelectedFrames(frames)
  if (!added) {
    state.setSelectedLocalPaths(new Set())
    state.setLocalBrowserMessage('The selected files are already queued or analyzed by the active folder scan.')
    return false
  }
  state.setSelectedLocalPaths(new Set())
  state.setLocalBrowserMessage(`Added ${added} selected frame${added === 1 ? '' : 's'} to the active folder scan queue.${duplicates ? ` Skipped ${duplicates} already queued file${duplicates === 1 ? '' : 's'}.` : ''} Folder monitoring continues, and captured frames remain queued.`)
  return true
}
