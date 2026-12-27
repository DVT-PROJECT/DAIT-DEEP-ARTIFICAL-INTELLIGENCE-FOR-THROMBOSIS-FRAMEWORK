import { Box, Button, Stack } from '@mui/material'
import NavigateBeforeRoundedIcon from '@mui/icons-material/NavigateBeforeRounded'
import NavigateNextRoundedIcon from '@mui/icons-material/NavigateNextRounded'
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded'
import RateReviewRoundedIcon from '@mui/icons-material/RateReviewRounded'
import { useStudyResultsContext } from '../StudyResultsContext'

export function StudyResultsNavigation() {
  const c = useStudyResultsContext()
  return <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
    <Button variant="outlined" startIcon={<NavigateBeforeRoundedIcon />} disabled={!c.previousStudyId}
      onClick={c.goToPreviousStudy}>Previous study</Button>
    {!c.canLoadNextQueuedStudy && <Button variant="outlined" endIcon={<NavigateNextRoundedIcon />}
      disabled={!c.nextStudyId || c.scanBusy || c.continueScanBusy}
      onClick={c.goToNextStudy}>
      Next study
    </Button>}
    <Box sx={{ flex: 1 }} />
    <Button variant="outlined" startIcon={<RateReviewRoundedIcon />} disabled={!c.complete}
      onClick={c.openStudyReview}>Review study</Button>
    <Button variant="contained" className="study-primary-action" startIcon={<PictureAsPdfRoundedIcon />}
      onClick={c.downloadReport} disabled={!c.studyId}>Download report (PDF)</Button>
  </Stack>
}
