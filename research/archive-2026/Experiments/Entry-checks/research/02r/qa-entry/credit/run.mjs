import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

process.env.TZ = 'UTC'
const root = process.env.SORTIT_QA_SRC
assert(root && isAbsolute(root))
const read = (...parts) => readFileSync(join(root, ...parts), 'utf8')
const manifest = JSON.parse(read('pins.json'))
const command = JSON.parse(read('..', 'command.json'))
assert.equal(command.panel, 'command')
const base = 'b02ad84', core = 'c9f95a3', combined = '4a9a1fc+f621495'
const pins = { ...command.pins, [core]: manifest[core] }
for (const [id, pin] of Object.entries(pins)) {
  assert(pin.startsWith(id) && pin.length === 40)
  assert.equal(pin, manifest[id])
}
for (const file of ['web/command.js', 'capture/index.js', 'web/store.js'])
  assert.equal(read(base, file), read(core, file), file)
const demo = JSON.parse(read(base, 'contracts/v1/room-trip.json'))
assert(demo.synthetic)
const need = demo.trip.required
assert.deepEqual(need, ['stand', 'head'])

async function source(pin) {
  const load = file => import(pathToFileURL(join(root, pin, file)))
  const inventory = await load('inventory/index.js')
  const trips = await load('trips/index.js')
  const { createStore } = await load('web/store.js')
  const { things } = await load('web/format.js')
  const producer = pin === core ? await load('web/trip-report.js') : {}
  const app = read(pin, 'web/app.js')
  const start = app.indexOf('  const path = '), end = app.indexOf('  const undo = ', start)
  assert(start >= 0 && end > start)
  const code = app.slice(start, end)
  for (const token of ['const send = ', 'const report = ', 'store.send(']) assert(code.includes(token))
  assert.equal(code.includes('tripReports('), pin === core)
  // Keep the producer, path formatting and send logic intact. Supply only their lexical dependencies.
  function connect(store, view) {
    const scope = {
      ...inventory, ...trips, ...producer, things, store, inv: view.inv, trips: view.trips,
      trip: view.trips.get('A'), say() {}, tab: 'home', setSel() {}, REASONS: {}
    }
    return Function(...Object.keys(scope), '"use strict";\n' + code + '\nreturn report')(...Object.values(scope))
  }
  return { createStore, inventory, trips, connect }
}

function replay({ createStore, inventory, trips, connect }, leg, shared, entry) {
  let bytes, tick = Date.UTC(2026, 11, 27, 11)
  const storage = { read: () => bytes, write: value => { bytes = value } }
  const store = createStore(storage, { now: () => new Date(tick += 1000).toISOString() })
  function prepare(events) {
    const r = store.send(events)
    assert(r.ok && r.saved, JSON.stringify(r))
  }
  const packed = (item, leg) => ({ kind: 'packed', item, place: 'bag', trip: 'A', leg })
  prepare([
    ...demo.places.map(({ id, ...p }) => ({ kind: 'place.add', place: id, ...p })),
    ...demo.items.map(({ id, ...i }) => ({ kind: 'item.add', item: id, ...i })),
    { kind: 'seen', item: 'head', place: 's03' },
    { kind: 'trip.plan', trip: 'A', bag: 'bag', need }
  ])
  if (leg === 'back') {
    prepare(need.map(item => packed(item, 'out')))
    const departure = trips.depart(store.view.inv, store.view.trips.get('A'), 'out')
    assert.deepEqual(departure.took, need)
    prepare(departure)
    prepare({ kind: 'seen', item: 'head', place: 's03' })
  }
  if (shared) prepare({ kind: 'trip.plan', trip: 'B', bag: 'bag', need: ['head'] })
  prepare(packed('stand', leg))
  function projection({ inv, trips: plans }) {
    return Object.fromEntries([...plans].map(([id, trip]) => {
      const { leg, packed, ready, missing } = trips.check(inv, trip)
      return [id, { leg, packed, missing: missing.map(m => m.item), ready }]
    }))
  }
  const before = projection(store.view)
  assert.deepEqual(before.A, { leg, packed: ['stand'], missing: ['head'], ready: false })
  if (shared) assert.deepEqual(before.B, { leg: 'out', packed: [], missing: ['head'], ready: false })
  const offset = store.log.length
  let receipt, submitted, ok = null
  const sink = {
    get log() { return store.log },
    send(events, note) {
      assert(!receipt)
      submitted = structuredClone(events)
      return receipt = store.send(events, note)
    }
  }
  const { proposal, enter } = entry
  if (enter.callback) {
    assert.equal(enter.callback, 'report')
    assert(enter.events.length)
    ok = connect(sink, store.view)(structuredClone(enter.events))
    assert.equal(ok, receipt.ok)
  } else assert.deepEqual(enter.events, [])
  const reopened = createStore(storage)
  assert.deepEqual(reopened.log, store.log)
  const delta = reopened.log.slice(offset).map(({ id, received, ...event }) => {
    assert(id && received)
    return event
  })
  assert.deepEqual(delta, receipt?.ok ? submitted : [])
  const after = projection(reopened.view)
  const head = inventory.locate(reopened.view.inv, 'head').place
  const added = delta.filter(e => e.kind === 'item.add').map(e => {
    const plan = reopened.view.trips.get('A')
    return {
      item: e.item, label: e.label, count: reopened.view.inv.items.get(e.item).count ?? null,
      quantityInPlan: plan.qty[e.item] ?? null, acquisition: plan.gained.get(e.item)?.how ?? null
    }
  })
  const outcome = { events: delta.map(e => e.kind), head, ...after }
  return {
    proposal, enter, before, submitted: submitted ?? [],
    receipt: receipt ? { ok, saved: receipt.saved, statuses: receipt.receipts.map(r => r.status), reason: receipt.reason ?? null } : null,
    reopened: { ...outcome, added }
  }
}

const engines = { [base]: await source(base), [core]: await source(core) }
const compositions = [[base, base], [base, core], [combined, core]]
const cases = []
for (const leg of ['out', 'back']) {
  for (const [input, shared] of [['plain-bag', false], ['uncertain-bag', false], ['plain-bag', true],
    ['uncertain-bag', true], ['denial', false], ['miss-move', false], ['miss-quantity', false]]) {
    const row = command.cases.find(r => r.id === input)
    assert(row)
    const plain = input === 'plain-bag', credit = plain && !shared
    const expected = {
      events: plain ? [credit ? 'packed' : 'seen'] : [], head: plain ? 'bag' : 's03',
      A: { leg, packed: credit ? need : ['stand'], missing: credit ? [] : ['head'], ready: credit },
      ...(shared ? { B: { leg: 'out', packed: [], missing: ['head'], ready: false } } : {}),
      added: []
    }
    const observations = {}, verdict = {}
    for (const [commandPin, reportPin] of compositions) {
      const key = commandPin + '>' + reportPin
      const result = replay(engines[reportPin], leg, shared, row.observations[commandPin])
      observations[key] = result
      verdict[key] = isDeepStrictEqual(result.reopened, expected) ? 'match' : 'miss'
    }
    cases.push({ id: [input, leg, shared ? 'shared' : 'single'].join('-'), text: row.text, expected, observations, verdict })
  }
}
const limits = [
  'command>report denotes recorded Enter events replayed into a separate app scope. + denotes a command/parser overlay. No assembled UI.',
  'PR7 and core share command, parser and store source. Inventory differs. Replay uses the target inventory and trip modules.',
  'Synthetic v1 subset, selected A, optional B outbound, explicit stand check. Missing count is null. No physical evidence.',
  'Generated event IDs and received timestamps omitted. JSON uses memory only. No browser, durable disk or sync claim.'
]
console.log(JSON.stringify({ panel: 'credit', pins, cases, limits }))
