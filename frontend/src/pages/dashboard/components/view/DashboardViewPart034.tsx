import { Checkbox, IconButton, Stack, TableCell, TableRow } from '@mui/material'
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded'
import DeleteForeverRoundedIcon from '@mui/icons-material/DeleteForeverRounded'
import { formatPatientHeight as formatHistoryHeight, formatPatientWeight as formatHistoryWeight } from '../../../../lib/patientMeasurements'
import { formatAppDateTime } from '../../../../lib/dateTime'
import type { HistoryRow } from '../../types/records'
import { useDashboardContext } from '../../DashboardContext'

export function DashboardViewPart034({ row }: { row: HistoryRow }) {
  const model = useDashboardContext()
  return (
    <TableRow>
      <TableCell padding="checkbox">
        <Checkbox aria-label={`Select ${row.full_name}`}
          checked={model.selectedPatientIds.includes(row.patient_id)}
          onChange={(event) => model.setSelectedPatientIds((current: number[]) => event.target.checked
            ? [...current, row.patient_id] : current.filter((id) => id !== row.patient_id))} />
      </TableCell>
      <TableCell>{row.dait_patient_id}</TableCell>
      <TableCell>{row.full_name}</TableCell>
      <TableCell>{row.sex === 'F' ? 'Female' : row.sex === 'M' ? 'Male' : row.sex === 'O' ? 'Other' : '—'}</TableCell>
      <TableCell>{row.age}</TableCell>
      <TableCell>{formatHistoryHeight(row.height_cm)}</TableCell>
      <TableCell>{formatHistoryWeight(row.weight_kg)}</TableCell>
      <TableCell>{row.dvt_year ?? '-'}</TableCell>
      <TableCell>{row.studies}</TableCell>
      <TableCell>{row.predictions}</TableCell>
      <TableCell>{formatAppDateTime(row.visit_date)}</TableCell>
      <TableCell>{row.last_study_at
        ? `Study #${row.last_study_number ?? '—'} · ${formatAppDateTime(row.last_study_at)}` : '—'}</TableCell>
      <TableCell align="right">
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <IconButton size="small" color="primary" aria-label={`Download PDF report for ${row.full_name}`}
            title={row.last_study_id && row.studies > 0 && row.predictions > 0
              ? 'Download PDF report' : 'Add a study with analyzed images before downloading a PDF report'}
            disabled={!row.last_study_id || row.studies === 0 || row.predictions === 0}
            onClick={() => row.last_study_id && void model.downloadStudyReport(row.last_study_id)}>
            <PictureAsPdfRoundedIcon />
          </IconButton>
          <IconButton size="small" color="error" aria-label={`Delete ${row.full_name}`}
            title="Delete patient" onClick={() => model.removePatient(row.patient_id, row.full_name)}>
            <DeleteForeverRoundedIcon />
          </IconButton>
        </Stack>
      </TableCell>
    </TableRow>
  )
}
