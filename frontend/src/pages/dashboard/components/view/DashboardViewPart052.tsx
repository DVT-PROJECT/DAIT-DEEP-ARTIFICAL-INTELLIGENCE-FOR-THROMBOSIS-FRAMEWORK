// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart051 } from './DashboardViewPart051';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart052() {
    const model = useDashboardContext();
    return (<Dialog open={Boolean(model.missingReview)} onClose={() => model.setMissingReview(null)} fullWidth maxWidth="sm" aria-labelledby="missing-review-dialog-title">
        <DialogTitle id="missing-review-dialog-title">Review required before export</DialogTitle>
        <DashboardViewPart051 />
      </Dialog>);
}
