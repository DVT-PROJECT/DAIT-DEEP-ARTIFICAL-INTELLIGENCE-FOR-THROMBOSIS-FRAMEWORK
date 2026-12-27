import axios from 'axios'
import { loadAuth, saveAuth } from './auth'
import { emitAuthChanged } from './authEvents'

// Vite dev defaults to :8000; Electron injects the packaged backend's assigned port.
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  (typeof window !== 'undefined' && window.daitDesktop?.backendBaseUrl
    ? window.daitDesktop.backendBaseUrl
    : import.meta.env.DEV
    ? `http://${typeof window !== 'undefined' ? window.location.hostname : 'localhost'}:8000`
    : typeof window !== 'undefined'
      ? window.location.protocol === 'file:'
        ? 'http://127.0.0.1:8000'
        : window.location.origin
      : 'http://localhost:8000')

export const api = axios.create({
  baseURL: API_BASE_URL,
})

api.interceptors.request.use((config) => {
  const token = loadAuth()?.token
  if (token) config.headers.Authorization = `Bearer ${token}`
  else delete config.headers.Authorization
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = String(error.config?.url ?? '')
    if (error.response?.status === 401 && !requestUrl.startsWith('/auth/')) {
      saveAuth(null)
      setAuthToken(null)
      emitAuthChanged()
    }
    return Promise.reject(error)
  },
)

export function setAuthToken(token: string | null) {
  if (token) api.defaults.headers.common.Authorization = ['Bearer', token].join(' ')
  else delete api.defaults.headers.common.Authorization
}
