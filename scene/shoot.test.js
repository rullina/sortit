import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { shoots, frame, sizeName, inFrame, stands, sight, advice, suggest, addLight } from './shoot.js'

const layout = JSON.parse(fs.readFileSync(new URL('./layouts/demo.json', import.meta.url)))
const bare = { rooms: [{ id: 'r', label: 'R', rects: [[0, 0, 6, 5]] }], walls: [{ r: [-0.1, -0.1, 6.1, 0], windows: [{ from: 2, to: 4 }] }, { r: [-0.1, 5, 6.1, 5.1] }, { r: [-0.1, 0, 0, 5] }, { r: [6, 0, 6.1, 5] }], furniture: [] }
const plan = (o = {}) => ({ subject: { pos: [3, 2.5], pose: 'stand' }, cam: { pos: [5, 2.5], height: 1.6, lens: 50 }, lights: [], items: [], ...o })

test('the lens gives the size of the picture', () => {
  const f = frame(plan()); assert.ok(Math.abs(f.w - 1.44) < 1e-9 && Math.abs(f.h - 0.81) < 1e-9); assert.equal(sizeName(f.h), 'погрудный план')
  assert.equal(inFrame(plan(), [3, 2.5, 1.6]), true); assert.equal(inFrame(plan(), [3, 3.3, 1.6]), false); assert.equal(inFrame(plan(), [3, 2.5, 0.5]), false); assert.equal(inFrame(plan(), [5.5, 2.5, 1.6]), false, 'behind the camera')
})
test('what spoils a shot is said', () => {
  const by = (p, L = bare) => advice(L, p).map(a => a.what + (a.on ? ':' + a.on : '')); assert.deepEqual(by(plan()), [])
  assert.deepEqual(by(plan({ cam: { pos: [3, 4.4], height: 1.6, lens: 35 } })), ['window']); assert.deepEqual(by(plan({ subject: { pos: [0.6, 2.5], pose: 'stand' }, cam: { pos: [3, 2.5], height: 1.6, lens: 50 } })), ['wall'])
  assert.deepEqual(by(plan({ lights: [{ id: 'l1', pos: [2.2, 2.6], height: 1.6, power: 1 }] })), ['seen:l1'])
  const L = { ...bare, furniture: [{ id: 'w', type: 'wardrobe', at: [4, 2.5], rot: 90 }] }; assert.equal(sight(L, [5, 2.5], 1.6, [3, 2.5], 1.6), 'w'); assert.equal(stands(L, [4, 2.5]), 'w'); assert.deepEqual(by(plan(), L), ['blocked:cam']); assert.equal(stands(bare, [9, 9]), 'wall')
})
test('a suggested plan is clean in every room that has space', () => {
  for (const room of ['studio', 'bedroom']) for (const pose of ['stand', 'sit']) { const p = suggest(layout, room, { pose }); assert.ok(p.lights.length >= 1, room); assert.deepEqual(advice(layout, p).filter(a => a.what !== 'wall' && a.what !== 'window'), [], room + ' ' + pose); const l = addLight(layout, p); assert.ok(!p.lights.some(q => q.id === l.id)) }
  for (const r of layout.rooms) assert.ok(suggest(layout, r.id).cam, r.id)
})
test('the last saved plan counts, a broken one is skipped', () => {
  const log = [{ id: '1', kind: 'shoot.save', shoot: 'a', title: 'A', plan: plan() }, { id: '2', kind: 'shoot.save', shoot: 'a', title: 'B', plan: plan() }, { id: '3', kind: 'shoot.save', shoot: 'b', title: 'x', plan: { cam: {} } }]
  assert.deepEqual([...shoots(log).values()].map(s => s.title), ['B']); assert.equal(shoots([...log, { id: '4', kind: 'void', of: '2' }]).get('a').title, 'A'); assert.equal(shoots([...log, { id: '5', kind: 'shoot.drop', shoot: 'a' }]).size, 0)
})
