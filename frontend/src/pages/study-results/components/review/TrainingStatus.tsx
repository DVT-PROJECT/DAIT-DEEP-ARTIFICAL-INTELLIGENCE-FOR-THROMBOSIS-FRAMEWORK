import { Button, CircularProgress, Stack, Typography } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function TrainingStatus() {
  const c = useStudyResultsContext()
  const job = c.training.job
  if (!job) return null
  return <Stack spacing={1}>
    <Typography variant="caption" color={job.status === 'failed' ? 'error.main' : 'text.secondary'} role="status">
      {job.detail}
    </Typography>
    {job.candidate_available && <Button variant="outlined" onClick={() => void c.training.activate()}
      disabled={c.training.activating} startIcon={c.training.activating && <CircularProgress size={16} />}
      sx={{ alignSelf: 'flex-start' }}>{c.training.activating ? 'Activating…' : 'Use for future scans'}</Button>}
  </Stack>
}
