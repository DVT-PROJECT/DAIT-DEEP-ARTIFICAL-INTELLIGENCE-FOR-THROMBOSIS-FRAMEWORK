const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { spawnSync } = require('node:child_process')

const projectDir = path.resolve(__dirname, '..', '..')
const electronDir = path.resolve(__dirname, '..')
const stagingDir = path.join(electronDir, 'build', 'output')
const outputDir = path.join(electronDir, 'build')
const installerName = 'DAIT-Setup.exe'
const portableName = 'DAIT-Portable.exe'
const { version } = require(path.join(electronDir, 'package.json'))
const installerPath = path.join(stagingDir, `DAIT-Setup-${version}.exe`)
const portablePath = path.join(stagingDir, `DAIT-Portable-${version}.exe`)
const installerOutputPath = path.join(outputDir, installerName)
const portableOutputPath = path.join(outputDir, portableName)
const modelSourcePath = path.join(projectDir, 'model', 'thrombus_model.onnx')
const modelOutputDir = path.join(outputDir, 'model')

if (!fs.existsSync(installerPath)) {
  throw new Error(`Expected Windows installer was not generated: ${installerPath}`)
}

if (!fs.existsSync(portablePath)) {
  console.log('Building the portable Windows app executable...')
  const installerBackup = path.join(os.tmpdir(), `dait-windows-installer-${process.pid}.exe`)
  fs.copyFileSync(installerPath, installerBackup)
  let result
  try {
    result = spawnSync(
      process.env.ComSpec || 'cmd.exe',
      ['/d', '/s', '/c', 'node_modules\\.bin\\electron-builder.cmd --win portable'],
      { cwd: electronDir, env: process.env, stdio: 'inherit' },
    )
  } finally {
    fs.mkdirSync(stagingDir, { recursive: true })
    fs.copyFileSync(installerBackup, installerPath)
    fs.rmSync(installerBackup, { force: true })
  }
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`Portable Windows app build failed with exit code ${result.status}.`)
  }
}

if (!fs.existsSync(portablePath)) {
  throw new Error(`Expected portable Windows app was not generated: ${portablePath}`)
}

fs.mkdirSync(outputDir, { recursive: true })
fs.copyFileSync(installerPath, installerOutputPath)
fs.copyFileSync(portablePath, portableOutputPath)
fs.mkdirSync(modelOutputDir, { recursive: true })
fs.copyFileSync(modelSourcePath, path.join(modelOutputDir, 'thrombus_model.onnx'))
fs.rmSync(stagingDir, { recursive: true, force: true })
for (const generatedDir of ['backend-dist', 'backend-build']) {
  fs.rmSync(path.join(electronDir, generatedDir), { recursive: true, force: true })
}
for (const generatedDir of [
  path.join(projectDir, 'frontend', 'dist'),
  path.join(projectDir, 'frontend', 'tsconfig.app.tsbuildinfo'),
  path.join(projectDir, 'frontend', 'tsconfig.node.tsbuildinfo'),
]) {
  fs.rmSync(generatedDir, { recursive: true, force: true })
}
console.log(`Windows installer created: ${installerOutputPath}`)
console.log(`Portable Windows app created: ${portableOutputPath}`)
console.log(`Portable model folder created: ${modelOutputDir}`)
