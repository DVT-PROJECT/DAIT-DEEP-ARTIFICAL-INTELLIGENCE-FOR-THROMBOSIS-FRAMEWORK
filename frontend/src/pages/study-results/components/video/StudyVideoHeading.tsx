import { Box, Chip, Stack, Typography } from '@mui/material'
import { confidenceLabel } from './confidenceLabel'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function StudyVideoHeading() {
  const c = useStudyResultsContext()
  const v = c.video
  const active = c.study?.images[v.playbackFrame - 1]
  return <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
    <Box>
      <Typography variant="h6" sx={{ fontWeight: 800 }}>Analyzed study video</Typography>
      <Typography variant="body2" color="text.secondary">{v.count} frame{v.count === 1 ? '' : 's'} in this study</Typography>
    </Box>
    <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1} justifyContent="flex-end">
      <Chip label={`Frame #${v.playbackFrame}`} />
      {active && <Chip className={confidenceLabel(active).className} label={confidenceLabel(active).text} />}
    </Stack>
  </Stack>
}
