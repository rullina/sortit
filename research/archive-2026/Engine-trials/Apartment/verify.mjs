import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Script } from 'node:vm'

export const digest = b => createHash('sha256').update(b).digest('hex')
export const source = '2155444f6d7597b64202627a297b8b1f1c65eeb1'
export const manifest = 'SHA256SUMS'
export function files(root, sub = '') {
  return readdirSync(join(root, sub), { withFileTypes: true }).flatMap(entry => {
    const name = sub + entry.name
    assert(entry.isFile() || entry.isDirectory(), 'Unexpected link or special file ' + name)
    return entry.isDirectory() ? files(root, name + '/') : [name]
  }).sort()
}
export function checksums(entries) {
  return [...entries.keys()].sort().map(key => digest(entries.get(key)) + '  ' + key + '\n').join('')
}

export function check(entries) {
  const data = key => {
    assert(entries.has(key), 'Missing ' + key)
    return entries.get(key)
  }
  const read = key => data(key).toString('utf8')
  const html = read('index.html')
  assert(html.includes("connect-src 'none'"))
  assert(!/<(?:base|iframe|object)\b/i.test(html) && !/@import|url\s*\(/i.test(read('view.css')))
  const scripts = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1])
  assert.deepEqual(scripts, ['vendor/three.js', 'vendor/babylon.js', 'fixture/data.js', 'fixture/maps.js',
    'three.js', 'babylon.js', 'state.js', 'view.js'])
  assert.equal((html.match(/<script\b/g) || []).length, scripts.length)
  const urls = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(m => m[1])
  assert.deepEqual(urls.sort(), [...scripts, 'view.css', 'reference.png', 'README.md'].sort())
  for (const key of urls) data(key)
  for (const key of scripts) new Script(read(key), { filename: key }) // Parse without executing.
  for (const key of ['provenance.json', 'reference-exact.png', 'reference-coarse.png', 'verify.mjs']) data(key)
  const refs = JSON.parse(read('provenance.json'))
  assert.equal(refs.source, source)
  for (const [key, record] of Object.entries(refs.references)) assert.equal(digest(data(key)), record.sha256, key)
  const vendor = JSON.parse(read('vendor/manifest.json'))
  assert.equal(vendor.engines.THREE.version, '0.160.1')
  assert.equal(vendor.engines.BABYLON.version, '9.40.0')
  for (const [key, record] of Object.entries(vendor.outputs)) {
    const bytes = data('vendor/' + key)
    assert.equal(bytes.length, record.bytes, key)
    assert.equal(digest(bytes), record.sha256, key)
  }
  const fixture = JSON.parse(read('fixture/manifest.json'))
  assert.equal(fixture.source, source)
  for (const [key, hash] of Object.entries(fixture.outputSha256)) assert.equal(digest(data('fixture/' + key)), hash, key)
  const packed = read('fixture/data.js')
  const raw = JSON.parse(packed.match(/^window\.apartmentScene = JSON\.parse\((.*)\);$/m)[1])
  const binary = Buffer.concat([...packed.matchAll(/^append\("([a-zA-Z0-9+/=]+)"\);$/gm)].map(m => Buffer.from(m[1], 'base64')))
  assert.equal(digest(raw), fixture.inputSha256['scene.json'])
  assert.equal(digest(binary), fixture.inputSha256['scene.bin'])
  const s = JSON.parse(raw)
  assert.equal(s.source, source)
  assert.equal(s.version, 1)
  for (const [key, n] of Object.entries({ rooms: 6, furniture: 44, items: 41, nodes: 567, geometries: 383, maps: 20 }))
    assert.equal(s[key].length, n, key)
  for (const {id} of s.rooms) {
    assert.equal(s.levels.one[id], id === 'studio' ? 1.15 : .16)
    assert.equal(s.levels.zero[id], .16)
  }
  assert.equal(s.items.find(i => i.id === 'head').place, 's03')
  const hidden = Object.keys(s.cameras.coarse.overrides)
  assert.equal(hidden.length, 6)
  assert(hidden.every(i => s.nodes[i].item === 'head' && s.cameras.coarse.overrides[i].visible === false))
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const root = fileURLToPath(new URL('./', import.meta.url))
  const entries = new Map(files(root).map(f => [f, readFileSync(join(root, f))]))
  const sums = entries.get(manifest)
  entries.delete(manifest)
  if (sums?.toString() !== checksums(entries)) {
    const lines = new Set(sums?.toString().trimEnd().split('\n'))
    const current = new Set(checksums(entries).trimEnd().split('\n'))
    const changed = [...new Set([...lines, ...current].filter(line => lines.has(line) !== current.has(line))
      .map(line => line.slice(66)))]
    throw Error('File list or checksum mismatch. Compare ' + manifest + '. Differences: ' + changed.join(', '))
  }
  check(entries)
  const bytes = [...entries.values()].reduce((total,b) => total + b.length, sums.length)
  console.log('PASS', entries.size, 'files plus', manifest, bytes, 'bytes total')
  console.log('SHA-256 of ' + manifest, digest(sums))
  console.log('Static paths, script syntax, runtime hashes, decoded scene, levels and coarse overrides verified. No WebGL check.')
}
