import { Alert, Button, IconButton, LinearProgress, Snackbar, Stack, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { useStudyResultsContext } from '../StudyResultsContext'

export function StudyResultsNotices() {
  const c = useStudyResultsContext()
  return <>
    <Snackbar open={Boolean(c.newImagesNotice)} autoHideDuration={5000} onClose={() => c.setNewImagesNotice('')}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert onClose={() => c.setNewImagesNotice('')} severity="success" variant="outlined">{c.newImagesNotice}</Alert>
    </Snackbar>
    {c.navigationError && <Alert severity="error">{c.navigationError}</Alert>}
    {c.error && <Alert severity="error" action={c.queued > 0 &&
      <Button color="inherit" size="small" onClick={() => void c.continueBatch()}>Retry analysis</Button>}>{c.error}</Alert>}
    {c.continueScanError && <Alert severity="error" action={(c.queuedFrameCount ?? 0) > 0 &&
      <Button color="inherit" size="small" onClick={() => void c.onContinueCapture?.()}>Retry analysis</Button>}>{c.continueScanError}</Alert>}
    {(c.onContinueCapture || c.study?.scan_job_id) && !(c.isQueueComplete && c.queueDismissed) &&
      <AnalysisNotice />}
  </>
}

function AnalysisNotice() {
  const c = useStudyResultsContext()
  const failed = Boolean(c.error || c.continueScanError)
  const severity = c.queued > 0 ? failed ? 'error' : 'info' : failed ? 'error' : 'success'
  const message = c.scanBusy ? <Progress detail={c.scanDetail || 'Analyzing study…'} value={c.scanProgress} /> :
    c.continueScanBusy ? <Progress detail="Analyzing study. Your results stay open while it runs." value={c.continueScanProgress} /> :
    c.queued > 0 ? failed ? 'Analysis could not continue. Previously analyzed frames remain saved in this study; retry to continue.' :
      c.study?.scan_next_starts_new_study
        ? `${c.queued} queued frame${c.queued === 1 ? '' : 's'} remain. Click Next study to load the next file.`
        : `${c.queued} frame${c.queued === 1 ? '' : 's'} remain in the scan queue.` :
    failed ? 'Analysis could not continue. Previously analyzed frames remain saved in this study.' :
    c.onToggleFolderMonitoring && !c.watchingFolder
      ? 'Folder monitoring is paused. Resume it to automatically analyze new frames in this study.' :
    c.watchingFolder ? 'All queued frames have been analyzed. This study is still watching the connected folder for new frames.' :
      'All queued frames have been analyzed. This study has its own PDF report.'
  return <Alert severity={severity} role="status" variant="outlined"
    action={<Stack direction="row" spacing={0.5} alignItems="center">
      {c.canLoadNextQueuedStudy && <Button color="inherit" size="small"
        disabled={c.scanBusy || c.continueScanBusy}
        onClick={c.requestQueuedNextStudy}>Next study</Button>}
      {c.onToggleFolderMonitoring && <Button color="inherit" size="small"
        onClick={c.onToggleFolderMonitoring}>
        {c.watchingFolder ? 'Pause incoming frames' : 'Resume incoming frames'}
      </Button>}
      {c.onStopFolderMonitoring && <Button color="inherit" size="small"
        onClick={c.onStopFolderMonitoring}>Stop monitoring</Button>}
      {c.isQueueComplete && <IconButton size="small" aria-label="Dismiss analysis complete message"
        onClick={() => c.setQueueDismissed(true)}><CloseRoundedIcon fontSize="small" /></IconButton>}
    </Stack>}>{message}</Alert>
}

function Progress({ detail, value }: { detail: string; value?: number }) {
  return <Stack spacing={0.75} sx={{ minWidth: { xs: '100%', sm: 360 } }}>
    <Typography variant="body2">{detail}</Typography>
    <LinearProgress variant={value === undefined ? 'indeterminate' : 'determinate'} value={value} />
  </Stack>
}
