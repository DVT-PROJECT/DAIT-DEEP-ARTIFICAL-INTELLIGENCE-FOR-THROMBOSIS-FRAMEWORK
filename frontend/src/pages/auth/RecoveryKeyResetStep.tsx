import { Alert, Button, Link, Stack, Typography } from '@mui/material'
import type { useRecoveryKeyReset } from './useRecoveryKeyReset'
import { NewPasswordFields } from './NewPasswordFields'

type Props = ReturnType<typeof useRecoveryKeyReset> & { onBack: () => void }

export function RecoveryKeyResetStep({ onBack, ...reset }: Props) {
  const { file, setFile, error, success, loading, attempted, strength, onSubmit, goToLogin } = reset
  return (
    <Stack spacing={2.5} component="form" onSubmit={onSubmit} noValidate>
      <header>
        <Typography className="auth-title" variant="h4" fontWeight={900}>Reset without username</Typography>
        <Typography className="auth-subtitle" color="text.secondary">
          Upload your DAIT recovery-key file and choose a new password.
        </Typography>
      </header>
      {error && <Alert severity="error">{error}</Alert>}
      {success && <Alert severity="success">{success}</Alert>}
      <Button component="label" variant="outlined" sx={{ borderColor: '#087e8b', color: '#087e8b' }}>
        Choose recovery-key file
        <input hidden type="file" accept=".json,application/json" disabled={loading}
          onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      </Button>
      {file && <Typography variant="body2">{file.name}</Typography>}
      {attempted && !file && <Alert severity="error">Select your recovery-key file.</Alert>}
      <NewPasswordFields {...reset} resetAttempted={attempted} passwordStrength={strength} />
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={onBack} disabled={loading}>Back</Button>
        <Button type="submit" variant="contained" fullWidth disabled={loading}
          sx={{ bgcolor: '#087e8b', '&:hover': { bgcolor: '#066a75' } }}>
          {loading ? 'Resetting…' : 'Reset password'}
        </Button>
      </Stack>
      <Link component="button" onClick={goToLogin} underline="hover" sx={{ textAlign: 'center' }}>
        Back to login
      </Link>
    </Stack>
  )
}
