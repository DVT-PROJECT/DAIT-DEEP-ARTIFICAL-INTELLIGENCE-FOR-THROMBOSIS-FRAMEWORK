import { Alert, Box, Button, Link, Paper, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { FullScreenLoader } from '../../components/FullScreenLoader'
import type { useSignup } from './useSignup'
import { SignupIdentityFields } from './SignupIdentityFields'
import { SignupPinFields } from './SignupPinFields'
import { SignupPasswordFields } from './SignupPasswordFields'

type SignupProps = ReturnType<typeof useSignup>

export function SignupForm(props: SignupProps) {
  const { loading, err, canSubmit, onSubmit } = props
  return (
    <Box className="auth-page auth-page-signup">
      <FullScreenLoader open={loading} label="Creating account..." />
      <Paper className="auth-card auth-card-signup" elevation={0} sx={{
        boxSizing: 'border-box', p: { xs: '14px', sm: '20px' },
        border: '1px solid rgba(255, 255, 255, 0.96)', borderRadius: 2,
        backgroundColor: 'rgba(255, 255, 255, 0.58)', backdropFilter: 'blur(18px)',
        boxShadow: '0 20px 50px rgba(29, 75, 111, 0.2), 0 4px 14px rgba(29, 75, 111, 0.1)',
      }}>
        <Stack spacing={{ xs: 1.25, sm: 1.5 }} component="form"
          className="auth-signup-form" onSubmit={onSubmit} noValidate>
          <Box>
            <Typography className="auth-title" variant="h4" sx={{ fontWeight: 900 }}>
              Create Account
            </Typography>
            <Typography className="auth-subtitle" color="text.secondary">
              Create your AI-assisted clinical workspace account.
            </Typography>
          </Box>
          {err ? <Alert className="auth-validation-alert" severity="error" role="alert">{err}</Alert> : null}
          <SignupIdentityFields {...props} />
          <SignupPinFields {...props} />
          <SignupPasswordFields {...props} />
          <Button type="submit" variant="contained" size="large"
            className={canSubmit ? 'auth-form-ready' : undefined} disabled={loading}
            sx={{ py: 1.5, fontSize: '1rem', fontWeight: 600 }}>
            {loading ? 'Creating Account...' : 'Sign Up'}
          </Button>
          <Typography className="auth-footer" variant="body2" color="text.primary">
            Already have an account?{' '}
            <Link component={RouterLink} to="/login" sx={{ fontWeight: 600, color: '#111827' }}>
              Login here
            </Link>
          </Typography>
        </Stack>
      </Paper>
    </Box>
  )
}
