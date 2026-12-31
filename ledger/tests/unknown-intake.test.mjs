// Node 24. In-memory SQLite and synthetic card/photo data only.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { openLedger } from '../store.mjs'
import { createStore } from '../../web/store.js'
import { locate, pathLabel } from '../../inventory/index.js'
import { planUnknown, sendUnknown } from '../../web/unknown-intake.js'

const photo = { body: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', matches: [] }
const box = { container: 'box', place: 'desk', name: 'Мелочи' }
function setup(t) {
  const ledger = openLedger(':memory:')
  t.after(() => ledger.close())
  const store = createStore({
    read: () => JSON.stringify({ gen: 'personal', events: ledger.log() }),
    commit: (events, revision, { review, photo } = {}) =>
      ledger.write({ action: 'append', events, revision, review, photo })
  })
  const place = (place, type, parent = 'home') => ({ kind: 'place.add', place, label: place, type, parent })
  assert.ok(store.send([place('home', 'home', null), place('desk', 'surface'), place('person', 'person'),
    place('borrowed', 'box', 'person'), place('travel', 'bag'), place('pocket', 'pocket', 'travel')]).saved)
  return {
    ledger, store, home: { personal: true }, get inv() { return store.view.inv },
    trips: new Map([['open', { bag: 'travel' }]]), path(id) { return id ? pathLabel(this.inv, id) : '' },
    calls: [], selected: [], select(s) { this.selected.push(s) },
    send(events, note, options) {
      const result = store.send(events, note, options)
      this.calls.push({ events, options, result })
      return result.saved
    }
  }
}

test('unnamed cards need neither photo nor location, and the clue stays searchable', t => {
  const app = setup(t)
  const id = sendUnknown(app, planUnknown(app, {}))
  assert.equal(app.inv.items.get(id).mystery, true)
  assert.equal(app.inv.items.get(id).label, 'Находка №1')
  assert.equal(planUnknown(app, { clue: ' ' }).label, 'Находка №2')
  assert.equal(app.calls[0].events.length, 1)
  assert.deepEqual(app.calls[0].options, { guardUndo: true })
  const other = sendUnknown(app, planUnknown(app, { clue: ' Штифт  ', place: 'desk' }))
  assert.equal(app.inv.items.get(other).label, 'Штифт')
  assert.equal(locate(app.inv, other).place, 'desk')
  assert.equal(app.inv.items.get(other).home, undefined)
})

test('new nested places, sighting and photo commit together without embedding bytes in events', t => {
  const app = setup(t)
  const id = sendUnknown(app, planUnknown(app, box, photo))
  assert.deepEqual(app.calls[0].events.map(e => e.kind), ['place.add', 'item.add', 'seen'])
  assert.equal(app.calls.length, 1)
  assert.equal(app.store.undoable.guard, true)
  assert.equal(app.ledger.log().some(e => JSON.stringify(e).includes(photo.body)), false)
  const row = app.ledger.db.prepare('SELECT id, body FROM item_photos').get()
  assert.equal(row.id, id)
  assert.equal(Buffer.from(row.body).toString('base64'), photo.body)
  const at = locate(app.inv, id).place
  assert.equal(app.inv.places.get(at).parent, 'desk')
  assert.equal(app.inv.places.get(at).type, 'box')
  assert.throws(() => planUnknown(app, { ...box, name: ' мелОЧИ ' }), /уже есть/)
  const bag = sendUnknown(app, planUnknown(app, { container: 'bag', name: 'Ремни', place: at }))
  assert.equal(app.inv.places.get(locate(app.inv, bag).place).type, 'bag')
  assert.equal(app.store.undo().ids.length, 3)
  assert.equal(app.inv.items.has(bag), false)
  assert.equal(app.inv.places.has(at), true)
})

test('invalid locations, stale reviews and a failed SQLite photo write leave no partial records', t => {
  const app = setup(t), before = app.ledger.log()
  for (const place of ['home', 'missing', 'borrowed', 'person', 'travel', 'pocket'])
    assert.throws(() => planUnknown(app, { place }), /место/)
  for (const draft of [{ ...box, place: '' }, { ...box, name: ' ' }, { ...box, container: 'room' }])
    assert.throws(() => planUnknown(app, draft))
  assert.throws(() => sendUnknown(app, planUnknown(app, box, { ...photo, body: 'broken' })), /подтверждена/)
  assert.deepEqual(app.ledger.log(), before)
  const plan = planUnknown(app, box)
  sendUnknown(app, planUnknown(app, {}))
  assert.throws(() => sendUnknown(app, plan, true), /изменился/)
  assert.equal(app.calls.length, 2)
})

test('name and photo matches merge, skipped photos need confirmation, SQLite enforces exact duplicates', t => {
  const app = setup(t), draft = { clue: 'Заглушка' }
  const id = sendUnknown(app, planUnknown(app, draft, photo))
  assert.throws(() => sendUnknown(app, planUnknown(app, box, photo)), /подтверждена/)
  assert.equal(app.inv.items.size, 1)
  assert.throws(() => sendUnknown(app, planUnknown(app, {}, { ...photo, skipped: 1 })), /сверь/)
  const plan = planUnknown(app, draft, { ...photo, matches: [{ id, reason: 'То же фото' }] })
  assert.deepEqual(plan.matches, [{ id, reason: 'Совпадает название · то же фото' }])
  assert.throws(() => sendUnknown(app, plan), /сверь/)
  const other = sendUnknown(app, plan, true)
  assert.deepEqual(app.calls.at(-1).options.review, { item: other, matches: [id] })
  assert.equal(app.inv.items.size, 2)
})

// Inspect the actual HTM nodes through a hook context without starting a browser.
const vendor = { preact: 'preact', 'preact/hooks': 'preact-hooks', htm: 'htm' }
const hooks = registerHooks({ resolve(name, context, next) {
  return Object.hasOwn(vendor, name)
    ? { shortCircuit: true, url: new URL('../../web/vendor/' + vendor[name] + '.js', import.meta.url).href }
    : next(name, context)
} })
const { h, render, App, Modal } = await import('../../web/ui.js')
const { UnknownIntake } = await import('../../web/views/unknown-intake.js')
const { photoOf } = await import('../../web/photos.js')
hooks.deregister()
const tick = () => new Promise(setImmediate)
const event = { preventDefault() {} }
function probe(t, app) {
  const root = { childNodes: [] }
  let tree, closed = 0
  function Probe() { tree = UnknownIntake({ onClose: () => closed++ }); return null }
  render(h(App.Provider, { value: app }, h(Probe)), root)
  t.after(() => render(null, root))
  assert.equal(tree.type, Modal)
  assert.equal(tree.props.title, 'От чего эта хрень?')
  const nodes = node => [node].flat(Infinity).flatMap(v => v?.props ? [v, ...nodes(v.props.children)] : [])
  const find = fn => nodes(tree).find(fn)?.props
  return { find, form: () => find(v => v.type === 'form'), closed: () => closed }
}

test('choosing an existing card closes once without creating or changing anything', async t => {
  const app = setup(t)
  const id = sendUnknown(app, planUnknown(app, { clue: 'Держатель' }))
  const ui = probe(t, app)
  ui.find(v => v.type === 'input' && v.props.onInput).onInput({ target: { value: 'держатель' } })
  await tick()
  await ui.form().onSubmit(event)
  await tick()
  const open = ui.find(v => v.props.children === 'Открыть карточку')
  open.onClick()
  open.onClick()
  assert.equal(ui.closed(), 1)
  assert.deepEqual(app.selected, [{ item: id }])
  assert.equal(app.calls.length, 1)
})

test('invalid pasted photo requires explicit removal before one double-submitted save', async t => {
  const app = setup(t), ui = probe(t, app)
  assert.equal(ui.find(v => v.props.capture)?.capture, 'environment')
  ui.form().onPaste({ ...event, clipboardData: { files: [{ type: 'image/png', size: 0 }] } })
  await tick()
  await ui.form().onSubmit(event)
  assert.equal(app.calls.length, 0)
  ui.find(v => v.props.children === 'Продолжить без фото').onClick()
  await tick()
  const submit = ui.form().onSubmit
  await Promise.all([submit(event), submit(event)])
  assert.equal(ui.closed(), 1)
  assert.equal(app.calls.length, 1)
  assert.deepEqual(app.selected, [{ item: app.calls[0].events[0].item }])
})

test('pasted photo reaches SQLite, a repeat opens review, and closing during comparison cancels save', async t => {
  const app = setup(t), image = new Blob([Buffer.from(photo.body, 'base64')], { type: 'image/png' })
  const api = {
    document: { baseURI: 'http://localhost/', createElement: () => ({
      getContext: () => ({ fillRect() {}, drawImage() {}, getImageData: () => ({ data: new Uint8Array(1024) }) }),
      toBlob: done => done(image)
    }) },
    createImageBitmap: async () => ({ width: 1, height: 1, close() {} }),
    FileReader: class { readAsDataURL() { this.result = 'data:image/png;base64,' + photo.body; this.onload() } }
  }
  const ui = probe(t, app)
  for (const [key, value] of Object.entries(api)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key])
    globalThis[key] = value
  }
  const fetched = t.mock.method(globalThis, 'fetch', async () => new Response(image))
  const paste = async dialog => {
    dialog.form().onPaste({ ...event, clipboardData: { files: [image] } })
    await tick()
    assert.ok(dialog.find(v => v.props.alt === 'Выбранный снимок'))
  }
  await paste(ui)
  await ui.form().onSubmit(event)
  assert.equal(ui.closed(), 1)
  const id = app.selected[0].item
  assert.equal(photoOf(id), '/photo/' + id)
  assert.deepEqual(app.calls[0].options.photo, { id, body: photo.body })
  const repeat = probe(t, app)
  await paste(repeat)
  await repeat.form().onSubmit(event)
  await tick()
  assert.equal(fetched.mock.calls[0].arguments[0], 'http://localhost/photo/' + id)
  assert.ok(repeat.find(v => v.props.children === 'То же фото'))
  repeat.find(v => v.props.children === 'Назад').onClick()
  await tick()
  const pending = repeat.form().onSubmit(event)
  repeat.find(v => v.props.children === 'Отмена').onClick()
  await pending
  assert.equal(repeat.closed(), 1)
  assert.equal(app.calls.length, 1)
  assert.deepEqual(app.selected, [{ item: id }])
})
