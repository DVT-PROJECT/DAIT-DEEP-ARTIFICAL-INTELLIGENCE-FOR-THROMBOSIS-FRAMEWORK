// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { DashboardViewPart015 } from './DashboardViewPart015';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart016() {
    const model = useDashboardContext();
    return (<Stack direction="row" spacing={0.75} alignItems="center" justifyContent="flex-end">
                    <Button type="submit" size="small" variant="contained" startIcon={<SearchRoundedIcon />} sx={{
            minHeight: 40,
            whiteSpace: 'nowrap',
            bgcolor: '#2563eb',
            '&:hover': { bgcolor: '#1d4ed8' },
        }}>
                      Search
                    </Button>
                    <DashboardViewPart015 />
                  </Stack>);
}
