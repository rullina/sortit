'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const { PNG } = require(path.join(path.dirname(process.execPath), 'node_modules/@playwright/cli/node_modules/playwright-core/lib/utilsBundle.js'))
const { guard, start, end, GiB, project, anchors, landmarks, projectionError, checkState, lightGrid, difference, checkLight } = require('./checks.cjs')
const s = require('../../../../../evidence/11R/fixture/scene.json')
const slot = '--exclusive-slot-confirmed'
guard(start, 4 * GiB + 1, slot, 0)
for (const args of [[start - 1, 8 * GiB, slot, 0], [start, 4 * GiB, slot, 0], [start, 8 * GiB, '', 0],
  [end - 90000, 8 * GiB, slot, 0], [start, 8 * GiB, slot, 1]]) assert.throws(() => guard(...args))
console.log('UTC, release, session count and free memory boundaries passed')
const camera = s.cameras.exact
const head = project(camera, anchors(s).head, 640)
assert.ok(Math.hypot(head[0] - 289.287, head[1] - 303.132) < .001)
for (const pose in s.cameras) {
  const rows = landmarks(s, pose, 640).map(r => ({ ...r, three: r.expected, babylon: r.expected }))
  assert.equal(projectionError(rows), 0)
  rows[0].babylon = [rows[0].expected[0] + 3, rows[0].expected[1]]
  assert.ok(projectionError(rows) >= 2)
  rows[0].babylon = [0, null]
  assert.throws(() => projectionError(rows))
  console.log(pose, rows.length, 'on-screen projections')
}
const snap = {
  ready: true, error: null, engines: { three: {}, babylon: {} }, levels: s.levels.one,
  frame: { pose: 'exact', task: 'one', coarse: false, camera, width: 640, height: 640, overrides: {} },
  pins: { three: head, babylon: head }, selection: null,
  location: { id: 'head', place: 's03', point: s.items.find(i => i.id === 'head').point }
}
checkState(s, snap, 'exact', 'one', false)
const hit = { kind: 'item', id: 'head', node: 410 }
snap.selection = { from: 'three', three: hit, babylon: hit }
checkState(s, snap, 'exact', 'one', false, 'three')
snap.selection.babylon = { ...hit, node: 141 }
assert.throws(() => checkState(s, snap, 'exact', 'one', false, 'three'))
snap.selection = null
Object.assign(snap.frame, { pose: 'coarse', coarse: true, camera: s.cameras.coarse, overrides: s.cameras.coarse.overrides })
const coarse = () => checkState(s, snap, 'coarse', 'one', true)
assert.throws(coarse)
snap.location = { id: 'head', place: 'cab', point: null }
assert.throws(coarse)
snap.pins = { three: null, babylon: null }
coarse()
console.log('Wrong node and stale location or markers rejected')
const png = new PNG({ width: 1280, height: 640 })
png.data.fill(0)
const boxes = { three: { x: 0, y: 0, width: 640 }, babylon: { x: 640, y: 0, width: 640 } }
const samples = () => lightGrid(s, PNG.sync.write(png), boxes)
const zero = samples()
for (const box of Object.values(boxes)) {
  const [x, y] = project(s.cameras.overview, [2.5, .02, 2.9], 640).map(Math.round)
  for (let i = x-30; i < x+30; i++) for (let j = y-30; j < y+30; j++) {
    const k = 4 * (box.x + i + j * png.width)
    png.data[k] = 210
    png.data[k+1] = 150
    png.data[k+2] = 50
    png.data[k+3] = 255
  }
}
const one = samples()
assert.deepEqual(one.three, one.babylon)
assert.equal(one.three.studio.n, 1470)
checkLight(difference(one.three, zero.three))
assert.throws(() => checkLight(difference(one.three, one.three)))
assert.throws(() => checkLight(difference(zero.three, one.three)))
console.log('Synthetic PNG gain, unchanged and reversed lighting checks passed')
console.log('CPU only. No Chrome session or application pixels.')
