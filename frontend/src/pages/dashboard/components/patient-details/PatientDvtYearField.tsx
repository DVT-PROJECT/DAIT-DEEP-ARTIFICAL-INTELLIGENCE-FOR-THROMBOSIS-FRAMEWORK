import Grid from '@mui/material/GridLegacy'
import { InputAdornment, Stack, TextField, Typography } from '@mui/material'
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded'
import { useDashboardContext } from '../../DashboardContext'

export function PatientDvtYearField() {
  const model = useDashboardContext()
  return (
    <Grid item xs={6} sm={4} md={2}>
      <Stack spacing={0.4}>
        <Typography className="form-field-label patient-details-label" component="label" htmlFor="patient-dvt-year-input">
          Previous DVT Year
        </Typography>
        <TextField id="patient-dvt-year-input" size="small" fullWidth type="number"
          inputProps={{ min: 1900, max: model.currentYear, step: 1 }} value={model.dvtYear}
          onChange={model.handleDvtYearChange} placeholder="YYYY (optional)"
          error={model.patientCreateAttempted && !model.isDvtYearValid}
          helperText={model.patientCreateAttempted && !model.isDvtYearValid
            ? `Enter a year from 1900 to ${model.currentYear}, or leave blank if none.`
            : undefined}
          FormHelperTextProps={{ sx: { ml: 0, fontSize: '0.7rem', lineHeight: 1.25 } }}
          InputProps={{ startAdornment: <InputAdornment position="start">
            <CalendarMonthRoundedIcon fontSize="small" />
          </InputAdornment> }} disabled={!!model.patientId} />
      </Stack>
    </Grid>
  )
}
