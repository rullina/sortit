import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { project } from '../inventory/index.js'
import { fold, openEnds, unpacking, unpackingLeft } from './index.js'

const fixture = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const both = ['stand', 'head']
const initial = [...fromFixture(fixture).slice(0, -2),
  { id: 'trip', kind: 'trip.plan', trip: 'A', bag: 'bag', need: both },
  { id: 'out', kind: 'trip.depart', trip: 'A', leg: 'out', took: both }]
const [stand, head] = fromFixture(fixture).slice(-2)
const back = { id: 'back', kind: 'trip.depart', trip: 'A', leg: 'back', took: both }
const home = { id: 'home', kind: 'trip.home', trip: 'A' }
const close = { id: 'close', kind: 'trip.close', trip: 'A' }
const shelf = item => ({ id: 'put-' + item, kind: 'seen', item, place: 's03' })
const undo = of => ({ id: 'void-' + of, kind: 'void', of })
const partial = [...initial, stand, head, back, home, shelf('stand'), close]
function replay(log) {
  const events = JSON.parse(JSON.stringify(log)), inv = project(events), t = fold(events).get('A')
  return { left: unpackingLeft(inv, t), ends: openEnds(inv, t).map(e => [e.item, e.origin]),
    rows: unpacking(inv, t).filter(u => !u.put).map(u => u.item) }
}

test('a closed v1 trip retains each unplaced return independently of pending checks', () => {
  assert.deepEqual(replay(partial), { left: ['head'], ends: [], rows: ['head'] })
  assert.deepEqual(replay([...partial, undo('close')]), { left: [], ends: [], rows: ['head'] })
  assert.deepEqual(replay([...partial, shelf('head')]).left, [])
  assert.deepEqual(replay([...partial, shelf('head'), undo('put-head')]).left, ['head'])
  assert.deepEqual(replay([...partial, { ...shelf('head'), place: 'front' }]).left, ['head'])
  assert.deepEqual(replay([...partial, undo('put-stand')]).left, both)
  const attached = { id: 'attachment', kind: 'attached', item: 'head', to: 'stand', trip: 'A', leg: 'back' }
  assert.deepEqual(replay([...initial, stand, attached, back, home, shelf('stand'), close]).left, ['head'])
})

test('return skips, loss, and early closure keep their own origins', () => {
  const skip = { ...back, took: ['stand'], without: ['head'], pendingVersion: 1 }
  const lost = { id: 'lost', kind: 'trip.settle', trip: 'A', item: 'head', leg: 'back', as: 'lost' }
  assert.deepEqual(replay([...initial, stand, skip, home, close]).left, ['stand'])
  assert.deepEqual(replay([...initial, stand, skip, home, close]).ends, [['head', 'back']])
  assert.deepEqual(replay([...initial, stand, lost, { ...skip, without: [] }, home, shelf('stand'), close]),
    { left: [], ends: [['head', 'lost']], rows: [] })
  assert.deepEqual(replay([...initial, home, close]).left, [])
  assert.deepEqual(replay([...initial, close]).left, [])
})

test('repacking for another trip never creates a fresh unload reminder for a finished trip', () => {
  const next = [{ id: 'other', kind: 'trip.plan', trip: 'B', bag: 'bag', need: both },
    ...both.map(item => ({ id: 'B-' + item, kind: 'packed', item, trip: 'B', leg: 'out', place: 'bag' }))]
  assert.deepEqual(replay([...partial, ...next]).left, ['head'])
  assert.deepEqual(replay([...partial.slice(0, -1), shelf('head'), close, ...next]).left, [])
  assert.deepEqual(replay([...partial, shelf('head'), ...next]).left, [])
})
