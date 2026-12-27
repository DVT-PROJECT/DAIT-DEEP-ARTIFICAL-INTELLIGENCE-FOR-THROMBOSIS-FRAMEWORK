import { useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { getPasswordStrength } from '../../lib/passwordStrength'

export function useForgotPassword() {
  const nav = useNavigate()
  const [step, setStep] = useState<'email' | 'pin'>('email')
  const [email, setEmail] = useState('')
  const [pin, setPin] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [emailTouched, setEmailTouched] = useState(false)
  const [resetAttempted, setResetAttempted] = useState(false)
  const normalizedEmail = email.trim().toLowerCase()
  const isEmailFormatValid = useMemo(
    () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail), [normalizedEmail],
  )
  const passwordsMatch = newPassword === confirmPassword
  const passwordStrength = useMemo(() => getPasswordStrength(newPassword), [newPassword])
  const isPinValid = /^\d{4}$/.test(pin)
  const canSubmitEmail = isEmailFormatValid
  const canSubmitPin = isPinValid && newPassword.length >= 6 && passwordsMatch

  async function onSubmitEmail(e: React.FormEvent) {
    e.preventDefault()
    setEmailTouched(true)
    if (!canSubmitEmail) return
    setErr(null)
    setSuccessMsg(null)
    setLoading(true)
    try {
      await api.post('/auth/forgot-password', { email: normalizedEmail })
      setSuccessMsg('Enter the 4-digit recovery PIN you chose during signup.')
      setResetAttempted(false)
      setStep('pin')
    } catch (error: unknown) {
      setErr(isAxiosError<{ detail?: string }>(error)
        ? error.response?.data?.detail ?? 'Failed to find account'
        : 'Failed to find account')
    } finally {
      setLoading(false)
    }
  }

  async function onSubmitPin(e: React.FormEvent) {
    e.preventDefault()
    setResetAttempted(true)
    if (!canSubmitPin) return
    setErr(null)
    setSuccessMsg(null)
    setLoading(true)
    try {
      await api.post('/auth/reset-password-with-pin', {
        email: normalizedEmail, pin, new_password: newPassword,
      })
      setSuccessMsg('Password reset successfully. Sign in with your new password.')
    } catch (error: unknown) {
      setErr(isAxiosError<{ detail?: string }>(error)
        ? error.response?.data?.detail ?? 'Failed to reset password. Check PIN and try again.'
        : 'Failed to reset password. Check PIN and try again.')
    } finally {
      setLoading(false)
    }
  }

  function onBack() {
    setStep('email')
    setErr(null)
    setPin('')
    setNewPassword('')
    setConfirmPassword('')
    setResetAttempted(false)
  }

  function goToLogin() {
    nav(`/login?username=${encodeURIComponent(normalizedEmail.split('@')[0])}`)
  }

  const emailHelperText = !emailTouched ? ' '
    : !normalizedEmail ? 'Email is required.'
      : !isEmailFormatValid ? 'Enter a valid email address.' : ' '

  return {
    step, setStep, email, setEmail, pin, setPin, newPassword, setNewPassword,
    confirmPassword, setConfirmPassword, showPassword, setShowPassword,
    showConfirmPassword, setShowConfirmPassword, err, successMsg, loading,
    emailTouched, setEmailTouched, resetAttempted, setResetAttempted, normalizedEmail,
    isEmailFormatValid, passwordsMatch, passwordStrength, isPinValid, canSubmitEmail,
    canSubmitPin, onSubmitEmail, onSubmitPin, onBack, goToLogin, emailHelperText,
  }
}
