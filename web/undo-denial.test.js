import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { locate, project } from '../inventory/index.js'
import { check, depart, fold } from '../trips/index.js'
import { createGuardedStore, createStore, readBackup } from './store.js'

const v1 = fromFixture(JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url))))
const plan = { id: 'plan', kind: 'trip.plan', trip: 'A', title: 'Test', bag: 'bag', need: ['stand', 'head'] }
const start = [...v1.slice(0, -4), plan], checks = v1.slice(-4).map(e => ({ ...e, trip: 'A' }))
const out = [...start, ...checks.slice(0, 2)]
const back = [...out, { id: 'd0', ...depart(project(out), fold(out).get('A'), 'out') }, ...checks.slice(2)]
const prior = JSON.stringify({
  format: 'sortit-log', version: 1, exported: '2026-01-01T00:00:00.000Z',
  events: [{ id: 'B', kind: 'item.add', item: 'B', label: 'B' }]
})
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8')
const undoButton = new Function('store', 'say',
  app.slice(app.indexOf('const REASONS ='), app.indexOf('const local =')) +
  app.slice(app.indexOf('  const undo ='), app.indexOf('  const jumpTo =')) + '\nreturn undo')

async function open(t, events) {
  const io = {
    disk: JSON.stringify({ format: 'sortit-log', version: 1, gen: 'fixture', events: events.slice(0, -1), sortitPriorV1: prior }),
    writes: 0,
    read() {
      if (this.deniedRead) throw Error('readback')
      return this.disk
    },
    write(text) {
      this.writes++
      if (this.mode === 'denied') throw Error('quota')
      if (this.mode === 'noop') return
      this.disk = this.alternate || text
      if (this.rewrite) this.disk = this.rewrite(JSON.parse(text))
      if (this.mode === 'readback') this.deniedRead = true
    }
  }
  const releases = [], notifications = [], notices = []
  const s = await createGuardedStore(io, 'fixture', {
    locks: { request: (key, options, cb) => Promise.resolve(cb({ key })) },
    onRelease: () => releases.push(JSON.parse(s.export()).events)
  })
  t.after(() => s.releaseWriter())
  const state = store => check(store.view.inv, store.view.trips.get('A'))
  assert.equal(state(s).ready, false)
  assert.deepEqual(state(s).missing.map(x => x.item), ['head'])
  assert.ok(s.send(events.at(-1), 'head').saved)
  assert.equal(state(s).ready, true)
  io.writes = 0
  s.subscribe(() => notifications.push(s.log.length))
  const click = undoButton(s, (text, kind, retry) => notices.push({ text, kind, retry }))
  const verify = ready => {
    const file = readBackup(s.export())
    assert.deepEqual(file.bad, [])
    const fresh = createStore({ read: () => io.disk })
    assert.equal(fresh.prior, prior)
    assert.equal(s.prior, prior)
    assert.deepEqual(s.log, fresh.log)
    assert.deepEqual(file.events, fresh.log)
    for (const store of [s, fresh]) assert.equal(state(store).ready, ready)
  }
  return { io, s, verify, click, releases, notifications, notices }
}

function repeatedRefusal(events, mode) {
  return async t => {
    const { io, s, click, notices, verify, notifications } = await open(t, events)
    io.disk = JSON.stringify(JSON.parse(io.disk), null, 2) // compare with the exact prewrite bytes
    const disk = io.disk, before = s.view, last = s.undoable
    io.mode = mode
    click()
    assert.equal(notices[0].kind, 'bad')
    assert.equal(notices[0].retry, true)
    assert.equal(s.undo(), null)
    assert.equal(io.disk, disk)
    assert.equal(s.view, before)
    assert.equal(s.undoable, last)
    assert.equal(s.trouble, 'write')
    assert.equal(s.readOnly, false)
    assert.deepEqual(notifications, [])
    verify(true)
    io.mode = null
    assert.equal(s.undo(), last)
    assert.equal(s.trouble, null)
    assert.equal(s.undo(), null)
    assert.equal(io.writes, 3)
    assert.deepEqual(notifications, [events.length + 1])
    assert.deepEqual(s.log.filter(e => e.kind === 'void').map(e => e.of), [events.at(-1).id])
    verify(false)
    // Reapply through the ordinary send API using a new event identity.
    const { id, ...report } = events.at(-1)
    assert.ok(s.send(report).saved)
    verify(true)
    click()
    assert.notEqual(notices.at(-1).kind, 'bad')
    assert.notEqual(notices.at(-1).text, notices[0].text)
    verify(false)
  }
}

function changedEnvelope(events, mode) {
  return async t => {
    const { io, s, click, notices, releases, notifications } = await open(t, events)
    const original = s.log
    io.rewrite = data => {
      if (mode === 'stripped') delete data.sortitPriorV1
      if (mode === 'corrupt') data.sortitPriorV1 = 'broken'
      if (mode === 'substituted') data.sortitPriorV1 = JSON.stringify({ ...JSON.parse(prior), events: [{ id: 'C', kind: 'item.add', item: 'C', label: 'C' }] })
      return JSON.stringify(data, null, mode === 'reformatted' ? 2 : 0)
    }
    click()
    const disk = JSON.parse(io.disk)
    assert.equal(disk.gen, s.gen)
    assert.equal(disk.events.at(-1).of, events.at(-1).id)
    assert.equal(notices[0].kind, 'bad')
    assert.ok(!notices[0].retry)
    assert.equal(s.unverified, true)
    assert.equal(s.readOnly, true)
    assert.equal(s.log, original)
    assert.equal(s.prior, prior)
    assert.deepEqual(releases, [original])
    assert.deepEqual(notifications, [])
    assert.equal(s.undo(), null)
    assert.equal(io.writes, 1)
    const reopened = createStore({ read: () => io.disk })
    if (mode === 'corrupt') assert.equal(reopened.trouble, 'read')
    else assert.deepEqual(reopened.log, disk.events)
    assert.equal(reopened.prior === prior, mode === 'reformatted')
  }
}

function unverifiedUndo(events, mode) {
  return async t => {
    const { io, s, click, notices, verify, releases, notifications } = await open(t, events)
    io.mode = mode
    const original = s.log
    if (mode !== 'readback') {
      const saved = JSON.parse(io.disk)
      saved.events.push(mode === 'divergent' ? { id: 'peer', kind: 'trip.edit', trip: 'A', title: 'Peer' }
        : { id: 'broken', kind: 'setup.save', links: {} })
      io.alternate = JSON.stringify(saved)
    }
    click()
    assert.equal(notices[0].kind, 'bad')
    assert.ok(!notices[0].retry)
    assert.equal(s.readOnly, true)
    assert.equal(s.trouble, 'read')
    assert.equal(s.undoable, null)
    assert.deepEqual(releases, [s.log])
    assert.deepEqual(notifications, [])
    assert.equal(s.undo(), null)
    assert.equal(s.send({ kind: 'trip.edit', trip: 'A', title: 'Late' }).ok, false)
    assert.equal(io.writes, 1)
    assert.equal(s.unverified, true)
    assert.equal(s.prior, prior)
    assert.equal(s.log, original)
    assert.doesNotThrow(() => s.view)
    if (mode === 'readback') {
      const reopened = createStore({ read: () => io.disk })
      assert.equal(reopened.prior, prior)
      assert.equal(reopened.log.at(-1).kind, 'void')
      assert.equal(check(reopened.view.inv, reopened.view.trips.get('A')).ready, false)
    } else assert.equal(io.disk, io.alternate)
  }
}

test('out repeated denied undo preserves the check and retries once', repeatedRefusal(out, 'denied'))
test('out repeated noop undo preserves the check and retries once', repeatedRefusal(out, 'noop'))
test('out rejects stripped recovery envelope even when events match', changedEnvelope(out, 'stripped'))
test('out rejects corrupt recovery envelope even when events match', changedEnvelope(out, 'corrupt'))
test('out rejects substituted recovery envelope even when events match', changedEnvelope(out, 'substituted'))
test('out rejects reformatted recovery envelope even when events match', changedEnvelope(out, 'reformatted'))
test('out readback verification refuses success and revokes the writer', unverifiedUndo(out, 'readback'))
test('out divergent verification refuses success and revokes the writer', unverifiedUndo(out, 'divergent'))
test('out unreplayable verification refuses success and revokes the writer', unverifiedUndo(out, 'unreplayable'))

test('back repeated denied undo preserves the check and retries once', repeatedRefusal(back, 'denied'))
test('back repeated noop undo preserves the check and retries once', repeatedRefusal(back, 'noop'))
test('back rejects stripped recovery envelope even when events match', changedEnvelope(back, 'stripped'))
test('back rejects corrupt recovery envelope even when events match', changedEnvelope(back, 'corrupt'))
test('back rejects substituted recovery envelope even when events match', changedEnvelope(back, 'substituted'))
test('back rejects reformatted recovery envelope even when events match', changedEnvelope(back, 'reformatted'))
test('back readback verification refuses success and revokes the writer', unverifiedUndo(back, 'readback'))
test('back divergent verification refuses success and revokes the writer', unverifiedUndo(back, 'divergent'))
test('back unreplayable verification refuses success and revokes the writer', unverifiedUndo(back, 'unreplayable'))

test('an unseen replacement invalidates the old action even when event IDs repeat', async t => {
  const { io, s } = await open(t, back)
  io.disk = JSON.stringify({ ...JSON.parse(io.disk), gen: 'replacement' })
  assert.equal(s.undo(), null)
  assert.equal(s.undoable, null)
  assert.equal(s.gen, 'replacement')
  assert.equal(io.writes, 0)
})

test('unreadable headers preserve the original undo target and raw bytes', async t => {
  const { io, s } = await open(t, out)
  const last = s.undoable
  io.disk = JSON.stringify({ ...JSON.parse(io.disk), version: 44 })
  assert.equal(s.undo(), null)
  assert.equal(s.undoable, last)
  assert.equal(s.readOnly, true)
  assert.equal(JSON.parse(io.disk).version, 44)
  assert.equal(io.writes, 0)
})

test('a denied grouped undo preserves both actions, then retracts exactly the latest group', async t => {
  const { io, s } = await open(t, out)
  const first = s.undoable
  s.send([{ kind: 'seen', item: 'head', place: 'cab' }, { kind: 'trip.edit', trip: 'A', title: 'Test 2' }])
  const group = s.undoable
  io.mode = 'denied'
  assert.equal(s.undo(), null)
  assert.equal(s.undoable, group)
  assert.equal(locate(s.view.inv, 'head').place, 'cab')
  io.mode = null
  assert.equal(s.undo(), group)
  assert.equal(s.undoable, first)
  assert.deepEqual(s.log.slice(-2).map(e => e.of), group.ids)
  assert.equal(locate(s.view.inv, 'head').place, 'front')
})
