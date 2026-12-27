import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { appendAll, locate, project } from '../inventory/index.js'
import { check, depart, fold } from './index.js'

const seed = fromFixture(JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))).slice(0, -4)
const both = ['stand', 'head']
const plan = { id: 'plan', kind: 'trip.plan', trip: 'A', bag: 'bag', need: both }
const out = { id: 'leave', kind: 'trip.depart', trip: 'A', leg: 'out', took: both }
const early = '2026-01-01T10:14:00.0001Z', late = '2026-01-01T10:14:00.0002Z'
const same = '2026-01-01T13:14:00.00020+03:00'

for (const leg of ['out', 'back']) {
  const start = leg === 'out' ? [plan] : [plan, out]
  const host = { id: 'pack', kind: 'packed', item: 'stand', place: 'front', trip: 'A', leg }
  const clip = { id: 'clip', kind: 'attached', item: 'head', to: 'stand', trip: 'A', leg }
  const miss = { id: 'miss', kind: 'absent', item: 'head', place: 'front' }
  function expect(rows, ready, disputed = false) {
    const { events, receipts } = appendAll([], [...seed, ...rows])
    assert.deepEqual(receipts.filter(r => r.status !== 'accepted'), [])
    const inv = project(events), trip = fold(events).get('A')
    assert.equal(!!locate(inv, 'head')?.doubt, disputed)
    assert.equal(check(inv, trip).ready, ready)
    const d = depart(inv, trip, leg)
    assert.deepEqual(d.took, ready ? both : ['stand'])
    assert.deepEqual(d.without, ready ? [] : ['head'])
  }

  test(leg + ' respects a later failed search when the older attachment arrives last', () => {
    expect([...start, host, { ...miss, at: late }, { ...clip, at: early, received: same }], false, true)
  })

  test(leg + ' keeps a fresh attachment when the older failed search arrives last', () => {
    expect([...start, host, { ...clip, at: late }, { ...miss, at: early, received: same }], true)
  })

  test(leg + ' uses receipt order for equivalent instants with different offsets and precision', () => {
    expect([...start, host, { ...clip, received: same }, { ...miss, at: late }], false, true)
    expect([...start, host, { ...miss, at: late }, { ...clip, received: same }], true)
  })

  test(leg + ' an earlier bag change reported late preserves newer scoped checks', () => {
    const change = { id: 'change', kind: 'trip.edit', trip: 'A', bag: 'bag', at: early, received: same }
    expect([{ ...plan, bag: 'cab' }, ...start.slice(1), { ...host, at: late }, { ...clip, at: same }, change], true)
  })

  test(leg + ' an untimed attachment inherits its preceding late report before the leg', () => {
    const boundary = { ...start.at(-1), at: late }
    const lateReport = { id: 'old', kind: 'seen', item: 'head', place: 'cab', at: early, received: same }
    const prefix = [...start.slice(0, -1), boundary, host]
    expect([...prefix, lateReport, clip], false)
    expect([...prefix, { ...lateReport, at: same }, clip], true)
  })
}
