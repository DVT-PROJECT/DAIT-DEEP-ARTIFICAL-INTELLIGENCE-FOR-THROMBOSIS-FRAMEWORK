// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import { ACTIVE_FOLDER_PATH_KEY, ACTIVE_PATIENT_KEY, FOLDER_PICKER_OPEN_KEY, LOCAL_DIRECTORY_PREVIEW_LIMIT, MAX_LOCAL_SELECTION_FILES, PENDING_SCAN_JOB_KEY, HISTORY_RANGE_SIZE, STUDIES_PER_PAGE, } from '../../constants';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart033() {
    const model = useDashboardContext();
    return (<Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1.5 }}>
              <TextField size="small" label="Search patient records" placeholder="Name, patient ID, age, or gender" value={model.historySearch} onChange={(event) => {
            model.setHistorySearch(event.target.value);
            model.setHistoryRangeStart(0);
        }} sx={{ flex: 1, minWidth: { xs: '100%', sm: 260 } }}/>
              <IconButton aria-label="Filter patient records" title="Filter patient records" onClick={(event) => model.setHistoryFilterAnchor(event.currentTarget)} sx={{
            width: 40,
            height: 40,
            border: '1px solid #087e8b',
            borderRadius: 1,
            color: '#087e8b',
        }}>
                <FilterAltRoundedIcon />
              </IconButton>
              <Menu anchorEl={model.historyFilterAnchor} open={Boolean(model.historyFilterAnchor)} onClose={() => model.setHistoryFilterAnchor(null)} PaperProps={{ sx: { backgroundColor: '#ffffff', color: '#111827', minWidth: 160 } }}>
                {[
            ['all', 'All patients'],
            ['male', 'Male'],
            ['female', 'Female'],
        ].map(([value, label]) => (<MenuItem key={value} selected={model.historyFilter === value} onClick={() => {
                model.setHistoryFilter(value as 'all' | 'male' | 'female');
                model.setHistoryRangeStart(0);
                model.setHistoryFilterAnchor(null);
            }} sx={{ color: '#111827' }}>
                    {label}
                  </MenuItem>))}
              </Menu>
              <TextField select size="small" label="Patients" value={model.historyRangeIndex} onChange={(event) => model.setHistoryRangeStart(Number(event.target.value) * HISTORY_RANGE_SIZE)} sx={{ minWidth: 150, backgroundColor: '#ffffff' }}>
                {model.historyRangeCount === 0 ? (<MenuItem value={0}>No records</MenuItem>) : (Array.from({ length: model.historyRangeCount }, (_, index) => index).map((rangeIndex) => {
            const start = rangeIndex * HISTORY_RANGE_SIZE;
            const end = Math.min(start + HISTORY_RANGE_SIZE, model.filteredHistoryRows.length);
            return (<MenuItem key={rangeIndex} value={rangeIndex}>
                        {start + 1}-{end} patients
                      </MenuItem>);
        }))}
              </TextField>
            </Stack>);
}
