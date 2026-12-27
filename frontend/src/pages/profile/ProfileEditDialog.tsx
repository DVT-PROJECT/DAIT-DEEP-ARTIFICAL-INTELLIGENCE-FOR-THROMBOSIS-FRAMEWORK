import { useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, Stack, TextField } from '@mui/material'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import { api } from '../../lib/api'
import { profileFieldSx, tealButtonSx } from './styles'

export function ProfileEditDialog({ open, fullName, onClose, onSaved }: {
  open: boolean; fullName: string; onClose: () => void; onSaved: (name: string) => void
}) {
  const [name, setName] = useState(fullName)
  const [pin, setPin] = useState(''), [confirmPin, setConfirmPin] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [error, setError] = useState(''), [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const pinMismatch = Boolean(confirmPin) && pin !== confirmPin
  const pinInvalid = Boolean(pin || confirmPin) && !/^\d{4}$/.test(pin)
  const pinChange = Boolean(pin || confirmPin)
  const valid = name.trim().length >= 2 && (!pinChange || (/^\d{4}$/.test(pin) && pin === confirmPin))
  const hasChanges = name.trim() !== fullName || pinChange
  const pinConfirmMissing = pinChange && Boolean(pin) && !confirmPin
  function clearFeedback() {
    setError('')
    setSuccess('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid || !hasChanges) return
    const body = {
      ...(name.trim() !== fullName && { full_name: name.trim() }),
      ...(pinChange && { pin }),
    }
    clearFeedback()
    setBusy(true)
    try {
      const { data } = await api.patch('/users/me', body)
      onSaved(data.full_name)
      setName(data.full_name)
      setPin('')
      setConfirmPin('')
      setSuccess('Your profile was updated.')
    } catch (cause: unknown) {
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'Could not update your profile.'
        : 'Could not update your profile.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"
      slotProps={{ paper: { sx: { bgcolor: '#fff', color: '#111827' } } }}>
      <DialogTitle sx={{ color: '#111827', fontWeight: 800, pt: 3, px: 3 }}>Edit profile</DialogTitle>
      <Box component="form" onSubmit={submit} noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogContent sx={{ px: 3, pb: 1, color: '#111827', overflowY: 'auto' }}>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            {success && <Alert severity="success">{success}</Alert>}
            <TextField label="Full name" value={name} autoComplete="off"
              onChange={(event) => { setName(event.target.value); clearFeedback() }}
              required inputProps={{ maxLength: 200 }} sx={profileFieldSx}
              error={name.trim().length < 2}
              helperText={name.trim().length < 2 ? 'Enter a name with at least 2 characters.' : ' '} />
            <TextField label="New recovery PIN (optional)" type={showPin ? 'text' : 'password'} value={pin}
              onChange={(event) => { setPin(event.target.value); clearFeedback() }}
              inputProps={{ inputMode: 'numeric', maxLength: 4, autoComplete: 'new-password', name: 'new-recovery-pin' }}
              InputProps={{ endAdornment: <InputAdornment position="end">
                <IconButton aria-label={showPin ? 'Hide recovery PIN' : 'Show recovery PIN'}
                  onClick={() => setShowPin((visible) => !visible)} edge="end" disabled={busy}>
                  {showPin ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
                </IconButton>
              </InputAdornment> }} sx={profileFieldSx}
              helperText={pinInvalid ? 'Enter exactly 4 digits.' : 'Enter or paste 4 digits; reveal to copy. Leave blank to keep the current PIN.'}
              error={pinInvalid} />
            {pinChange && <>
              <TextField label="Confirm new PIN" type={showPin ? 'text' : 'password'} value={confirmPin}
                onChange={(event) => { setConfirmPin(event.target.value); clearFeedback() }}
                inputProps={{ inputMode: 'numeric', maxLength: 4, autoComplete: 'new-password', name: 'confirm-recovery-pin' }}
                error={pinMismatch || pinConfirmMissing}
                helperText={pinMismatch ? 'PINs do not match.' : pinConfirmMissing ? 'Confirm your new PIN.' : ' '} />
            </>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 2, flexShrink: 0 }}>
          {success ? (
            <Button type="button" variant="contained" sx={tealButtonSx} onClick={onClose}>Done</Button>
          ) : <>
            <Button type="button" onClick={onClose} disabled={busy} sx={{ color: '#111827' }}>Cancel</Button>
            <Button type="submit" variant="contained" sx={tealButtonSx}
              disabled={busy || !valid || !hasChanges}>{busy ? 'Saving…' : 'Save changes'}</Button>
          </>}
        </DialogActions>
      </Box>
    </Dialog>
  )
}
