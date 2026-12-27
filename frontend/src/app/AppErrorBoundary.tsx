import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Box, Button, Paper, Stack, Typography } from '@mui/material'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'

const AUTO_RELOAD_KEY = 'dait-render-error-recovery'

function claimAutomaticReload() {
  try {
    if (window.sessionStorage.getItem(AUTO_RELOAD_KEY)) return false
    window.sessionStorage.setItem(AUTO_RELOAD_KEY, '1')
    return true
  } catch {
    return false
  }
}

function clearAutomaticReloadGuard() {
  try { window.sessionStorage.removeItem(AUTO_RELOAD_KEY) } catch { /* Storage may be unavailable. */ }
}

type BoundaryState = {
  hasError: boolean
  restarting: boolean
  restartError: string | null
  renderError: string | null
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, restarting: false, restartError: null, renderError: null }
  private healthyTimer: number | undefined

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, renderError: error.message.slice(0, 300) }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('DAIT renderer error:', error, errorInfo)
    if (claimAutomaticReload()) window.location.reload()
  }

  componentDidMount() {
    this.healthyTimer = window.setTimeout(() => {
      if (!this.state.hasError) clearAutomaticReloadGuard()
    }, 5000)
  }

  componentWillUnmount() {
    if (this.healthyTimer !== undefined) window.clearTimeout(this.healthyTimer)
  }

  private async restartDait() {
    this.setState({ restarting: true, restartError: null })
    try {
      if (window.daitDesktop) await window.daitDesktop.restartBackend()
      else window.location.reload()
    } catch (error: unknown) {
      console.error('DAIT restart failed:', error)
      this.setState({
        restarting: false,
        restartError: error instanceof Error ? error.message : 'DAIT could not restart. Try again.',
      })
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: '#edf4fa', p: 2 }}>
        <Paper role="alert" sx={{
          width: '100%', maxWidth: 480, p: { xs: 3, sm: 4 }, color: '#111827',
          bgcolor: '#fff', border: '1px solid rgba(15,23,42,0.12)', boxShadow: '0 12px 32px rgba(15,23,42,0.12)',
        }}>
          <Stack spacing={2}>
            <Typography variant="h5" fontWeight={800}>This screen couldn’t be displayed</Typography>
            <Typography sx={{ color: '#111827' }}>
              Restart DAIT to recover from this error.
            </Typography>
            {this.state.renderError && <Typography variant="body2"
              sx={{ color: '#111827', overflowWrap: 'anywhere' }}>
              Details: {this.state.renderError}
            </Typography>}
            {this.state.restartError && <Typography color="error" role="alert">
              {this.state.restartError}
            </Typography>}
            <Stack direction="row" spacing={1} justifyContent="flex-end">
              <Button variant="contained" startIcon={<RestartAltRoundedIcon />}
                sx={{ bgcolor: '#087e8b', '&:hover': { bgcolor: '#066a75' } }}
                disabled={this.state.restarting} onClick={() => void this.restartDait()}>
                {this.state.restarting ? 'Restarting DAIT…' : 'Restart DAIT'}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Box>
    )
  }
}
