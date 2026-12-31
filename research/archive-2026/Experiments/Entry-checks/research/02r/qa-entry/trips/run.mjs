import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

process.env.TZ = 'UTC'
const root = process.env.SORTIT_QA_SRC
assert(root && isAbsolute(root), 'Set SORTIT_QA_SRC to the pinned source snapshots')
const pins = { pr7: 'b02ad84e156ed08c2378ecfe03654754c925d2fa', candidate: '06529b51a902b21ee9156737707745985664f925' }
const now = Date.UTC(2026, 11, 26, 12)
const at = h => new Date(Date.UTC(2026, 11, 27, h)).toISOString()
const shoot = ['cam', 'head', 'stand'], night = ['socks']
const plan = (need, nights = 0, hour = 9, qty = {}) => ({
  action: 'trip.plan', bag: 'bag', need: [...need].sort(), nights, leaveAt: at(hour), qty
})
const ask = { action: 'no callback' }
const day = 'Завтра в 9 еду на съёмку'
const overnight = day + ' на 2 ночи'
const specs = [
  ['future', day + ', камеру положу в рюкзак', plan(shoot)],
  ['explicit-duration', overnight, plan([...shoot, ...night], 2, 9, { socks: 2 })],
  ['excluded-overnight', day + ' без ночёвки', plan(shoot)],
  ['excluded-shoot', 'Завтра в 9 еду на 2 ночи без съёмки', plan(night, 2, 9, { socks: 2 })],
  ['either-kit', 'Завтра в 9 еду на съёмку или на тренировку', ask],
  ['alias-collision', 'Завтра в 9 еду, беру комплект орбита', ask],
  ['unknown-alias', 'Завтра в 9 еду, беру комплект зефир', ask],
  ['clock', 'Завтра в 2 ночи еду на съёмку', plan(shoot, 0, 2)],
  ['object-count', day + ', беру две ночные камеры', plan(shoot)],
  ['duration-choice', day + ' на 2 ночи или на 4 ночи', ask],
  ['correct-duration', overnight, plan(shoot), { refill: day + ' без ночёвки' }],
  ['omit-head', overnight, plan(['cam', 'stand']), { uncheck: 'head', refill: day + ' без ночёвки' }],
  ['manual-count', overnight, plan([...shoot, ...night], 2, 9, { socks: 4 }), { socks: 4, refill: overnight }],
  ['manual-count-new-duration', overnight, plan([...shoot, ...night], 3, 9, { socks: 4 }), { socks: 4, refill: day + ' на 3 ночи' }],
  ['manual-departure', overnight, plan([...shoot, ...night], 2, 7, { socks: 2 }), { departure: '2026-12-27T07:00', refill: 'Еду на съёмку на 2 ночи' }]
]

// Keep the complete TripForm body and each handler. Capture tagged template values
// instead of rendering. Hooks support only the single mount and synchronous edits used here.
function component(file, imports) {
  const text = readFileSync(file, 'utf8')
  const pos = text.indexOf('function TripForm(')
  assert(pos > 0 && text.trimEnd().endsWith('}'))
  return Function(...Object.keys(imports), '"use strict";return ' + text.slice(pos))(...Object.values(imports))
}
async function source(pin) {
  const dir = join(root, pin.slice(0, 7))
  const load = path => import(pathToFileURL(join(dir, path)))
  const planner = await load('capture/plan.js')
  assert.equal(typeof planner.kitDraft, pin === pins.candidate ? 'function' : 'undefined')
  const trips = await load('trips/index.js')
  const format = await load('web/format.js')
  const { createStore } = await load('web/store.js')
  const { seedEvents } = await load('web/seed.js')
  const { default: demo } = await load('web/demo.js')
  const items = demo.items.filter(i => [...shoot, ...night, 'keys'].includes(i.id))
    .map(({ id, label, category, count, perNight, fits }) => ({ id, label, category, count, perNight, fits }))
  assert.equal(items.length, 5)
  const seed = seedEvents({
    places: [{ id: 'bag', type: 'bag', label: 'Bag' }], items,
    kits: [
      { kit: 'shoot', label: 'Съёмка', words: ['орбита'], items: shoot },
      { kit: 'night', label: 'Ночёвка', items: night },
      { kit: 'sport', label: 'Тренировка', words: ['орбита'], items: ['keys'] }
    ]
  }, now)
  return { planner, trips, format, createStore, seed, file: join(dir, 'web/views/trips.js') }
}
function exercise({ planner, trips, format, createStore, seed, file }, phrase, edits) {
  let bytes, closed = false, opened, cursor, mount, effect, tags, submitted, receipt
  const storage = { read: () => bytes, write: value => { bytes = value } }
  const store = createStore(storage, { now: () => new Date(now).toISOString() })
  store.replace(seed)
  const app = {
    ...store.view, now, setTripId(id) { opened = id },
    send(events, note) {
      assert.equal(submitted, undefined)
      submitted = structuredClone(events)
      receipt = store.send(events, note)
      return receipt.ok
    }
  }
  const states = []
  const Form = component(file, {
    ...planner, ...trips, ...format, Modal: null, Btn: null, newId: () => 'trial', useApp: () => app,
    useState(value) {
      const i = cursor++
      if (mount) states[i] = value
      return [states[i], next => { states[i] = next }]
    },
    useEffect(fn, deps) { assert.deepEqual(deps, []); if (mount) effect = fn },
    html(strings, ...values) {
      const tag = { strings, values }
      tags.push(tag)
      return tag
    }
  })
  function render(first = false) {
    cursor = 0
    mount = first
    tags = []
    Form({ phrase, onClose() { closed = true } })
  }
  function attr(prefix, key, previous) {
    const hits = []
    for (const { strings, values } of tags) {
      if (key && !values.includes(key)) continue
      strings.forEach((s, i) => { if (s.endsWith(prefix) && (!previous || values[i - 1] === previous)) hits.push(values[i]) })
    }
    assert.equal(hits.length, 1, prefix)
    return hits[0]
  }
  const input = value => ({ target: { value } })
  render(true)
  effect()
  render()
  if (edits.uncheck) {
    assert.equal(attr('checked=', edits.uncheck), true)
    attr('onChange=', edits.uncheck)()
    render()
    assert.equal(attr('checked=', edits.uncheck), false)
  }
  if (edits.socks) {
    attr('onInput=', 'Сколько: ' + app.inv.items.get('socks').label)(input(String(edits.socks)))
    render()
    assert.equal(states[0].qty.socks, edits.socks)
  }
  if (edits.departure) {
    attr('onInput=', null, format.localInput(at(9)))(input(edits.departure))
    render()
    assert.equal(states[0].at, edits.departure)
  }
  if (edits.refill) {
    attr('onInput=', phrase)(input(edits.refill))
    render()
    attr('onKeyDown=')({ key: 'Enter', preventDefault() {} })
    render()
  }
  const draft = planner.planTrip(edits.refill ?? phrase, { kits: [...app.kits.values()], now })
  assert.equal(submitted, undefined)
  assert.equal(store.log.length, seed.length)
  const checked = [...app.inv.items.keys()].filter(id => attr('checked=', id)).sort()
  const before = { kits: draft.kits, nights: draft.nights, leaveAt: draft.leaveAt, timing: draft.timing ?? null, checked }
  attr('onSubmit=')({ preventDefault() {} })
  render()
  const reopened = createStore(storage)
  const events = reopened.log.slice(seed.length)
  if (!submitted) {
    assert.equal(events.length, 0)
    assert.equal(closed, false)
    assert.equal(states[4], 'Отметьте хотя бы одну вещь')
    return { proposal: before, callback: null, validation: 'select at least one item', accepted: [], reopened: null, outcome: { action: 'no callback' } }
  }
  assert.equal(submitted.length, 1)
  const [event] = submitted
  assert.equal(event.kind, 'trip.plan')
  assert.deepEqual([...event.need].sort(), checked)
  assert.equal(receipt.ok && receipt.saved && closed, true)
  assert.equal(opened, 'trial')
  assert.deepEqual(receipt.receipts.map(r => r.status), ['accepted'])
  assert.equal(events.length, 1)
  const { id, received, ...payload } = events[0]
  assert.deepEqual(payload, event)
  const trip = reopened.view.trips.get('trial')
  const { packed, ready, missing } = trips.check(reopened.view.inv, trip)
  assert.deepEqual(packed, [])
  assert.equal(ready, false)
  assert.deepEqual(missing.map(m => m.item).sort(), checked)
  const outcome = { action: event.kind, bag: trip.bag, need: [...trip.need].sort(), nights: trip.nights, leaveAt: trip.leaveAt, qty: trip.qty }
  return { proposal: before, callback: event, accepted: [event.kind], reopened: { packed, ready }, outcome }
}
const cases = specs.map(([id, phrase, expected, edits = {}]) => ({ id, phrase, edits, expected, observations: {}, verdict: {} }))
for (const [name, pin] of Object.entries(pins)) {
  const src = await source(pin)
  for (const row of cases) {
    const result = exercise(src, row.phrase, row.edits)
    row.observations[name] = result
    row.verdict[name] = isDeepStrictEqual(result.outcome, row.expected) ? 'match' : 'miss'
  }
}
const limits = [
  'Direct TripForm callbacks after mount, then one explicit submit. No rendering, command routing or browser validation.',
  'Synthetic reduced kits and empty sightings. Reopen reads a string in memory only. No persistent storage or other desk overlays.',
  'A miss is a proposal or confirmation guard failure under this rubric. No inference about users or physical packing.'
]
console.log(JSON.stringify({ panel: 'trips', pins, cases, limits }))
