import { Alert } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function VideoErrors() {
  const { video: v } = useStudyResultsContext()
  return <>
    {v.error && <Alert severity="error">{v.error}</Alert>}
    {v.playbackError && <Alert severity="warning" role="alert">{v.playbackError}</Alert>}
  </>
}
