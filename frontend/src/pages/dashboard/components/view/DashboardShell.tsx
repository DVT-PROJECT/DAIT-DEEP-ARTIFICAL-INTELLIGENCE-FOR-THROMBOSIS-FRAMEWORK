import { Snackbar } from '@mui/material'
import { AppLayout } from '../../../../components/AppLayout'
import { FullScreenLoader } from '../../../../components/FullScreenLoader'
import { useDashboardContext } from '../../DashboardContext'
import { DashboardDialogs } from './dialogs/DashboardDialogs'
import { DashboardViewPart039 } from './DashboardViewPart039'
import { DashboardViewPart050 } from './DashboardViewPart050'
import { DashboardViewPart052 } from './DashboardViewPart052'
import { DashboardViewPart053 } from './DashboardViewPart053'
import { DashboardViewPart054 } from './DashboardViewPart054'

export function DashboardShell() {
  const model = useDashboardContext()
  return (
    <AppLayout title="DAIT - Vascular AI Assistance" userEmail={model.auth.user.email} onLogout={model.logout}>
      <FullScreenLoader
        open={model.busy || model.preparingUpload}
        label={model.preparingUpload ? 'Preparing selected media' : model.busyLabel}
        progress={model.preparingUpload ? undefined : model.busyProgress}
        detail={model.preparingUpload ? 'Converting video to JPG frames in this browser…' : model.busyDetail}
      />
      <Snackbar open={Boolean(model.actionFeedback)} autoHideDuration={2600}
        onClose={() => model.setActionFeedback(null)} message={model.actionFeedback ?? ''} />
      <DashboardViewPart039 />
      <DashboardViewPart050 />
      <DashboardDialogs />
      <DashboardViewPart052 />
      <DashboardViewPart053 />
      <DashboardViewPart054 />
    </AppLayout>
  )
}
