import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {dirname, extname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const script = fileURLToPath(import.meta.url)
const here = dirname(script)
export const hash = b => createHash('sha256').update(b).digest('hex')
export const engines = ['three', 'babylon', 'playcanvas', 'current']
export const babylon = 'vendor/babylon/babylon.js'
const guard = Buffer.from('// Sortit 11G modified module scope to disable storage probe\nconst localStorage=undefined;\n')
export const locked = {
  'manifest.json': '9dec8a3a643176ebde3676a0c7d6e4687420b0c3e17734707fa3693d68b6955f',
  'trip.json': '5a5ccbb83eeb3f6c5f635430fe2aed337194c1438a518e77dfe7cb011f28c593',
  'OFL.txt': '4b8929f05a122b7abb9059501dc7dc4df86f8c97d5a1769d60d82cf2d2795dde',
  'manrope.woff2': '8f0d4877beac82c6ff9ebc3ea7192e5e711aec7dd6dce36fb82f1461544c4a46',
  [babylon]: '0d0b7e4177388b0100bafb9d08ed0a8f5382c1ee64f1e403689f52f3a4637470'
}
export function roster(manifest) {
  assert.equal(hash(manifest), locked['manifest.json'], 'Unexpected vendor pins')
  const vendors = new Map(JSON.parse(manifest).map(row => ['vendor/' + row.file, row]))
  const paths = ['index.html', 'studio.mjs', 'model.mjs', 'fixture.mjs', 'studio.css',
    'manifest.json', 'trip.json', 'manrope.woff2', 'OFL.txt',
    ...engines.map(id => id + '/adapter.mjs'), ...vendors.keys()]
  return {paths, vendors}
}
export function audit(name, data, vendor) {
  const sha256 = hash(data)
  if (locked[name]) assert.equal(sha256, locked[name], 'Pin mismatch ' + name)
  if (vendor) {
    const original = name === babylon ? data.subarray(guard.length) : data
    if (name === babylon) assert(data.subarray(0, guard.length).equals(guard), 'Missing Babylon guard')
    assert.equal(original.length, vendor.bytes, name)
    assert.equal(hash(original), Buffer.from(vendor.sha256, 'base64').toString('hex'), name)
  }
  return {bytes: data.length, sha256}
}
const types = {'.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html',
  '.css':'text/css', '.json':'application/json', '.woff2':'font/woff2'}
export function headers(name, bytes) {
  const mime = types[extname(name)] || 'text/plain'
  return {
    'Content-Type': mime + (name.endsWith('.woff2') ? '' : '; charset=utf-8'),
    'Content-Length': String(bytes), 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    'Referrer-Policy':'no-referrer'
  }
}
export function verify(base = here) {
  const read = name => readFileSync(join(base, 'site', name))
  const proof = JSON.parse(readFileSync(join(base, 'sources.json')))
  const {paths, vendors} = roster(read('manifest.json'))
  assert.deepEqual(Object.keys(proof.served).sort(), [...paths].sort())
  const files = new Map()
  for (const name of paths) {
    const data = read(name)
    assert.deepEqual(audit(name, data, vendors.get(name)), proof.served[name], name)
    files.set('/' + name, data)
  }
  return files
}
export async function serveOffline(base = here) {
  const files = verify(base)
  const server = createServer((req, res) => {
    const fail = status => { res.writeHead(status); res.end() }
    if (req.headers.host !== '127.0.0.1:' + server.address().port) return fail(403)
    if (!['GET', 'HEAD'].includes(req.method)) return fail(405)
    const key = req.url.split('?')[0]
    const path = key === '/' ? '/index.html' : key
    const data = files.get(path)
    if (!data) return fail(404)
    res.writeHead(200, headers(path, data.length))
    res.end(req.method === 'HEAD' ? undefined : data)
  })
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
  return {server, url:'http://127.0.0.1:' + server.address().port + '/'}
}
if (process.argv[1] && resolve(process.argv[1]) === script) {
  if (process.argv.length === 3 && process.argv[2] === '--verify') {
    console.log('Verified ' + verify().size + ' offline files.')
  } else if (process.argv.length === 2) {
    const {url} = await serveOffline()
    console.log('Evening studio | Open ' + url + ' in a fresh desktop browser session. Press Ctrl+C to stop.')
  } else throw Error('Usage: node start.mjs [--verify]')
}
