import Grid from '@mui/material/GridLegacy'
import { DashboardViewPart003 } from '../view/DashboardViewPart003'
import { DashboardViewPart006 } from '../view/DashboardViewPart006'
import { PatientClinicalNotesField } from './PatientClinicalNotesField'
import { PatientDvtYearField } from './PatientDvtYearField'
import { PatientGenderField } from './PatientGenderField'
import { PatientIdentityFields } from './PatientIdentityFields'

export function PatientDetailsFields() {
  return (
    <Grid container spacing={2} className="patient-details-fields-grid">
      <PatientIdentityFields />
      <PatientGenderField />
      <DashboardViewPart003 />
      <DashboardViewPart006 />
      <PatientDvtYearField />
      <PatientClinicalNotesField />
    </Grid>
  )
}
