// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { DashboardViewPart008 } from './DashboardViewPart008';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart009() {
    const model = useDashboardContext();
    return (<Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                      <Button className="dashboard-action-btn" variant="contained" size="large" startIcon={!model.patientId ? <AddRoundedIcon /> : undefined} onClick={model.createPatient} disabled={!!model.patientId || model.busy}>
                        {model.patientId ? `Patient Created (ID: ${model.historyRows.find((row) => row.patient_id === model.patientId)?.patient_number ?? model.patientId})`
            : 'Create Patient'}
                      </Button>
                      {model.patientId && (<DashboardViewPart008 />)}
                    </Stack>);
}
