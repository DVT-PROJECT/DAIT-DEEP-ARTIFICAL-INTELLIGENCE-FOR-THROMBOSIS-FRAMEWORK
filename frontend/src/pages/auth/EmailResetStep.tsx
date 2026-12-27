import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import type { useForgotPassword } from './useForgotPassword'

type ResetProps = ReturnType<typeof useForgotPassword>

export function EmailResetStep({ onUseSecurityKey, ...props }: ResetProps & {
  onUseSecurityKey: () => void
}) {
  const {
    email, setEmail, emailTouched, setEmailTouched, isEmailFormatValid, emailHelperText,
    err, successMsg, loading, onSubmitEmail,
  } = props
  return (
    <Stack spacing={2.5} component="form" onSubmit={onSubmitEmail} noValidate>
      <header>
        <Typography className="auth-title" variant="h4" sx={{ fontWeight: 900 }}>Reset Password</Typography>
        <Typography className="auth-subtitle" color="text.secondary">
          Enter your @dait.com email address to begin password reset.
        </Typography>
      </header>
      {err ? <Alert severity="error">{err}</Alert> : null}
      {successMsg ? <Alert severity="success">{successMsg}</Alert> : null}
      <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)}
        onBlur={() => setEmailTouched(true)} autoComplete="email" required fullWidth
        error={emailTouched && !isEmailFormatValid} helperText={emailHelperText} />
      <Button type="submit" variant="contained" size="large" disabled={loading}>
        {loading ? 'Checking...' : 'Continue'}
      </Button>
      <Button variant="outlined" onClick={onUseSecurityKey} disabled={loading}
        sx={{ borderColor: '#087e8b', color: '#087e8b' }}>
        Use recovery key — no username needed
      </Button>
      <Stack direction="row" spacing={1} justifyContent="space-between">
        <Link component={RouterLink} to="/login" underline="hover">Back to login</Link>
        <Link component={RouterLink} to="/signup" underline="hover">Create account</Link>
      </Stack>
    </Stack>
  )
}
