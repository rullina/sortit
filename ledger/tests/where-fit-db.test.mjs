import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openLedger } from '../store.mjs'
import { project } from '../../inventory/index.js'
import { createStore, readBackup } from '../../web/store.js'

const box = { kind:'place.add', place:'b', label:'Коробка', type:'box',
  innerMm:[300, null, 147.5], outerMm:[310, 210, 150] }
const item = { kind:'item.add', item:'i', label:'Свеча' }
const edit = { kind:'place.edit', place:'b' }
const seen = { kind:'seen', item:'i', place:'b', source:'tap' }
const guard = { guardUndo:true }
const now = () => '2026-12-23T18:00:00.000Z'
let seq = 0
const append = (db, ...events) => db.write({ action:'append', revision:db.log().length,
  events: events.map(e => ({ id:String(++seq), received:now(), ...e })) })
const tab = (db, commit) => createStore({
  read:() => JSON.stringify({ events:db.log() }),
  commit:commit || ((events,revision) => db.write({ action:'append', events, revision }))
}, { now })
function memory(t) {
  const db = openLedger(':memory:')
  t.after(() => db.close())
  return db
}

test('matching projections preserve W,D,H across SQLite, replay and backup without changing bags', t => {
  const db = memory(t), a = tab(db)
  const bag = { kind:'place.add', place:'bag', label:'Сумка', type:'bag', sizeMm:[500,250,400] }
  const rows = [box, bag, ...['shelf', 'cabinet', 'surface'].map(type =>
    ({ kind:'place.add', place:type, type, label:type, innerMm:[999999.5, null, 0.1] }))]
  assert.equal(a.send(rows.map(e => ({...e, fitStamp:0}))).saved, true)
  const backup = readBackup(a.export())
  assert.deepEqual(backup.bad, [])
  const saved = project(db.log()).places
  for (const view of [saved, a.view.inv.places, project(backup.events).places]) {
    assert.deepEqual(view.get('b').innerMm, box.innerMm)
    assert.deepEqual(view.get('b').outerMm, box.outerMm)
    assert.equal(view.get('b').sizeMm, undefined)
    assert.deepEqual(view.get('bag').sizeMm, bag.sizeMm)
    assert.equal(view.get('bag').innerMm, undefined)
    for (const e of rows.slice(2)) assert.deepEqual(view.get(e.place).innerMm, e.innerMm)
  }
})

test('reject malformed dimensions and wrong types in the client and the ledger', t => {
  const db = memory(t), a = tab(db)
  const invalid = [0, '', {}, [], [1,2], [1,2,3,4], [1,,3], undefined,
    ...[0, -1, 1e6, Infinity, NaN, true, '12', {}, undefined].map(v => [1,v,3])]
  const events = [
    ...invalid.flatMap(v => [{...box, innerMm:v}, {...box, outerMm:v}]),
    ...['bag', 'room', 'zone', undefined, null, 5, ['box']].map(type => ({...box, type, outerMm:null})),
    ...['shelf', 'cabinet', 'surface'].map(type => ({...box, type})),
    {...box, innerMm:[311,null,null]}, {...box, innerMm:[null,211,null]}, {...box, innerMm:[null,null,151]},
    {...item, innerMm:[1,2,3]}
  ]
  for (const e of events) {
    const result = a.send(e)
    assert.equal(result.saved, false)
    assert.match(result.message, /[а-я]/i)
    assert.throws(() => append(db,e), {status:400})
    assert.equal(db.log().length, 0)
  }
  assert.throws(() => db.write({ action:'save', revision:0, data:{ label:'Вещь', outerMm:[1,2,3] } }), {status:400})
  assert.equal(a.send({...box, innerMm:[null,null,null]}).saved, true)
})

test('validate merged fields on partial edits, clear incompatible dimensions and undo', t => {
  const db = memory(t), a = tab(db)
  append(db,box)
  for (const patch of [{outerMm:[299,null,null]}, {innerMm:[null,211,null]}, {type:'shelf'}, {type:'room',outerMm:null}]) {
    assert.equal(a.send({...edit, ...patch}).saved, false)
    assert.throws(() => append(db,{...edit, ...patch}), {status:400})
  }
  assert.equal(a.send({...edit, type:'shelf', outerMm:null}, 'Полка', guard).saved, true)
  assert.deepEqual(a.view.inv.places.get('b').innerMm, box.innerMm)
  assert.equal(a.send({...edit, type:'room', innerMm:null}, 'Комната', guard).saved, true)
  assert.equal(a.undo().note, 'Комната')
  assert.equal(a.view.inv.places.get('b').outerMm, null)
  assert.equal(a.undo().note, 'Полка')
  assert.deepEqual(tab(db).view.inv.places.get('b').outerMm, box.outerMm)
})

test('two SQLite windows reject stale forms even after a fresh read and guard a place edit', () => {
  const dir = mkdtempSync(fileURLToPath(new URL('./.fit-test-', import.meta.url)))
  const file = join(dir,'scratch.sqlite')
  const first = openLedger(file), second = openLedger(file)
  try {
    append(first,box,item)
    const a = tab(first), b = tab(second), fitStamp = b.log.length
    assert.equal(a.send({...edit, innerMm:[280,201,null], fitStamp}, 'Замер', guard).saved, true)
    for (const action of [edit, {...box, place:'other'}, {kind:'item.edit',item:'i',sizeMm:[1,2,3]}, seen]) {
      const stale = {...action, fitStamp}
      assert.equal(b.send(stale).reason, 'stale-fit')
      assert.throws(() => append(second, stale), {status:409})
    }
    for (const stamp of [null, undefined, '3', -1, 3.1]) {
      assert.equal(b.send({...edit,fitStamp:stamp}).reason, 'stale-fit')
      assert.throws(() => append(second,{...edit,fitStamp:stamp}), {status:409})
    }
    assert.equal(first.log().length, 3)
    assert.equal(b.send({...seen, fitStamp:b.log.length}, 'Положил', guard).saved, true)
    assert.equal(a.undo(), null)
    assert.match(a.undoError, /изменились/)
    assert.equal(b.undo().note, 'Положил')
    assert.equal(b.send({...edit, innerMm:[270,201,110], fitStamp:b.log.length}, 'Другой замер', guard).saved, true)
    assert.equal(a.undo(), null)
    assert.deepEqual(project(first.log()).places.get('b').innerMm,[270,201,110])
  } finally {
    first.close()
    second.close()
    unlinkSync(file)
    rmdirSync(dir)
  }
})

test('a stale mixed batch or invalid second edit leaves no partial writes', t => {
  const db = memory(t), a = tab(db)
  append(db,box,item)
  const before = db.log()
  const first = {...edit, outerMm:[300,210,150],fitStamp:2}
  for (const last of [{...seen,fitStamp:3}, {...edit,innerMm:[301,null,null],fitStamp:2}]) {
    assert.equal(a.send([first,last]).saved, false)
    assert.throws(() => append(db,first,last), {status:last.kind === 'seen' ? 409 : 400})
    assert.deepEqual(db.log(),before)
  }
  assert.equal(a.send([first,{...seen,fitStamp:2}], 'Вместе', guard).saved, true)
  assert.equal(a.undo().note,'Вместе')
  assert.deepEqual(project(db.log()).places.get('b').outerMm,box.outerMm)
})

test('offline stores honor the same stale form and explicit undo guard', () => {
  let log = null
  const storage = {read:() => log, write:text => { log = text }}
  const a = createStore(storage,{now})
  assert.equal(a.send([box,item]).saved,true)
  const b = createStore(storage,{now})
  assert.equal(a.send({...edit,innerMm:[100,100,100],fitStamp:2},'Замер',guard).saved,true)
  assert.equal(b.send({...seen,fitStamp:2}).reason,'stale-fit')
  assert.equal(b.send({...seen,fitStamp:3},'Положил',guard).saved,true)
  assert.equal(a.undo(),null)
  assert.match(a.undoError,/изменились/)
  assert.deepEqual(a.view.inv.places.get('b').innerMm,[100,100,100])
})

test('SQLite rolls back an insert failure after the first row and permits another write', t => {
  const db = memory(t)
  db.db.exec("CREATE TEMP TRIGGER fail BEFORE INSERT ON ledger WHEN (SELECT count(*) FROM ledger) > 0 BEGIN SELECT RAISE(ABORT,'scratch failure'); END")
  assert.throws(() => append(db,box,item), /scratch failure/)
  assert.deepEqual(db.log(),[])
  assert.equal(append(db,box).revision,1)
})

test('an edit racing guarded undo fails the revision check and leaves the newer measurement intact', t => {
  const db = memory(t)
  append(db,box)
  const a = tab(db,(events,revision) => {
    if (events[0].kind === 'void') append(db,{...edit, innerMm:[120,null,null]})
    db.write({action:'append', events, revision})
  })
  assert.equal(a.send({...edit,innerMm:[250,null,null]}, 'Замер', guard).saved,true)
  assert.equal(a.undo(), null)
  assert.match(a.undoError, /изменился/)
  assert.deepEqual(project(db.log()).places.get('b').innerMm,[120,null,null])
})
