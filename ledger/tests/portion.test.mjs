// Node 24. Synthetic items, SQLite :memory: only. No server, browser or personal files.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { openLedger } from '../store.mjs'
import { passport } from '../passport.mjs'
import { createStore } from '../../web/store.js'
import { history, locate, pathLabel, project } from '../../inventory/index.js'
import { stats } from '../../web/valuation.js'
import { preparePortion, sendPortion } from '../../web/portion.js'

const seen = (item, place) => ({ kind: 'seen', item, place })
const place = (id, type, parent = 'home') => ({ kind: 'place.add', place: id, type, label: id, parent })
const stock = {
  kind: 'item.add', item: 'cups', label: 'Кружка', count: 7, home: 'desk', category: 'Посуда',
  purchaseKop: 10001, valueKop: 5000, purchased: '2025-04', valuedAt: '2025-11-01T12:30:00.000Z',
  model: 'Blue-17', productUrl: 'https://example.test/cup', modelUrl: 'https://example.test/3d',
  sizeMm: [90, 100, 120], sizeSource: 'замер', color: 'blue', look: 'box', massG: 170, fragile: true,
  traits: [['Материал', 'Стекло']], aliases: ['Чашка'], note: 'Подарок'
}
const move = { n: 3, place: 'shelf' }

function setup(t, { fields, at = 'box', extra = [] } = {}) {
  const ledger = openLedger(':memory:')
  t.after(() => ledger.close())
  function open(cached = false) {
    let copy = ledger.log()
    return createStore({
      read: () => JSON.stringify({ gen: 'personal', events: cached ? copy : ledger.log() }),
      commit(events, revision, { review, photo } = {}) {
        ledger.write({ action: 'append', revision, events, review, photo })
        if (cached) copy.push(...events)
      }
    })
  }
  const init = open().send([
    place('home', 'home', null), place('box', 'box'), place('desk', 'surface'), place('shelf', 'shelf'),
    place('person', 'person'), place('loan', 'box', 'person'), place('bag', 'bag'), place('pocket', 'pocket', 'bag'),
    { ...stock, ...fields }, ...(at ? [seen('cups', at)] : []), ...extra
  ])
  assert.ok(init.saved, init.message || init.reason)
  const app = client(open())
  return { ledger, open, app, store: app.store }
}

function client(store) {
  return {
    home: { personal: true }, store, get inv() { return store.view.inv },
    path(id) { return id ? pathLabel(this.inv, id) : '' },
    calls: [],
    send(events, note, options) {
      const result = store.send(events, note, options)
      this.calls.push({ events, note, options, result })
      return result.ok && result.saved
    }
  }
}
const prepare = (store, id = 'cups') => preparePortion(store, store.view.inv.items.get(id))
const totals = ledger => ['purchaseKop', 'valueKop'].map(k => {
  const { units, total } = stats(ledger.read().rows, k, 'place')
  return { units, total }
})

test('one reviewed commit, independent locations, copied details, persisted provenance and one undo', t => {
  const { ledger, open, app, store } = setup(t)
  const before = ledger.read(), sums = totals(ledger), original = app.inv.items.get('cups')
  const oldHistory = history(app.inv, 'cups')
  const id = sendPortion(app, prepare(store), move)
  assert.notEqual(id, 'cups')
  assert.equal(app.calls.length, 1)
  assert.deepEqual(app.calls[0].options, { guardUndo: true, review: { item: id, matches: ['cups'] } })
  assert.deepEqual(store.undoable.ids, app.calls[0].result.ids)
  assert.equal(store.undoable.guard, true)
  assert.equal(ledger.read().revision, before.revision + 3)
  assert.deepEqual(totals(ledger), sums)
  const events = ledger.log().slice(-3)
  assert.deepEqual(events.map(e => e.kind), ['item.edit', 'item.add', 'seen'])
  const trace = { fromItem: 'cups', toItem: id, fromPlace: 'box', toPlace: 'shelf', moved: 3, total: 7 }
  for (const e of events) {
    assert.equal(e.source, 'portion')
    assert.deepEqual(e.evidence, trace)
  }
  const inv = open().view.inv
  assert.deepEqual(project(ledger.log()), inv)
  assert.deepEqual(inv.items.get('cups'), { ...original, count: 4, purchaseKop: 5715, valueKop: 2857 })
  assert.deepEqual(inv.items.get(id), { ...original, id, count: 3, purchaseKop: 4286, valueKop: 2143 })
  assert.notEqual(app.inv.items.get(id).traits, app.inv.items.get('cups').traits)
  assert.deepEqual(history(inv, 'cups'), oldHistory)
  assert.equal(history(inv, id).length, 1)
  assert.deepEqual(history(inv, id)[0].evidence, trace)
  assert.equal(locate(inv, 'cups').place, 'box')
  assert.equal(locate(inv, id).place, 'shelf')
  assert.equal(store.send(seen(id, 'desk')).saved, true)
  assert.equal(locate(app.inv, 'cups').place, 'box')
  assert.equal(locate(app.inv, id).place, 'desk')
  assert.ok(store.undo()) // Later independent move.
  assert.ok(store.undo()) // All three events of the transfer.
  assert.equal(store.undoable, null)
  assert.deepEqual(ledger.read().rows, before.rows)
  assert.deepEqual(open().view.inv.items.get('cups'), original)
  assert.ok(!app.inv.items.has(id))
})

test('exact proportional rounding at the ledger limit, ties, zero, null and absent fields', t => {
  const max = Number.MAX_SAFE_INTEGER
  for (const [count, n, purchaseKop, valueKop] of [
    [1000000, 999999, max, max - 1], [2, 1, 1, 3], [3, 1, 0, null], [4, 2, null, 0], [5, 3]
  ]) {
    const { ledger, app, store } = setup(t, { fields: { count, purchaseKop, valueKop } })
    const sums = totals(ledger)
    const id = sendPortion(app, prepare(store), { ...move, n })
    assert.deepEqual(totals(ledger), sums)
    const child = app.inv.items.get(id), source = app.inv.items.get('cups')
    for (const [key, total] of Object.entries({ purchaseKop, valueKop })) {
      if (total == null) {
        assert.equal(child[key], total)
        assert.equal(source[key], total)
      } else {
        assert.equal(source[key] + child[key], total)
        const error = 2n * (BigInt(child[key]) * BigInt(count) - BigInt(total) * BigInt(n))
        assert.ok(-BigInt(count) < error && error <= BigInt(count))
      }
    }
  }
})

test('legacy card dimensions keep their axes and clothing measurements survive without copying wear history', t => {
  const { ledger, store, open, app } = setup(t)
  const wardrobe = { brand: 'Test', size: 'M', reference: false, mm: { chest: 510, back: 630 } }
  const data = { label: 'Футболка', category: 'Одежда', count: 4, wardrobe, place: 'desk',
    sizeMm: [240, 60, 320], sizeSource: 'замер', purchaseKop: 360001, valueKop: 120001 }
  const { changed: id } = ledger.write({ action: 'save', data, revision: ledger.read().revision })
  store.sync()
  assert.ok(store.send({ kind: 'wardrobe.note', item: id, text: 'После стирки' }).saved)
  const before = ledger.read().rows.find(row => row.id === id)
  const child = sendPortion(app, prepare(store, id), move)
  const after = ledger.read().rows.find(row => row.id === child)
  assert.deepEqual(after.sizeMm, data.sizeMm)
  assert.deepEqual(open().view.inv.items.get(child).sizeMm, [240, 320, 60])
  assert.deepEqual(after.wardrobe, wardrobe)
  assert.equal(after.valuedAt, before.valuedAt)
  assert.deepEqual(ledger.log().filter(e => e.kind === 'wardrobe.note').map(e => e.item), [id])
  assert.ok(store.undo())
  assert.deepEqual(ledger.read().rows.find(row => row.id === id), before)
})

test('a partial sighting never invents the location of the other units', t => {
  const { store, app } = setup(t, { at: null })
  const id = sendPortion(app, prepare(store), move)
  assert.equal(locate(app.inv, 'cups'), null)
  assert.equal(locate(app.inv, id).place, 'shelf')
  assert.equal(history(app.inv, id)[0].evidence.fromPlace, null)
})

test('other matches require an explicit decision, including on a second split', t => {
  const { ledger, app, store } = setup(t)
  const sums = totals(ledger)
  const first = sendPortion(app, prepare(store), move)
  const draft = prepare(store, first)
  assert.deepEqual(draft.others.map(m => m.id), ['cups'])
  const revision = ledger.read().revision
  const second = { n: 1, place: 'desk' }
  assert.throws(() => sendPortion(app, draft, second), /Сверь/)
  assert.equal(ledger.read().revision, revision)
  assert.equal(app.calls.length, 1)
  const child = sendPortion(app, draft, { ...second, reviewed: true })
  assert.deepEqual(app.calls.at(-1).options.review, { item: child, matches: ['cups', first].sort() })
  assert.equal(history(app.inv, child)[0].evidence.fromItem, first)
  assert.deepEqual(totals(ledger), sums)
  assert.ok(store.undo())
  assert.ok(store.undo())
  assert.equal(ledger.read().rows.length, 1)
  assert.deepEqual(totals(ledger), sums)
})

test('invalid quantities and unsafe destinations produce no writes', t => {
  const plan = { kind: 'trip.plan', trip: 'out', bag: 'bag' }
  const { ledger, store, app } = setup(t, { extra: [plan] })
  const before = ledger.log(), draft = prepare(store)
  for (const n of [0, -1, 7, 8, 1.2, '2', null, NaN, Infinity]) {
    assert.throws(() => sendPortion(app, draft, { ...move, n }), /количество/)
  }
  for (const dest of ['box', 'home', 'person', 'loan', 'bag', 'pocket', 'missing', '']) {
    assert.throws(() => sendPortion(app, draft, { ...move, place: dest }), /место/)
  }
  app.home.personal = false
  assert.throws(() => sendPortion(app, draft, move))
  assert.equal(app.calls.length, 0)
  assert.deepEqual(ledger.log(), before)
  assert.equal(store.undoable, null)
})

test('eligibility follows live inventory, gear, laundry, loan and trip projections', t => {
  const part = { kind: 'item.add', item: 'cap', label: 'Крышка' }
  const trip = { kind: 'trip.plan', trip: 'out', bag: 'bag' }
  for (const fields of [{ count: 1 }, { count: 0 }, { count: 2.5 }, { count: 1000001 }, { supply: { min: 0 } },
    { owner: 'Иван' }, { due: '2026-05-01' }, { fits: 'lid' }, { power: { hours: 1 } }]) {
    assert.equal(prepare(setup(t, { fields }).store), null, JSON.stringify(fields))
  }
  for (const extra of [
    [seen('cups', 'loan')], [{ kind: 'absent', item: 'cups', place: 'box' }],
    [{ kind: 'item.retire', item: 'cups' }], [part, { kind: 'attached', item: 'cups', to: 'cap' }],
    [part, { kind: 'attached', item: 'cap', to: 'cups' }], [{ ...part, fits: 'cups' }],
    [{ kind: 'link.add', link: 'cups', from: 'a', to: 'b' }],
    [{ kind: 'link.add', link: 'wire', from: 'a.a', to: 'cups.usb' }],
    [{ kind: 'setup.save', setup: 'one', links: [{ link: 'cups', from: 'a.a', to: 'b.b' }] }],
    [{ kind: 'charger.set', charger: 'cups', channels: 2 }], [{ kind: 'charge.reading', item: 'cups', level: 1 }],
    [{ kind: 'charge.start', item: 'cups' }], [{ kind: 'device.set', device: 'cups' }],
    [{ kind: 'cloth.set', item: 'cups', state: 'wash' }], [{ kind: 'cloth.set', item: 'cups', state: 'worn', n: 1 }],
    [trip, seen('cups', 'pocket')], [{ ...trip, need: ['cups'] }], [trip, { kind: 'trip.gain', trip: 'out', item: 'cups' }]
  ]) {
    assert.equal(prepare(setup(t, { extra }).store), null, JSON.stringify(extra))
  }
  const { store } = setup(t, { at: 'pocket', extra: [trip, { kind: 'trip.close', trip: 'out' }] })
  assert.ok(prepare(store))
})

test('a refresh, an unseen SQLite revision or a future source edit cannot silently change the split', t => {
  const { ledger, app, open, store } = setup(t)
  const draft = prepare(store), stale = client(open(true)), cached = prepare(stale.store)
  assert.ok(open().send({ kind: 'item.edit', item: 'cups', count: 2 }).saved)
  const before = ledger.log()
  assert.throws(() => sendPortion(app, draft, move), /изменился/)
  assert.equal(app.calls.length, 0)
  assert.throws(() => sendPortion(stale, cached, move), /не подтверждён/)
  assert.equal(stale.calls[0].result.reason, 'commit')
  assert.equal(stale.store.undoable, null)
  assert.deepEqual(ledger.log(), before)
  const future = setup(t, { extra: [
    { kind: 'item.edit', item: 'cups', count: 5, at: '2099-01-01T00:00:00.000Z' }
  ] })
  assert.throws(() => sendPortion(future.app, prepare(future.store), move), /поздняя/)
  assert.equal(future.app.calls.length, 0)
})

test('ledger rejects missing review atomically, guarded undo respects later changes to either card', t => {
  const { store, app, ledger } = setup(t)
  const before = ledger.log()
  app.send = events => store.send(events).ok
  assert.throws(() => sendPortion(app, prepare(store), move), /не подтверждён/)
  assert.deepEqual(ledger.log(), before)
  assert.equal(store.undoable, null)
  for (const source of [true, false]) {
    const other = setup(t)
    const id = sendPortion(other.app, prepare(other.store), move)
    assert.ok(other.open().send(seen(source ? 'cups' : id, 'desk')).saved)
    const changed = other.ledger.log()
    assert.equal(other.store.undo(), null)
    assert.ok(other.store.undoError)
    assert.deepEqual(other.ledger.log(), changed)
  }
})

test('primary and extra photos stay byte-for-byte on the original through transfer and undo', t => {
  const { ledger, store, app } = setup(t)
  const book = passport(ledger.db, { rooms: [] })
  for (const body of [
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
  ]) book.write({ op: 'photo', id: 'cups', body, attach: true })
  const photos = () => book.photoList().sort().map(k => [k, book.photo(k)])
  const before = photos()
  assert.equal(before.length, 2)
  const id = sendPortion(app, prepare(store), move)
  assert.equal(book.photo(id), undefined)
  assert.deepEqual(photos(), before)
  assert.ok(store.undo())
  assert.deepEqual(photos(), before)
})

// Render only the hook context and inspect real HTM/Preact nodes. No DOM, fetch or browser.
test('personal button opens a custom modal, validates, commits once and selects only on success', async t => {
  const vendor = { preact: 'preact', 'preact/hooks': 'preact-hooks', htm: 'htm' }
  const hooks = registerHooks({ resolve(name, context, next) {
    return Object.hasOwn(vendor, name)
      ? { shortCircuit: true, url: new URL('../../web/vendor/' + vendor[name] + '.js', import.meta.url).href }
      : next(name, context)
  } })
  const { h, render, App } = await import('../../web/ui.js')
  const { PortionButton } = await import('../../web/views/portion.js')
  const { registerPhoto } = await import('../../web/photos.js')
  hooks.deregister()
  registerPhoto('cups')
  const { app, store, ledger } = setup(t), root = { childNodes: [] }
  t.after(() => render(null, root))
  let tree, dialog, selected, closed = 0
  app.setDialog = d => { dialog = d }
  app.select = s => { selected = s.item }
  function probe(Component, props) {
    function Probe() { tree = Component(props); return null }
    render(h(App.Provider, { value: app }, h(Probe)), root)
  }
  const nodes = node => [node].flat(Infinity).flatMap(v => v?.props ? [v, ...nodes(v.props.children)] : [])
  const find = type => nodes(tree).find(v => v.type === type).props
  const tick = () => new Promise(setImmediate)
  const button = () => probe(PortionButton, { item: app.inv.items.get('cups') })
  function openDialog() {
    button()
    tree.props.onClick()
    assert.equal(dialog.type, 'custom')
    const body = dialog.body(() => closed++)
    probe(body.type, body.props)
    assert.equal(tree.props.title, 'Переложить часть')
  }
  const submit = () => find('form').onSubmit({ preventDefault() {} })
  app.home.personal = false
  button()
  assert.equal(tree, null)
  app.home.personal = true
  openDialog()
  assert.ok(find('button').disabled)
  assert.ok(find('small').children.includes('Фото'))
  find('select').onChange({ target: { value: 'shelf' } })
  find('input').onInput({ target: { value: '7' } })
  await tick()
  assert.ok(find('button').disabled)
  submit()
  assert.equal(app.calls.length, 0)
  find('input').onInput({ target: { value: '3' } })
  await tick()
  assert.equal(find('button').disabled, false)
  submit()
  submit()
  assert.equal(closed, 1)
  assert.equal(app.calls.length, 1)
  assert.equal(app.inv.items.get(selected).count, 3)
  assert.equal(locate(app.inv, selected).place, 'shelf')

  openDialog()
  const before = ledger.log()
  find('select').onChange({ target: { value: 'desk' } })
  await tick()
  assert.ok(find('button').disabled)
  nodes(tree).find(v => v.props.type === 'checkbox').props.onChange({ target: { checked: true } })
  await tick()
  app.send = () => false
  submit()
  await tick()
  assert.ok(nodes(tree).some(v => v.props.role === 'alert'))
  assert.equal(closed, 1)
  assert.equal(app.inv.items.get(selected).count, 3)
  assert.deepEqual(ledger.log(), before)
  assert.ok(store.undo())
  assert.ok(store.send({ kind: 'item.edit', item: 'cups', count: 1 }).saved)
  button()
  assert.equal(tree, null)
})
