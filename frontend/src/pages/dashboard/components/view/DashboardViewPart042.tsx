// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import { ACTIVE_FOLDER_PATH_KEY, ACTIVE_PATIENT_KEY, FOLDER_PICKER_OPEN_KEY, LOCAL_DIRECTORY_PREVIEW_LIMIT, MAX_LOCAL_SELECTION_FILES, PENDING_SCAN_JOB_KEY, HISTORY_RANGE_SIZE, STUDIES_PER_PAGE, } from '../../constants';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart042() {
    const model = useDashboardContext();
    return (<Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                  <TextField fullWidth size="small" label="Search files" placeholder="Filter by filename" value={model.localFileSearch} onChange={(event) => {
            model.setLocalFileSearch(event.target.value);
            model.setLocalRangeStart(0);
        }}/>
                  <Button variant="outlined" startIcon={<FilterAltRoundedIcon />} onClick={(event) => model.setLocalFilterAnchor(event.currentTarget)} sx={{ minHeight: 40, minWidth: 112, flexShrink: 0 }}>
                    {model.localRangeFilter === null
            ? 'ALL'
            : `${model.localRangeFilter + 1}-${Math.min(model.localRangeFilter + LOCAL_DIRECTORY_PREVIEW_LIMIT, model.matchingLocalEntries.length)}`}
                  </Button>
                  <Menu anchorEl={model.localFilterAnchor} open={Boolean(model.localFilterAnchor)} onClose={() => model.setLocalFilterAnchor(null)} PaperProps={{ sx: { backgroundColor: '#ffffff', color: '#111827', minWidth: 180 } }}>
                    {[
            [null, 'ALL'],
            ...Array.from({ length: Math.max(0, Math.ceil(model.matchingLocalEntries.length / LOCAL_DIRECTORY_PREVIEW_LIMIT)) }, (_, index) => {
                const start = index * LOCAL_DIRECTORY_PREVIEW_LIMIT;
                const end = Math.min(start + LOCAL_DIRECTORY_PREVIEW_LIMIT, model.matchingLocalEntries.length);
                return [start, `${start + 1}-${end}`];
            }),
        ].map(([value, label]) => (<MenuItem key={String(value)} selected={model.localRangeFilter === value} onClick={() => {
                const rangeStart = typeof value === 'number' ? value : 0;
                model.setLocalRangeFilter(typeof value === 'number' ? value : null);
                model.setLocalRangeStart(rangeStart);
                model.setLocalFilterAnchor(null);
            }} sx={{ color: '#111827' }}>
                        {label}
                      </MenuItem>))}
                  </Menu>
                  <IconButton size="small" aria-label="Refresh folder contents" title="Refresh folder contents" onClick={() => model.browseLocalPath(model.localPath)} disabled={model.localBrowserBusy} sx={{ width: 40, height: 40, border: '1px solid #087e8b', borderRadius: 1, color: '#087e8b' }}>
                    <RefreshRoundedIcon fontSize="small"/>
                  </IconButton>
                  <Typography variant="caption" sx={{ minWidth: 108, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', whiteSpace: 'nowrap' }}>
                    {model.matchingLocalFiles.length} file{model.matchingLocalFiles.length === 1 ? '' : 's'} found
                  </Typography>
                </Stack>);
}
