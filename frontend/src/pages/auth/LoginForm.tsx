import {
  Alert, Box, Button, Checkbox, FormControlLabel, Link, Paper, Stack, Typography,
} from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { FullScreenLoader } from '../../components/FullScreenLoader'
import { LoginFields } from './LoginFields'
import type { useLogin } from './useLogin'

type LoginProps = ReturnType<typeof useLogin>

export function LoginForm(props: LoginProps) {
  const { loading, err, canSubmit, onSubmit } = props
  return (
    <Box className="auth-page">
      <FullScreenLoader open={loading} label="Logging in…" />
      <Paper className="auth-card" elevation={0}>
        <Stack spacing={1.5} component="form" className="auth-login-form" onSubmit={onSubmit}
          autoComplete="on" noValidate>
          <Box>
            <Typography className="auth-title" variant="h4" sx={{ fontWeight: 900 }}>Welcome back</Typography>
            <Typography className="auth-subtitle" color="text.secondary">
              Sign in to your DAIT workspace.
            </Typography>
          </Box>
          {err ? <Alert severity="error" role="alert">{err}</Alert> : null}
          {props.storageNotice ? <Alert severity="warning">{props.storageNotice}</Alert> : null}
          <LoginFields {...props} />
          {props.canSaveCredentials && (
            <FormControlLabel
              control={<Checkbox checked={props.rememberMe}
                onChange={(event) => props.setRememberMe(event.target.checked)} />}
              label="Remember me on this device"
            />
          )}
          <Button
            type="submit"
            variant="contained"
            size="large"
            className={canSubmit ? 'auth-form-ready' : undefined}
            disabled={loading}
          >
            {loading ? 'Logging in…' : 'Login'}
          </Button>
          <Typography className="auth-footer" variant="body2" color="text.primary">
            Don’t have an account?{' '}
            <Link component={RouterLink} to="/signup" sx={{ color: '#111827' }}>Sign up</Link>
          </Typography>
          <Box sx={{ textAlign: 'center' }}>
            <Link component={RouterLink} to="/forgot-password" underline="hover">
              Forgot username or password?
            </Link>
          </Box>
        </Stack>
      </Paper>
    </Box>
  )
}
