// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart032 } from './DashboardViewPart032';
import { DashboardViewPart033 } from './DashboardViewPart033';
import { DashboardViewPart037 } from './DashboardViewPart037';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart038() {
    const model = useDashboardContext();
    return (<Paper className="dashboard-surface" sx={{ p: 3 }} elevation={0}>
            <DashboardViewPart032 />
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Export all selected patients together in one PDF or Excel workbook. Records ZIP includes classified DICOM images and an Excel workbook.
            </Typography>
            <DashboardViewPart033 />
            <DashboardViewPart037 />
          </Paper>);
}
