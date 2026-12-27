import { useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress,
  Stack, Typography } from '@mui/material'
import { api } from '../../lib/api'
import { getPasswordStrength } from '../../lib/passwordStrength'
import { PasswordField } from './PasswordField'
import { tealButtonSx } from './styles'

export function PasswordChangeDialog({ email, open, onClose }: {
  email: string; open: boolean; onClose: () => void
}) {
  const [current, setCurrent] = useState(''), [next, setNext] = useState(''), [confirm, setConfirm] = useState('')
  const [error, setError] = useState(''), [success, setSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [successSeverity, setSuccessSeverity] = useState<'success' | 'warning'>('success')
  const [attempted, setAttempted] = useState(false), [busy, setBusy] = useState(false)
  const strength = getPasswordStrength(next)
  const valid = current.length > 0 && next.length >= 6 && next === confirm

  async function submit(event: FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (!valid) return
    setError('')
    setBusy(true)
    try {
      await api.put('/users/me/password', { current_password: current, new_password: next })
      let feedback = 'Your password has been changed.'
      let severity: 'success' | 'warning' = 'success'
      if (window.daitDesktop) {
        try {
          const saved = await window.daitDesktop.getSavedLoginCredentials()
          if (saved && saved.username.toLowerCase() === email.split('@')[0].toLowerCase()) {
            await window.daitDesktop.saveLoginCredentials({ username: saved.username, password: next })
          }
        } catch {
          feedback = 'Password changed, but saved sign-in could not be updated. Enter the new password next time.'
          severity = 'warning'
        }
      }
      setSuccess(true)
      setSuccessMessage(feedback)
      setSuccessSeverity(severity)
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (cause: unknown) {
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'Could not change your password.'
        : 'Could not change your password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={() => { if (!busy) onClose() }} fullWidth maxWidth="sm"
      slotProps={{ paper: { sx: { bgcolor: '#fff', color: '#111827' } } }}>
      <DialogTitle sx={{ color: '#111827', fontWeight: 800, pt: 3, px: 3 }}>Change password</DialogTitle>
      <Box component="form" onSubmit={submit} noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogContent sx={{ px: 3, pb: 1, color: '#111827', overflowY: 'auto' }}>
          {success ? (
            <Alert severity={successSeverity}>{successMessage}</Alert>
          ) : (
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              <PasswordField label="Current password" autoComplete="current-password"
                value={current} onChange={setCurrent} toggleDisabled={busy}
                error={attempted && !current} helperText={attempted && !current ? 'Enter your current password.' : ' '} />
              <PasswordField label="New password" autoComplete="new-password"
                value={next} onChange={setNext} toggleDisabled={busy}
                error={attempted && next.length < 6}
                helperText={attempted && next.length < 6 ? 'Use at least 6 characters.' : ' '} />
              {next && <Stack spacing={0.5}>
                <Typography variant="caption" sx={{ color: '#111827' }}>Password strength: {strength.label}</Typography>
                <LinearProgress variant="determinate" color={strength.color} value={strength.progress} />
              </Stack>}
              <PasswordField label="Confirm new password" autoComplete="new-password"
                value={confirm} onChange={setConfirm} toggleDisabled={busy}
                error={attempted && confirm !== next}
                helperText={attempted && confirm !== next ? 'Passwords do not match.' : ' '} />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 2, flexShrink: 0 }}>
          {success ? (
            <Button type="button" variant="contained" sx={tealButtonSx} onClick={onClose}>Done</Button>
          ) : <>
            <Button type="button" onClick={onClose} disabled={busy} sx={{ color: '#111827' }}>Cancel</Button>
            <Button type="submit" variant="contained" sx={tealButtonSx} disabled={busy || !valid}>
              {busy ? 'Saving…' : 'Save password'}
            </Button>
          </>}
        </DialogActions>
      </Box>
    </Dialog>
  )
}
