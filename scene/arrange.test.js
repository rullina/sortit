import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { arrange, facts, freeSpot } from './arrange.js'
import { collision } from './plan.js'
import { append } from '../inventory/index.js'

const layout = JSON.parse(readFileSync(new URL('./layouts/demo.json', import.meta.url))), e = (id, kind, x) => ({ id, kind, received: `2026-01-01T00:00:0${id}Z`, ...x })
const find = (l, id) => l.furniture.find(f => f.id === id)

test('without facts the layout is the same object', () => { assert.equal(arrange(layout, facts([])), layout) })
test('facts add, move and remove, and an undo takes them back', () => {
  const add = e(1, 'furn.add', { furn: 'f1', type: 'chest', label: 'Комод у окна', pos: [2, 2], rot: 90, place: 'p1' }), move = e(2, 'furn.edit', { furn: 'f1', pos: [2.5, 2] }), drop = e(3, 'furn.drop', { furn: 'sofa' })
  const l = arrange(layout, facts([add, move, drop])); assert.deepEqual(find(l, 'f1').at, [2.5, 2]); assert.equal(find(l, 'f1').rot, 90); assert.equal(find(l, 'sofa'), undefined); assert.ok(find(layout, 'sofa'))
  const back = arrange(layout, facts([add, move, drop, e(4, 'void', { of: 3 }), e(5, 'void', { of: 2 })])); assert.deepEqual(find(back, 'f1').at, [2, 2]); assert.ok(find(back, 'sofa'))
})
test('a broken fact does not break the home', () => {
  const l = arrange(layout, facts([e(1, 'furn.add', { furn: 'x', type: 'spaceship', pos: [1, 1] }), e(2, 'furn.add', { furn: 'y', type: 'chest' }), e(3, 'furn.edit', { furn: 'desk', size: [0, 1, 1] }), e(4, 'furn.edit', { furn: 'nobody', pos: [1, 1] })]))
  assert.equal(l.furniture.length, layout.furniture.length); assert.deepEqual(find(l, 'desk'), find(layout, 'desk'))
})
test('the inventory accepts these facts into the shared log', () => { for (const x of [e(1, 'furn.add', { furn: 'f1', type: 'chest', pos: [2, 2] }), e(2, 'furn.drop', { furn: 'sofa' })]) assert.equal(append([], x).status, 'accepted') })
test('a new piece gets a free place in its room, or none', () => {
  for (const r of layout.rooms) { const f = { id: 'n', type: 'nightstand' }, s = freeSpot(layout, r.id, f); assert.ok(s, r.id); assert.equal(collision(layout, { ...f, ...s }), null) }
  assert.equal(freeSpot(layout, layout.rooms.at(-1).id, { id: 'n', type: 'bed', size: [6, 6, 1] }), null)
})
test('a cable keeps to the walls, and a wall in the way is seen', async () => {
  const { runner, pathLength } = await import('./plan.js'), L = { rooms: [{ id: 'a', rects: [[0, 0, 4, 4]] }, { id: 'b', rects: [[4.2, 0, 8, 4]] }], walls: [[-0.2, -0.2, 8.2, 0], [-0.2, 4, 8.2, 4.2], [-0.2, 0, 0, 4], [8, 0, 8.2, 4], [4, 0, 4.2, 3]].map(r => ({ r })), gaps: [{ r: [4, 3, 4.2, 4] }], furniture: [] }, run = runner(L)
  const p = run([0.1, 0.2], [3.9, 3.8]), q = run([3.8, 1], [4.5, 1]); assert.ok(run.open(p) < 0.5 && pathLength(p) > 6.5); assert.ok(run.open([[0.1, 0.2], [3.9, 3.8]]) > 4); assert.equal(run.blocked([[3.8, 1], [4.5, 1]]), true); assert.ok(pathLength(q) > 4); assert.equal(run.blocked([[0.5, 1], [3.5, 1]]), false)
})
