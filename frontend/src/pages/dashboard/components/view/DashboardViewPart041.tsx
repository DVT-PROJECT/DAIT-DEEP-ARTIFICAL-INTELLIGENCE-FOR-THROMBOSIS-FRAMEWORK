import { Button, Stack, TextField, Typography } from '@mui/material';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart041() {
    const model = useDashboardContext();
    return (<Stack spacing={0.5} className="folder-path-input-row">
              <Typography component="label" htmlFor="folder-path-input"
                sx={{ color: '#111827', fontSize: '0.875rem', fontWeight: 700 }}>
                Folder path <span aria-hidden="true">*</span>
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: '100%', minWidth: 0, alignItems: 'flex-start' }}>
              <TextField id="folder-path-input" fullWidth size="small" required placeholder="C:\\Users\\user\\Downloads\\ultrasound" value={model.localPath} error={model.localPathRequiredError} helperText={model.localPathRequiredError ? 'Folder path could not be opened.' : 'W / ↑: parent folder. S / ↓: last opened subfolder. In this field, W/S navigate while the current folder path is unchanged.'} sx={{
            flex: { xs: '1 1 auto', sm: '1 1 0' },
            minWidth: 0,
            '& .MuiOutlinedInput-root': {
                backgroundColor: '#ffffff',
                color: '#111827',
            },
            '& .MuiOutlinedInput-input': {
                color: '#111827',
                WebkitTextFillColor: '#111827',
                backgroundColor: '#ffffff',
            },
            '& .MuiOutlinedInput-notchedOutline': {
                borderColor: '#087e8b',
            },
        }} onChange={(event) => {
            model.setLocalPath(event.target.value);
            model.setLocalPathRequiredError(false);
            window.localStorage.setItem(model.activeFolderPathStorageKey, event.target.value);
            model.setLocalDirectory(null);
            model.setLocalFileSearch('');
            model.setSelectedLocalPaths(new Set());
            model.setLocalRangeFilter(null);
            model.setLocalRangeStart(0);
            model.setLocalBrowserMessage('');
        }} onKeyDown={(event) => {
            if (event.key === 'Enter')
                void model.browseLocalPath();
            const input = event.target instanceof HTMLInputElement ? event.target : null;
            const enteredPath = input?.value.trim().replace(/[\\/]+$/, '');
            const currentPath = model.localDirectory?.path.trim().replace(/[\\/]+$/, '');
            const pathIsUnchanged = Boolean(input && enteredPath === currentPath);
            if (pathIsUnchanged && !event.ctrlKey && !event.metaKey && !event.altKey
                && (event.key.toLowerCase() === 'w' || event.key.toLowerCase() === 's')) {
                event.preventDefault();
                void (event.key.toLowerCase() === 'w'
                    ? model.browseParentLocalPath()
                    : model.browseChildLocalPath());
                return;
            }
            if (event.key === 'ArrowUp' && model.localDirectory?.parent) {
                event.preventDefault();
                void model.browseParentLocalPath();
            }
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                void model.browseChildLocalPath();
            }
        }} disabled={model.localBrowserBusy}/>
              <Button className="dashboard-action-btn" variant="contained" onClick={() => void model.browseLocalPath()} disabled={model.localBrowserBusy} sx={{
            minHeight: 36,
            height: 36,
            px: 1.5,
            flexShrink: 0,
            color: '#ffffff',
            backgroundColor: '#087e8b',
            '&:hover': { backgroundColor: '#066a75' },
        }}>
                {model.localBrowserBusy ? 'Loading…' : 'View folder'}
              </Button>
        </Stack>
            </Stack>);
}
