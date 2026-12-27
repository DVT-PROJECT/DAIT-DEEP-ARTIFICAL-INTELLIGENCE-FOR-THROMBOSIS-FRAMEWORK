import { Stack } from '@mui/material'
import { AppLayout } from '../../../components/AppLayout'
import { useStudyResultsContext } from '../StudyResultsContext'
import { StudyResultsLoader } from './StudyResultsLoader'
import { StudyResultsNavigation } from './StudyResultsNavigation'
import { StudyResultsNotices } from './StudyResultsNotices'
import { StudyOverview } from './StudyOverview'
import { StudyVideoPanel } from './video/StudyVideoPanel'
import { StudyResultsDialogs } from './StudyResultsDialogs'

export function StudyResultsContent() {
  const c = useStudyResultsContext()
  return <AppLayout title="Study Results" userEmail={c.userEmail} onReturnToDashboard={c.back}>
    <StudyResultsLoader />
    <StudyResultsDialogs />
    <Stack spacing={2.5} className="study-results-page">
      <StudyResultsNavigation />
      <StudyResultsNotices />
      <StudyOverview />
      <StudyVideoPanel />
    </Stack>
  </AppLayout>
}
