import {
  IconButton, InputAdornment, LinearProgress, Stack, TextField, Typography,
} from '@mui/material'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import type { useSignup } from './useSignup'

type SignupProps = ReturnType<typeof useSignup>

export function SignupPasswordFields(props: SignupProps) {
  const {
    password, setPassword, confirmPassword, setConfirmPassword, setErr, showPassword,
    setShowPassword, showConfirmPassword, setShowConfirmPassword, loading,
    passwordTouched, setPasswordTouched, confirmTouched, setConfirmTouched,
    passwordsMatch, passwordStrength,
  } = props
  return (
    <>
      <TextField label="Password" placeholder="6+ characters" value={password}
        onChange={(e) => { setErr(null); setPasswordTouched(true); setPassword(e.target.value) }}
        onBlur={() => setPasswordTouched(true)} type={showPassword ? 'text' : 'password'}
        autoComplete="new-password" required fullWidth disabled={loading}
        error={passwordTouched && password.length < 6}
        helperText={passwordTouched && password.length < 6
          ? password.length === 0 ? 'Password is required.' : 'Use at least 6 characters.'
          : undefined}
        InputProps={{ endAdornment: (
          <InputAdornment position="end"><IconButton edge="end"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'} disabled={loading}>
            {showPassword ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
          </IconButton></InputAdornment>
        ) }} />
      {password.length > 0 ? <Stack spacing={0.5}>
        <Typography variant="caption" color="text.secondary">
          Password strength: {passwordStrength.label}
        </Typography>
        <LinearProgress variant="determinate" color={passwordStrength.color} value={passwordStrength.progress} />
      </Stack> : null}
      <TextField label="Confirm Password" placeholder="Re-enter password" value={confirmPassword}
        onChange={(e) => { setErr(null); setConfirmTouched(true); setConfirmPassword(e.target.value) }}
        onBlur={() => setConfirmTouched(true)} type={showConfirmPassword ? 'text' : 'password'}
        autoComplete="new-password" required fullWidth disabled={loading}
        error={confirmTouched && (!confirmPassword || !passwordsMatch)}
        helperText={confirmTouched && !confirmPassword ? 'Confirm your password.'
          : confirmTouched && !passwordsMatch ? 'Passwords do not match.' : undefined}
        InputProps={{ endAdornment: (
          <InputAdornment position="end"><IconButton edge="end"
            onClick={() => setShowConfirmPassword((v) => !v)}
            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            disabled={loading}>
            {showConfirmPassword ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
          </IconButton></InputAdornment>
        ) }} />
    </>
  )
}
