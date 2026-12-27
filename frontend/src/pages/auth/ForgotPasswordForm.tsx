import { Box, Paper } from '@mui/material'
import { FullScreenLoader } from '../../components/FullScreenLoader'
import type { useForgotPassword } from './useForgotPassword'
import { EmailResetStep } from './EmailResetStep'
import { PinResetStep } from './PinResetStep'
import { RecoveryKeyResetStep } from './RecoveryKeyResetStep'
import type { useRecoveryKeyReset } from './useRecoveryKeyReset'

type ResetProps = ReturnType<typeof useForgotPassword> & {
  recoveryReset: ReturnType<typeof useRecoveryKeyReset>
  showRecoveryKey: boolean
  onUseSecurityKey: () => void
  onBackFromSecurityKey: () => void
}

export function ForgotPasswordForm({
  step, loading, showRecoveryKey, recoveryReset,
  onUseSecurityKey, onBackFromSecurityKey, ...props
}: ResetProps) {
  const isLoading = showRecoveryKey ? recoveryReset.loading : loading
  return (
    <Box className="auth-page">
      <FullScreenLoader open={isLoading}
        label={showRecoveryKey ? 'Checking recovery key…'
          : step === 'email' ? 'Looking up account...' : 'Resetting password...'} />
      <Paper className="auth-card" elevation={0}>
        {showRecoveryKey ? (
          <RecoveryKeyResetStep {...recoveryReset} onBack={onBackFromSecurityKey} />
        ) : step === 'email' ? (
          <EmailResetStep {...props} step={step} loading={loading}
            onUseSecurityKey={onUseSecurityKey} />
        ) : <PinResetStep {...props} step={step} loading={loading} />}
      </Paper>
    </Box>
  )
}
