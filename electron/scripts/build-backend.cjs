const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const electronDir = path.resolve(__dirname, '..')
const projectDir = path.resolve(electronDir, '..')
const backendDir = path.join(projectDir, 'backend')
const python = process.env.DAIT_PYTHON || (process.platform === 'win32'
  ? path.join(backendDir, '.venv', 'Scripts', 'python.exe')
  : path.join(backendDir, '.venv', 'bin', 'python'))
const specPath = path.join(backendDir, 'DAIT-Backend.spec')

if (!fs.existsSync(python)) {
  console.error(`Backend Python environment not found: ${python}`)
  console.error('Create backend/.venv and install backend/build-requirements.txt before packaging.')
  process.exit(1)
}

const result = spawnSync(
  python,
  [
    '-m', 'PyInstaller', '--noconfirm',
    '--distpath', path.join(electronDir, 'backend-dist'),
    '--workpath', path.join(electronDir, 'backend-build'),
    specPath,
  ],
  { cwd: backendDir, stdio: 'inherit' },
)

if (result.error) {
  console.error(`Could not start PyInstaller: ${result.error.message}`)
  process.exit(1)
}
if (result.status !== 0) process.exit(result.status || 1)

const packagedBackendDir = path.join(electronDir, 'backend-dist', 'DAIT-Backend')
const ffmpegSearchDirectories = [
  path.join(packagedBackendDir, '_internal', 'imageio_ffmpeg', 'binaries'),
  path.join(packagedBackendDir, 'imageio_ffmpeg', 'binaries'),
]
const bundledFfmpeg = ffmpegSearchDirectories
  .flatMap((directory) => fs.existsSync(directory)
    ? fs.readdirSync(directory).map((filename) => path.join(directory, filename))
    : [])
  .find((filePath) => /^ffmpeg.*\.exe$/i.test(path.basename(filePath)) && fs.statSync(filePath).isFile())

if (!bundledFfmpeg) {
  console.error('PyInstaller did not include the bundled FFmpeg executable in the desktop backend.')
  process.exit(1)
}

const ffmpegCheck = spawnSync(bundledFfmpeg, ['-version'], {
  encoding: 'utf8',
  windowsHide: true,
})
if (ffmpegCheck.error || ffmpegCheck.status !== 0) {
  console.error(`The bundled FFmpeg executable could not run: ${ffmpegCheck.error?.message ?? ffmpegCheck.stderr}`)
  process.exit(1)
}

console.log(`Bundled study-video encoder verified: ${ffmpegCheck.stdout.split(/\r?\n/, 1)[0]}`)
