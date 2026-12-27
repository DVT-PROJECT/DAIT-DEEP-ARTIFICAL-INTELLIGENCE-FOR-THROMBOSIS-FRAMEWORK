const { app, BrowserWindow, dialog, ipcMain, Menu, safeStorage, shell } = require('electron')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const http = require('node:http')
const net = require('node:net')
const path = require('node:path')

app.commandLine.appendSwitch('disable-http-cache')
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
// Keep the pre-rename data location so upgrades retain existing patient records.
app.setPath('userData', path.join(app.getPath('appData'), 'DAIT VASCUA.Ai'))

let mainWindow
let backendProcess
let backendPort
let backendRestartPromise
let rendererCrashRecoveries = 0
let rendererCrashResetTimer
let shuttingDown = false
let backendLogPath
let backendLogStream
let backendFailureDetails

function resourcePath(...parts) {
  return path.join(process.resourcesPath, ...parts)
}

function canStoreLoginCredentials() {
  if (!safeStorage.isEncryptionAvailable()) return false
  if (process.platform !== 'linux') return true
  return typeof safeStorage.getSelectedStorageBackend === 'function'
    && safeStorage.getSelectedStorageBackend() !== 'basic_text'
}

function savedLoginPath() {
  return path.join(app.getPath('userData'), 'saved-login.enc')
}

async function getSavedLoginCredentials() {
  if (!canStoreLoginCredentials()) return null
  try {
    const encrypted = await fs.promises.readFile(savedLoginPath())
    const credentials = JSON.parse(safeStorage.decryptString(encrypted))
    if (
      typeof credentials.username !== 'string'
      || typeof credentials.password !== 'string'
      || !/^[a-z0-9._-]{2,100}$/i.test(credentials.username)
      || credentials.password.length < 6
    ) {
      throw new Error('Invalid saved credentials.')
    }
    return { username: credentials.username, password: credentials.password }
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw new Error('Saved credentials could not be read securely.')
  }
}

async function saveLoginCredentials(_event, credentials) {
  if (!canStoreLoginCredentials()) {
    throw new Error('Secure password storage is unavailable on this device.')
  }
  if (
    !credentials
    || typeof credentials.username !== 'string'
    || !/^[a-z0-9._-]{2,100}$/i.test(credentials.username)
    || typeof credentials.password !== 'string'
    || credentials.password.length < 6
    || credentials.password.length > 128
  ) {
    throw new Error('Invalid login credentials.')
  }
  const encrypted = safeStorage.encryptString(JSON.stringify(credentials))
  await fs.promises.writeFile(savedLoginPath(), encrypted, { mode: 0o600 })
}

async function clearSavedLoginCredentials() {
  await fs.promises.rm(savedLoginPath(), { force: true })
}

function findModelConfiguration() {
  const modelDirectories = [
    process.env.PORTABLE_EXECUTABLE_DIR
      ? path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'model')
      : null,
    path.join(path.dirname(app.getPath('exe')), 'model'),
    resourcePath('model'),
  ].filter(Boolean)
  const modelDirectory = modelDirectories.find((directory) => (
    fs.existsSync(path.join(directory, 'thrombus_model.onnx'))
  ))
  if (!modelDirectory) {
    throw new Error(
      `No ONNX model was found. Keep model\\thrombus_model.onnx beside the portable app, `
      + `or restore the packaged model under ${resourcePath('model')}.`,
    )
  }
  return {
    modelDirectory,
    modelPath: path.join(modelDirectory, 'thrombus_model.onnx'),
  }
}

function backendStartupFailureMessage() {
  const detail = backendFailureDetails
    ? `The backend exited before becoming ready: ${backendFailureDetails}`
    : 'The backend did not become ready within 120 seconds.'
  return `${detail}\n\nBackend log: ${backendLogPath || 'unavailable'}`
}

function findAvailableBackendPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = address && typeof address === 'object' ? address.port : 0
      server.close((error) => error ? reject(error) : resolve(port))
    })
  })
}

async function startBackend(port) {
  if (shuttingDown) return false
  const executable = process.platform === 'win32' ? 'DAIT-Backend.exe' : 'DAIT-Backend'
  const candidates = [
    resourcePath('backend', 'DAIT-Backend', executable),
    resourcePath('backend', executable),
  ]
  const backendPath = candidates.find((candidate) => fs.existsSync(candidate))
  if (!backendPath) throw new Error(`The packaged backend executable was not found in ${resourcePath('backend')}.`)
  const { modelPath, modelDirectory } = findModelConfiguration()
  const dataDir = path.join(app.getPath('userData'), 'data')
  const logDirectory = path.join(app.getPath('userData'), 'logs')
  fs.mkdirSync(logDirectory, { recursive: true })
  backendLogPath = path.join(logDirectory, 'backend.log')
  backendFailureDetails = null
  const logStream = fs.createWriteStream(backendLogPath, { flags: 'w' })
  backendLogStream = logStream
  logStream.on('error', (error) => {
    console.error('DAIT backend log could not be written:', error)
  })

  backendProcess = spawn(backendPath, [], {
    cwd: path.dirname(backendPath),
    windowsHide: true,
    env: {
      ...process.env,
      DAIT_DESKTOP_MODE: '1',
      DAIT_NO_BROWSER: '1',
      DAIT_PORT: String(port),
      DAIT_MODEL_PATH: modelPath,
      DAIT_MODEL_DIR: modelDirectory,
      DAIT_DATA_DIR: dataDir,
      DAIT_SQLITE_PATH: path.join(dataDir, 'dait.db'),
      DAIT_STORAGE_DIR: path.join(dataDir, 'storage'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  backendProcess.stdout?.pipe(logStream, { end: false })
  backendProcess.stderr?.pipe(logStream, { end: false })
  backendProcess.once('close', () => {
    logStream.end()
    if (backendLogStream === logStream) {
      backendLogStream = null
    }
  })
  backendProcess.on('error', (error) => {
    backendFailureDetails = `could not be started: ${error.message}`
    logStream.write(`\nElectron could not start the backend: ${error.stack || error.message}\n`)
    console.error('DAIT backend process error:', error)
  })
  backendProcess.on('exit', (code, signal) => {
    if (code !== 0 || signal) {
      backendFailureDetails = `process exited with code ${code ?? 'unknown'}${signal ? ` (signal ${signal})` : ''}`
    }
  })

  return waitForBackend(port)
}

async function saveRecoveryKeyFile(_event, contents) {
  if (typeof contents !== 'string' || contents.length > 1024) {
    throw new Error('Invalid recovery key file content.')
  }
  const document = JSON.parse(contents)
  if (
    document.format !== 'DAIT-RECOVERY-KEY'
    || document.version !== 1
    || typeof document.security_key !== 'string'
    || !/^[A-Za-z0-9_-]{43}$/.test(document.security_key)
  ) {
    throw new Error('Invalid recovery key file content.')
  }

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save DAIT recovery key',
    defaultPath: path.join(app.getPath('desktop'), 'DAIT-Recovery-Key.json'),
    filters: [{ name: 'DAIT recovery key', extensions: ['json'] }],
  })
  if (canceled || !filePath) return false
  await fs.promises.writeFile(filePath, contents, { encoding: 'utf8', mode: 0o600 })
  return true
}

function waitForBackend(port, timeoutMs = 120000) {
  const startedAt = Date.now()

  return new Promise((resolve) => {
    let finished = false
    let retryTimer
    const timeoutTimer = setTimeout(() => finish(false), timeoutMs)
    const finish = (ready) => {
      if (finished) return
      finished = true
      clearTimeout(timeoutTimer)
      clearTimeout(retryTimer)
      backendProcess?.removeListener('exit', onProcessExit)
      backendProcess?.removeListener('error', onProcessError)
      resolve(ready)
    }
    const onProcessExit = (code, signal) => {
      backendFailureDetails = `process exited with code ${code ?? 'unknown'}${signal ? ` (signal ${signal})` : ''}`
      finish(false)
    }
    const onProcessError = (error) => {
      backendFailureDetails = `could not be started: ${error.message}`
      finish(false)
    }
    backendProcess?.once('exit', onProcessExit)
    backendProcess?.once('error', onProcessError)

    const check = () => {
      if (finished || shuttingDown || !backendProcess || backendProcess.killed) {
        finish(false)
        return
      }
      const request = http.get(`http://127.0.0.1:${port}/health`, (response) => {
        response.resume()
        if (response.statusCode === 200) {
          finish(true)
          return
        }
        retry()
      })

      request.on('error', retry)
      request.setTimeout(1000, () => request.destroy())
    }

    const retry = () => {
      if (finished) return
      if (Date.now() - startedAt >= timeoutMs) {
        finish(false)
        return
      }
      retryTimer = setTimeout(check, 250)
    }

    check()
  })
}

function createWindow(backendPort) {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 650,
    frame: false,
    autoHideMenuBar: true,
    icon: resourcePath('icon', 'DAIT-VASCU-AI.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
      additionalArguments: [`--dait-backend-port=${backendPort}`],
    },
  })

  const devUrl = process.env.DAIT_FRONTEND_URL || 'http://127.0.0.1:5173'
  const loadPromise = process.env.DAIT_DESKTOP_DEV === 'true'
    ? window.loadURL(devUrl)
    : window.loadFile(resourcePath('frontend', 'index.html'))

  mainWindow = window
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('render-process-gone', (_event, details) => {
    console.error('DAIT renderer process exited:', details)
    if (shuttingDown || mainWindow !== window) return
    rendererCrashRecoveries += 1
    if (rendererCrashRecoveries <= 2) {
      recreateWindow()
      return
    }
    dialog.showMessageBox({
      type: 'warning',
      title: 'DAIT recovery',
      message: 'DAIT could not reopen automatically.',
      detail: 'Choose Reopen to try once more, or close the application.',
      buttons: ['Reopen DAIT', 'Close DAIT'],
      defaultId: 0,
      cancelId: 1,
    }).then(({ response }) => {
      if (response === 0 && !shuttingDown) {
        rendererCrashRecoveries = 0
        recreateWindow()
      } else {
        app.quit()
      }
    })
  })
  window.webContents.on('did-finish-load', () => {
    clearTimeout(rendererCrashResetTimer)
    rendererCrashResetTimer = setTimeout(() => { rendererCrashRecoveries = 0 }, 60000)
  })
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
  })
  loadPromise.catch((error) => {
    console.error('DAIT renderer failed to load:', error)
    if (shuttingDown || mainWindow !== window) return
    dialog.showErrorBox('DAIT could not open', error.message)
    app.quit()
  })
  return window
}

function recreateWindow() {
  const previousWindow = mainWindow
  const replacement = createWindow(backendPort)
  if (previousWindow && previousWindow !== replacement && !previousWindow.isDestroyed()) {
    previousWindow.close()
  }
}

function stopBackend() {
  const processToStop = backendProcess
  if (!processToStop || processToStop.exitCode !== null || processToStop.signalCode !== null) {
    if (backendProcess === processToStop) backendProcess = null
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    let finished = false
    const finish = (error) => {
      if (finished) return
      finished = true
      clearTimeout(timeout)
      processToStop.removeListener('exit', onExit)
      if (!error && backendProcess === processToStop) backendProcess = null
      error ? reject(error) : resolve()
    }
    const onExit = () => finish()
    const timeout = setTimeout(() => {
      finish(new Error('The DAIT backend did not stop in time to restart safely.'))
    }, 10000)
    processToStop.once('exit', onExit)
    if (!processToStop.kill()) finish()
  })
}

async function restartBackend() {
  if (shuttingDown) throw new Error('DAIT is shutting down.')
  if (backendRestartPromise) return backendRestartPromise

  backendRestartPromise = (async () => {
    if (process.env.DAIT_DESKTOP_DEV === 'true') {
      recreateWindow()
      return
    }

    await stopBackend()
    if (shuttingDown) throw new Error('DAIT is shutting down.')
    const backendReady = await startBackend(backendPort)
    if (!backendReady) {
      const failureMessage = backendStartupFailureMessage()
      await stopBackend()
      throw new Error(failureMessage)
    }
    if (!shuttingDown) recreateWindow()
  })()

  try {
    await backendRestartPromise
  } finally {
    backendRestartPromise = null
  }
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)
  ipcMain.on('window-minimize', () => mainWindow?.minimize())
  ipcMain.on('window-maximize', () => mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow?.maximize())
  ipcMain.on('window-close', () => mainWindow?.close())
  ipcMain.handle('backend-restart', restartBackend)
  ipcMain.handle('save-recovery-key-file', saveRecoveryKeyFile)
  ipcMain.handle('login-credentials-available', canStoreLoginCredentials)
  ipcMain.handle('login-credentials-get', getSavedLoginCredentials)
  ipcMain.handle('login-credentials-save', saveLoginCredentials)
  ipcMain.handle('login-credentials-clear', clearSavedLoginCredentials)
  backendPort = process.env.DAIT_DESKTOP_DEV === 'true'
    ? 8000
    : await findAvailableBackendPort()
  createWindow(backendPort)
  if (process.env.DAIT_DESKTOP_DEV !== 'true') {
    try {
      const backendReady = await startBackend(backendPort)
      if (shuttingDown) return
      if (!backendReady) throw new Error(backendStartupFailureMessage())
    } catch (error) {
      if (shuttingDown) return
      dialog.showErrorBox('DAIT could not start', error.message)
      app.quit()
      return
    }
  }
})

app.on('before-quit', () => {
  shuttingDown = true
  clearTimeout(rendererCrashResetTimer)
  if (backendProcess && !backendProcess.killed) backendProcess.kill()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
