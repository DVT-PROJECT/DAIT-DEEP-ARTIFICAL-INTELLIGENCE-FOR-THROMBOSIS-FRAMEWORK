import { Button, Checkbox, Stack, Typography } from '@mui/material';
import { MAX_LOCAL_SELECTION_FILES } from '../../constants';
import DeleteForeverRoundedIcon from '@mui/icons-material/DeleteForeverRounded';
import { useDashboardContext } from '../../DashboardContext';
import type { LocalDirectoryEntry } from '../../types/localFiles';
export function DashboardViewPart040() {
    const model = useDashboardContext();
    const selectedCount = model.selectedLocalPaths.size;
    return (<Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} justifyContent="space-between">
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Checkbox checked={model.matchingLocalFiles.length > 0 && model.matchingLocalFiles.every((entry: LocalDirectoryEntry) => model.selectedLocalPaths.has(entry.path))} indeterminate={model.selectedLocalPaths.size > 0
            && !model.matchingLocalFiles.every((entry: LocalDirectoryEntry) => model.selectedLocalPaths.has(entry.path))} onChange={(event) => {
            if (event.target.checked) {
                const next = new Set<string>([...model.selectedLocalPaths].slice(0, MAX_LOCAL_SELECTION_FILES));
                const remainingSlots = Math.max(0, MAX_LOCAL_SELECTION_FILES - next.size);
                const unselectedEntries = model.matchingLocalFiles.filter((entry: LocalDirectoryEntry) => !next.has(entry.path));
                unselectedEntries.slice(0, remainingSlots).forEach((entry: LocalDirectoryEntry) => next.add(entry.path));
                model.setSelectedLocalPaths(next);
                model.setLocalBrowserMessage(unselectedEntries.length > remainingSlots
                    ? `Only ${MAX_LOCAL_SELECTION_FILES} files can be selected at a time.`
                    : '');
            }
            else {
                model.setSelectedLocalPaths((current: Set<string>) => {
                    const next = new Set(current);
                    model.matchingLocalFiles.forEach((entry: LocalDirectoryEntry) => next.delete(entry.path));
                    return next;
                });
                model.setLocalBrowserMessage('');
            }
        }} disabled={!model.matchingLocalFiles.length || model.localBrowserBusy} inputProps={{ 'aria-label': `Select up to ${MAX_LOCAL_SELECTION_FILES} matching files` }}/>
                  <Typography variant="body2" fontWeight={700}>
                    Select up to {MAX_LOCAL_SELECTION_FILES} · {selectedCount} selected
                  </Typography>
                </Stack>
                <Button size="small" variant="outlined" startIcon={<DeleteForeverRoundedIcon />} onClick={() => {
            model.setSelectedLocalPaths(new Set());
            model.setLocalBrowserMessage('');
        }} disabled={!model.selectedLocalPaths.size} sx={{ minHeight: 36, height: 36 }}>
                  Remove all
                </Button>
                <Button size="small" variant="contained" disabled={model.localBrowserBusy || model.preparingUpload} onClick={async () => {
            const added = await model.addSelectedLocalFiles();
            if (!added)
                return;
            model.setFolderPickerOpen(false);
            window.localStorage.removeItem(model.folderPickerOpenStorageKey);
        }} sx={{ minHeight: 36, height: 36 }}>
                  {model.preparingUpload
                    ? 'Loading selected files…'
                    : `Add selected files${selectedCount ? ` (${selectedCount})` : ''} (F)`}
                </Button>
              </Stack>);
}
