// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart014 } from './DashboardViewPart014';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart015() {
    const model = useDashboardContext();
    return (<ClickAwayListener onClickAway={() => model.setStudyFilterAnchor(null)}>
                      <DashboardViewPart014 />
                    </ClickAwayListener>);
}
