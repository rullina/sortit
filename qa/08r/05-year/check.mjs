import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { createStore, readBackup } from '../../../web/store.js'
import { locate } from '../../../inventory/index.js'
import { parse } from '../../../capture/index.js'
import { whenSaid } from '../../../capture/notes.js'

assert(global.gc, 'Run with node --expose-gc')
const data = readFileSync(process.argv[2], 'utf8')
const { events } = JSON.parse(data)
assert.equal(events.length, 2666)
const dates = new Set(events.filter(e => e.kind === 'seen').map(e => e.at.slice(0, 10)))
for (let day = 1; day <= 365; day++) assert(dates.has(new Date(Date.UTC(2025, 0, day)).toISOString().slice(0, 10)))
assert.equal(dates.size, 365)
assert.equal(new Set(events.map(e => e.id)).size, events.length)

// Run the trusted local command's pure search statements without its Preact shell.
const source = readFileSync(new URL('../../../web/command.js', import.meta.url), 'utf8').split(/\r?\n/)
const statements = ['norm', 'items', 'said', 'q', 'listing'].map(id => {
  const line = source.filter(s => s.trim().startsWith('const ' + id + ' = '))
  assert.equal(line.length, 1, 'Review search extraction for ' + id)
  return line[0]
})
const command = Function('parse', 'whenSaid', 'inv', 'text', [...statements, 'return listing'].join('\n'))
const find = (inv, text) => command(parse, whenSaid, inv, text)?.items.map(i => i.id) ?? []
const now = () => '2026-01-01T00:00:00.000Z'
const memory = text => ({ read: () => text, write: value => { text = value } })
const load = storage => createStore(storage, { now })
const disk = memory(null)
const initial = load(disk)
const receipt = initial.send(events)
assert(receipt.ok && receipt.saved && receipt.ids.length === events.length)
assert.deepEqual(initial.log, events)
const test = load(disk)
assert.deepEqual(test.log, events)
const inv = test.view.inv
assert.equal(inv.items.size, 600)
assert.equal(inv.sightings.size, 600)
const expected = new Map(events.filter(e => e.kind === 'seen').map(e => [e.item, e.place]))
for (const [item, place] of expected) assert.equal(locate(inv, item).place, place)
assert.equal(locate(inv, 'q600').before.place, 's03')
assert.equal(locate(inv, 'q600').exact, false)
assert.deepEqual(find(inv, 'NEEDLE600'), ['q600'])
assert.deepEqual(find(inv, 'Adapter 600'), ['q600'])
assert.deepEqual(find(inv, 'noSuchThing'), [])
assert.equal(find(inv, 'Adapter').length, 7)
const initialCounts = Object.fromEntries(['Adapter', 'Adapter 600', 'Adapter 9999', 'noSuchThing'].map(q => [q, find(inv, q).length]))
const edit = { kind: 'item.edit', item: 'q600', label: 'Lens 600', id: 'edit' }
const added = test.send(edit)
assert(added.ok && added.saved)
const duplicate = test.send(edit)
assert.equal(duplicate.receipts[0].status, 'duplicate')
assert.equal(test.log.length, events.length + 1)
const copy = load(disk)
assert.deepEqual(copy.log, [...events, { ...edit, received: now() }])
assert.deepEqual(find(copy.view.inv, 'Lens 600'), ['q600'])
const formerName = find(copy.view.inv, 'Adapter 600')
assert(!formerName.includes('q600'))
const fallbackCounts = Object.fromEntries(['Adapter', 'Adapter 600', 'Adapter 9999', 'Lens 600', 'noSuchThing'].map(q => [q, find(copy.view.inv, q).length]))
const backup = copy.export()
const restored = readBackup(backup)
assert.deepEqual(restored.bad, [])
assert.deepEqual(restored.events, copy.log)
const destination = memory(null)
load(destination).replace(restored.events)
assert.deepEqual(load(destination).view.inv, copy.view.inv)
assert.deepEqual(load(destination).log, copy.log)
assert.equal(test.undo().ids[0], 'edit')
assert.deepEqual(load(disk).view.inv, { ...inv, voided: new Set(['edit']) })

const ms = {}, snapshots = []
function measure(name, fn, record) {
  const before = performance.now()
  const result = fn()
  if (record) (ms[name] ??= []).push(+(performance.now() - before).toFixed(3))
  return result
}
function sample(cycles) {
  global.gc()
  const { rss, heapUsed, heapTotal } = process.memoryUsage()
  snapshots.push({ cycles, rss, heapUsed, heapTotal })
}
function cycle(i) {
  const record = i >= 0
  const store = measure('load', () => load(memory(data)), record)
  const view = measure('allProjections', () => store.view, record)
  assert.equal(view.inv.items.size, 600)
  assert.deepEqual(measure('commandAlias', () => find(view.inv, 'needle600'), record), ['q600'])
  const label = measure('editAndReadView', () => {
    const r = store.send(edit)
    assert(r.ok && r.saved)
    return store.view.inv.items.get('q600').label
  }, record)
  assert.equal(label, edit.label)
}
for (let i = -3; i < 0; i++) cycle(i)
sample(0)
for (let i = 0; i < 20; i++) {
  cycle(i)
  if ((i + 1) % 5 === 0) sample(i + 1)
}
const summaryMs = {}
for (const [key, raw] of Object.entries(ms)) {
  const sorted = [...raw].sort((a, b) => a - b)
  summaryMs[key] = { median: +((sorted[9] + sorted[10]) / 2).toFixed(3), p95: sorted[18], max: sorted[19] }
}
console.log(JSON.stringify({ utc: new Date(), node: process.version, platform: process.platform,
  items: inv.items.size, dates: dates.size, events: events.length, backupEvents: restored.events.length,
  checks: 'pass', initialCounts, fallbackCounts, summaryMs, postGcBytes: snapshots, ms }, null, 2))
