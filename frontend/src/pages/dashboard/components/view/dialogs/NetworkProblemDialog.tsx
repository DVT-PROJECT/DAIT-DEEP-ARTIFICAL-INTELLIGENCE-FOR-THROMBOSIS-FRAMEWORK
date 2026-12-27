import { Button, Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { useDashboardContext } from '../../../DashboardContext'

export function NetworkProblemDialog() {
  const model = useDashboardContext()
  async function restartBackend() {
    if (!window.daitDesktop) {
      window.location.reload()
      return
    }
    try {
      await window.daitDesktop.restartBackend()
    } catch (error: unknown) {
      console.error('DAIT restart failed:', error)
      model.setNetworkErrorMessage(error instanceof Error
        ? `DAIT could not restart: ${error.message}`
        : 'DAIT could not restart. Close and reopen the application.')
    }
  }

  return (
    <Dialog open={model.networkErrorOpen} onClose={() => model.setNetworkErrorOpen(false)}
      fullWidth maxWidth="sm" aria-labelledby="network-error-title">
      <DialogTitle id="network-error-title">Connection problem</DialogTitle>
      <DialogContent>
        <Typography>{model.networkErrorMessage}</Typography>
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 2 }}>
          <Button onClick={() => model.setNetworkErrorOpen(false)}>Keep working</Button>
          <Button variant="contained" onClick={() => void restartBackend()}>Restart DAIT</Button>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
