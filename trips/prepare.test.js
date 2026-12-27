import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../inventory/index.js'
import { plan } from '../equipment/index.js'
import { fold } from './index.js'
import { prepare, conflicts } from './prepare.js'

const now = Date.parse('2026-01-01T08:00:00Z'), at = '2025-12-31T08:00:00Z', H = 36e5
const base = [{ kind: 'place.add', place: 'home', label: 'Дом' }, ...['cam', 'batt', 'tee', 'brush', 'lap', 'c1'].map(item => ({ kind: 'item.add', item, label: item, home: 'home' })), ...['cam', 'batt', 'tee', 'brush', 'lap', 'c1'].map(item => ({ kind: 'seen', item, place: 'home' })), { kind: 'trip.plan', trip: 't', title: 'T', bag: 'bag', leaveAt: '2026-01-01T18:00:00Z', need: ['cam', 'batt', 'tee', 'brush'] }].map((e, i) => ({ id: 'e' + i, at, ...e }))
const run = (more = [], o = {}) => { const log = [...base, ...more], inv = project(log), trips = fold(log); return { r: prepare(inv, trips.get('t'), { now, late: m => m.item === 'brush', ...o }), trips } }
test('steps are counted back from leaving and ordered by the time they must start', () => {
  const charge = plan([{ id: 'batt', hours: 3, level: 0 }, { id: 'cam', hours: 2, level: 0.5 }], [{ id: 'd', channels: 1 }], 10), { r } = run([], { charge, on: new Set(), links: [{ id: 'c1', from: 'cam.hdmi', to: 'lap.usb' }] })
  assert.deepEqual(r.steps.map(s => s.id), ['charge', 'unplug', 'pick', 'last']); assert.equal(r.next.by, r.leave - 4 * H); assert.equal(r.late, false); assert.deepEqual(r.steps[3].items, ['brush'])
})
test('laundry that cannot dry in time and batteries that will not fill are late', () => {
  const charge = plan([{ id: 'batt', hours: 30, level: 0 }], [{ id: 'd', channels: 1 }], 10), { r } = run([], { charge, on: new Set(['batt']), wash: { dirty: ['tee'], washing: [], hours: 12 } })
  assert.equal(r.steps.find(s => s.id === 'wash').late, true); assert.equal(Math.round(r.steps.find(s => s.id === 'short').short[0].reach * 100), 33); assert.ok(!r.steps.some(s => s.id === 'charge'))
  assert.equal(run([], { wash: { dirty: [], washing: [['tee', now + 3 * H]], hours: 12 } }).r.steps.some(s => s.id === 'wet'), false)
})
test('the same thing or bag in two trips at once is a conflict, one after another is not', () => {
  const other = (leaveAt, more = {}) => ({ id: 'o', at, kind: 'trip.plan', trip: 'u', title: 'U', bag: 'b2', leaveAt, need: ['cam'], ...more }), of = e => { const { trips } = run([e]); return conflicts(trips.get('t'), [...trips.values()]) }
  assert.deepEqual(of(other('2026-01-01T20:00:00Z')), [{ trip: 'u', title: 'U', items: ['cam'], bag: false, gone: false }]); assert.deepEqual(of(other('2026-01-03T20:00:00Z')), []); assert.equal(of(other('2025-12-31T20:00:00Z', { nights: 3, need: ['lap'], bag: 'bag' }))[0].bag, true)
})
