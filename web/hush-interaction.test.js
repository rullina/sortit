import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { check, depart, SETTLE } from '../trips/index.js'

// Resolve the same vendored UI modules as the offline page. No renderer is needed.
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const { imports } = JSON.parse(page.match(/<script type="importmap">(.*?)<\/script>/s)[1])
const hook = registerHooks({
  resolve(name, ctx, next) {
    return Object.hasOwn(imports, name)
      ? { shortCircuit: true, url: new URL(imports[name], import.meta.url).href }
      : next(name, ctx)
  }
})
const { evidence, findChoice, progress, reviewPage } = await import('./hush-interaction.js')
hook.deregister()

function setup() {
  let disk
  const store = createStore({ read: () => disk, write: text => { disk = text } })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need: ['stand', 'head'] } }))
  const send = event => assert.equal(store.send(event).ok, true)
  const read = () => {
    const { inv, trips } = store.view, trip = trips.get(demo.trip.trip)
    return { inv, trip, c: check(inv, trip) }
  }
  const pack = (item, leg = 'out') => send({ kind: 'packed', item, trip: demo.trip.trip, leg, place: item === 'head' ? 'front' : 'bag' })
  return { store, read, send, pack }
}

test('The guide never borrows a shelf from the usual home or a disputed attachment', () => {
  const { send, read } = setup(), inspect = () => evidence(read().inv, 'head')
  const shelf = read().inv.places.get('s03').label
  assert.equal(inspect().kind, 'direct')
  assert.ok(inspect().path.includes(shelf))
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(inspect().kind, 'area')
  assert.ok(!inspect().path.includes(shelf))
  send({ kind: 'absent', item: 'head', place: 'cab' })
  assert.equal(inspect().kind, 'disputed')
  assert.equal(inspect().path, undefined)
  send({ kind: 'attached', item: 'head', to: 'stand' })
  assert.equal(inspect().kind, 'host')
  send({ kind: 'absent', item: 'stand', place: 'corner' })
  assert.equal(inspect().kind, 'uncertain')
  assert.equal(inspect().path, undefined)
})

test('People, including nested loans, and missing records never offer a room target', () => {
  const { send, read } = setup()
  send({ kind: 'place.add', place: 'who', label: 'Example', type: 'person', parent: 'studio' })
  send({ kind: 'place.add', place: 'case', label: 'Case', type: 'box', parent: 'who' })
  send({ kind: 'seen', item: 'head', place: 'case' })
  const { inv } = read()
  assert.equal(evidence(inv, 'head').kind, 'person')
  assert.equal(evidence(inv, 'head').path, undefined)
  assert.equal(evidence(inv, 'missing').kind, 'unknown')
  assert.equal(findChoice([], null, null), undefined)
})

test('The review uses current required items and never checks the head with the stand', () => {
  const { read, pack, send, store } = setup()
  const start = read(), before = JSON.stringify(store.log)
  const live = [...start.inv.items.values()]
  assert.equal(findChoice(live, null, start.c).id, 'head')
  assert.equal(findChoice(live, 'stand', start.c).id, 'stand')
  assert.equal(findChoice(live.filter(i => i.id !== 'stand'), 'stand', start.c), undefined)
  const page = reviewPage(start.inv, start.c, null, true)
  assert.equal(page.next, 'stand')
  assert.equal(reviewPage(start.inv, start.c, page.next, true).next, 'head')
  assert.equal(JSON.stringify(store.log), before)
  pack('stand')
  const left = read()
  assert.equal(reviewPage(left.inv, left.c, 'stand', true).item, 'head')
  assert.deepEqual(progress(left.c), { total: 2, packed: 1, exceptions: 0, pending: 1 })
  pack('head')
  const out = read()
  assert.equal(reviewPage(out.inv, out.c, 'head', true), null)
  send(depart(out.inv, out.trip, 'out'))
  const back = read()
  assert.equal(progress(back.c).pending, 2)
  assert.ok(!reviewPage(back.inv, back.c, 'head', false).hint.includes(back.inv.places.get('front').label))
  pack('stand', 'back')
  send({ kind: 'trip.settle', trip: demo.trip.trip, leg: 'back', item: 'head', as: 'lost' })
  const lost = read()
  assert.deepEqual(progress(lost.c), { total: 2, packed: 1, exceptions: 1, pending: 0 })
  assert.equal(reviewPage(lost.inv, lost.c, null, false).hint, SETTLE.lost.label)
})
