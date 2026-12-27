// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import DeleteForeverRoundedIcon from '@mui/icons-material/DeleteForeverRounded';
import { DashboardViewPart031 } from './DashboardViewPart031';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart032() {
    const model = useDashboardContext();
    return (<Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography className="dashboard-section-title" variant="h6" gutterBottom>
                Patient History
              </Typography>
              <DashboardViewPart031 />
              <Button className="dashboard-action-btn dashboard-delete-action-btn" variant="outlined" color="error" startIcon={<DeleteForeverRoundedIcon />} disabled={model.busy} onClick={() => void model.deleteSelectedPatients()}>
                Delete entire record
              </Button>
            </Stack>);
}
