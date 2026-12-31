// Run with node --test test-cycle.mjs. Each fixture owns one in-memory SQLite connection.
import test from 'node:test'
import assert from 'node:assert/strict'
import {openLedger} from '../store.mjs'
import {createStore} from '../../web/store.js'
import {locate} from '../../inventory/index.js'
import {check as tripCheck} from '../../trips/index.js'
import {planMove, planBox, tripBags} from '../../web/unpack.js'
import {roomValues} from '../../web/room-values.js'
import {preparePortion, sendPortion} from '../../web/portion.js'
import {placementFor} from '../../web/placement.js'
import {moveProgress, remainingIds} from '../../web/move-progress.js'

const place = (place, parent, type) => ({kind:'place.add', place, parent, type, label:place})
const seen = (item, place) => ({kind:'seen', item, place})
const lot = {kind:'item.add', item:'lot', label:'Крючки', count:10, home:'shelf', purchaseKop:10003, valueKop:6607, model:'HK-20'}
const rooms = [{id:'a', label:'А'}, {id:'b', label:'Б'}]

function save(store, events, review) {
  const receipt = store.send(events, '', {guardUndo:true, review})
  assert.ok(receipt.saved, receipt.message || receipt.reason)
  assert.equal(receipt.ids.length, events.length)
  return receipt.ids
}

function fixture(t) {
  const ledger = openLedger(':memory:')
  t.after(() => ledger.close())
  const read = () => JSON.stringify({gen:'personal', events:ledger.log()})
  const commit = (events, revision, {review} = {}) =>
    ledger.write({action:'append', events, revision, review})
  const open = (readLog = read) => createStore({read:readLog, commit})
  save(open(), [
    place('home', null, 'home'), place('a', 'home', 'room'), place('b', 'home', 'room'),
    place('box', 'a', 'box'), place('shelf', 'b', 'surface'), place('desk', 'a', 'surface'),
    place('case', 'a', 'box'), place('bag', 'case', 'bag'), place('pocket', 'bag', 'pocket'),
    lot, seen('lot', 'box')
  ])
  return {ledger, open, store:open()}
}

// Check the live projection, a fresh replay and the ledger's independent projection.
function distribution({store, open, ledger}, expected) {
  const {inv} = store.view
  const replay = open().view.inv
  assert.deepEqual(replay, inv)
  const rows = ledger.read().rows
  assert.equal(rows.length, expected.length)
  assert.equal(inv.items.size, expected.length)
  for (const [id, count, spot] of expected) {
    const item = inv.items.get(id)
    assert.equal(item.count, count)
    assert.equal(locate(inv, id)?.place, spot)
    const row = rows.find(r => r.id === id)
    assert.deepEqual([row.count, row.place, row.purchaseKop, row.valueKop],
      [count, spot, item.purchaseKop, item.valueKop])
  }
  for (const key of ['purchaseKop', 'valueKop']) {
    const {summary} = roomValues(inv, rooms, key)
    assert.deepEqual([summary.units, summary.total, summary.priced], [10, lot[key], expected.length])
  }
}

const original = [['lot', 10, 'box']]

function progress({inv, trips}, total, ...remaining) {
  const bags = tripBags(trips)
  const result = moveProgress(inv, bags)
  assert.deepEqual([result.total, result.placed], [total, total - remaining.length])
  assert.deepEqual(remainingIds(inv, bags), new Set(remaining))
}

const draftFor = store => preparePortion(store, store.view.inv.items.get('lot'))
function transfer(store, draft, options = {}) {
  const app = {
    store, inv:store.view.inv, home:{personal:true},
    send:(events, note, opts) => store.send(events, note, opts).saved
  }
  return sendPortion(app, draft, {n:3, place:'shelf', ...options})
}

test('3 of 10, two independent moves, then undo in reverse order', t => {
  const f = fixture(t)
  const {store, ledger} = f
  const before = ledger.read()
  progress(store.view, 1, 'lot')
  const part = transfer(store, draftFor(store))
  const split = [['lot', 7, 'box'], [part, 3, 'shelf']]
  const portion = store.undoable.ids
  assert.equal(ledger.read().revision, before.revision + 3)
  assert.deepEqual(ledger.log().slice(-3).map(e => e.id), portion)
  distribution(f, split)
  const byRoom = roomValues(store.view.inv, rooms, 'purchaseKop').groups
  assert.deepEqual(Object.fromEntries(byRoom.map(r => [r.id, [r.units, r.total]])),
    {a:[7, 7002], b:[3, 3001]})
  const moved = store.view.inv.items.get(part)
  assert.deepEqual([moved.purchaseKop, moved.valueKop, moved.home, moved.model], [3001, 1982, 'shelf', lot.model])
  progress(f.open().view, 2, 'lot')

  const move = (id, dest, units) => {
    const plan = planMove(store.view.inv, {ids:[id], dest, permanent:true})
    assert.equal(plan.units, units)
    return save(store, plan.events)
  }
  const first = move(part, 'desk', 3)
  distribution(f, [['lot', 7, 'box'], [part, 3, 'desk']])
  progress(store.view, 2, 'lot')
  const {inv, trips} = store.view
  const [home] = placementFor(inv, tripBags(trips))([inv.items.get('lot')])
  assert.equal(home?.id, 'shelf')
  const second = move('lot', home.id, 7)
  distribution(f, [['lot', 7, 'shelf'], [part, 3, 'desk']])
  progress(f.open().view, 2)
  assert.deepEqual(store.undo()?.ids, second)
  distribution(f, [['lot', 7, 'box'], [part, 3, 'desk']])
  progress(store.view, 2, 'lot')
  assert.deepEqual(store.undo()?.ids, first)
  distribution(f, split)
  progress(store.view, 2, 'lot')
  assert.deepEqual(store.undo()?.ids, portion)
  distribution(f, original)
  assert.deepEqual(ledger.read().rows, before.rows)
  progress(f.open().view, 1, 'lot')
  assert.equal(store.undo(), null)
})

test('a suggestion based on the moved portion is read-only and does not assign a home', t => {
  const f = fixture(t)
  const {store, ledger} = f
  save(store, [{kind:'item.edit', item:'lot', home:null}])
  const part = transfer(store, draftFor(store))
  const {inv, trips} = store.view
  const bags = tripBags(trips)
  const before = ledger.log()
  const [choice] = placementFor(inv, bags)([inv.items.get('lot')])
  assert.equal(choice?.id, 'shelf')
  assert.deepEqual(ledger.log(), before)
  distribution(f, [['lot', 7, 'box'], [part, 3, 'shelf']])
  progress(store.view, 2, 'lot', part)

  const move = planMove(inv, {ids:['lot'], dest:choice.id, bags})
  assert.equal(move.assigned, 0)
  save(store, move.events)
  distribution(f, [['lot', 7, 'shelf'], [part, 3, 'shelf']])
  progress(f.open().view, 2, 'lot', part)
  const assign = planMove(store.view.inv, {ids:['lot', part], dest:choice.id, bags, permanent:true})
  assert.deepEqual([assign.units, assign.assigned, assign.moved], [10, 2, 0])
  const ids = save(store, assign.events)
  progress(f.open().view, 2)
  assert.deepEqual(store.undo()?.ids, ids)
  progress(f.open().view, 2, 'lot', part)
  distribution(f, [['lot', 7, 'shelf'], [part, 3, 'shelf']])
})

test('duplicate review is bound to the new card and all matches, including earlier portions', t => {
  const f = fixture(t)
  const {store, ledger} = f
  const prior = save(store, [{kind:'item.edit', item:'lot', note:'Проверено'}])
  const before = ledger.log()
  const clone = [{kind:'item.edit', item:'lot', count:7}, {...lot, item:'copy', count:3}, seen('copy', 'desk')]
  for (const review of [undefined, {item:'other', matches:['lot']}, {item:'copy', matches:['other']}]) {
    const result = store.send(clone, '', {guardUndo:true, review})
    assert.equal(result.saved, false)
    assert.equal(result.reason, 'commit')
    assert.match(result.message, /Похожая вещь/)
    assert.deepEqual(ledger.log(), before)
    assert.deepEqual(store.undoable.ids, prior)
    distribution(f, original)
  }

  const part = transfer(store, draftFor(store))
  const draft = draftFor(store)
  assert.deepEqual(draft.others.map(m => m.id), [part])
  const first = ledger.log()
  assert.throws(() => transfer(store, draft, {place:'desk'}), /Сверь похожие/)
  const incomplete = store.send(clone, '', {review:{item:'copy', matches:['lot']}})
  assert.equal(incomplete.saved, false)
  assert.match(incomplete.message, /Похожая вещь/)
  assert.deepEqual(ledger.log(), first)
  const next = transfer(store, draft, {place:'desk', reviewed:true})
  distribution(f, [['lot', 4, 'box'], [part, 3, 'shelf'], [next, 3, 'desk']])
  progress(f.open().view, 3, 'lot', next)
  assert.ok(store.undo())
  distribution(f, [['lot', 7, 'box'], [part, 3, 'shelf']])
  assert.ok(store.undo())
  assert.deepEqual(store.undo()?.ids, prior)
  distribution(f, original)
})

test('invalid portions and a draft made before another store moved the source write nothing', t => {
  const f = fixture(t)
  const {store, ledger, open} = f
  const draft = draftFor(store)
  const before = ledger.log()
  for (const n of [0, -1, 1.5, 10, 11]) assert.throws(() => transfer(store, draft, {n}), /количество/)
  assert.throws(() => transfer(store, draft, {place:'box'}), /другое место/)
  assert.deepEqual(ledger.log(), before)
  save(open(), [seen('lot', 'desk')])
  const current = ledger.log()
  assert.throws(() => transfer(store, draft), /Список изменился/)
  assert.deepEqual(ledger.log(), current)
  assert.equal(store.undoable, null)
  distribution(f, [['lot', 10, 'desk']])
})

test('a cached revision cannot commit a split after another store has written', t => {
  const f = fixture(t)
  const snapshot = JSON.stringify({gen:'personal', events:f.ledger.log()})
  const stale = f.open(() => snapshot)
  const draft = draftFor(stale)
  save(f.store, [seen('lot', 'desk')])
  const current = f.ledger.log()
  assert.throws(() => transfer(stale, draft), /Перенос не подтверждён/)
  assert.deepEqual(f.ledger.log(), current)
  assert.equal(stale.undoable, null)
  assert.deepEqual(stale.log, JSON.parse(snapshot).events)
  distribution(f, [['lot', 10, 'desk']])
})

test('a disputed portion re-enters the remaining list but cannot be moved until resolved', t => {
  const f = fixture(t)
  const {store} = f
  const part = transfer(store, draftFor(store))
  const dispute = save(store, [{kind:'absent', item:part, place:'shelf'}])
  const {inv, trips} = f.open().view
  const bags = tripBags(trips)
  progress({inv, trips}, 2, 'lot', part)
  assert.deepEqual(placementFor(inv, bags)([inv.items.get(part)]), [])
  assert.equal(preparePortion(store, store.view.inv.items.get(part)), null)
  assert.throws(() => planMove(inv, {ids:[part], dest:'desk', bags}), /уточни место/)
  assert.deepEqual(store.undo()?.ids, dispute)
  progress(f.open().view, 2, 'lot')
  distribution(f, [['lot', 7, 'box'], [part, 3, 'shelf']])
})

test('another store moving either side blocks undo of the entire transfer', t => {
  for (const movePart of [true, false]) {
    const f = fixture(t)
    const part = transfer(f.store, draftFor(f.store))
    const other = f.open()
    const id = movePart ? part : 'lot'
    save(other, planMove(other.view.inv, {ids:[id], dest:'desk'}).events)
    const current = f.ledger.log()
    assert.equal(f.store.undo(), null)
    assert.ok(f.store.undoError)
    assert.deepEqual(f.ledger.log(), current)
    distribution(f, [['lot', 7, movePart ? 'box' : 'desk'], [part, 3, movePart ? 'desk' : 'shelf']])
  }
})

test('active trip protects the pocket, its contents and the enclosing box until return', t => {
  const {store, open} = fixture(t)
  save(store, [{kind:'trip.plan', trip:'route', title:'Поездка', bag:'bag', need:[]}])
  const draft = draftFor(store)
  for (const place of ['bag', 'pocket']) {
    assert.throws(() => transfer(store, draft, {place}), /другое место/)
  }
  save(store, [{kind:'trip.need', trip:'route', item:'lot'}])
  assert.equal(draftFor(store), null)
  progress(store.view, 1, 'lot')
  save(store, [{kind:'packed', item:'lot', place:'pocket', leg:'out', trip:'route'}])
  const active = current => {
    const {inv, trips} = current.view
    const bags = tripBags(trips)
    assert.deepEqual(bags, ['bag'])
    assert.deepEqual(tripCheck(inv, trips.get('route')).packed, ['lot'])
    assert.equal(draftFor(current), null)
    progress(current.view, 0)
    assert.deepEqual(placementFor(inv, bags)([inv.items.get('lot')]), [])
    assert.throws(() => planMove(inv, {ids:['lot'], dest:'desk', bags}), /В сборах/)
    assert.throws(() => planMove(inv, {ids:['lot'], dest:'pocket', bags}), /Выбери место/)
    assert.throws(() => planBox(inv, 'case', 'b', bags), /активных сборов/)
  }
  active(open())
  const home = save(store, [{kind:'trip.home', trip:'route'}])
  progress(open().view, 1, 'lot')
  const bags = tripBags(store.view.trips)
  assert.deepEqual(bags, [])
  const inv = store.view.inv
  const [suggestion] = placementFor(inv, bags)([inv.items.get('lot')])
  assert.equal(suggestion?.id, 'shelf')
  const move = planMove(inv, {ids:['lot'], dest:suggestion.id, bags})
  assert.equal(move.units, 10)
  save(store, move.events)
  progress(open().view, 1)
  assert.ok(store.undo())
  assert.deepEqual(store.undo()?.ids, home)
  active(open())
})
