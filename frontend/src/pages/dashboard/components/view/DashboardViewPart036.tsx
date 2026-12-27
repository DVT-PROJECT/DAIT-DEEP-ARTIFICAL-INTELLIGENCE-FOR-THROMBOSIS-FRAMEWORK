// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart035 } from './DashboardViewPart035';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart036() {
    const model = useDashboardContext();
    return (<Table size="small" className="dashboard-history-table">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox aria-label="Select all patients" checked={model.visibleHistoryRows.length > 0
            && model.visibleHistoryRows.every((row) => model.selectedPatientIds.includes(row.patient_id))} indeterminate={model.visibleHistoryRows.some((row) => model.selectedPatientIds.includes(row.patient_id))
            && !model.visibleHistoryRows.every((row) => model.selectedPatientIds.includes(row.patient_id))} onChange={(event) => model.setSelectedPatientIds((current) => {
            const next = new Set(current);
            model.visibleHistoryRows.forEach((row) => {
                if (event.target.checked)
                    next.add(row.patient_id);
                else
                    next.delete(row.patient_id);
            });
            return [...next];
        })}/>
                  </TableCell>
                  <TableCell>Patient ID</TableCell>
                  <TableCell>Patient name</TableCell>
                  <TableCell>Gender</TableCell>
                  <TableCell>Age</TableCell>
                  <TableCell>Height (ft/in)</TableCell>
                  <TableCell>Weight (kg)</TableCell>
                  <TableCell>DVT Year</TableCell>
                  <TableCell>Studies</TableCell>
                  <TableCell>Predictions</TableCell>
                  <TableCell>Visit time</TableCell>
                  <TableCell>Last scan</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <DashboardViewPart035 />
              </Table>);
}
