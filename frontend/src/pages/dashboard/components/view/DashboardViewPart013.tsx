// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart013() {
    const model = useDashboardContext();
    return (<Popper open={Boolean(model.studyFilterAnchor)} anchorEl={model.studyFilterAnchor} placement="bottom-end" modifiers={[
            { name: 'offset', options: { offset: [0, 4] } },
            { name: 'flip', options: { fallbackPlacements: ['top-end'] } },
            { name: 'preventOverflow', options: { padding: 8 } },
        ]} sx={{ zIndex: (theme) => theme.zIndex.modal }}>
                          <Paper elevation={8} sx={{
            minWidth: 180,
            maxHeight: 'min(60vh, 280px)',
            overflowY: 'auto',
            border: '1px solid #cbd5e1',
            color: '#111827',
            backgroundColor: '#ffffff',
            backgroundImage: 'none',
        }}>
                            <MenuList id="study-filter-menu" aria-labelledby="study-filter-button" autoFocusItem={Boolean(model.studyFilterAnchor)} dense sx={{
            py: 0.5,
            color: '#111827',
            backgroundColor: '#ffffff',
            '& .MuiMenuItem-root': { color: '#111827' },
        }}>
                              {model.STUDY_FILTER_OPTIONS.map((option) => (<MenuItem key={option.value} selected={model.studyFilter === option.value} sx={{ minHeight: 36, fontSize: '0.875rem' }} onClick={() => {
                model.setStudyFilter(option.value);
                model.setStudyPage(0);
                model.setStudyFilterAnchor(null);
            }}>
                                  {option.label}
                                </MenuItem>))}
                            </MenuList>
                          </Paper>
                        </Popper>);
}
