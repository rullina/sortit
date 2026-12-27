import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { locate, project } from '../inventory/index.js'
import { fold, nextZone } from './index.js'

const fixture = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const base = fromFixture(fixture).filter(e => e.kind.endsWith('.add'))
const now = '2026-02-01T10:00:00Z'
const shelf = { id: 'obs1', kind: 'seen', item: 'head', place: 's03', at: '2026-01-01T10:00:00Z' }
const check = { id: 'check', kind: 'zone.checked', zone: 'cab', at: '2026-01-30T10:00:00Z' }
const cabinet = { id: 'obs2', kind: 'seen', item: 'head', place: 'cab', at: '2026-01-31T10:00:00Z' }
const stand = { id: 'stand-seen', kind: 'seen', item: 'stand', place: 'front', at: now }
const recover = log => nextZone(project(log), fold(log), ['bag', 'cab'], now)
const headOnly = why => ({ zone: 'cab', weight: 3, things: [{ item: 'head', why }] })

test('a new cabinet report reopens just the critical zone after a break', () => {
  const log = [...base, shelf, check, cabinet, { ...stand, at: shelf.at }]
  assert.deepEqual(recover(log), headOnly('coarse'))
  assert.deepEqual(recover([...log, { ...check, id: 'done', at: now }]),
    { zone: 'bag', weight: 1, things: [{ item: 'stand', why: 'old' }] })
})

test('interruption and undo keep the coarse location pending, never infer a shelf', () => {
  const log = [...base, shelf, check, cabinet, { ...stand, place: 's03', source: 'check' }]
  assert.deepEqual(recover(JSON.parse(JSON.stringify(log))), headOnly('coarse'))
  const done = [...log, { ...check, id: 'done', at: now }]
  assert.equal(recover(done), null)
  const location = locate(project(done), 'head')
  assert.equal(location.place, 'cab')
  assert.equal(location.exact, false)
  assert.equal(location.before.place, 's03')
  assert.deepEqual(recover([...done, { id: 'undo', kind: 'void', of: 'done', at: now }]), headOnly('coarse'))
})

test('a later zone check covers an older report even if it arrives late, but never clears absence', () => {
  const log = [...base, shelf, { ...check, at: now }, cabinet, stand]
  assert.equal(recover(log), null)
  assert.deepEqual(recover([...log, { ...cabinet, kind: 'absent', id: 'missing', at: '2026-01-31T11:00:00Z' }]), headOnly('not-found'))
})

test('a same-instant check covers its report and expires at the stale threshold', () => {
  assert.equal(recover([...base, cabinet, { ...check, at: cabinet.at }, stand]), null)
  const at = '2026-01-18T10:00:00Z'
  assert.deepEqual(recover([...base, { ...cabinet, at }, { ...check, at }, stand]), headOnly('old'))
})

test('an undated cabinet sighting cannot be proven older than a zone check', () => {
  assert.deepEqual(recover([...base, shelf, check, { ...cabinet, at: undefined }, stand]), headOnly('coarse'))
})
