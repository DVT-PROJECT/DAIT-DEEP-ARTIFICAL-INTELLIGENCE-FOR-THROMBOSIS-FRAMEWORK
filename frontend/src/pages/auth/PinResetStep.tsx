import { Alert, Button, Stack, Typography } from '@mui/material'
import type { useForgotPassword } from './useForgotPassword'
import { ResetPasswordFields } from './ResetPasswordFields'

type ResetProps = ReturnType<typeof useForgotPassword>

export function PinResetStep(props: ResetProps) {
  const { err, successMsg, loading, onSubmitPin, onBack } = props
  return (
    <Stack spacing={2.5} component="form" onSubmit={onSubmitPin} noValidate>
      <header>
        <Typography className="auth-title" variant="h4" sx={{ fontWeight: 900 }}>Enter Security PIN</Typography>
        <Typography className="auth-subtitle" color="text.secondary">
          Enter the 4-digit recovery PIN you chose during signup and set a new password.
        </Typography>
      </header>
      {err ? <Alert severity="error">{err}</Alert> : null}
      {successMsg ? <Alert severity="success">{successMsg}</Alert> : null}
      <ResetPasswordFields {...props} />
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" size="large" onClick={onBack} disabled={loading}>Back</Button>
        <Button type="submit" variant="contained" size="large" disabled={loading} fullWidth>
          {loading ? 'Resetting...' : 'Reset Password'}
        </Button>
      </Stack>
      <Button type="button" onClick={props.goToLogin} sx={{ alignSelf: 'center' }}>
        Back to login
      </Button>
    </Stack>
  )
}
