import { Paper, Stack } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'
import { StudyVideoHeading } from './StudyVideoHeading'
import { VideoControls } from './VideoControls'
import { VideoDisplay } from './VideoDisplay'
import { VideoFrameNavigation } from './VideoFrameNavigation'
import { VideoErrors } from './VideoErrors'

export function StudyVideoPanel() {
  const c = useStudyResultsContext()
  if (!c.study || !c.study.images.length) return null
  return <Paper className="study-video-card" sx={{ p: { xs: 2, md: 2.5 } }} elevation={0}>
    <Stack spacing={1.5}>
      <StudyVideoHeading />
      <VideoControls />
      <VideoDisplay />
      <VideoFrameNavigation />
      <VideoErrors />
    </Stack>
  </Paper>
}
