// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardTopBar } from '../DashboardTopBar';
import { DashboardViewPart012 } from './DashboardViewPart012';
import { DashboardViewPart024 } from './DashboardViewPart024';
import { DashboardViewPart030 } from './DashboardViewPart030';
import { DashboardViewPart038 } from './DashboardViewPart038';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart039() {
    const model = useDashboardContext();
    return (<Stack spacing={3} className="dashboard-root">
        <DashboardTopBar auth={model.auth} error={model.err} tab={model.tab} setTab={model.setTab}/>

        {/* ===================== SCAN TAB ===================== */}
        {model.tab === 0 && (<DashboardViewPart012 />)}

        {model.tab === 1 && (<DashboardViewPart024 />)}

        {/* ===================== ANALYTICS TAB ===================== */}
        {model.tab === 2 && (<DashboardViewPart030 />)}

        {/* ===================== HISTORY TAB ===================== */}
        {model.tab === 3 && (<DashboardViewPart038 />)}
      </Stack>);
}
