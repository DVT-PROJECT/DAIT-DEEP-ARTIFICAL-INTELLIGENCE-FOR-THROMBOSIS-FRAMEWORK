import { useEffect } from 'react';
import { Alert, Snackbar, Stack, Typography } from '@mui/material';
import { DashboardViewPart040 } from './DashboardViewPart040';
import { DashboardViewPart041 } from './DashboardViewPart041';
import { DashboardViewPart047 } from './DashboardViewPart047';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart048() {
    const model = useDashboardContext();
    const directory = model.localDirectory;
    const path = directory?.path;
    const patientId = model.patientId;
    const session = model.scannerSession;
    const onSessionChange = model.onScannerSessionChange;
    useEffect(() => {
        if (!path || !patientId) return;
        const alreadySelected = session?.patientId === patientId && session.localPath === path;
        if (alreadySelected && !session.localWatchPaused && !session.localMonitorError)
            return;
        const current = alreadySelected ? session : session?.patientId === patientId ? session : null;
        onSessionChange({
            patientId, studyId: current?.studyId, folder: null, localPath: path,
            localWatchPaused: false, localMonitorError: null,
            pendingFrames: current?.pendingFrames ?? [],
            processedSignatures: current?.processedSignatures ?? {},
            processedSourceSignatures: current?.processedSourceSignatures ?? {},
        });
    }, [directory, path, patientId, session, onSessionChange]);
    return (<Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">
              Choose a folder to review its contents. You can enter a local or network folder path, open subfolders, and select the files you need.
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Select files already present, or view a folder to automatically watch it for new frames (up to 3000 frames and 250 MB queued).
            </Typography>
            {model.localDirectory ? (<DashboardViewPart040 />) : null}
            <DashboardViewPart041 />

            <Typography variant="caption" sx={{ color: '#475569' }} role="status" aria-live="polite">
              {!model.patientId
            ? 'Create a patient record before selecting and analyzing files.'
            : model.files.length > 0
                ? `${model.files.length} scan item${model.files.length === 1 ? '' : 's'} queued. Ready to analyze.`
                : model.folderPendingCount > 0
                    ? `${model.folderPendingCount} captured frame${model.folderPendingCount === 1 ? '' : 's'} ready to analyze.`
                      : model.localDirectory && model.scannerSession?.localPath === model.localDirectory.path
                          ? 'Folder selected. New frames and videos added here are watched and automatically analyzed in this study.'
                          : 'Enter a folder path, choose View folder, then select files to add.'}
            </Typography>

            {model.localDirectory ? (<DashboardViewPart047 />) : null}

            <Snackbar open={Boolean(model.localBrowserMessage)} autoHideDuration={5000}
              onClose={() => model.setLocalBrowserMessage('')}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
              <Alert severity={model.localPathRequiredError
                ? 'error' : model.localBrowserMessage.startsWith('Unsupported extension.') ? 'warning' : 'info'}
                onClose={() => model.setLocalBrowserMessage('')} role="status">
                {model.localBrowserMessage}
              </Alert>
            </Snackbar>
            {model.scannerSession && path && model.scannerSession.localPath === path
              && model.scannerSession.localMonitorError
                ? <Alert severity="error">{model.scannerSession.localMonitorError} Choose View folder to retry.</Alert>
                : null}
          </Stack>);
}
