const { contextBridge, ipcRenderer } = require('electron')

const backendPortArgument = process.argv.find((argument) => argument.startsWith('--dait-backend-port='))
const backendPort = backendPortArgument
  ? Number(backendPortArgument.slice('--dait-backend-port='.length))
  : 8000

contextBridge.exposeInMainWorld('daitDesktop', {
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  restartBackend: () => ipcRenderer.invoke('backend-restart'),
  saveRecoveryKeyFile: (contents) => ipcRenderer.invoke('save-recovery-key-file', contents),
  canStoreLoginCredentials: () => ipcRenderer.invoke('login-credentials-available'),
  getSavedLoginCredentials: () => ipcRenderer.invoke('login-credentials-get'),
  saveLoginCredentials: (credentials) => ipcRenderer.invoke('login-credentials-save', credentials),
  clearSavedLoginCredentials: () => ipcRenderer.invoke('login-credentials-clear'),
  backendBaseUrl: `http://127.0.0.1:${backendPort}`,
})
