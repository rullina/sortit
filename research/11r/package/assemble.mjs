import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check, checksums, digest, files, manifest, source } from './verify.mjs'

const [hq, flag] = process.argv.slice(2)
assert(hq && (!flag || flag === '--proof'), 'node assemble.mjs <HQ directory> [--proof]')
const here = fileURLToPath(new URL('./', import.meta.url))
const root = resolve(here, '../../../../..')
const evidence = join(root, 'evidence/11R')
const out = join(evidence, 'Apartment')
const runtime = join(evidence, 'runtime')
const entries = new Map()
const refs = {
  source, export: '7d5080418fda590e44b7f9c788347bc04c59d7f3', runtime: '89ee37c58514ecd7bee24fe954a5da3a60467728',
  code: {}, references: {}
}
function add(key, path) {
  assert(lstatSync(path).isFile() && !entries.has(key), key)
  const b = readFileSync(path)
  if (!key.endsWith('.png')) assert(!/(?:[A-Za-z]:[\\/](?:Users|Sortit-Astra)|\/(?:home|Users)\/[^/]+\/)/i.test(b.toString()), key)
  entries.set(key, b)
  return b
}
for (const [name, folder, names] of [
  ['view-pair', 'view', ['index.html', 'view.css', 'state.js', 'view.js']],
  ['engine-three', 'three', ['three.js']],
  ['engine-babylon', 'babylon', ['babylon.js']],
  ['pack-portable', 'package', ['README.md', 'verify.mjs']]
]) {
  const cwd = join(root, 'trees', '11r-' + name)
  const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim()
  const branch = 'astra/11r/' + name
  const commit = git('rev-parse', 'HEAD')
  assert.equal(git('branch', '--show-current'), branch)
  git('merge-base', '--is-ancestor', source, commit)
  const dir = 'research/11r/' + folder
  assert.equal(git('status', '--porcelain', '--', dir), '', 'Commit changes before packaging ' + name)
  for (const key of names) add(key, join(cwd, dir, key))
  refs.code[branch] = { commit, dir, files: names }
}
for (const [dir, sha] of [
  ['fixture', '1b4fea06b443f3214b43f4b60db6596a9d27325c182e602fc14db780c322b3b7'],
  ['vendor', '238721561a37dc879387d6ca4f37602aa5b92197f0e0ba1592d7c1becba4b5bf']
]) {
  const key = dir + '/manifest.json'
  const b = add(key, join(runtime, key))
  assert.equal(digest(b), sha, key)
  const m = JSON.parse(b)
  const names = [...Object.keys(m.outputs || m.outputSha256), 'manifest.json'].sort()
  assert.deepEqual(files(join(runtime, dir)), names)
  for (const file of names) if (file !== 'manifest.json') add(dir + '/' + file, join(runtime, dir, file))
}
for (const [key, path, sha256] of [
  ['reference.png', 'run1/lantern-one-room-light-test.png', '39511b9655b0a0dc71d634a0c2db325d2446c9660c133d6465db1b5e6533aa9d'],
  ['reference-exact.png', 'run2/lantern-exact.png', '4a117ada7b716c5d6449e520e878766273599174cf8160369de5a8684473f250'],
  ['reference-coarse.png', 'run2/lantern-coarse.png', '733d36bf21a4cb55c7e593c3c8cece9545d2af84d6e7de5ffaa34de8716fadfe']
]) {
  const b = add(key, join(hq, 'workers/04', path))
  assert.equal(digest(b), sha256, key)
  const commit = path.startsWith('run1') ? 'fe28fcb55b826139b05007719a4065a7d3c679b0' : source
  refs.references[key] = { commit, path, sha256, width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
}
if (flag) {
  const dir = join(evidence, 'approved')
  const names = files(dir)
  assert(names.includes('README.md'), 'Include an evidence index and limits')
  for (const key of names) {
    assert(/^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|md|json)$/.test(key), key)
    add('evidence/' + key, join(dir, key))
  }
}
entries.set('provenance.json', Buffer.from(JSON.stringify(refs, null, 2) + '\n'))
check(entries)
entries.set(manifest, Buffer.from(checksums(entries)))
if (existsSync(out)) {
  assert(lstatSync(out).isDirectory())
  for (const key of files(out)) assert(entries.has(key), 'Preserve extra file before refresh: ' + key)
  const previous = new Map(files(out).filter(k => k !== manifest).map(k => [k, readFileSync(join(out, k))]))
  assert(readFileSync(join(out, manifest), 'utf8') === checksums(previous), 'Preserve modified files before refresh')
}
for (const [key, bytes] of entries) {
  const path = join(out, key)
  mkdirSync(dirname(path), {recursive: true})
  if (!existsSync(path) || !readFileSync(path).equals(bytes)) writeFileSync(path, bytes)
}
execFileSync(process.execPath, [join(out, 'verify.mjs')], {stdio: 'inherit'})
