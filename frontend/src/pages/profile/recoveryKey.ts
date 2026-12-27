const FILE_FORMAT = 'DAIT-RECOVERY-KEY'
const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function createSecurityKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  let binary = ''
  bytes.forEach((value) => { binary += String.fromCharCode(value) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

function documentForKey(securityKey: string) {
  return JSON.stringify({ format: FILE_FORMAT, version: 1, security_key: securityKey }, null, 2)
}

export async function saveSecurityKeyFile(securityKey: string) {
  const contents = documentForKey(securityKey)
  if (window.daitDesktop?.saveRecoveryKeyFile) {
    return window.daitDesktop.saveRecoveryKeyFile(contents)
  }
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'DAIT-Recovery-Key.json'
  link.click()
  URL.revokeObjectURL(url)
  return true
}

export async function readSecurityKeyFile(file: File) {
  if (file.size > 1024) throw new Error('Choose a valid DAIT recovery key file.')
  try {
    const data: unknown = JSON.parse(await file.text())
    if (
      typeof data === 'object' && data !== null
      && 'format' in data && data.format === FILE_FORMAT
      && 'version' in data && data.version === 1
      && 'security_key' in data && typeof data.security_key === 'string'
      && KEY_PATTERN.test(data.security_key)
    ) return data.security_key
  } catch {
    throw new Error('Choose a valid DAIT recovery key file.')
  }
  throw new Error('Choose a valid DAIT recovery key file.')
}
