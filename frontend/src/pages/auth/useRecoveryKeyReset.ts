import { useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { getPasswordStrength } from '../../lib/passwordStrength'
import { readSecurityKeyFile } from '../profile/recoveryKey'

export function useRecoveryKeyReset() {
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [username, setUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const passwordsMatch = newPassword === confirmPassword
  const strength = useMemo(() => getPasswordStrength(newPassword), [newPassword])
  const canSubmit = Boolean(file) && newPassword.length >= 6 && passwordsMatch

  function goToLogin() {
    navigate(username ? `/login?username=${encodeURIComponent(username)}` : '/login')
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (!file || !canSubmit) return
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      const securityKey = await readSecurityKeyFile(file)
      const { data } = await api.post<{ email: string }>('/auth/reset-password-with-security-key', {
        security_key: securityKey, new_password: newPassword,
      })
      const username = data.email.split('@')[0]
      setSuccess(`Password reset. Your DAIT username is ${username}.`)
      setUsername(username)
    } catch (cause: unknown) {
      setError(isAxiosError<{ detail?: string }>(cause)
        ? cause.response?.data?.detail ?? 'Could not reset the password with this key.'
        : cause instanceof Error ? cause.message : 'Could not reset the password with this key.')
    } finally {
      setLoading(false)
    }
  }

  return {
    file, setFile, username, newPassword, setNewPassword, confirmPassword, setConfirmPassword,
    showPassword, setShowPassword, showConfirmPassword, setShowConfirmPassword,
    error, success, loading, attempted, passwordsMatch, strength, canSubmit, onSubmit, goToLogin,
  }
}
