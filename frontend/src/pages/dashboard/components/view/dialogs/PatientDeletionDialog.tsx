import { Button, Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { useDashboardContext } from '../../../DashboardContext'

export function PatientDeletionDialog() {
  const model = useDashboardContext()
  return (
    <Dialog open={Boolean(model.patientDeletion)} onClose={() => model.setPatientDeletion(null)}
      fullWidth maxWidth="xs" aria-labelledby="patient-delete-confirmation-title"
      aria-describedby="patient-delete-confirmation-description">
      <DialogTitle id="patient-delete-confirmation-title">Confirm patient record deletion</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Typography id="patient-delete-confirmation-description" fontWeight={700}>
            {model.patientDeletion?.kind === 'single'
              ? `Delete ${model.patientDeletion.patientName}'s entire patient record?`
              : `Delete ${model.patientDeletion?.patientIds.length ?? 0} selected patient records?`}
          </Typography>
          <Typography color="text.secondary">
            This permanently deletes the patient details and associated studies, images, feedback, and stored files.
            This action cannot be undone.
          </Typography>
          <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ pt: 1 }}>
            <Button onClick={() => model.setPatientDeletion(null)}>Cancel</Button>
            <Button variant="contained" color="error" onClick={() => void model.confirmPatientDeletion()}>
              Delete permanently
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
