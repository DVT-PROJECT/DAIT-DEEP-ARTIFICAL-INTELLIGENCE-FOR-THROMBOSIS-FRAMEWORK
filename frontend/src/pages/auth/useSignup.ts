import { useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { useNavigate } from 'react-router-dom'
import { api, setAuthToken } from '../../lib/api'
import { saveAuth, type AuthState, type Role } from '../../lib/auth'
import { emitAuthChanged } from '../../lib/authEvents'
import { getPasswordStrength } from '../../lib/passwordStrength'

export function useSignup() {
  const nav = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [showConfirmPin, setShowConfirmPin] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [nameTouched, setNameTouched] = useState(false)
  const [emailTouched, setEmailTouched] = useState(false)
  const [passwordTouched, setPasswordTouched] = useState(false)
  const [confirmTouched, setConfirmTouched] = useState(false)
  const [pinTouched, setPinTouched] = useState(false)
  const [confirmPinTouched, setConfirmPinTouched] = useState(false)
  const normalizedEmail = email.trim().toLowerCase()
  const fullEmail = `${normalizedEmail}@dait.com`
  const normalizedFullName = fullName.trim().replace(
    /^(?:(?:Dr|Doctor|Mr|Mister|Mrs|Ms|Miss|Prof|Professor|Sir)\.?\s+)+/i, '',
  ).trim()
  const isEmailValid = useMemo(
    () => /^[a-z0-9._-]+$/.test(normalizedEmail) && normalizedEmail.length >= 2,
    [normalizedEmail],
  )
  const passwordsMatch = password === confirmPassword
  const pinsMatch = pin === confirmPin
  const isPinValid = /^\d{4}$/.test(pin)
  const passwordStrength = useMemo(() => getPasswordStrength(password), [password])
  const canSubmit = normalizedFullName.length >= 2 && isEmailValid
    && password.length >= 6 && passwordsMatch && isPinValid && pinsMatch
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) {
      setNameTouched(true)
      setEmailTouched(true)
      setPasswordTouched(true)
      setConfirmTouched(true)
      setPinTouched(true)
      setConfirmPinTouched(true)
      setErr('Complete required fields.')
      return
    }
    setErr(null)
    setLoading(true)
    try {
      const { data } = await api.post<{
        access_token: string; full_name: string; email: string; role: Role
      }>('/auth/signup', {
        full_name: normalizedFullName, email: fullEmail, password, role: 'radiologist', pin,
      })
      const authState: AuthState = {
        token: data.access_token,
        user: { full_name: data.full_name, email: data.email, role: data.role },
      }
      saveAuth(authState)
      setAuthToken(authState.token)
      emitAuthChanged()
      nav('/app', { replace: true })
    } catch (error: unknown) {
      setErr(isAxiosError<{ detail?: string }>(error)
        ? error.response?.data?.detail ?? 'Signup failed. Please try again.'
        : 'Signup failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const getEmailHelperText = () => !normalizedEmail
    ? 'Email username is required.'
    : !isEmailValid && email.length < 2
      ? 'Username must be at least 2 characters.'
      : !isEmailValid
        ? 'Use letters, numbers, dots, hyphens, or underscores.'
        : `Account email: ${fullEmail}`

  return {
    fullName, setFullName, email, setEmail, password, setPassword,
    confirmPassword, setConfirmPassword, pin, setPin, confirmPin, setConfirmPin,
    showPin, setShowPin, showConfirmPin, setShowConfirmPin, showPassword, setShowPassword,
    showConfirmPassword, setShowConfirmPassword, err, setErr, loading,
    nameTouched, setNameTouched, emailTouched, setEmailTouched, passwordTouched, setPasswordTouched,
    confirmTouched, setConfirmTouched, pinTouched, setPinTouched, confirmPinTouched, setConfirmPinTouched,
    normalizedEmail, fullEmail, normalizedFullName, isEmailValid, passwordsMatch, pinsMatch,
    isPinValid, passwordStrength, canSubmit, onSubmit, getEmailHelperText,
  }
}
