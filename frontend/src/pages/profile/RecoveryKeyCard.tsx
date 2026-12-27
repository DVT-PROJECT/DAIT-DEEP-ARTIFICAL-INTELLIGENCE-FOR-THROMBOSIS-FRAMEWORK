import { useState } from 'react'
import VpnKeyOutlinedIcon from '@mui/icons-material/VpnKeyOutlined'
import { Alert, Avatar, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Typography } from '@mui/material'
import { isAxiosError } from 'axios'
import { api } from '../../lib/api'
import { cardSx, tealButtonSx } from './styles'
import { createSecurityKey, saveSecurityKeyFile } from './recoveryKey'

type KeyStatus = { configured: boolean; created_at: string }

export function RecoveryKeyCard() {
  const [status, setStatus] = useState<KeyStatus | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmReplace, setConfirmReplace] = useState(false)

  async function generate() {
    setConfirmReplace(false)
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const securityKey = createSecurityKey()
      const saved = await saveSecurityKeyFile(securityKey)
      if (!saved) {
        setMessage('Save canceled. Your active recovery key was not changed.')
        return
      }
      const { data } = await api.put<KeyStatus>('/users/me/security-key', { security_key: securityKey })
      setStatus(data)
      setMessage('Recovery key saved and activated. Keep the file somewhere private and offline.')
    } catch (cause: unknown) {
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'The file was saved, but key activation could not be confirmed.'
        : cause instanceof Error ? cause.message : 'Could not save or activate the recovery key.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Paper sx={cardSx}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
        <Avatar sx={{ width: 52, height: 52, bgcolor: 'rgba(8,126,139,0.12)', color: '#087e8b' }}>
          <VpnKeyOutlinedIcon />
        </Avatar>
        <Stack spacing={0.4} sx={{ flex: 1 }}>
          <Typography variant="h6" fontWeight={800} color="#111827">Account recovery key</Typography>
          <Typography color="#111827">
            Save a private key file to reset your password without remembering your username.
          </Typography>
        </Stack>
      </Stack>
      <Alert severity="warning">The key works once. Replacing it disables the previous file.</Alert>
      {status?.configured && <Typography variant="body2">
        Recovery key activated {new Date(status.created_at).toLocaleString()}.
      </Typography>}
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}
      <Button variant="contained" disabled={busy} sx={tealButtonSx}
        onClick={() => setConfirmReplace(true)}>
        {busy ? 'Saving key…' : 'Generate or replace recovery key'}
      </Button>
      <Dialog open={confirmReplace} onClose={() => setConfirmReplace(false)}>
        <DialogTitle>Generate or replace recovery key?</DialogTitle>
        <DialogContent>
          If you already have a recovery key, it will stop working after this one is saved and activated.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmReplace(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void generate()} sx={tealButtonSx}>
            Save key
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  )
}
