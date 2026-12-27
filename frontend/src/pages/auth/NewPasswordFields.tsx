import { IconButton, InputAdornment, LinearProgress, Stack, TextField, Typography } from '@mui/material'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import type { Dispatch, SetStateAction } from 'react'
import type { PasswordStrength } from '../../lib/passwordStrength'

export type NewPasswordProps = {
  newPassword: string
  setNewPassword: Dispatch<SetStateAction<string>>
  confirmPassword: string
  setConfirmPassword: Dispatch<SetStateAction<string>>
  showPassword: boolean
  setShowPassword: Dispatch<SetStateAction<boolean>>
  showConfirmPassword: boolean
  setShowConfirmPassword: Dispatch<SetStateAction<boolean>>
  loading: boolean
  resetAttempted: boolean
  passwordsMatch: boolean
  passwordStrength: PasswordStrength
}

export function NewPasswordFields(props: NewPasswordProps) {
  const { newPassword, setNewPassword, confirmPassword, setConfirmPassword,
    showPassword, setShowPassword, showConfirmPassword, setShowConfirmPassword,
    loading, resetAttempted, passwordsMatch, passwordStrength } = props
  return (
    <>
      <PasswordInput label="New Password" value={newPassword} onChange={setNewPassword}
        visible={showPassword} toggle={() => setShowPassword((value) => !value)}
        loading={loading} attempted={resetAttempted} />
      {newPassword && <Stack spacing={0.5}>
        <Typography variant="caption" color="text.secondary">
          Password strength: {passwordStrength.label}
        </Typography>
        <LinearProgress variant="determinate" color={passwordStrength.color} value={passwordStrength.progress} />
      </Stack>}
      <PasswordInput label="Confirm Password" value={confirmPassword} onChange={setConfirmPassword}
        visible={showConfirmPassword} toggle={() => setShowConfirmPassword((value) => !value)}
        loading={loading} attempted={resetAttempted} mismatch={!confirmPassword || !passwordsMatch} />
    </>
  )
}

function PasswordInput(props: {
  label: string; value: string; onChange: Dispatch<SetStateAction<string>>; visible: boolean
  toggle: () => void; loading: boolean; attempted: boolean; mismatch?: boolean
}) {
  const { label, value, onChange, visible, toggle, loading, attempted, mismatch } = props
  const invalid = label === 'New Password' ? value.length < 6 : mismatch
  return (
    <TextField label={label} value={value} onChange={(event) => onChange(event.target.value)}
      type={visible ? 'text' : 'password'} autoComplete="new-password" fullWidth required
      disabled={loading} error={attempted && invalid}
      helperText={attempted && invalid
        ? label === 'New Password' ? 'Use at least 6 characters.'
          : 'Passwords do not match.' : ' '}
      InputProps={{ endAdornment: (
        <InputAdornment position="end"><IconButton edge="end" onClick={toggle}
          aria-label={visible ? 'Hide password' : 'Show password'}>
          {visible ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
        </IconButton></InputAdornment>
      ) }} />
  )
}
