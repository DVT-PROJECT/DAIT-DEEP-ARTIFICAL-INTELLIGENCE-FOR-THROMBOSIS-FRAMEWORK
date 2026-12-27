import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function LeaveReviewDialog() {
  const c = useStudyResultsContext()
  const destination = c.leaveDestination === 'previous' ? 'previous study' :
    c.leaveDestination === 'next' ? 'next study' :
      c.leaveDestination === 'queued-next' ? 'next queued study' : 'dashboard'
  return <Dialog open={c.leaveOpen} onClose={() => c.setLeaveOpen(false)}
    aria-labelledby="leave-without-prescription-title" aria-describedby="leave-without-prescription-description">
    <DialogTitle id="leave-without-prescription-title">Leave without saving?</DialogTitle>
    <DialogContent><DialogContentText id="leave-without-prescription-description">
      Without a saved prescription and study result, you cannot download this report and this feedback will not tune the model.
    </DialogContentText></DialogContent>
    <DialogActions sx={{ p: 2, pt: 0 }}>
      <Button onClick={() => c.setLeaveOpen(false)}>Continue review</Button>
      <Button variant="contained" className="study-primary-action" onClick={c.confirmLeaveWithoutSaving}>
        {destination === 'dashboard' ? 'Return to dashboard' : `Continue to ${destination}`}
      </Button>
    </DialogActions>
  </Dialog>
}
