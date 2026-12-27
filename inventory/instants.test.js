import test from 'node:test'
import assert from 'node:assert/strict'
import * as inventory from './index.js'

const { append, appendAll, history, locate, ordered, project } = inventory
const base = [
  { id: 'p', kind: 'place.add', place: 'front', label: 'Pocket' },
  { id: 'c', kind: 'place.add', place: 'cab', label: 'Cabinet' },
  { id: 'i', kind: 'item.add', item: 'head', label: 'G01' },
  { id: 's', kind: 'item.add', item: 'stand', label: 'Stand' },
  { id: 'host', kind: 'packed', item: 'stand', place: 'front', at: '2026-01-01T10:12:00Z' }
]
const whole = '2026-01-01T10:14:00Z', offset = '2026-01-01T13:14:00.000+03:00'
const later = '2026-01-01T10:14:00.300Z'
const clip = { id: 'clip', kind: 'attached', item: 'head', to: 'stand', at: whole }
const miss = { id: 'miss', kind: 'absent', item: 'head', place: 'front', at: later }
const seen = { id: 'seen', kind: 'seen', item: 'head', place: 'cab', at: later }
const loose = { id: 'loose', kind: 'detached', item: 'head' }
const focus = rows => locate(project(rows), 'head')

test('a failed search after clipping G01 survives mixed precision, offsets and reload', () => {
  for (const leg of ['out', 'back']) {
    for (const time of [{ at: whole }, { at: offset }, { at: undefined, received: offset }]) {
      const rows = [...base, { ...clip, ...time, leg, trip: 'A' }, miss]
      const bytes = JSON.stringify(rows)
      for (const strict of [true, false]) {
        const r = appendAll([], JSON.parse(bytes), { strict })
        assert.ok(r.receipts.every(x => x.status === 'accepted'))
        const current = focus(r.events)
        assert.equal(current.doubt?.id, 'miss')
        assert.equal(current.at, time.at || time.received)
        assert.equal(current.doubt.at, later)
        assert.equal(JSON.stringify(r.events), bytes)
        assert.equal(focus([...r.events, { id: 'void', kind: 'void', of: 'miss' }]).doubt, null)
      }
    }
  }
})

test('equal instants keep input order, original times and event identities', () => {
  const times = [offset, whole, '2026-01-01T05:14:00.0-05:00', '2026-01-01T10:14:00.000000Z']
  const rows = times.map((at, i) => Object.freeze({ ...seen, id: String(i), at }))
  const list = ordered(Object.freeze(rows))
  assert.deepEqual(list, rows.map((e, seq) => ({ e, t: e.at, seq })))
  for (const { e, seq } of list) assert.equal(e, rows[seq])
  assert.deepEqual(history(project([...base, ...rows]), 'head').map(e => e.id), ['3', '2', '1', '0'])
  assert.equal(focus([...base, { ...clip, at: offset }, { ...miss, at: whole }]).doubt?.id, 'miss')
  assert.equal(focus([...base, { ...miss, at: whole }, { ...clip, at: offset }]).doubt, null)
})

test('compareEventTime respects day boundaries, sub-millisecond precision and stable ties', () => {
  const compare = inventory.compareEventTime
  const times = ['', '2025-12-31T23:59:59.999Z', '2026-01-01T02:00+02:00', offset,
    '2026-01-01T10:14:00.000000001Z', '2026-01-01T10:14:00.0001Z', later, '2026-01-01T10:14:00.30001Z']
  for (const [i, a] of times.entries()) for (const [j, b] of times.entries()) assert.equal(compare(a, b), Math.sign(i - j))
  assert.equal(compare(whole, offset), 0)
  assert.equal(compare('2026-01-01T10:14:00.3Z', later), 0)
  assert.equal(compare('2026-01-01T05:14:00-0500', offset), 0)
  assert.equal(compare('2026-01-01T10:14', whole), 0)
  assert.equal(compare('2026-01-01', times[2]), 0)
  const mixed = [...times, 'legacy', '01/01/2026 10:14', '2026-01-01T12:invalid', whole]
  for (const a of mixed) for (const b of mixed) for (const c of mixed) {
    if (compare(a, b) <= 0 && compare(b, c) <= 0) assert.ok(compare(a, c) <= 0)
  }
})

test('late relationships use the replay order for single and bulk receipts', () => {
  const rows = [...base, clip, seen]
  const late = { ...loose, at: '2026-01-01T13:14:00.2+03:00' }
  const reverse = { ...clip, id: 'reverse', item: 'stand', to: 'head', at: late.at }
  assert.equal(append(rows, reverse).reason, 'cycle')
  assert.equal(append(rows, late).status, 'accepted')
  assert.equal(append([...base, { ...clip, at: offset }], { ...loose, at: later }).status, 'accepted')
  for (const strict of [true, false]) {
    const r = appendAll(rows, [reverse, late, { id: 'undo', kind: 'void', of: seen.id }], { strict })
    assert.deepEqual(r.receipts.map(x => x.reason || x.status), ['cycle', 'accepted', 'accepted'])
    assert.equal(focus(r.events), null)
  }
})

test('an undated link after a late arrival inherits that arrival’s time, not the maximum', () => {
  const rows = [...base, clip, seen, { ...miss, at: '2026-01-01T10:14:00.1Z' }]
  assert.equal(append(rows, loose).status, 'accepted')
  assert.equal(ordered(rows)[0].t, '')
  for (const strict of [true, false]) {
    const r = appendAll([], [...rows, loose], { strict })
    assert.equal(r.receipts.at(-1).status, 'accepted')
    assert.equal(ordered(r.events).at(-2).t, rows.at(-1).at)
    assert.equal(focus(r.events).event, seen.id)
    assert.equal(focus([...r.events, { id: 'undo', kind: 'void', of: seen.id }]), null)
  }
})
