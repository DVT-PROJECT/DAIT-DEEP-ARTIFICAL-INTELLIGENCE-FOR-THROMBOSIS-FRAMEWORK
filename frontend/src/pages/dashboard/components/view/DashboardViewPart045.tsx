// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { ACTIVE_FOLDER_PATH_KEY, ACTIVE_PATIENT_KEY, FOLDER_PICKER_OPEN_KEY, LOCAL_DIRECTORY_PREVIEW_LIMIT, MAX_LOCAL_SELECTION_FILES, PENDING_SCAN_JOB_KEY, HISTORY_RANGE_SIZE, STUDIES_PER_PAGE, } from '../../constants';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart045() {
    const model = useDashboardContext();
    return (<Stack direction="row" spacing={0.5} alignItems="center" useFlexGap flexWrap="wrap" sx={{ flexShrink: 1, maxWidth: '60%', justifyContent: 'flex-end', overflowX: 'hidden' }}>
                    {model.localRangePages.map((rangeIndex) => {
            const rangeStart = rangeIndex * LOCAL_DIRECTORY_PREVIEW_LIMIT;
            const rangeEnd = Math.min(rangeStart + LOCAL_DIRECTORY_PREVIEW_LIMIT, model.matchingLocalEntries.length);
            return (<Button key={rangeIndex} size="small" variant={rangeIndex === model.localRangeIndex ? 'contained' : 'outlined'} onClick={() => model.setLocalRangeStart(rangeStart)} sx={{
                    minWidth: 52,
                    height: 32,
                    minHeight: 32,
                    px: 0.75,
                    fontSize: '0.72rem',
                }}>
                          {rangeStart + 1}-{rangeEnd}
                        </Button>);
        })}
                    {model.localRangeStart + LOCAL_DIRECTORY_PREVIEW_LIMIT < model.matchingLocalEntries.length ? (<Button size="small" variant="contained" onClick={() => model.setLocalRangeStart((start) => (Math.min(model.matchingLocalEntries.length - LOCAL_DIRECTORY_PREVIEW_LIMIT, start + LOCAL_DIRECTORY_PREVIEW_LIMIT)))}>
                        Show more
                      </Button>) : null}
                  </Stack>);
}
