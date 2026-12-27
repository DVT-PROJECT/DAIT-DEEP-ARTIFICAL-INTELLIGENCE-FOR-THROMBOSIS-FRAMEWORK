import { TextField } from '@mui/material'
import type { useForgotPassword } from './useForgotPassword'
import { NewPasswordFields } from './NewPasswordFields'

type ResetProps = ReturnType<typeof useForgotPassword>

export function ResetPasswordFields(props: ResetProps) {
  const {
    pin, setPin, loading, resetAttempted, isPinValid,
  } = props
  return (
    <>
      <TextField label="4-Digit PIN" value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
        placeholder="0000" fullWidth required disabled={loading}
        error={resetAttempted && !isPinValid}
        helperText={resetAttempted && !isPinValid
          ? pin.length === 0 ? 'Recovery PIN is required.' : 'PIN must be 4 digits.'
          : 'The PIN you chose during signup'}
        inputProps={{ maxLength: 4, style: { fontSize: '2em', letterSpacing: '0.5em', textAlign: 'center' } }}
        type="tel" />
      <NewPasswordFields {...props} />
    </>
  )
}
