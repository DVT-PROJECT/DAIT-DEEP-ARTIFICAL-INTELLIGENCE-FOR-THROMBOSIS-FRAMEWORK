import Grid from '@mui/material/GridLegacy'
import { Box, Stack, TextField, Typography } from '@mui/material'
import { useDashboardContext } from '../../DashboardContext'

export function PatientClinicalNotesField() {
  const model = useDashboardContext()
  return (
    <Grid item xs={12}>
      <Stack spacing={0.4}>
        <Typography className="form-field-label" component="label" htmlFor="patient-notes-input">
          Clinical Notes <span className="required-field-indicator">*</span>
        </Typography>
        <Typography className="patient-notes-description">
          If no notes are available, enter &quot;No additional notes.&quot;
        </Typography>
        <TextField id="patient-notes-input" size="small" fullWidth required multiline rows={3}
          value={model.notes} onChange={(event) => model.setNotes(event.target.value)}
          placeholder="Enter symptoms, affected leg, risk factors, anticoagulants, or relevant medical history..."
          inputProps={{ maxLength: 5000 }} error={model.patientCreateAttempted && !model.isNotesValid}
          helperText={model.patientCreateAttempted && !model.isNotesValid ? 'Clinical notes are required.' : undefined}
          disabled={!!model.patientId} />
        <Box className="patient-notes-footer">
          <Typography>Included in the PDF report exactly as entered.</Typography>
          <Typography>{model.notes.length} / 5000</Typography>
        </Box>
      </Stack>
    </Grid>
  )
}
