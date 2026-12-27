import { IconButton, InputAdornment, TextField } from '@mui/material'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import type { useSignup } from './useSignup'

type SignupProps = ReturnType<typeof useSignup>

export function SignupPinFields(props: SignupProps) {
  const {
    pin, setPin, confirmPin, setConfirmPin, setErr, showPin, setShowPin,
    showConfirmPin, setShowConfirmPin, loading, pinTouched, setPinTouched,
    confirmPinTouched, setConfirmPinTouched, isPinValid, pinsMatch,
  } = props
  return (
    <>
      <TextField label="Recovery PIN" placeholder="Choose a 4-digit PIN" value={pin}
        onChange={(event) => { setErr(null); setPinTouched(true); setPin(event.target.value.replace(/\D/g, '').slice(0, 4)) }}
        onBlur={() => setPinTouched(true)} type={showPin ? 'text' : 'password'} autoComplete="off"
        inputProps={{ inputMode: 'numeric', maxLength: 4, pattern: '\\d{4}' }}
        required fullWidth disabled={loading} error={pinTouched && !isPinValid}
        helperText={pinTouched && !isPinValid
          ? pin.length === 0 ? 'Recovery PIN is required.' : 'Enter a 4-digit PIN.'
          : undefined}
        InputProps={{ endAdornment: (
          <InputAdornment position="end"><IconButton edge="end"
            onClick={() => setShowPin((visible) => !visible)}
            aria-label={showPin ? 'Hide recovery PIN' : 'Show recovery PIN'} disabled={loading}>
            {showPin ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
          </IconButton></InputAdornment>
        ) }} />
      <TextField label="Confirm Recovery PIN" placeholder="Re-enter your 4-digit PIN" value={confirmPin}
        onChange={(event) => {
          setErr(null); setConfirmPinTouched(true)
          setConfirmPin(event.target.value.replace(/\D/g, '').slice(0, 4))
        }}
        onBlur={() => setConfirmPinTouched(true)} type={showConfirmPin ? 'text' : 'password'}
        autoComplete="off" inputProps={{ inputMode: 'numeric', maxLength: 4, pattern: '\\d{4}' }}
        required fullWidth disabled={loading}
        error={confirmPinTouched && (!pinsMatch || !isPinValid)}
        helperText={confirmPinTouched && (!pinsMatch || !isPinValid)
          ? !isPinValid
            ? pin.length === 0 ? 'Recovery PIN is required first.' : 'Choose a 4-digit PIN first.'
            : confirmPin.length === 0 ? 'Confirm your 4-digit PIN.' : 'The PINs do not match.'
          : undefined}
        FormHelperTextProps={confirmPinTouched && (!pinsMatch || !isPinValid) ? { role: 'alert' } : undefined}
        InputProps={{ endAdornment: (
          <InputAdornment position="end"><IconButton edge="end"
            onClick={() => setShowConfirmPin((visible) => !visible)}
            aria-label={showConfirmPin ? 'Hide confirmed PIN' : 'Show confirmed PIN'} disabled={loading}>
            {showConfirmPin ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
          </IconButton></InputAdornment>
        ) }} />
    </>
  )
}
