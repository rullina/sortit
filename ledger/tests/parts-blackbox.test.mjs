import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openLedger } from '../store.mjs'
import { locate, project } from '../../inventory/index.js'
import { createStore } from '../../web/store.js'

const now = () => '2026-12-29T12:00:00.000Z'
const add = (item, label, fields) => ({ kind:'item.add', item, label, ...fields })
const edit = (item, fields) => ({ kind:'item.edit', item, ...fields })
const seen = (item, place) => ({ kind:'seen', item, place, source:'tap' })

function append(db, ...batch) {
  const revision = db.log().length
  const events = batch.map((e, i) => ({ id:`row-${revision + i}`, received:now(), ...e }))
  db.write({ action:'append', revision, events })
  return events
}

function scratch(t) {
  const dir = mkdtempSync(fileURLToPath(new URL('./.parts-test-', import.meta.url)))
  const file = join(dir, 'scratch.sqlite')
  let db = openLedger(file)
  t.after(() => {
    db.close()
    unlinkSync(file)
    rmdirSync(dir)
  })
  append(db,
    { kind:'place.add', place:'shelf', label:'Полка', type:'shelf' },
    { kind:'place.add', place:'box', label:'Коробка', type:'box' },
    add('radio', 'Рация'), add('dock', 'Зарядная станция'), add('lamp', 'Фонарь'),
    add('wire', 'Кабель'), add('clip', 'Зажим', { fits:'radio' }),
    seen('radio', 'shelf'), seen('wire', 'box'), { kind:'attached', item:'clip', to:'radio' })
  function reopen() {
    db.close()
    db = openLedger(file)
    return db
  }
  return { db, reopen }
}

// Omit commit to test client rejection independently of ledger validation.
const client = (db, commit) => createStore({
  read:() => JSON.stringify({ events:db.log() }), write() {}, commit
}, { now })
const connected = db => client(db, (events, revision) => db.write({ action:'append', revision, events }))
const views = db => [project(db.log()), client(db).view.inv]
const physical = state => ({
  sightings:state.sightings, hosts:state.hosts, doubts:state.doubts,
  locations:new Map([...state.items.keys()].map(id => [id, locate(state, id)]))
})

test('legacy cards replay without part metadata and keep their fit and attachment', t => {
  const { reopen } = scratch(t)
  for (const state of views(reopen())) {
    const clip = state.items.get('clip')
    assert.equal(clip.mystery ?? false, false)
    for (const field of ['partOf', 'notFor', 'transfer']) assert.deepEqual(clip[field] ?? [], [])
    assert.equal(clip.fits, 'radio')
    assert.equal(state.hosts.get('clip').to, 'radio')
    assert.equal(locate(state, 'clip').place, 'shelf')
    assert.equal(locate(state, 'wire').place, 'box')
  }
})

test('adding a card with a transfer decision leaves the referenced item in place', t => {
  const { db, reopen } = scratch(t)
  const transfer = [{ item:'wire', decision:'check' }]
  const before = physical(project(db.log()))
  const store = connected(db)
  assert.equal(store.send(add('kit', 'Набор', { transfer })).saved, true)
  before.locations.set('kit', null)
  for (const state of views(reopen())) {
    assert.deepEqual(state.items.get('kit').transfer, transfer)
    assert.deepEqual(physical(state), before)
  }
})

test('add and edit persist many-to-many links, rejections and transfer decisions without moving items', t => {
  const { db, reopen } = scratch(t)
  append(db, add('plug', 'Штекер', { mystery:true, notFor:['lamp'] }),
    add('cell', 'Аккумулятор', { partOf:['radio', 'dock'] }))
  const initial = project(db.log())
  assert.equal(initial.items.get('plug').mystery, true)
  assert.equal(locate(initial, 'cell'), null)
  const before = physical(initial)
  const transfer = [
    { item:'cell', decision:'keep' }, { item:'clip', decision:'check' }, { item:'wire', decision:'give' }
  ]
  const store = connected(db)
  const result = store.send([edit('wire', { partOf:['radio', 'dock'], notFor:['lamp'] }),
    edit('clip', { partOf:['dock'] }), edit('radio', { transfer }),
    edit('plug', { mystery:false, partOf:['dock'] })])
  assert.equal(result.saved, true, result.message || result.reason)
  append(db, edit('radio', { note:'Комплект' }), edit('wire', { note:'Запасной' }))
  for (const state of views(reopen())) {
    const items = state.items
    assert.equal(items.get('plug').mystery, false)
    assert.deepEqual(items.get('plug').notFor, ['lamp'])
    assert.deepEqual(items.get('plug').partOf, ['dock'])
    for (const id of ['wire', 'cell']) assert.deepEqual([...items.get(id).partOf].sort(), ['dock', 'radio'])
    assert.deepEqual(items.get('wire').notFor, ['lamp'])
    assert.deepEqual([...items.get('radio').transfer].sort((a, b) => a.item.localeCompare(b.item)), transfer)
    assert.equal(items.get('clip').fits, 'radio')
    assert.deepEqual(items.get('clip').partOf, ['dock'])
    for (const item of items.values()) assert.ok(!item.retired, item.id)
    assert.deepEqual(physical(state), before)
  }
})

test('void restores previous links and decisions on replay without disturbing physical history', t => {
  const { db, reopen } = scratch(t)
  append(db, edit('wire', { mystery:true, notFor:['lamp'] }),
    edit('radio', { transfer:[{ item:'clip', decision:'keep' }] }))
  const before = project(db.log())
  const changes = append(db, edit('wire', { mystery:false, partOf:['radio'], notFor:['dock'] }),
    edit('radio', { transfer:[{ item:'clip', decision:'give' }] }))
  const changed = project(db.log())
  assert.deepEqual(changed.items.get('wire').partOf, ['radio'])
  assert.deepEqual(changed.items.get('radio').transfer, [{ item:'clip', decision:'give' }])
  append(db, ...changes.map(e => ({ kind:'void', of:e.id })))
  for (const state of views(reopen())) {
    assert.deepEqual(state.items, before.items)
    assert.deepEqual(physical(state), physical(before))
  }
})

function rejectBatch(db, event) {
  const before = db.log()
  const batch = [edit('dock', { note:'Проверка' }), event]
  const store = client(db)
  const label = JSON.stringify(event)
  assert.equal(store.send(batch).saved, false, label)
  assert.deepEqual(store.log, before, label)
  assert.throws(() => append(db, ...batch), err => err.status >= 400 && err.status < 500, label)
  assert.deepEqual(db.log(), before, label)
}

for (const kind of ['item.add', 'item.edit']) {
  test(`${kind} rejects invalid links and malformed fields atomically`, t => {
    const { db, reopen } = scratch(t)
    append(db, add('old', 'Магнитофон'), { kind:'item.retire', item:'old' })
    const target = kind === 'item.add' ? add('new', 'Разъём') : edit('wire')
    const reject = fields => rejectBatch(db, { ...target, ...fields })
    for (const field of ['partOf', 'notFor']) {
      for (const value of ['radio', ['radio', 'radio'], [target.item], ['old'], ['missing']]) {
        reject({ [field]:value })
      }
    }
    reject({ partOf:['dock', 'radio'], notFor:['lamp', 'radio'] })
    reject({ mystery:'true' })
    reject({ transfer:[{ item:'clip', decision:'sell' }] })
    reject({ transfer:[{ item:42, decision:'keep' }] })
    append(db, edit('dock', { note:'Проверка' }), { ...target, partOf:['radio'] })
    assert.deepEqual(project(reopen().log()).items.get(target.item).partOf, ['radio'])
  })
}

test('partial edits cannot contradict a previously saved link or rejection', t => {
  const { db } = scratch(t)
  append(db, edit('wire', { partOf:['radio'], notFor:['lamp'] }))
  rejectBatch(db, edit('wire', { notFor:['radio'] }))
  rejectBatch(db, edit('wire', { partOf:['lamp'] }))
})
