import { useEffect, useState } from 'react'
import { loadRememberedUsername, saveRememberedUsername } from '../../lib/auth'

export function useRememberedLogin(usernameFromLink: string | null) {
  const [username, setUsernameState] = useState(() => usernameFromLink
    ? usernameFromLink.replace(/@dait\.com$/i, '')
    : loadRememberedUsername())
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [canSaveCredentials, setCanSaveCredentials] = useState(false)
  const [storageNotice, setStorageNotice] = useState('')

  function setUsername(value: string) {
    setUsernameState(value)
    saveRememberedUsername(value)
  }

  useEffect(() => {
    if (usernameFromLink || !window.daitDesktop) return
    let cancelled = false
    async function load() {
      try {
        const available = await window.daitDesktop?.canStoreLoginCredentials()
        if (cancelled) return
        if (!available) {
          setStorageNotice('Secure password saving is unavailable in this DAIT build. Your username is still remembered.')
          return
        }
        setCanSaveCredentials(true)
        const saved = await window.daitDesktop?.getSavedLoginCredentials()
        if (cancelled || !saved) return
        setUsername(saved.username)
        setPassword(saved.password)
        setRememberMe(true)
      } catch {
        if (!cancelled) setStorageNotice('Saved sign-in could not be loaded securely. Enter your credentials manually.')
      }
    }
    void load()
    return () => { cancelled = true }
  }, [usernameFromLink])

  async function persist(usernameToSave: string, passwordToSave: string) {
    saveRememberedUsername(usernameToSave)
    if (!window.daitDesktop) return
    if (rememberMe) {
      await window.daitDesktop.saveLoginCredentials({
        username: usernameToSave,
        password: passwordToSave,
      })
    } else {
      await window.daitDesktop.clearSavedLoginCredentials()
    }
  }

  return {
    username, setUsername, password, setPassword, rememberMe, setRememberMe,
    canSaveCredentials, storageNotice, persist,
  }
}
