// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { DashboardViewPart049 } from './DashboardViewPart049';
import { useDashboardContext } from '../../DashboardContext';
import { useFolderPickerShortcuts } from '../../hooks/useFolderPickerShortcuts';
export function DashboardViewPart050() {
    const model = useDashboardContext();
    useFolderPickerShortcuts(model);
    return (<Dialog className="folder-picker-dialog" open={model.folderPickerOpen} onClose={() => {
            model.setFolderPickerOpen(false);
            window.localStorage.removeItem(model.folderPickerOpenStorageKey);
        }} fullWidth maxWidth="md" aria-labelledby="folder-picker-title" sx={{
            '& .MuiDialog-paper': {
                backgroundColor: '#ffffff',
                backgroundImage: 'none',
                color: '#111827',
                border: '1px solid #cbd5e1',
                boxShadow: '0 18px 48px rgba(15, 23, 42, 0.28)',
                minHeight: { xs: 'min(520px, calc(100dvh - 24px))', sm: '520px' },
                maxHeight: 'calc(100dvh - 24px)',
            },
            '& .MuiDialogTitle-root': {
                color: '#111827',
            },
            '& .MuiDialogContent-root': {
                color: '#111827',
            },
            '& .MuiTypography-root': {
                color: '#111827',
            },
            '& .MuiTextField-root .MuiOutlinedInput-root': {
                backgroundColor: '#ffffff',
                color: '#111827',
            },
            '& .MuiInputLabel-root': {
                color: '#475569',
            },
            '& .MuiOutlinedInput-notchedOutline': {
                borderColor: '#94a3b8',
            },
            '& .MuiOutlinedInput-input': {
                color: '#111827',
            },
            '& .MuiOutlinedInput-input::placeholder': {
                color: '#64748b',
                opacity: 1,
            },
            '& .MuiIconButton-root': {
                color: '#111827',
            },
            '& .MuiButton-contained': {
                color: '#ffffff',
                backgroundColor: '#087e8b',
                '&:hover': {
                    backgroundColor: '#066a75',
                },
                '&.Mui-disabled': {
                    color: '#71818b',
                    backgroundColor: '#e6ebee',
                },
            },
            '& .MuiButton-outlined': {
                color: '#087e8b',
                borderColor: '#087e8b',
                backgroundColor: '#ffffff',
                '&:hover': {
                    color: '#075e68',
                    borderColor: '#075e68',
                    backgroundColor: '#eef7f8',
                },
            },
            '& .MuiCheckbox-root': {
                color: '#64748b',
            },
        }}>
        <DialogTitle id="folder-picker-title" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          Select study files
          <Box sx={{ flex: 1 }}/>
          <IconButton aria-label="Close folder picker" onClick={() => {
            model.setFolderPickerOpen(false);
            window.localStorage.removeItem(model.folderPickerOpenStorageKey);
        }}>
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DashboardViewPart049 />
      </Dialog>);
}
