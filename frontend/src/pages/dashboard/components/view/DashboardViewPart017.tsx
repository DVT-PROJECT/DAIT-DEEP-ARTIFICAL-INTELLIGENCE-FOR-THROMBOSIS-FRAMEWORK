// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { DashboardViewPart016 } from './DashboardViewPart016';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart017() {
    const model = useDashboardContext();
    return (<Stack component="form" direction={{ xs: 'column', sm: 'row' }} spacing={1} onSubmit={(event) => {
            event.preventDefault();
            model.setStudySearch(model.studySearchInput);
            model.setStudyPage(0);
        }} sx={{ mt: 2, maxWidth: { sm: 620 } }}>
                  <TextField label="Search studies" placeholder="Patient, study number, ID, or status" value={model.studySearchInput} onChange={(event) => model.setStudySearchInput(event.target.value)} size="small" fullWidth sx={{ minWidth: 0 }} InputProps={{
            startAdornment: (<InputAdornment position="start">
                          <SearchRoundedIcon fontSize="small"/>
                        </InputAdornment>),
        }}/>
                  <DashboardViewPart016 />
                </Stack>);
}
