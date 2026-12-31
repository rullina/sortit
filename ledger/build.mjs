import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const out = resolve(process.argv[2] || '.')
const rel = relative(root, out)
if (existsSync(out) || (!isAbsolute(rel) && !rel.startsWith('..' + sep))) {
  throw Error('Use a new output folder outside the checkout')
}
mkdirSync(out, { recursive: true })
execFileSync(process.execPath, [join(root, 'web/pack.mjs'), join(out, 'site')])

const copy = file => cpSync(join(root, file), join(out, file))
for (const file of ['inventory/index.js', 'inventory/package.json', 'web/valuation.js', 'web/package.json',
  'ledger/start.cmd', 'ledger/server.mjs', 'ledger/core.mjs', 'ledger/conditions.mjs']) copy(file)

// The source tree shares UI modules directly. The desktop package serves them under site/.
for (const file of ['ledger/store.mjs', 'ledger/passport.mjs', 'ledger/vision.mjs']) {
  const source = readFileSync(join(root, file), 'utf8')
  writeFileSync(join(out, file), source.replaceAll("from '../web/", "from '../site/web/"))
}

// Only include the in-app scene. Never sweep a directory for profile files or user records.
for (const name of ['layout.json', 'sun.mjs', 'interior.js', 'outside.html', 'yard.json', 'weather.json']) {
  const file = join('profile', name)
  if (existsSync(join(root, file))) copy(file)
}
