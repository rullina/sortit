import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { connect } from './cloud.js'

function fakeDb() { // the smallest thing that behaves like the store of a page
  const docs = new Map(), subs = new Set(); let writes = 0
  const doc = id => ({ id: id.split('/').at(-1), exists: docs.has(id), data: () => docs.get(id) && JSON.parse(docs.get(id)), metadata: { fromCache: false } })
  const tell = () => { for (const f of subs) queueMicrotask(f) }
  const ref = path => ({ async set(v) { writes++; docs.set(path, JSON.stringify(v)); tell() }, onSnapshot(next) { const f = () => subs.has(f) && next(doc(path)); subs.add(f); queueMicrotask(f); return () => subs.delete(f) } })
  return { docs, get writes() { return writes }, doc: ref, collection: path => ({ doc: id => ref(path + '/' + id), onSnapshot(next) { const f = () => subs.has(f) && next({ docs: [...docs.keys()].filter(k => k.startsWith(path + '/')).sort().map(doc), metadata: { fromCache: false } }); subs.add(f); queueMicrotask(f); return () => subs.delete(f) } }) }
}
const memory = () => { let raw = null; return { read: () => raw, write: v => { raw = v } } }, settle = () => new Promise(r => setTimeout(r, 20))
const seed = [{ id: 'seed-0', kind: 'place.add', place: 'home', parent: null, label: 'Дом', at: '2026-01-01T00:00:00Z' }, { id: 'seed-1', kind: 'item.add', item: 'keys', label: 'Ключи', at: '2026-01-01T00:00:00Z' }]
const open = db => { const s = createStore(memory()); s.replace(seed); return { s, go: device => connect(s, db, { device }) } }

test('looking around saves nothing, the first record saves everything', async () => {
  const db = fakeDb(), a = open(db); await a.go('a'); await settle(); assert.equal(db.writes, 0)
  a.s.send({ kind: 'seen', item: 'keys', place: 'home' }); await settle(); assert.ok(db.docs.has('head/current')); assert.equal([...db.docs].filter(([k]) => k.startsWith('gens/')).flatMap(([, v]) => JSON.parse(v).events).length, 3)
})
test('a second browser opens the same log and both keep all records', async () => {
  const db = fakeDb(), a = open(db), b = open(db); await a.go('a'); await settle(); a.s.send({ kind: 'seen', item: 'keys', place: 'home' }); await settle(); await b.go('b'); await settle()
  assert.equal(b.s.gen, a.s.gen); assert.equal(b.s.log.length, 3); a.s.send({ kind: 'item.add', item: 'x', label: 'А' }); b.s.send({ kind: 'item.add', item: 'y', label: 'Б' }); await settle(); await settle()
  assert.equal(a.s.view.inv.items.size, 3); assert.deepEqual(new Set(a.s.log.map(e => e.id)), new Set(b.s.log.map(e => e.id)))
  const n = db.writes; await settle(); assert.equal(db.writes, n, 'quiet when nothing changes')
})
test('starting over reaches the other browser and does not mix with the old log', async () => {
  const db = fakeDb(), a = open(db), b = open(db); await a.go('a'); await settle(); a.s.send({ kind: 'seen', item: 'keys', place: 'home' }); await settle(); await b.go('b'); await settle()
  a.s.replace(seed.slice(0, 1)); await settle(); await settle(); assert.equal(b.s.log.length, 1); b.s.send({ kind: 'item.add', item: 'z', label: 'В' }); await settle(); await settle(); assert.equal(a.s.log.length, 2)
})
test('records made here before the first meeting are handed over, not dropped', async () => {
  const db = fakeDb(), a = open(db), b = open(db); await a.go('a'); await settle(); a.s.send({ kind: 'seen', item: 'keys', place: 'home' }); await settle()
  b.s.send({ kind: 'item.add', item: 'lost', label: 'Г' }); let kept = null; await connect(b.s, db, { device: 'b', onForeign: t => { kept = t } }); await settle(); assert.match(kept, /lost/); assert.equal(b.s.gen, a.s.gen)
})
