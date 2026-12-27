import { TableBody } from '@mui/material'
import { DashboardViewPart018 } from './DashboardViewPart018'
import type { StudyListRow } from '../../types/records'
import { useDashboardContext } from '../../DashboardContext'

export function DashboardViewPart019() {
  const model = useDashboardContext()
  return (
    <TableBody>
      {(model.visibleStudyRows as StudyListRow[]).map((row) => (
        <DashboardViewPart018 key={row.study_id} row={row} />
      ))}
    </TableBody>
  )
}
