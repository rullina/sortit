// Exercise the desktop service, independently of the historical browser-only replay.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { service } from '../server.mjs'

test('one revision wins each competing desktop write and the winner survives reopening SQLite', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sortit-race-'))
  const db = join(dir, 'synthetic.sqlite')
  let server, origin
  async function start() {
    server = service(db, { layout: { rooms: [], name: 'Пример' } })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    origin = 'http://127.0.0.1:' + server.address().port
  }
  async function stop() {
    if (!server?.listening) return
    const closed = once(server, 'close')
    server.close()
    await closed
  }
  async function read(path) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 200)
    return response.json()
  }
  const snapshot = () => Promise.all(['/events', '/api', '/passport'].map(read))
  async function compete(path, request) {
    const revisions = await Promise.all([read(path), read(path)])
    assert.deepEqual(revisions[0], revisions[1])
    const replies = await Promise.all(revisions.map(async (state, i) => {
      const response = await fetch(origin + path, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request(state, i))
      })
      await response.arrayBuffer()
      return response.status
    }))
    assert.deepEqual(replies.toSorted(), [200, 409])
    return replies.indexOf(200)
  }
  try {
    await start()
    const labels = ['Книга', 'Свеча']
    const winner = await compete('/api', (state, i) => ({
      action: 'append', revision: state.revision,
      events: [{ id: 'event-' + i, item: 'item-' + i, kind: 'item.add', label: labels[i],
        received: '2026-12-31T10:00:00.000Z' }]
    }))
    const id = 'item-' + winner
    const initial = await snapshot()
    assert.deepEqual(initial[0].events.map(event => event.item), [id])
    await stop()
    await start()
    assert.deepEqual(await snapshot(), initial)
    const edits = ['Первое имя', 'Второе имя']
    const card = await compete('/api', (state, i) => ({
      action: 'save', revision: state.revision, id, data: { label: edits[i] }
    }))
    const home = await compete('/passport', (state, i) => ({
      op: 'card', kind: 'home', id: 'home', rev: state.cards.find(c => c.id === 'home').rev,
      data: { title: edits[i] }
    }))
    const committed = await snapshot()
    assert.equal(committed[1].rows.length, 1)
    assert.equal(committed[1].rows.find(row => row.id === id).label, edits[card])
    assert.equal(committed[2].cards.find(c => c.id === 'home').data.title, edits[home])
    await stop()
    await start()
    assert.deepEqual(await snapshot(), committed)
  } finally {
    await stop()
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
})
