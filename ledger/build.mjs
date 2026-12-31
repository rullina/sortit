import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve, join } from 'node:path'
const out = resolve(process.argv[2] || '.')
if (existsSync(out)) throw Error('Use a new output folder')
const root = resolve(import.meta.dirname, '..')
mkdirSync(out,{recursive:true})
execFileSync(process.execPath,[join(root,'web/pack.mjs'),join(out,'site')])
for (const file of ['inventory/index.js','inventory/package.json','web/valuation.js','web/package.json',
  'ledger/start.cmd','ledger/server.mjs','ledger/core.mjs','ledger/store.mjs','ledger/conditions.mjs']) cpSync(join(root,file),join(out,file))
