import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Snackbar, Stack, Tooltip } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { useState } from 'react'
import { useStudyResultsContext } from '../../StudyResultsContext'
import { ReviewForm } from './ReviewForm'

export function StudyReview() {
  const c = useStudyResultsContext()
  const [confirmClose, setConfirmClose] = useState(false)
  if (!c.study || !c.study.images.length) return null
  const close = () => {
    if (c.feedback.saving) return
    if (!c.feedback.saved || !c.feedback.text.trim() || c.feedback.label === null) {
      setConfirmClose(true)
      return
    }
    c.setReviewDialogOpen(false)
  }
  const closeWithoutSaving = () => {
    setConfirmClose(false)
    c.setReviewDialogOpen(false)
  }
  const needsPrescription = !c.feedback.text.trim()
  const addPrescription = () => c.prescriptionRef.current?.focus()
  return <>
    <Dialog open={c.reviewDialogOpen} onClose={close} fullWidth maxWidth="md"
      aria-labelledby="study-review-title" slotProps={{ paper: { sx: { bgcolor: '#fff', color: '#111827' } } }}>
      <DialogTitle id="study-review-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        {c.watchingFolder ? 'Folder sequence review' : 'Study-level review'}
        <Tooltip title="Close review">
          <span>
            <IconButton aria-label="Close study review" onClick={close} disabled={c.feedback.saving} sx={{ color: '#111827' }}>
              <CloseRoundedIcon />
            </IconButton>
          </span>
        </Tooltip>
      </DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
        <Stack direction="row" spacing={2} alignItems="stretch">
          <ReviewForm />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        {needsPrescription ? <Button onClick={addPrescription} disabled={c.feedback.saving}>
          Add Prescription
        </Button> : <Button variant="contained" className="study-primary-action"
          onClick={() => void c.feedback.save()}
          disabled={!c.complete || c.feedback.saving}
          startIcon={c.feedback.saving && <CircularProgress size={16} color="inherit" />}>
          {c.feedback.saving ? 'Saving feedback…' : 'Save feedback'}
        </Button>}
        <Button onClick={close} disabled={c.feedback.saving} sx={{ color: '#111827' }}>
          {needsPrescription ? 'Close feedback' : 'Close'}
        </Button>
      </DialogActions>
    </Dialog>
    <Dialog open={confirmClose} onClose={() => setConfirmClose(false)}
      aria-labelledby="unsaved-review-title">
      <DialogTitle id="unsaved-review-title">Close without saving?</DialogTitle>
      <DialogContent>
        Without a saved prescription and study result, you cannot download this report and this feedback will not tune the model.
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setConfirmClose(false)}>Continue review</Button>
        <Button color="error" onClick={closeWithoutSaving}>Close without saving</Button>
      </DialogActions>
    </Dialog>
    <Snackbar open={c.feedback.saveSuccessOpen} autoHideDuration={4000}
      onClose={() => c.feedback.setSaveSuccessOpen(false)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert severity="success" role="status" onClose={() => c.feedback.setSaveSuccessOpen(false)}>
        Feedback saved successfully.
      </Alert>
    </Snackbar>
  </>
}
