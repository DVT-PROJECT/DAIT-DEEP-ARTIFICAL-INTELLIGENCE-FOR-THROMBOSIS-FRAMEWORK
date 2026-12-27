// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ArrowDropDownRoundedIcon from '@mui/icons-material/ArrowDropDownRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import GridOnRoundedIcon from '@mui/icons-material/GridOnRounded';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart031() {
    const model = useDashboardContext();
    return (<Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                <Button className="dashboard-action-btn" variant="contained" startIcon={<DownloadRoundedIcon />} endIcon={<ArrowDropDownRoundedIcon />} disabled={model.busy} onClick={(event) => model.setRecordsMenuAnchor(event.currentTarget)}>
                  Records ZIP
                </Button>
                <Menu anchorEl={model.recordsMenuAnchor} open={Boolean(model.recordsMenuAnchor)} onClose={() => model.setRecordsMenuAnchor(null)}>
                  <MenuItem disabled={model.busy} onClick={() => {
            model.setRecordsMenuAnchor(null);
            void model.downloadPatientExport('zip');
        }}>
                    Download selected patients
                  </MenuItem>
                  <MenuItem disabled={model.busy} onClick={() => {
            model.setRecordsMenuAnchor(null);
            void model.downloadPatientExport('zip', model.historyRows.map((row) => row.patient_id));
        }}>
                    Download all patients
                  </MenuItem>
                </Menu>
                <Button className="dashboard-action-btn" variant="outlined" startIcon={<PictureAsPdfRoundedIcon />} disabled={model.busy} onClick={() => void model.downloadPatientExport('pdf')}>
                  PDF report
                </Button>
                <Button className="dashboard-action-btn" variant="outlined" startIcon={<GridOnRoundedIcon />} disabled={model.busy} onClick={() => void model.downloadPatientExport('xlsx')}>
                  Excel
                </Button>
              </Stack>);
}
