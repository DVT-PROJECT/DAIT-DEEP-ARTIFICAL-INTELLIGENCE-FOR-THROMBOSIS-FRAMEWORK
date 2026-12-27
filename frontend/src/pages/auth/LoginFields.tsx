import { IconButton, InputAdornment, TextField, Typography } from '@mui/material'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import type { useLogin } from './useLogin'

type LoginProps = ReturnType<typeof useLogin>

export function LoginFields(props: LoginProps) {
  const {
    username, setUsername, password, setPassword, showPassword, setShowPassword,
    loading, emailTouched, setEmailTouched, passwordTouched, setPasswordTouched,
    normalizedUsername, email, isUsernameValid,
  } = props
  const usernameHelperText = !normalizedUsername
    ? 'Username is required.'
    : !isUsernameValid
      ? 'Use at least 2 letters, numbers, dots, hyphens, or underscores.'
      : `Signing in as ${email}`
  return (
    <>
      <TextField
        name="username" label="DAIT Username" placeholder="yourname" value={username}
        onChange={(e) => {
          const value = e.target.value.trim().toLowerCase()
          setUsername(value.endsWith('@dait.com') ? value.slice(0, -9) : value)
        }}
        onBlur={() => setEmailTouched(true)} required autoComplete="username"
        fullWidth disabled={loading} error={emailTouched && !isUsernameValid}
        helperText={emailTouched && !isUsernameValid ? usernameHelperText : undefined}
        InputProps={{ endAdornment: (
          <InputAdornment position="end">
            <Typography variant="body2" color="text.secondary">@dait.com</Typography>
          </InputAdornment>
        ) }}
      />
      <TextField
        name="current-password" label="Password" value={password} onChange={(e) => setPassword(e.target.value)}
        onBlur={() => setPasswordTouched(true)} type={showPassword ? 'text' : 'password'}
        autoComplete="current-password" fullWidth disabled={loading} required
        error={passwordTouched && password.length < 6}
        helperText={passwordTouched && password.length < 6
          ? password.length === 0 ? 'Password is required.' : 'Password must be at least 6 characters.'
          : undefined}
        InputProps={{ endAdornment: (
          <InputAdornment position="end">
            <IconButton edge="end" onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
            </IconButton>
          </InputAdornment>
        ) }}
      />
    </>
  )
}
