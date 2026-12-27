/**
 * Node 24+, run from the repository root with a trusted local Git revision.
 * Reports observations, not a published contract for unknown versions.
 */
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual as same } from 'node:util'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
const revision = git('rev-parse', '--verify', '--end-of-options', (process.argv[2] || 'HEAD') + '^{commit}').trim()
const root = pathToFileURL(resolve('.') + sep).href
// Resolve even added modules from that commit. Never mix code from different revisions.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith(root))
      return { shortCircuit: true, url: new URL(specifier, context.parentURL).href }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (!url.startsWith(root)) return next(url, context)
    const source = git('show', revision + ':' + decodeURIComponent(url.slice(root.length)))
    return { shortCircuit: true, format: 'module', source }
  }
})
const { createStore, readBackup } = await import(root + 'web/store.js')
const { locate } = await import(root + 'inventory/index.js')
const now = () => '2026-01-02T12:00:00.000Z'
const events = [
  { id: 'a', kind: 'place.add', place: 'cab', label: 'Cabinet' },
  { id: 'b', kind: 'place.add', place: 's03', parent: 'cab', label: 'Shelf' },
  { id: 'c', kind: 'item.add', item: 'head', label: 'Head', home: 's03', critical: true },
  { id: 'd', kind: 'seen', item: 'head', place: 's03', received: '2026-01-01T12:00:00.000Z' }
]
const edit = { id: 'e', kind: 'seen', item: 'head', place: 'cab', received: now() }
const v1 = { format: 'sortit-log', version: 1, events }
const cases = {
  array: events,
  untagged: { events },
  legacyV1: v1,
  current: { ...v1, gen: 'original' },
  future: { ...v1, version: 2, extension: { records: ['extra'] } },
  foreign: { ...v1, format: 'other-log' },
  zero: { ...v1, version: 0 },
  stringVersion: { ...v1, version: '1' }
}
function run(route, input) {
  if (route === 'file' && input.gen) input = { ...v1, exported: now() }
  const raw = JSON.stringify(input)
  let data = route === 'stored' ? raw : null
  const storage = { read: () => data, write: text => { data = text } }
  const open = () => createStore(storage, { now })
  const store = open()
  const row = { initialTrouble: store.trouble }
  if (route === 'file') {
    const parsed = readBackup(raw)
    if (parsed.error) return { ...row, rejected: true, unchanged: data === null }
    row.bad = parsed.bad.length
    // No prior home on this route. No provider calls.
    if (store.replaceSafely) {
      const aside = { read: () => null, keep: () => true, put() {} }
      if (!store.replaceSafely(parsed.events, aside)) return { ...row, replaceFailed: true }
    } else store.replace(parsed.events)
  }
  row.loaded = same(store.log, events)
  // A valid independent write tests overwrite protection even when imports fail to replay.
  if (!row.loaded) {
    const receipt = store.send({ id: 'new', kind: 'item.add', item: 'new', label: 'Clip' })
    return { ...row, ok: receipt.ok, saved: receipt.saved, unchanged: data === raw,
      trouble: store.trouble, reloadIds: open().log.map(e => e.id) }
  }
  const receipt = store.send(edit)
  const exported = JSON.parse(store.export())
  const reread = readBackup(JSON.stringify(exported))
  const reloaded = open()
  const where = locate(reloaded.view.inv, 'head')
  const expected = [...events, edit]
  const disk = JSON.parse(data)
  return {
    ...row, ok: receipt.ok, saved: receipt.saved, unchanged: raw === data,
    diskVersion: disk.version, diskFormat: disk.format, exportVersion: exported.version,
    ...(input.extension ? { diskExtension: same(disk.extension, input.extension),
      exportExtension: same(exported.extension, input.extension) } : {}),
    diskEvents: same(disk.events, expected), exportEvents: same(exported.events, expected),
    backupReplay: same(reread.events, expected), reloadEvents: same(reloaded.log, expected),
    location: where?.place, previous: where?.before?.place, exact: where?.exact,
    generation: Boolean(disk.gen) && disk.gen === reloaded.gen &&
      (route === 'file' || !input.gen || input.gen === disk.gen)
  }
}
const rows = []
for (const route of ['file', 'stored']) for (const [name, input] of Object.entries(cases)) {
  try { rows.push({ route, name, ...run(route, input) }) }
  catch (error) { rows.push({ route, name, exception: error.message }) }
}
console.log(JSON.stringify({ revision, node: process.version, cases, edit, rows }, null, 2))
if (rows.some(r => r.exception || r.replaceFailed)) process.exitCode = 1
