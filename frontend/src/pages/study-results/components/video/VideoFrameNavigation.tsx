import { Box, Typography } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function VideoFrameNavigation() {
  const { video: v } = useStudyResultsContext()
  const frame = v.canPlay ? v.playbackFrame : Math.min(v.previewFrameNumber, v.count)
  return <Box sx={{ display: 'flex', justifyContent: 'center' }}>
    <Typography variant="body2" color="text.secondary" aria-live="polite">
      Frame {Math.max(1, frame)} of {v.count}
    </Typography>
  </Box>
}
