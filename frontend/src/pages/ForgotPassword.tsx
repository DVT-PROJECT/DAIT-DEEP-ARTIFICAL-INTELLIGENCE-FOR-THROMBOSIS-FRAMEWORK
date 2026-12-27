import { useState } from 'react'
import { ForgotPasswordForm } from './auth/ForgotPasswordForm'
import { useForgotPassword } from './auth/useForgotPassword'
import { useRecoveryKeyReset } from './auth/useRecoveryKeyReset'
import '../styles/Auth.css'

export function ForgotPassword() {
  const reset = useForgotPassword()
  const recoveryReset = useRecoveryKeyReset()
  const [showRecoveryKey, setShowRecoveryKey] = useState(false)
  return (
    <ForgotPasswordForm {...reset} recoveryReset={recoveryReset}
      showRecoveryKey={showRecoveryKey}
      onUseSecurityKey={() => setShowRecoveryKey(true)}
      onBackFromSecurityKey={() => setShowRecoveryKey(false)} />
  )
}
