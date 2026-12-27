import { Box, CircularProgress, LinearProgress, Stack, Typography } from '@mui/material'
import logoUrl from '../../assets/dait-logo.png'
import loaderArtworkUrl from '../../assets/dvt-ultrasound-loader.jpg'

export function LoadingStatus(props: {
  backendReady: boolean; status: string; elapsedSeconds: number
}) {
  const { backendReady, status, elapsedSeconds } = props
  const elapsedLabel = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${
    String(elapsedSeconds % 60).padStart(2, '0')}`
  return (
    <Box className="loading-page">
      <Box component="img" src={loaderArtworkUrl} alt="" className="loading-artwork" />
      <Stack className="loading-layout">
        <Stack spacing={2.25} className="loading-brand-lockup">
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Box className="loading-brand-mark"><Box component="img" src={logoUrl} alt="DAIT" /></Box>
            <Box>
              <Typography className="loading-brand-name">DAIT</Typography>
              <Typography className="loading-brand-subtitle">DVT AI assistance</Typography>
            </Box>
          </Stack>
          <Box className="loading-status" role="status" aria-live="polite">
            <CircularProgress className="loading-spinner" size={32} thickness={3.5} />
            <Stack spacing={0.3}>
              <Typography className="loading-status-title">
                {backendReady ? 'Preparing your workplace' : 'Starting your workplace'}
              </Typography>
              <Typography variant="body2" className="loading-caption">{status}</Typography>
              <Stack className="loading-progress-line" direction="row" alignItems="center" spacing={1}>
                <LinearProgress className="loading-estimate-bar"
                  variant={backendReady ? 'determinate' : 'indeterminate'}
                  value={backendReady ? 100 : undefined}
                  aria-label={backendReady ? 'Preparing your workplace' : 'Connecting to DAIT'} />
              </Stack>
              <Stack direction="row" justifyContent="space-between" className="loading-meta">
                <Typography className="loading-elapsed">Elapsed {elapsedLabel}</Typography>
                <Typography className="loading-estimate-label">
                  {backendReady ? 'Almost ready' : 'Please wait'}
                </Typography>
              </Stack>
            </Stack>
          </Box>
        </Stack>
      </Stack>
    </Box>
  )
}
