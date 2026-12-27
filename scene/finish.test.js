import test from 'node:test'
import assert from 'node:assert/strict'
import { finished, finishOf } from './finish.js'

const layout = { rooms: [{ id: 'a', floor: 'planks_oak', rects: [[0, 0, 3, 3]] }, { id: 'b', rects: [[0, 3.1, 1, 6]] }, { id: 'c', rects: [[1.1, 3.1, 3, 6]] }], walls: [{ r: [0, 3, 3, 3.1], mat: ['plaster', 'pink'] }, { r: [1, 3.1, 1.1, 6] }], furniture: [] }
test('a room paints only its own sides of the walls', () => {
  const l = finished(layout, { b: { wall: 'blue', floor: 'parquet' } }); assert.equal(l.rooms[1].floor, 'parquet'); assert.equal(l.rooms[0].floor, 'planks_oak'); assert.equal(l.walls[0].mat[0], 'plaster')
  const s = l.walls[0].mat[1]; assert.deepEqual(s.map(x => x[1]), ['blue', 'pink']); assert.ok(Math.abs(s[0][0] - 1) < 0.05); assert.equal(s[1][0], 3); assert.deepEqual(l.walls[1].mat, ['blue', 'plaster']); assert.equal(finished(layout, {}), layout)
})
test('facts add up, unknown looks are ignored, undo works', () => {
  const log = [{ id: '1', kind: 'finish.set', room: 'a', wall: 'blue' }, { id: '2', kind: 'finish.set', room: 'a', floor: 'parquet', wall: 'gold' }, { id: '3', kind: 'finish.set', room: 'b', wall: 'pink' }]
  assert.deepEqual(finishOf(log), { a: { wall: 'blue', floor: 'parquet' }, b: { wall: 'pink' } }); assert.deepEqual(finishOf([...log, { id: '4', kind: 'void', of: '1' }]).a, { floor: 'parquet' })
})
