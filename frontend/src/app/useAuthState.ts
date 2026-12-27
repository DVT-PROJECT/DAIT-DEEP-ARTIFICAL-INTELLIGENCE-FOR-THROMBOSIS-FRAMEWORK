import { useEffect, useState } from 'react'
import {
  getAuthStorageKey,
  loadAuth,
  type AuthState,
} from '../lib/auth'
import { setAuthToken } from '../lib/api'
import { AUTH_CHANGED_EVENT } from '../lib/authEvents'

export function useAuthState() {
  const [auth, setAuth] = useState<AuthState | null>(() => {
    const storedAuth = loadAuth()
    setAuthToken(storedAuth?.token ?? null)
    return storedAuth
  })

  useEffect(() => {
    setAuthToken(auth?.token ?? null)
  }, [auth])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === getAuthStorageKey()) setAuth(loadAuth())
    }
    const onAuthChanged = () => setAuth(loadAuth())
    window.addEventListener('storage', onStorage)
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged)
    }
  }, [])

  return [auth, setAuth] as const
}
