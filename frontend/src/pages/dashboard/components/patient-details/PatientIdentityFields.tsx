import Grid from '@mui/material/GridLegacy'
import { InputAdornment, Stack, TextField, Typography } from '@mui/material'
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded'
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded'
import { useDashboardContext } from '../../DashboardContext'

export function PatientIdentityFields() {
  const model = useDashboardContext()
  return (
    <>
      <Grid item xs={12} md={4}>
        <Stack spacing={0.4}>
          <Typography className="form-field-label patient-details-label" component="label" htmlFor="patient-name-input">
            Patient Name <span className="required-field-indicator">*</span>
          </Typography>
          <TextField id="patient-name-input" size="small" placeholder="Enter patient name (max 10)"
            fullWidth required value={model.patientName} onChange={(event) => model.setPatientName(event.target.value)}
            error={(model.patientCreateAttempted && !model.trimmedPatientName)
              || (model.patientName.length > 0 && !model.isPatientNameValid)}
            helperText={model.patientCreateAttempted && !model.trimmedPatientName
              ? 'Patient name is required.'
              : model.isPatientNameTooLong ? `Patient name must be ${model.maxPatientNameLength} characters or fewer.`
                : model.patientName.length > 0 && !model.isPatientNameValid ? 'Use a valid patient name.' : undefined}
            InputProps={{ startAdornment: <InputAdornment position="start">
              <PersonOutlineRoundedIcon fontSize="small" />
            </InputAdornment> }} inputProps={{ maxLength: 200, autoComplete: 'off' }}
            disabled={!!model.patientId} className="patient-name-field" />
        </Stack>
      </Grid>
      <Grid item xs={12} md={5}>
        <Stack spacing={0.4}>
          <Typography className="form-field-label patient-details-label" component="label" htmlFor="patient-age-input">
            Age <span className="required-field-indicator">*</span>
          </Typography>
          <TextField id="patient-age-input" size="small" fullWidth required type="number"
            inputProps={{ min: 1, max: 120, step: 1 }} value={model.patientAge} onChange={model.handleAgeChange}
            error={(model.patientCreateAttempted && model.patientAge === '')
              || (model.patientAge !== '' && !model.isPatientAgeValid)}
            helperText={model.patientCreateAttempted && model.patientAge === ''
              ? 'Age is required.'
              : model.patientAge !== '' && !model.isPatientAgeValid ? 'Enter a whole age from 1 to 120.' : undefined}
            placeholder="Enter age" InputProps={{ startAdornment: <InputAdornment position="start">
              <CalendarMonthRoundedIcon fontSize="small" />
            </InputAdornment> }} disabled={!!model.patientId} />
        </Stack>
      </Grid>
    </>
  )
}
