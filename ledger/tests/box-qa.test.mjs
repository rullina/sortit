import test from 'node:test'
import assert from 'node:assert/strict'
import { openLedger } from '../store.mjs'
import { locate } from '../../inventory/index.js'
import { createStore } from '../../web/store.js'
import { planBox } from '../../web/unpack.js'
import { boxReview, planReview } from '../../web/box-review.js'

const place = (place, parent, type) => ({ kind: 'place.add', place, parent, type, label: place })
const seen = (item, place) => ({ kind: 'seen', item, place })
const rows = review => review.rows.map(r => r.id).sort()
const checked = review => review.rows.filter(r => r.checked).map(r => r.id).sort()
const zones = events => events.filter(e => e.kind === 'zone.checked').map(e => e.zone)
const observations = events => events.filter(e => ['seen', 'absent'].includes(e.kind))
  .map(e => [e.kind, e.item, e.place])

function setup(t) {
  const ledger = openLedger(':memory:')
  t.after(() => ledger.close())
  const open = () => createStore({
    read: () => JSON.stringify({ gen: 'box-qa', events: ledger.log() }),
    commit: (events, revision) => ledger.write({ action: 'append', events, revision })
  })
  const store = open()
  function save(events, from = store) {
    const result = from.send(events, 'QA', { guardUndo: true })
    assert.equal(result.saved, true, result.message || result.reason)
    assert.equal(result.ids.length, events.length)
  }
  save([
    place('home', null, 'home'), place('hall', 'home', 'room'), place('study', 'home', 'room'),
    place('box', 'hall', 'box'), place('other', 'hall', 'box'),
    { kind: 'item.add', item: 'cord', label: 'Кабель', count: 3 },
    { kind: 'item.add', item: 'lamp', label: 'Лампа' },
    { kind: 'item.add', item: 'book', label: 'Книга' },
    seen('cord', 'box'), seen('lamp', 'box'), seen('book', 'other')
  ])
  const read = (from = store) => boxReview(from.log, 'box')
  const plan = (selected, opts = {}) => {
    const { stamp, note } = read()
    return planReview(store.log, 'box', { stamp, selected, note, finish: false, ...opts })
  }
  return { store, open, save, read, plan }
}

test('partial review survives restarting the store without observing skipped cards', t => {
  const { store, open, save, read, plan } = setup(t)
  const before = locate(store.view.inv, 'lamp')
  const events = plan(['cord'], { note: 'Осталась лампа' })
  assert.deepEqual(observations(events), [['seen', 'cord', 'box']])
  assert.deepEqual(zones(events), [])
  save(events)
  const restart = open(), state = read(restart)
  assert.deepEqual([state.active, state.done, state.changed], [true, false, false])
  assert.deepEqual([state.checked, state.total, state.note], [1, 2, 'Осталась лампа'])
  assert.deepEqual(rows(state), ['cord', 'lamp'])
  assert.deepEqual(checked(state), ['cord'])
  assert.equal(state.rows.find(r => r.id === 'cord').count, 3)
  assert.deepEqual(locate(restart.view.inv, 'lamp'), before)
  assert.deepEqual(checked(boxReview(restart.log, 'other')), [])
})

test('a note alone starts a review and editing it preserves earlier confirmations', t => {
  const { open, save, read, plan } = setup(t)
  const start = plan([], { note: 'Начать снизу' })
  assert.deepEqual([...observations(start), ...zones(start)], [])
  save(start)
  const first = read(open())
  assert.deepEqual([first.active, first.done, first.checked, first.note], [true, false, 0, 'Начать снизу'])
  save(plan(['lamp']))
  const edit = plan([], { note: 'Проверить кабель' })
  assert.deepEqual([...observations(edit), ...zones(edit)], [])
  save(edit)
  const state = read(open())
  assert.deepEqual([state.note, checked(state)], ['Проверить кабель', ['lamp']])
})

test('moving the entire box preserves its partial review', t => {
  const { store, open, save, read, plan } = setup(t)
  save(plan(['cord'], { note: 'Второй слой' }))
  save(planBox(store.view.inv, 'box', 'study').events)
  const restart = open(), state = read(restart)
  assert.equal(restart.view.inv.places.get('box').parent, 'study')
  assert.deepEqual([state.active, state.changed, state.note, checked(state)], [true, false, 'Второй слой', ['cord']])
  assert.equal(locate(restart.view.inv, 'cord').place, 'box')
})

test('changed contents in a second window invalidate the displayed stamp', t => {
  const { store, open, save, read, plan } = setup(t)
  save(plan(['cord']))
  const { stamp } = read()
  save([seen('book', 'box')], open())
  store.sync()
  assert.deepEqual(rows(read()), ['book', 'cord', 'lamp'])
  assert.equal(read().changed, true)
  assert.throws(() => plan(['lamp'], { stamp }))
  assert.deepEqual(zones(open().log), [])
})

test('a count edit reopens a completed review and invalidates only that confirmation', t => {
  const { open, save, read, plan } = setup(t)
  save(plan(['cord', 'lamp'], { finish: true }))
  save([{ kind: 'item.edit', item: 'cord', count: 4 }])
  const state = read(open())
  assert.deepEqual([state.changed, state.active, state.done, checked(state)], [true, true, false, ['lamp']])
  assert.throws(() => plan([], { finish: true }))
})

test('the inner box has a separate review and a disputed card blocks completion', t => {
  const { open, save, read, plan } = setup(t)
  save([place('inner', 'box', 'box'), seen('book', 'inner'), { kind: 'absent', item: 'lamp', place: 'box' }])
  assert.deepEqual(rows(read()), ['cord', 'lamp'])
  assert.ok(read().rows.find(r => r.id === 'lamp').blocked)
  assert.throws(() => plan(['book']))
  assert.throws(() => plan(['lamp']))
  assert.throws(() => plan(['cord'], { finish: true }))
  save(plan(['cord']))
  const restart = open()
  assert.deepEqual(rows(boxReview(restart.log, 'inner')), ['book'])
  assert.ok(locate(restart.view.inv, 'lamp').doubt)
  assert.deepEqual(zones(restart.log), [])
})

test('a plan made before another window adds a card cannot commit after store sync', t => {
  const { store, open, save, plan } = setup(t)
  const pending = plan(['cord', 'lamp'], { finish: true })
  save([seen('book', 'box')], open())
  const before = open().log
  const result = store.send(pending, 'QA', { guardUndo: true })
  assert.equal(result.saved, false)
  assert.deepEqual(open().log, before)
})

test('Ctrl+Z cannot invalidate a review completed in another window', t => {
  const { store, open, save, read, plan } = setup(t)
  save(plan(['cord']))
  save(plan(['lamp'], { finish: true }), open())
  const before = open().log
  assert.equal(read(open()).done, true)
  assert.equal(store.undo(), null)
  assert.ok(store.undoError)
  assert.deepEqual(open().log, before)
})

test('invalid selections and an incomplete finish are rejected before saving', t => {
  const { save, plan } = setup(t)
  for (const selection of [['book'], ['missing'], ['cord', 'cord']]) {
    assert.throws(() => plan(selection))
  }
  assert.throws(() => plan(['cord'], { finish: true }))
  save(plan(['cord']))
  assert.throws(() => plan(['cord']))
  assert.throws(() => plan([], { finish: true }))
})

test('checking the last card still requires explicit completion, with no duplicate sightings', t => {
  const { open, save, read, plan } = setup(t)
  save(plan(['cord']))
  const last = plan(['lamp'])
  assert.deepEqual(observations(last), [['seen', 'lamp', 'box']])
  save(last)
  const full = read(open())
  assert.deepEqual([full.active, full.done, full.checked, full.total], [true, false, 2, 2])
  assert.deepEqual(zones(open().log), [])
  const finish = plan([], { finish: true })
  assert.deepEqual(observations(finish), [])
  save(finish)
  const restart = open()
  assert.deepEqual(zones(restart.log), ['box'])
  assert.equal(read(restart).done, true)
})

test('Ctrl+Z undoes the final confirmation and zone as one action, then the first partial', t => {
  const { store, open, save, read, plan } = setup(t)
  const original = store.view.inv
  save(plan(['cord'], { note: 'Осталась лампа' }))
  const partial = store.view.inv
  save(plan(['lamp'], { finish: true, note: 'Готово' }))
  assert.equal(read(open()).done, true)
  const finalIds = store.undoable.ids
  const zone = store.log.find(e => e.kind === 'zone.checked')
  assert.ok(zone && finalIds.includes(zone.id))
  assert.ok(store.undo())
  const restart = open(), restored = read(restart)
  assert.deepEqual([restored.active, restored.done, restored.note, checked(restored)],
    [true, false, 'Осталась лампа', ['cord']])
  assert.ok(restart.view.inv.voided.has(zone.id))
  assert.deepEqual(locate(restart.view.inv, 'lamp'), locate(partial, 'lamp'))
  assert.ok(store.undo())
  const initial = read(open())
  assert.deepEqual([initial.active, initial.done, initial.checked], [false, false, 0])
  assert.deepEqual(locate(open().view.inv, 'cord'), locate(original, 'cord'))
})


import {entries} from '../../web/journal.js'

test('review transaction rejects false totals, nested edits, excessive notes and selective undo',t=>{
 const {store,save,plan,read}=setup(t)
 const a=plan(['cord'],{note:'Дальше под полотенцем'})
 const before=store.log.length
 const mark=a.at(-1)
 for(const patch of [{checked:['cord','lamp']},{note:'x'.repeat(181)},{span:12},{complete:true},{note:'one\ntwo'}]){
   assert.equal(store.send([a[0],{...mark,...patch}]).ok,false)
   assert.equal(store.log.length,before)
 }
 save(a)
 assert.equal(store.send([{kind:'void',of:store.log.at(-2).id}]).ok,false)
 assert.equal(read().checked,1)
 assert.ok(store.undo())
 assert.equal(read().active,false)
})

test('new pass cancels old checked status, empty box stays unverified until explicit finish',t=>{
 const {store,save,plan,read}=setup(t)
 save(plan(['cord','lamp'],{finish:true}))
 assert.ok(store.view.care.done.has('zone:box'))
 save(plan([],{note:'Новый проход'}))
 assert.equal(store.view.care.done.has('zone:box'),false)
 assert.equal(read().checked,0)
 save([seen('cord','other'),seen('lamp','other')])
 assert.ok(read().changed)
 save(plan([],{note:'Осталось дно'}))
 assert.deepEqual([read().active,read().total,read().done],[true,0,false])
 save(plan([],{finish:true}))
 assert.equal(read().done,true)
})

test('a different count resets only that row and moving out and back invalidates a sighting',t=>{
 const {save,plan,read}=setup(t)
 save(plan(['cord','lamp'],{note:'На дне'}))
 save([{kind:'item.edit',item:'cord',count:2}])
 assert.deepEqual(checked(read()),['lamp'])
 assert.equal(read().changed,true)
 save([seen('lamp','other'),seen('lamp','box')])
 assert.deepEqual(checked(read()),[])
 assert.equal(read().note,'На дне')
})

test('nested travel bag blocks the check without changing the trip',t=>{
 const {store,save,plan}=setup(t)
 save([place('bag','box','bag'),{kind:'trip.plan',trip:'day',bag:'bag',title:'День'}])
 const before=store.log.length
 assert.throws(()=>plan(['lamp']))
 assert.equal(before,store.log.length)
})

test('journal groups the exact transaction, independently of timestamps and unrelated neighbors',t=>{
 const {store,save,plan}=setup(t)
 save(plan(['cord','lamp'],{note:'У книг'}))
 const recent=entries(store.log,()=> 'Коробка').find(g=>g.events.some(e=>e.kind==='box.review'))
 assert.deepEqual(recent.events.map(e=>e.kind),['seen','seen','box.review'])
 assert.ok(recent.text.includes('У книг'))
 assert.equal(recent.loose,false)
})
