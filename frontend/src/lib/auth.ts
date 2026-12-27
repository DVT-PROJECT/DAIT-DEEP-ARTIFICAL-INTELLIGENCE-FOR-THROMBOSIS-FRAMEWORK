export type Role = 'radiologist' | 'doctor' | 'sonographer'

export type AuthUser = {
  full_name: string
  email: string
  role: Role
}

export type AuthState = {
  token: string
  user: AuthUser
}

function isAuthState(value: unknown): value is AuthState {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  const user = candidate.user
  if (!user || typeof user !== 'object') return false
  const candidateUser = user as Record<string, unknown>
  const role = candidateUser.role
  return typeof candidate.token === 'string' && candidate.token.length > 0
    && typeof candidateUser.full_name === 'string'
    && typeof candidateUser.email === 'string'
    && (role === 'radiologist' || role === 'doctor' || role === 'sonographer')
}

const KEY = 'dait_auth'
const USERNAME_KEY = 'dait_last_username'

export function loadRememberedUsername(): string {
  try {
    return localStorage.getItem(USERNAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveRememberedUsername(username: string) {
  try {
    localStorage.setItem(USERNAME_KEY, username.trim().toLowerCase().replace(/@dait\.com$/i, ''))
  } catch {
    // Login still works if browser storage is disabled.
  }
}

export function loadAuth(): AuthState | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const stored: unknown = JSON.parse(raw)
    if (isAuthState(stored)) return stored
    localStorage.removeItem(KEY)
    console.warn('DAIT cleared an invalid saved login session.')
    return null
  } catch {
    return null
  }
}

export function saveAuth(state: AuthState | null) {
  if (!state) localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, JSON.stringify(state))
}

export function getAuthStorageKey() {
  return KEY
}

export function getUserScopedStorageKey(key: string, email: string) {
  return `${key}:${encodeURIComponent(email.trim().toLowerCase())}`
}
