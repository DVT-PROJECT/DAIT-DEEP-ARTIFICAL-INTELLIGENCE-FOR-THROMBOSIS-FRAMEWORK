import { Checkbox, Table, TableCell, TableHead, TableRow } from '@mui/material';
import { DashboardViewPart019 } from './DashboardViewPart019';
import { useDashboardContext } from '../../DashboardContext';
import type { StudyListRow } from '../../types/records';
export function DashboardViewPart020() {
    const model = useDashboardContext();
    const filteredIds: number[] = model.filteredStudyRows.map((row: StudyListRow) => row.study_id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => model.selectedStudyIds.includes(id));
    const someSelected = filteredIds.some((id) => model.selectedStudyIds.includes(id));
    return (<Table size="small" className="dashboard-study-list-table">
                        <TableHead>
                          <TableRow>
                            <TableCell padding="checkbox" sx={{ width: 48, minWidth: 48, maxWidth: 48 }}>
                              <Checkbox
                                checked={allSelected}
                                indeterminate={!allSelected && someSelected}
                                onChange={() => model.setSelectedStudyIds((current: number[]) => (
                                  allSelected
                                    ? current.filter((id) => !filteredIds.includes(id))
                                    : Array.from(new Set([...current, ...filteredIds]))
                                ))}
                                inputProps={{ 'aria-label': 'Select all filtered studies' }}
                              />
                            </TableCell>
                            <TableCell sx={{ width: { xs: '16%', sm: '12%' } }}>Study</TableCell>
                            <TableCell sx={{ width: { xs: '31%', sm: '23%' } }}>Patient</TableCell>
                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, width: '19%' }}>
                              Date
                            </TableCell>
                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, width: '12%' }}>
                              Frames
                            </TableCell>
                            <TableCell sx={{ width: { xs: '18%', sm: '14%' } }}>Result</TableCell>
                            <TableCell align="right" sx={{ width: { xs: '22%', sm: '16%' } }}>
                              Action
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <DashboardViewPart019 />
                      </Table>);
}
