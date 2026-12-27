const fs = require('node:fs')
const path = require('node:path')

for (const directory of ['backend-dist', 'backend-build']) {
  fs.rmSync(path.join(__dirname, '..', directory), { recursive: true, force: true })
}
