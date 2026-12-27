import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { trace, impact, plan, powerState, fold } from './index.js'
const { equipment: q } = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))

test('camera reaches the computer through the capture box', () => {
  assert.deepEqual(trace(q.links, 'camera', 'computer').map(l => l.id), ['c01', 'c02'])
  assert.equal(trace(q.links, 'computer', 'camera'), null)
})
test('pulling c02 breaks the camera path, a spare changes nothing', () => {
  const r = impact(q.links, q.remove)
  assert.equal(q.expectedImpact, 'camera path interrupted'); assert.deepEqual(r.lost, [{ from: 'camera', to: 'computer' }]); assert.equal(r.safe, false)
  assert.equal(impact(q.links, 'c99').known, false)
  const twin = [...q.links, { id: 'c03', from: 'capture.out2', to: 'computer.in2' }]
  assert.equal(impact(twin, 'c02').safe, true)
})
test('no reading stays unknown', () => assert.equal(powerState(q.batteryReading), q.expectedPower))
test('channels limit how much can be charged before leaving', () => {
  const b = ['a', 'b', 'c'].map(id => ({ id, hours: 2, level: 0 })), one = plan(b, [{ id: 'x', channels: 1 }], 4), two = plan(b, [{ id: 'x', channels: 2 }], 4)
  assert.equal(one.ready, false); assert.equal(one.jobs.filter(j => j.status === 'late').length, 1); assert.equal(one.ends, 6)
  assert.equal(two.ready, true); assert.equal(two.ends, 4)
})
test('an unknown level is planned as empty and stays marked unknown', () => {
  const r = plan([{ id: 'a', hours: 2, level: null }, { id: 'b', hours: null, level: 0.5 }, { id: 'c', hours: 1, level: 1 }], [{ id: 'x', channels: 2 }], 5), by = id => r.jobs.find(j => j.id === id)
  assert.equal(by('a').unknown, true); assert.equal(by('a').end, 2); assert.equal(by('b').status, 'unknown-time'); assert.equal(by('c').status, 'full'); assert.equal(r.ready, false)
})
test('a charger that does not fit is not used', () => assert.equal(plan([{ id: 'a', hours: 1, level: 0 }], [{ id: 'x', channels: 1, fits: ['b'] }], 5).jobs[0].status, 'no-charger'))
test('links and readings come from the log, undo included', () => {
  const log = [...q.links.map(l => ({ id: 'l' + l.id, kind: 'link.add', link: l.id, from: l.from, to: l.to })), { id: 'cut', kind: 'link.cut', link: 'c02' }, { id: 'r', kind: 'charge.reading', item: 'a', level: 0.3 }]
  assert.equal(fold(log).links.length, 1); assert.equal(fold([...log, { id: 'v', kind: 'void', of: 'cut' }]).links.length, 2); assert.equal(powerState(fold(log).readings.get('a')), 'low')
})
test('a spare has the same ends, is free, and says what is not known about it', async () => {
  const { spares } = await import('./index.js'), items = [{ id: 'a', ends: ['USB-C', 'USB-C'], lengthM: 1 }, { id: 'b', ends: ['USB-C', 'USB-C'], lengthM: 2 }, { id: 'c', ends: ['USB-C', 'USB-C'], lengthM: 0.5, carries: 'видео' }, { id: 'd', ends: ['HDMI', 'USB-C'] }, { id: 'e', ends: ['USB-C', 'USB-C'] }, { id: 'f' }]
  const r = spares([{ id: 'a', from: 'x.1', to: 'y.1' }, { id: 'e', from: 'p.1', to: 'q.1' }], items, 'a'); assert.deepEqual(r, [{ id: 'b', short: false, unknown: ['carries'] }, { id: 'c', short: true, unknown: [] }]); assert.equal(spares([], items, 'f'), null)
})
test('a setup is kept and put together again from the source on', async () => {
  const { saveSetup, assembly, parted, portName } = await import('./index.js'), links = [{ id: 'k2', from: 'box.USB', to: 'lap.USB-C слева' }, { id: 'k1', from: 'cam.HDMI', to: 'box.a', carries: 'видео', lengthM: 2 }]
  const g = fold([...links.map(({ id, ...l }) => ({ id: 'e' + id, kind: 'link.add', link: id, ...l })), { id: 's', ...saveSetup('s1', 'Стол', links) }, { id: 'c1', kind: 'link.cut', link: 'k1' }, { id: 'r', kind: 'link.edit', link: 'k2', route: 'wall' }])
  assert.deepEqual(assembly(g.setups[0], g.links).map(l => [l.link, l.state]), [['k1', 'off'], ['k2', 'on']]); assert.equal(g.links[0].route, 'wall'); assert.equal(g.setups[0].links[1].lengthM, 2)
  assert.deepEqual(assembly(g.setups[0], [{ id: 'k9', from: 'cam.b', to: 'box.a', carries: 'видео' }, { id: 'k2', from: 'cam.c', to: 'tv.a' }]).map(l => [l.link, l.state, l.by]), [['k1', 'on', 'k9'], ['k2', 'busy', undefined]])
  assert.deepEqual(parted(links, ['cam']).map(l => l.id), ['k1']); assert.deepEqual(parted(links, ['cam', 'box', 'k1']).map(l => l.id), ['k2']); assert.deepEqual(parted(links, ['cam', 'box', 'lap']), [])
  assert.deepEqual(['lap.USB-C слева', 'x.a', 'x', 'x.hdmi'].map(portName), ['USB-C слева', '', '', 'HDMI'])
})
