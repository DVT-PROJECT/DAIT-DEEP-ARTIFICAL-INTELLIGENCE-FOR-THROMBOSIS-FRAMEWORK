import { TableBody } from '@mui/material'
import { DashboardViewPart034 } from './DashboardViewPart034'
import type { HistoryRow } from '../../types/records'
import { useDashboardContext } from '../../DashboardContext'

export function DashboardViewPart035() {
  const model = useDashboardContext()
  return (
    <TableBody>
      {(model.visibleHistoryRows as HistoryRow[]).map((row) => (
        <DashboardViewPart034 key={row.patient_id} row={row} />
      ))}
    </TableBody>
  )
}
