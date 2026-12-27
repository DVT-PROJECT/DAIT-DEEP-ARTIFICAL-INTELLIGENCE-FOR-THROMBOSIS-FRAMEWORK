// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { ACTIVE_FOLDER_PATH_KEY, ACTIVE_PATIENT_KEY, FOLDER_PICKER_OPEN_KEY, LOCAL_DIRECTORY_PREVIEW_LIMIT, MAX_LOCAL_SELECTION_FILES, PENDING_SCAN_JOB_KEY, HISTORY_RANGE_SIZE, STUDIES_PER_PAGE, } from '../../constants';
import { DashboardViewPart021 } from './DashboardViewPart021';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart022() {
    const model = useDashboardContext();
    return (<>
                    <DashboardViewPart021 />
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center" justifyContent="flex-end" sx={{ py: 0.75 }}>
                      <Typography variant="caption" sx={{ color: '#475569', fontSize: '0.75rem' }}>
                        Showing {model.studyPageIndex * STUDIES_PER_PAGE + 1}–
                        {Math.min((model.studyPageIndex + 1) * STUDIES_PER_PAGE, model.filteredStudyRows.length)} of{' '}
                        {model.filteredStudyRows.length} studies
                      </Typography>
                      {model.studyPageCount > 1 ? (<Pagination count={model.studyPageCount} page={model.studyPageIndex + 1} onChange={(_, page) => model.setStudyPage(page - 1)} size="small" shape="rounded" color="primary" siblingCount={0} boundaryCount={1} aria-label="Study pages" sx={{
                '& .MuiPaginationItem-root': {
                    color: '#2563eb',
                },
                '& .MuiPaginationItem-root.Mui-selected': {
                    color: '#ffffff',
                    backgroundColor: '#2563eb',
                    '&:hover': { backgroundColor: '#1d4ed8' },
                },
                '& .MuiPaginationItem-root.Mui-disabled': {
                    color: '#94a3b8',
                },
            }}/>) : null}
                    </Stack>
                  </>);
}
