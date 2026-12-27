import { useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, setAuthToken } from '../../lib/api'
import { saveAuth } from '../../lib/auth'
import { emitAuthChanged } from '../../lib/authEvents'
import { useRememberedLogin } from './useRememberedLogin'

export function useLogin() {
  const nav = useNavigate()
  const [searchParams] = useSearchParams()
  const remembered = useRememberedLogin(searchParams.get('username'))
  const { username, setUsername, password, setPassword } = remembered
  const [showPassword, setShowPassword] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [emailTouched, setEmailTouched] = useState(false)
  const [passwordTouched, setPasswordTouched] = useState(false)
  const normalizedUsername = username.trim().toLowerCase().replace(/@dait\.com$/, '')
  const email = `${normalizedUsername}@dait.com`
  const isUsernameValid = useMemo(
    () => /^[a-z0-9._-]+$/.test(normalizedUsername) && normalizedUsername.length >= 2,
    [normalizedUsername],
  )
  const canSubmit = useMemo(
    () => isUsernameValid && password.length >= 6,
    [isUsernameValid, password],
  )

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setEmailTouched(true)
    setPasswordTouched(true)
    if (!canSubmit) {
      setErr('Enter a valid username and a password with at least 6 characters.')
      return
    }
    setErr(null)
    setLoading(true)
    let authenticated = false
    try {
      const form = new FormData()
      form.append('email', email)
      form.append('password', password)
      const { data } = await api.post('/auth/login', form)
      authenticated = true
      await remembered.persist(normalizedUsername, password)
      const state = {
        token: data.access_token as string,
        user: { full_name: data.full_name, email: data.email, role: data.role },
      }
      saveAuth(state)
      setAuthToken(state.token)
      emitAuthChanged()
      nav('/app', { replace: true })
    } catch (error: unknown) {
      const detail = isAxiosError<{ detail?: string }>(error)
        ? error.response?.data?.detail ?? 'Login failed'
        : error instanceof Error ? error.message : 'Login failed'
      setErr(authenticated
        ? `Sign-in succeeded, but saved credentials could not be updated: ${detail}`
        : detail)
    } finally {
      setLoading(false)
    }
  }

  return {
    ...remembered, username, setUsername, password, setPassword, showPassword, setShowPassword,
    err, loading, emailTouched, setEmailTouched, passwordTouched, setPasswordTouched,
    normalizedUsername, email, isUsernameValid, canSubmit, onSubmit,
  }
}
