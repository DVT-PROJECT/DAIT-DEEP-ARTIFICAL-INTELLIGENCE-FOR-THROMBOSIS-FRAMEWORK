import { Button, Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { useDashboardContext } from '../../../DashboardContext'

export function PatientActionDialog() {
  const model = useDashboardContext()
  return (
    <Dialog open={Boolean(model.patientActionMessage)} onClose={() => model.setPatientActionMessage('')}
      fullWidth maxWidth="sm" aria-labelledby="patient-action-required-title"
      aria-describedby="patient-action-required-description">
      <DialogTitle id="patient-action-required-title">Patient action required</DialogTitle>
      <DialogContent>
        <Typography id="patient-action-required-description">{model.patientActionMessage}</Typography>
        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
          <Button variant="contained" onClick={() => model.setPatientActionMessage('')}>OK</Button>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
