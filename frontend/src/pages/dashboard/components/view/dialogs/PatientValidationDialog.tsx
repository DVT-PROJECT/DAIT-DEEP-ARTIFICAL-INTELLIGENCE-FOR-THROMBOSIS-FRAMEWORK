import { Box, Button, Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { useDashboardContext } from '../../../DashboardContext'

export function PatientValidationDialog() {
  const model = useDashboardContext()
  return (
    <Dialog open={model.patientValidationMessages.length > 0}
      onClose={() => model.setPatientValidationMessages([])} fullWidth maxWidth="sm"
      aria-labelledby="patient-validation-title" aria-describedby="patient-validation-description">
      <DialogTitle id="patient-validation-title">Required patient information</DialogTitle>
      <DialogContent>
        <Stack spacing={1}>
          <Typography id="patient-validation-description">
            Complete or correct the following fields before creating the patient:
          </Typography>
          <Box component="ul" sx={{ pl: 2.5, my: 0 }}>
            {model.patientValidationMessages.map((message: string) => (
              <Typography component="li" key={message} variant="body2">{message}</Typography>
            ))}
          </Box>
          <Stack direction="row" justifyContent="flex-end">
            <Button variant="contained" onClick={() => model.setPatientValidationMessages([])}>OK</Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
