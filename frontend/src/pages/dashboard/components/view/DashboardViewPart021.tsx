// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart020 } from './DashboardViewPart020';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart021() {
    const model = useDashboardContext();
    return (<Box className="dashboard-study-list-table-wrap" role="region" aria-label="Filtered saved studies" sx={{ mt: 1.5 }}>
                      <DashboardViewPart020 />
                    </Box>);
}
