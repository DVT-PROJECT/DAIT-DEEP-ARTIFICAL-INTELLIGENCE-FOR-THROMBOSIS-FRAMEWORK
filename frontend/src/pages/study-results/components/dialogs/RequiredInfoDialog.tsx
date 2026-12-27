import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function RequiredInfoDialog() {
  const c = useStudyResultsContext()
  const title = c.dialogField === 'prescription' ? 'Prescription required' : 'Study result required'
  const focus = () => {
    c.setDialogOpen(false)
    window.setTimeout(() => {
      const field = c.dialogField === 'prescription' ? c.prescriptionRef.current :
        document.getElementById('feedback-thrombus')
      field?.focus(); field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 0)
  }
  return <Dialog open={c.dialogOpen} onClose={() => c.setDialogOpen(false)}
    aria-labelledby="required-information-title" aria-describedby="required-information-description">
    <DialogTitle id="required-information-title">{title}</DialogTitle>
    <DialogContent><DialogContentText id="required-information-description">{c.dialogMessage}</DialogContentText></DialogContent>
    <DialogActions sx={{ p: 2, pt: 0 }}>
      <Button variant="contained" className="study-primary-action" onClick={focus}>Go back</Button>
    </DialogActions>
  </Dialog>
}
