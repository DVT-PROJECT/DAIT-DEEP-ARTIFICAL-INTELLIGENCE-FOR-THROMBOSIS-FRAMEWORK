import { Button, Checkbox, TableCell, TableRow, Typography } from '@mui/material'
import { formatAppDateTime } from '../../../../lib/dateTime'
import type { StudyListRow } from '../../types/records'
import { useDashboardContext } from '../../DashboardContext'

export function DashboardViewPart018({ row }: { row: StudyListRow }) {
  const model = useDashboardContext()
  return (
    <TableRow>
      <TableCell padding="checkbox">
        <Checkbox
          checked={model.selectedStudyIds.includes(row.study_id)}
          onChange={(_, checked) => model.setSelectedStudyIds((current: number[]) => (
            checked ? [...current, row.study_id] : current.filter((id) => id !== row.study_id)
          ))}
          inputProps={{ 'aria-label': `Select study ${row.study_number}` }}
        />
      </TableCell>
      <TableCell>Study #{row.study_number}</TableCell>
      <TableCell>
        <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
          {row.patient_name}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {row.dait_patient_id}
        </Typography>
      </TableCell>
      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
        {formatAppDateTime(row.created_at)}
      </TableCell>
      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
        {row.frame_count} analyzed
        {row.queued_frame_count > 0 ? ` · ${row.queued_frame_count} remaining` : ''}
      </TableCell>
      <TableCell>{row.queued_frame_count > 0 ? 'Analysis in progress'
        : row.feedback_label === 1 ? 'Thrombus'
          : row.feedback_label === 0 ? 'Non-thrombus' : 'Review needed'}</TableCell>
      <TableCell align="right">
        <Button size="small" variant="outlined" onClick={() => model.nav(`/study/${row.study_id}`)}
          sx={{ minWidth: 0, whiteSpace: 'normal', color: '#2563eb', borderColor: '#2563eb',
            '&:hover': { color: '#111827', borderColor: '#1d4ed8', backgroundColor: 'rgba(37, 99, 235, 0.08)' } }}>
          View study
        </Button>
      </TableCell>
    </TableRow>
  )
}
