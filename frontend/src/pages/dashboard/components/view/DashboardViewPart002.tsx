// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart001 } from './DashboardViewPart001';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart002() {
    const model = useDashboardContext();
    return (<Stack spacing={0.4}>
                        <Typography className="form-field-label patient-details-label" component="label" htmlFor="patient-height-input">
                          Height <span className="required-field-indicator">*</span>
                        </Typography>
                        <DashboardViewPart001 />
                      </Stack>);
}
