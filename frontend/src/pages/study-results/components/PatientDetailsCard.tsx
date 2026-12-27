import { Box, Stack, Typography } from '@mui/material'
import { formatAppDateTime } from '../../../lib/dateTime'
import { formatPatientHeight, formatPatientWeight } from '../../../lib/patientMeasurements'
import { useStudyResultsContext } from '../StudyResultsContext'

export function PatientDetailsCard() {
  const c = useStudyResultsContext()
  const s = c.study
  if (!s) return null
  const details = [
    ['Name', s.patient_name || `Patient #${s.patient_number}`], ['Age', s.patient_age ?? 'Not recorded'],
    ['Gender', s.patient_sex === 'M' ? 'Male' : s.patient_sex === 'F' ? 'Female' : s.patient_sex === 'O' ? 'Other' : 'Not recorded'],
    ['Height', s.patient_height_cm == null ? 'Not recorded' : formatPatientHeight(s.patient_height_cm, s.patient_height_unit)],
    ['Weight', s.patient_weight_kg == null ? 'Not recorded' : formatPatientWeight(s.patient_weight_kg, s.patient_weight_unit)],
    ['Visit time', s.patient_visit_date ? formatAppDateTime(s.patient_visit_date) : 'Not recorded'],
    ['Previous DVT year', s.patient_dvt_year ?? 'Not recorded'],
  ]
  return <Box className="patient-details-card">
    <Stack spacing={1.5}>
      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Patient details</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 1.5, rowGap: 1 }}>
        {details.map(([label, value]) => <Box key={label} sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary">{label}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{value}</Typography>
        </Box>)}
      </Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Clinical notes</Typography>
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {s.patient_notes?.trim() || 'No clinical notes provided.'}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        The model does not determine vein segment, symptoms, clot age, or severity. Correlate with the full ultrasound examination.
      </Typography>
    </Stack>
  </Box>
}
