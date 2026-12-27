import { InputAdornment, TextField, Typography } from '@mui/material'
import type { useSignup } from './useSignup'

type SignupProps = ReturnType<typeof useSignup>

export function SignupIdentityFields(props: SignupProps) {
  const {
    fullName, setFullName, normalizedFullName, setErr, loading, nameTouched, setNameTouched,
    email, setEmail, setEmailTouched, emailTouched, isEmailValid, getEmailHelperText,
  } = props
  return (
    <>
      <TextField label="Full Name" placeholder="e.g. Abdullah Mohsin" value={fullName}
        onChange={(e) => { setErr(null); setNameTouched(true); setFullName(e.target.value) }}
        onBlur={() => setNameTouched(true)} autoComplete="name" autoFocus required fullWidth
        disabled={loading} error={nameTouched && normalizedFullName.length < 2}
        helperText={nameTouched && normalizedFullName.length < 2
          ? normalizedFullName.length === 0 ? 'Full name is required.' : 'Enter a name (2+ characters).'
          : undefined}
        inputProps={{ maxLength: 200 }} />
      <TextField label="Email Username" placeholder="e.g. abdullah.mohsin" value={email}
        onChange={(event) => {
          setErr(null)
          setEmailTouched(true)
          setEmail(event.target.value.trim().toLowerCase().replace(/@dait\.com$/, ''))
        }}
        onBlur={() => setEmailTouched(true)} autoComplete="off" required fullWidth disabled={loading}
        error={emailTouched && !isEmailValid}
        helperText={emailTouched && !isEmailValid ? getEmailHelperText() : undefined}
        InputProps={{ endAdornment: (
          <InputAdornment position="end">
            <Typography variant="body2" color="text.secondary">@dait.com</Typography>
          </InputAdornment>
        ) }} />
    </>
  )
}
