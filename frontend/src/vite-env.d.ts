/// <reference types="vite/client" />

interface Window {
  daitDesktop?: {
    minimize: () => void
    maximize: () => void
    close: () => void
    restartBackend: () => Promise<void>
    saveRecoveryKeyFile: (contents: string) => Promise<boolean>
    canStoreLoginCredentials: () => Promise<boolean>
    getSavedLoginCredentials: () => Promise<{ username: string; password: string } | null>
    saveLoginCredentials: (credentials: { username: string; password: string }) => Promise<void>
    clearSavedLoginCredentials: () => Promise<void>
    backendBaseUrl: string
  }
}