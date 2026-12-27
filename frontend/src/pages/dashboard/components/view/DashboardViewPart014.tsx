// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import { DashboardViewPart013 } from './DashboardViewPart013';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart014() {
    const model = useDashboardContext();
    return (<Box sx={{ display: 'inline-flex' }}>
                        <IconButton id="study-filter-button" type="button" aria-label="Filter studies" aria-haspopup="menu" aria-expanded={Boolean(model.studyFilterAnchor)} aria-controls={model.studyFilterAnchor ? 'study-filter-menu' : undefined} title={`Filter studies: ${model.STUDY_FILTER_OPTIONS.find((option) => option.value === model.studyFilter)?.label ?? 'All studies'}`} onClick={(event) => model.setStudyFilterAnchor(event.currentTarget)} sx={{
            width: 40,
            height: 40,
            border: '1px solid #2563eb',
            borderRadius: 1.5,
            color: model.studyFilter === 'all' ? '#2563eb' : '#ffffff',
            bgcolor: model.studyFilter === 'all' ? '#ffffff' : '#2563eb',
            '&:hover': {
                color: '#ffffff',
                bgcolor: '#1d4ed8',
            },
        }}>
                          <FilterAltRoundedIcon fontSize="small"/>
                        </IconButton>
                        <DashboardViewPart013 />
                      </Box>);
}
