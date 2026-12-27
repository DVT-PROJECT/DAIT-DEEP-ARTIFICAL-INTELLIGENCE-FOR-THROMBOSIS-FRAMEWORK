// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart036 } from './DashboardViewPart036';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart037() {
    const model = useDashboardContext();
    return (<Box className="dashboard-history-table-wrap" role="region" aria-label="Patient history records" tabIndex={0}>
              <DashboardViewPart036 />
            </Box>);
}
