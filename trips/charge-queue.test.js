import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createStore } from '../web/store.js'
import { seedEvents } from '../web/seed.js'
import demo from '../web/demo.js'
import { chargePlan } from './prepare.js'
import { clock } from '../web/format.js'

// Use the site's import map and real Schedule callbacks, with a supplied context instead of a DOM.
const page = new URL('../web/index.html', import.meta.url)
const { imports } = JSON.parse(readFileSync(page, 'utf8').match(/<script type="importmap">(.*)<\/script>/)[1])
const hooks = registerHooks({
  resolve(id, ctx, next) {
    return imports[id] ? { shortCircuit: true, url: new URL(imports[id], page).href } : next(id, ctx)
  },
  load(url, ctx, next) {
    const m = next(url, ctx)
    return url.endsWith('/web/ui.js') ? { ...m, source: String(m.source).replace('() => useContext(App)', '() => globalThis.queueApp') } : m
  }
})
const { NextStep } = await import('../web/views/prepare.js')
hooks.deregister()
const walk = v => Array.isArray(v) ? v.flatMap(walk) : v?.props ? [v, ...walk(v.props.children)] : [v]
const words = v => walk(v).filter(x => typeof x === 'string').join(' ')
const now = Date.parse('2026-01-01T10:00:00Z'), H = 36e5

function setup(channels = 1, rest = 8) {
  let time = now
  const storage = { read() { return this.data }, write(s) { this.data = s } }
  const open = () => createStore(storage, { now: () => new Date(time).toISOString() })
  const store = open(), need = ['lamp', 'bank']
  store.replace([
    ...need.map(item => ({ kind: 'item.add', item, label: item, power: { hours: 4 } })),
    { kind: 'trip.plan', trip: 't', title: 'T', need, leaveAt: new Date(now + rest * H).toISOString() },
    { kind: 'charger.set', charger: 'dock', label: 'Dock', channels }
  ].map((e, i) => ({ id: 'e' + i, at: new Date(now - H + i).toISOString(), ...e })))
  function show(s = store) {
    let modal
    globalThis.queueApp = { ...s.view, store: s, now: time, send: list => assert.ok(s.send(list).ok), setDialog: v => { modal = v } }
    const row = walk(NextStep({ trip: s.view.trips.values().next().value })).find(v => v?.type === 'button')
    row.props.onClick()
    const v = modal.body(() => {}), schedule = v.type(v.props)
    delete globalThis.queueApp
    const start = walk(schedule).filter(v => v?.props?.icon === 'bolt' && !v.props.disabled).map(v => v.props.onClick)
    return { start, preview: words(row), text: words(schedule) }
  }
  return { store, open, show, advance: hours => { time += hours * H } }
}

test('one channel schedules two separate starts and one tap records only the selected device', () => {
  const { store, show } = setup()
  const plan = chargePlan([...store.view.inv.items.values()], store.view.gear, 8)
  assert.deepEqual(plan.jobs.map(j => [j.id, j.channel, j.start, j.end]), [['lamp', 1, 0, 4], ['bank', 1, 4, 8]])
  const n = store.log.length, panel = show()
  assert.equal(store.log.length, n)
  assert.equal(panel.start.length, 1)
  panel.start[0]()
  assert.deepEqual(store.log.slice(n).map(e => [e.kind, e.item]), [['charge.start', 'lamp']])
  assert.match(panel.preview, /lamp/)
  assert.doesNotMatch(panel.preview, /bank/)
  assert.match(panel.text, /bank/)
  assert.ok(panel.text.includes(clock(now + 4 * H)))
  assert.doesNotMatch(panel.text, /%/)
})

test('two channels allow two independent actions without stale double submits', () => {
  const { store, show } = setup(2)
  const panel = show(), n = store.log.length
  assert.equal(panel.start.length, 2)
  panel.start[1]()
  panel.start[1]()
  assert.deepEqual(store.log.slice(n).map(e => e.item), ['bank'])
  const next = show()
  assert.equal(next.start.length, 1)
  next.start[0]()
  assert.deepEqual(store.log.slice(n).map(e => e.item), ['bank', 'lamp'])
  assert.equal(show().start.length, 0)
  assert.equal(store.view.gear.readings.size, 0)
})

test('a changed channel count in another copy invalidates the old start action', () => {
  const { store, open, show } = setup()
  const panel = show()
  assert.ok(open().send({ kind: 'charger.set', charger: 'dock', channels: 0 }).ok)
  panel.start[0]()
  assert.equal(store.view.gear.charging.size, 0)
  assert.equal(show().start.length, 0)
})

test('a full reading does not unplug a device, stopping frees the slot, undo restores occupancy', () => {
  const { store, open, show } = setup()
  show().start[0]()
  assert.equal(show(open()).start.length, 0)
  assert.ok(store.send({ kind: 'charge.reading', item: 'lamp', level: 1 }).ok)
  assert.equal(show().start.length, 0)
  assert.ok(store.send({ kind: 'charge.stop', item: 'lamp' }).ok)
  assert.equal(show().start.length, 1)
  store.undo()
  assert.equal(show().start.length, 0)
})

test('eight hours, one slot: handoff needs an explicit start at hour four', () => {
  const { store, open, show, advance } = setup()
  show().start[0]()
  advance(4)
  assert.equal(show(open()).start.length, 0)
  assert.equal(open().view.gear.readings.size, 0)
  assert.ok(store.send([{ kind: 'charge.reading', item: 'lamp', level: 1 }, { kind: 'charge.stop', item: 'lamp' }]).ok)
  const panel = show(open())
  assert.equal(panel.start.length, 1)
  assert.equal(open().view.gear.charging.size, 0)
  panel.start[0]()
  advance(4)
  const after = open()
  assert.deepEqual(after.log.filter(e => e.kind === 'charge.start').map(e => [e.item, Date.parse(e.received)]), [['lamp', now], ['bank', now + 4 * H]])
  assert.deepEqual([...after.view.gear.readings.keys()], ['lamp'])
  assert.deepEqual([...after.view.gear.charging.keys()], ['bank'])
})

test('a late unknown stays unknown and a measured job keeps its own forecast', () => {
  const { store, show } = setup(1, 5)
  assert.ok(store.send({ kind: 'charge.reading', item: 'bank', level: 0.25 }).ok)
  const panel = show()
  assert.deepEqual(panel.text.match(/\d+%/g), ['50%'])
  assert.equal(panel.start.length, 1)
  panel.start[0]()
  assert.equal(show().start.length, 0)
})

test('explicit station limits exclude a mismatch without blocking distinct compatible sockets', () => {
  const { store, show } = setup()
  const { chargers } = store.view.gear
  chargers[0].fits = ['lamp']
  assert.equal(show().start.length, 1)
  chargers.push({ id: 'other', channels: 1, fits: ['lamp', 'bank'] })
  assert.equal(show().start.length, 2)
})

test('the demo has three sockets, two in use, and a single free start', () => {
  const { store, show } = setup()
  store.replace(seedEvents(demo, now))
  const panel = show()
  assert.equal(panel.start.length, 1)
  panel.start[0]()
  assert.equal(store.view.gear.charging.size, 3)
  assert.equal(show().start.length, 0)
})
