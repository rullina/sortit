import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual as same } from 'node:util'

process.env.TZ = 'UTC'
const root = process.env.SORTIT_QA_SRC
assert(root && isAbsolute(root), 'Set SORTIT_QA_SRC to the snapshot directory')
const json = (...parts) => JSON.parse(readFileSync(join(root, ...parts), 'utf8'))
const pins = {
  '4a951b3': '4a951b3312366b75bed77e9c175593ed24702962',
  '814d21d': '814d21da03540d65eb44ef5daa3eefd5fd6186b4',
  de4fa00: 'de4fa00e3f58e8c26f82bc34767b94d46fc408ed',
  c9f95a3: 'c9f95a3a2bd7a25683000bce150678f6b7ce6336',
  '62a0687': '62a06870c0c08d5841e98b02e1d8d649c148a881',
  '3c266be': '3c266be447fc49b695686cb14b2043a812769adb'
}
for (const [id, sha] of Object.entries(pins)) assert.equal(json('pins.json')[id], sha)
const words = json('3c266be', 'research/02r/08-intent/lexicon.json')
const demo = json('c9f95a3', 'contracts/v1/room-trip.json')
assert(demo.synthetic)
assert.deepEqual(demo, json('de4fa00', 'contracts/v1/room-trip.json'))
assert.deepEqual(demo, json('62a0687', 'contracts/v1/room-trip.json'))
const obs2 = demo.events.find(e => e.id === 'obs2').utterance
const plain = obs2.replace(words.cabinet, words.bag)
assert.notEqual(plain, obs2)
const hedge = words.seems + ' ' + plain
const tests = [
  ['hedge', hedge, 'out', 'no write'],
  ['hedge-save', hedge, 'out', 'no write'],
  ['plain', plain, 'out', 'pack head once'],
  ['return-hedge', hedge, 'back', 'no write'],
  ['return-plain', plain, 'back', 'pack head once'],
  ['escape', hedge, 'out', 'no write'],
  ['shelf-06', 'Головку положил на полку 06', 'out', 'no write'],
  ['shared', plain, 'out', 'inventory only'],
  ['three-umbrellas', '3 зонта положил в рюкзак', 'back', 'no write']
]

// Record tagged-template bindings. Hook state persists through input and submit.
let app, slots, cursor
globalThis.panelUI = {
  html: (parts, ...values) => ({ parts, values }),
  useApp: () => app,
  useState(initial) {
    const i = cursor++
    if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial
    return [slots[i], x => { slots[i] = typeof x === 'function' ? x(slots[i]) : x }]
  }
}
const ui = [
  'export const {html,useState,useApp} = globalThis.panelUI',
  'export const App={Provider:Symbol()},useEffect=()=>{},useMemo=f=>f(),useRef=x=>({current:x??{blur(){}}})',
  'export const render=null,Icon=null,Btn=null,Modal=null,Section=null,More=null'
].join('\n')
const stub = names => 'const blocked=()=>{throw Error("Unexpected UI route")};export const ' +
  names.split(' ').map(n => n + '=blocked').join(',')
const boundaries = {
  'ui.js': ui,
  'views/cards.js': stub('ItemRow'),
  'views/dialogs.js': stub('Menu PlaceDialog ItemDialog ListDialog PlaceEditor AttachDialog placeOptions'),
  'views/trips.js': stub('TripsView quick plan'),
  'views/notes.js': stub('askNotes'),
  'views/arrange.js': stub('Arrange draftEvents'),
  'views/shoot.js': stub('Shoot startPlan'),
  'views/journal.js': stub('Journal'),
  'views/dress.js': stub('Dress'),
  'views/round.js': stub('Round'),
  'views/home.js': stub('HomeView'),
  'views/things.js': stub('ThingsView'),
  'views/wires.js': stub('WiresView'),
  'views/order.js': stub('OrderView'),
  'stage.js': stub('Stage'),
  'home.js': stub('openHome'),
  'files.js': stub('savePicture'),
  'seed.js': stub('seedEvents'),
  'photos.js': stub('openPhotos'),
  'cloud.js': stub('connect')
}
async function candidate(id) {
  const url = file => pathToFileURL(join(root, id, file)).href
  const imports = new Map(Object.entries(boundaries).map(([k, v]) => [url('web/' + k), v]))
  const hooks = registerHooks({
    load(key, context, next) {
      if (imports.has(key)) return { source: imports.get(key), format: 'module', shortCircuit: true }
      const loaded = next(key, context)
      if (key !== url('web/app.js')) return loaded
      // Keep Site through its real provider return. Drop boot, timers and browser globals.
      const source = loaded.source.toString()
      const end = source.indexOf('const movePiece = ')
      assert(end > source.indexOf('function Site(') && source.includes('function Site('))
      return { ...loaded, source: source.slice(0, end) +
        '\nconst aside={}, location={hash:""}, setTimeout=()=>0, localStorage={getItem:()=>null}; export {Site}' }
    }
  })
  try {
    const { Site } = await import(url('web/app.js'))
    const { Command } = await import(url('web/command.js'))
    const { createStore, createGuardedStore, KEY } = await import(url('web/store.js'))
    const trips = await import(url('trips/index.js'))
    const { locate } = await import(url('inventory/index.js'))
    assert.equal(!!createGuardedStore, ['62a0687', '814d21d'].includes(id))
    const locks = { request: async (name, opts, receive) => receive({ name }) }
    const open = (io, now) => createGuardedStore
      ? createGuardedStore(io, KEY, { now, locks }) : createStore(io, { now })
    return { id, Site, Command, open, trips, locate }
  } finally { hooks.deregister() }
}

function bind(node, key) {
  const index = node.parts.findIndex(s => s.endsWith(key + '='))
  assert(index >= 0, key)
  return node.values[index]
}
function* nodes(root) {
  if (Array.isArray(root)) for (const entry of root) yield* nodes(entry)
  else if (root?.parts) {
    yield root
    yield* nodes(root.values)
  }
}

function enter(Site, Command, store, text, action) {
  slots = []
  cursor = 0
  const home = { layout: { rooms: [], furniture: [], walls: [] } }
  const site = Site({ home, store, was: {}, suffix: '' })
  assert(site.values.includes(Command))
  app = bind(site, 'value')
  assert.equal(app.trip.id, 'A')
  assert.equal(app.store, store)
  assert.equal(app.inv, store.view.inv)
  const attempts = []
  for (const route of ['report', 'send']) {
    const original = app[route]
    app[route] = (...args) => {
      const attempt = { route, events: structuredClone([args[0]].flat()) }
      attempts.push(attempt)
      attempt.ok = original(...args)
      return attempt.ok
    }
  }
  slots = []
  const render = () => { cursor = 0; return Command() }
  bind(render(), 'onInput')({ target: { value: text } })
  const form = render()
  assert.equal(bind(form, 'value'), text)
  const preview = [...nodes(form)].find(t => t.parts[0].includes('class="say"'))
  const save = [...nodes(form)].find(t => t.parts.some(s => s.includes('Enter</small>')))
  const proposal = { fields: preview?.values.filter(x => typeof x === 'string' && x), save: !!save }
  return { attempts, proposal, selected: app.trip.id, submit() {
    if (action === 'save') bind(save, 'onClick')()
    else if (action === 'Escape') bind(form, 'onKeyDown')({ key: 'Escape' })
    else {
      let prevented = false
      bind(form, 'onSubmit')({ preventDefault() { prevented = true } })
      assert(prevented)
    }
    return bind(render(), 'value') === ''
  } }
}

async function probe({ id: pin, Site, Command, open, trips, locate }, [name, text, leg, expected]) {
  let bytes = null, time = Date.UTC(2026, 11, 27, 11)
  const io = { read: () => bytes, write: data => { bytes = data } }
  const now = () => new Date(time += 1000).toISOString()
  const store = await open(io, now)
  assert(!store.readOnly)
  const send = events => {
    const r = store.send(events)
    assert(r.ok && r.saved && r.receipts.every(x => x.status === 'accepted'), JSON.stringify(r))
  }
  const packed = (item, leg) => ({ kind: 'packed', trip: 'A', leg, item, place: 'bag' })
  const shelf = { kind: 'seen', item: 'head', place: 's03' }
  const need = demo.trip.required
  send([
    ...demo.places.map(({ id, ...p }) => ({ kind: 'place.add', place: id, ...p })),
    ...demo.items.map(({ id, ...i }) => ({ kind: 'item.add', item: id, ...i })),
    shelf, { kind: 'trip.plan', trip: 'A', bag: 'bag', need }
  ])
  if (leg === 'back') {
    send(need.map(item => packed(item, 'out')))
    const departure = trips.depart(store.view.inv, store.view.trips.get('A'), 'out')
    assert.deepEqual(departure.took, need)
    send(departure)
    send(shelf)
  }
  if (name === 'shared') send({ kind: 'trip.plan', trip: 'B', bag: 'bag', need: ['head'] })
  send(packed('stand', leg))
  const snapshot = ({ inv, trips: plans }) => {
    const result = { head: locate(inv, 'head').place }
    for (const [id, t] of plans) {
      const { leg, packed, missing, ready } = trips.check(inv, t)
      const gains = [...t.gained].map(([item, { how }]) => ({ item, how }))
      result[id] = { leg, packed, missing: missing.map(m => m.item), ready, gains }
    }
    result.created = [...inv.items.values()].filter(i => !need.includes(i.id))
      .map(i => ({ item: i.id, label: i.label, count: i.count ?? null, place: locate(inv, i.id)?.place }))
    return result
  }
  const before = snapshot(store.view)
  assert.deepEqual(before.A, { leg, packed: ['stand'], missing: ['head'], ready: false, gains: [] })
  assert.equal(before.head, 's03')
  const offset = store.log.length, calls = [], original = store.send
  store.send = function(events, ...args) {
    const payload = structuredClone(events)
    const result = original.call(this, events, ...args)
    const { ok, saved, reason, receipts } = result
    calls.push({ payload, ok, saved, reason, receipts: receipts.map(r => r.status) })
    return result
  }
  const action = name === 'escape' ? 'Escape' : name === 'hedge-save' ? 'save' : 'form submit'
  const { attempts, proposal, selected, submit } = enter(Site, Command, store, text, action)
  assert.equal(attempts.length + calls.length, 0)
  assert.equal(store.log.length, offset)
  if (name === 'released') await store.releaseWriter()
  const cleared = submit()
  const live = snapshot(store.view)
  const appended = store.log.slice(offset)
  assert.deepEqual(JSON.parse(bytes).events, store.log)
  if (!store.readOnly) await store.releaseWriter?.()
  const reopened = await open(io, now)
  assert(!reopened.fresh && !reopened.trouble)
  assert.deepEqual(reopened.log, store.log)
  const after = snapshot(reopened.view)
  assert.deepEqual(after, live)
  await reopened.releaseWriter?.()
  const events = appended.map(({ id, received, utterance, ...e }) => e)
  const unchanged = !events.length && same(before, after)
  const oneHead = events.length === 1 && events[0].item === 'head' && after.head === 'bag'
  let pass = unchanged
  if (expected === 'inventory only')
    pass = oneHead && events[0].kind === 'seen' && same(after.A, before.A) && same(after.B, before.B)
  if (expected === 'pack head once')
    pass = oneHead && events[0].kind === 'packed' && events[0].trip === 'A' && events[0].leg === leg &&
      after.A.ready && same(after.A.packed, need) && !after.A.missing.length
  if (name === 'released') assert.equal(calls[0]?.reason, 'writer-unavailable')
  if (name === 'escape') assert(cleared && !attempts.length && !calls.length)
  const row = { id: pin + '/' + name, expected, observations: {
    text, action, proposal, selected, before, attempts, calls,
    cleared, reopenedEvents: events, after
  }, verdict: pass ? 'pass' : 'hold' }
  // Preserve exact IDs through the byte and projection checks. Normalize only the report.
  const labels = new Map(after.created.map(({ item }, i) => [item, 'new-' + (i + 1)]))
  return JSON.parse(JSON.stringify(row, (_, v) => labels.get(v) ?? v))
}

const cases = []
for (const id of ['c9f95a3', 'de4fa00', '62a0687', '4a951b3', '814d21d']) {
  assert.deepEqual(demo, json(id, 'contracts/v1/room-trip.json'))
  const unit = await candidate(id)
  for (const test of tests) cases.push(await probe(unit, test))
  if (['62a0687', '814d21d'].includes(id)) cases.push(await probe(unit, ['released', plain, 'out', 'no write']))
}
const limits = [
  'Node template and hook doubles, single current render. No DOM, browser, real key dispatch, effects, startup, remote copy or competing writer.',
  'Synthetic memory storage, simulated lock grant on 62a0687 and 814d21d, real store reopen. Real generated IDs normalized only in output.',
  'One selected trip by default. Only shared case adds another. 3c266be supplies vocabulary only.'
]
console.log(JSON.stringify({ panel: 'chain', pins, cases, limits }, null, 2))
