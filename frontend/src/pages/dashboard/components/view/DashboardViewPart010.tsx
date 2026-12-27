import { Button, Stack } from '@mui/material';
import { DashboardViewPart009 } from './DashboardViewPart009';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart010() {
    const model = useDashboardContext();
    return (<Stack direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ sm: 'center' }} justifyContent="flex-end" className="patient-form-actions" sx={{ mt: 2 }}>
                    <DashboardViewPart009 />
                    {model.patientId && (<Button id="patient-analyze-button" className="dashboard-action-btn" variant="contained" disabled={model.busy || model.preparingUpload
                || model.queueRunning
                || model.localBrowserBusy
                || model.continuationStatus?.active
                || ((model.scannerSession?.pendingFrames.length ?? 0) > 0
                  && Boolean(model.scannerSession?.localPath && !model.scannerSession.localWatchPaused))
                || (model.folderPendingCount === 0 && model.files.length === 0)} onClick={() => {
                if (model.folderPendingCount > 0)
                    void model.scanCapturedFolderFrames();
                else if (model.files.length > 0)
                    void model.runQueuedPredictions();
                else
                    model.setAnalyzeRequirements(['Add a folder path or select files before analysis.']);
            }} sx={{
                ml: { sm: 'auto' },
                minWidth: { sm: 160 },
                '&.Mui-disabled': {
                    color: '#71818b',
                    backgroundColor: '#e6ebee',
                    border: '1px solid #d0d9de',
                },
            }}>
                        {model.queueRunning || model.busy ? 'ANALYZING…' : 'ANALYZE (X)'}
                      </Button>)}
                  </Stack>);
}
