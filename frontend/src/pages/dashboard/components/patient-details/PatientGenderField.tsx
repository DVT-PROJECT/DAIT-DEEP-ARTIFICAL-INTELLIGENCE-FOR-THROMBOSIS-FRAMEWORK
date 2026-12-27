import Grid from '@mui/material/GridLegacy'
import { Stack, TextField, Typography } from '@mui/material'
import ArrowDropDownRoundedIcon from '@mui/icons-material/ArrowDropDownRounded'
import { useDashboardContext } from '../../DashboardContext'

export function PatientGenderField() {
  const model = useDashboardContext()
  return (
    <Grid item xs={6} sm={4} md={2}>
      <Stack spacing={0.4}>
        <Typography className="form-field-label patient-details-label" component="label" htmlFor="patient-gender-input">
          Gender <span className="required-field-indicator">*</span>
        </Typography>
        <TextField id="patient-gender-input" size="small" select fullWidth required
          value={model.patientSex} onChange={(event) => model.setPatientSex(event.target.value)}
          className="patient-gender-field" error={model.patientCreateAttempted && !model.isPatientSexValid}
          helperText={model.patientCreateAttempted && !model.isPatientSexValid ? 'Gender is required.' : undefined}
          sx={{
            '& .MuiOutlinedInput-root': { backgroundColor: '#ffffff' },
            '& .MuiNativeSelect-select': { backgroundColor: '#ffffff', color: '#111827', colorScheme: 'only light' },
            '& .MuiNativeSelect-icon': { color: '#111827' },
            '& option': { backgroundColor: '#ffffff', color: '#111827' },
          }}
          SelectProps={{ native: true, IconComponent: ArrowDropDownRoundedIcon }} disabled={!!model.patientId}>
          <option value="" disabled hidden>Select Gender</option>
          <option value="F">Female</option>
          <option value="M">Male</option>
        </TextField>
      </Stack>
    </Grid>
  )
}
