import test from 'node:test'
import assert from 'node:assert/strict'
import { personalStorage } from '../../web/personal.js'
import { createStore } from '../../web/store.js'
import { fitPlaces, recordPlacement, refreshFit } from '../../web/fit-places.js'

// Two independent window caches share one synthetic, revision-checked HTTP log.
async function windows(t) {
  const events = [
    { id: '1', kind: 'place.add', place: 'room', label: 'Комната', type: 'room' },
    { id: '2', kind: 'place.add', place: 'p', parent: 'room', label: 'Полка', type: 'shelf', innerMm: [30, 20, 10] },
    { id: '3', kind: 'item.add', item: 'i', label: 'Футляр', sizeMm: [20, 10, 5] }
  ]
  const posts = [], api = { events, posts, online: true, reads: 0 }
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, '/events')
    api.reads++
    return { ok: api.online, json: async () => ({ events: structuredClone(events) }) }
  })
  const xhr = Object.getOwnPropertyDescriptor(globalThis, 'XMLHttpRequest')
  t.after(() => {
    if (xhr) Object.defineProperty(globalThis, 'XMLHttpRequest', xhr)
    else delete globalThis.XMLHttpRequest
  })
  globalThis.XMLHttpRequest = class {
    open(method, url, async) { assert.deepEqual([method, url, async], ['POST', '/api', false]) }
    setRequestHeader() {}
    send(raw) {
      const batch = JSON.parse(raw)
      posts.push(batch)
      if (batch.revision !== events.length) {
        this.status = 409
        this.responseText = JSON.stringify({ error: 'Список изменился.' })
        return
      }
      events.push(...batch.events)
      this.status = 200
      this.responseText = JSON.stringify({ revision: events.length })
    }
  }
  const a = createStore(await personalStorage()), b = createStore(await personalStorage())
  return { a, b, api }
}

const edit = (store, width) => ({
  kind: 'place.edit', place: 'p', innerMm: [width, 20, 10], fitStamp: store.log.length
})
const measure = store => fitPlaces(store.view.inv, 'i')[0]
const confirm = store => recordPlacement(store.view.inv, 'i', 'p', {}, store.log.length)

test('returning to the chooser refreshes a stale edit without resubmitting and permits a fresh measurement', async t => {
  const { a, b, api } = await windows(t)
  const draft = edit(a, 25)
  assert.equal(b.send(edit(b, 18)).saved, true)
  assert.equal(a.send(draft).saved, false)
  assert.equal(api.posts.length, 2)
  assert.equal(api.events.length, 4)
  await refreshFit({ store: a })
  assert.equal(api.posts.length, 2)
  assert.equal(measure(a).state, 'blocked')
  assert.equal(measure(a).gaps[0], -2)
  assert.equal(a.send(draft).reason, 'stale-fit')
  assert.equal(api.posts.length, 2)
  assert.equal(a.send(edit(a, 24)).saved, true)
  assert.deepEqual(api.posts.map(p => p.revision), [3, 3, 4])
  assert.deepEqual(api.events.slice(3).map(e => e.innerMm[0]), [18, 24])
  assert.equal(measure(a).state, 'fits')
})

test('a rejected confirmation never becomes a sighting, even if the first refresh fails', async t => {
  const { a, b, api } = await windows(t)
  const pending = confirm(a)
  assert.equal(b.send(edit(b, 18)).saved, true)
  assert.equal(a.send(pending).saved, false)
  const reads = api.reads
  api.online = false
  await refreshFit({ store: a }).catch(error => assert.match(error.message, /прочитать личную базу/))
  assert.equal(api.reads, reads + 1)
  assert.equal(api.posts.length, 2)
  api.online = true
  await refreshFit({ store: a })
  assert.equal(measure(a).state, 'blocked')
  assert.throws(() => confirm(a), /размеры/)
  assert.equal(a.send(pending).reason, 'stale-fit')
  assert.equal(api.posts.length, 2)
  assert.equal(api.events.some(e => e.kind === 'seen'), false)
  assert.equal(a.view.inv.sightings.size, 0)
})
