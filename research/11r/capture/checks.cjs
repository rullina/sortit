'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const { PNG } = require(path.join(path.dirname(process.execPath), 'node_modules/@playwright/cli/node_modules/playwright-core/lib/utilsBundle.js'))
const engines = ['three', 'babylon']
const start = Date.parse('2026-12-27T16:10:00Z')
const end = Date.parse('2026-12-27T16:20:00Z')
const GiB = 2 ** 30

function guard(now, free, coordination, sessions) {
  assert.ok(now >= start && now < end - 90000, 'Outside 11R launch window or too little cleanup time')
  assert.equal(coordination, '--exclusive-slot-confirmed', 'Confirm 08 released and other desks idle before launch')
  assert.equal(sessions, 0, 'Other headless Chrome or Playwright session detected')
  assert.ok(free > 4 * GiB, 'Need more than 4 GiB free')
}

const midpoint = (a, b) => a.map((v, i) => (v + b[i]) / 2)
function anchors(scene) {
  const head = scene.items.find(item => item.id === 'head')
  return {
    head: midpoint(head.point, head.foot),
    smoke: [7.55, .835, 2.2],
    glass: [9.9706, .8987, 5.262],
    cabinet: midpoint(scene.cabinet.min, scene.cabinet.max),
    ...Object.fromEntries(scene.rooms.map(({ id, point }) => [id, point])),
    ...Object.fromEntries(scene.items.filter(i => i.point && i.id !== 'head').map(i => ['item.' + i.id, i.point]))
  }
}

// Inverse rotation from the pinned Three camera, followed by its exported perspective.
function project(camera, xyz, edge) {
  const [a, b, c] = xyz.map((n, i) => n - camera.position[i])
  const [x, y, z, w] = camera.quaternion
  const u = 2 * (z * b - y * c), v = 2 * (x * c - z * a), t = 2 * (y * a - x * b)
  const depth = -(c + w * t - x * v + y * u)
  if (depth < camera.near || depth > camera.far) return null
  const px = edge / 2 * (1 + (a + w * u - y * t + z * v) * camera.projection[0] / depth)
  const py = edge / 2 * (1 - (b + w * v - z * u + x * t) * camera.projection[5] / depth)
  return px >= 0 && px < edge && py >= 0 && py < edge ? [px, py] : null
}

function landmarks(scene, pose, edge) {
  return Object.entries(anchors(scene)).flatMap(([id, point]) => {
    const expected = project(scene.cameras[pose], point, edge)
    return expected ? [{ id, point, expected }] : []
  })
}

function projectionError(rows) {
  assert.ok(rows.length >= 2, 'Too few visible landmarks')
  const distance = (a, b) => {
    for (const p of [a, b]) assert.ok(p?.length === 2 && p.every(Number.isFinite), 'Invalid projection')
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  return Math.max(...rows.flatMap(r => [distance(r.three, r.babylon), ...engines.map(e => distance(r[e], r.expected))]))
}

// Same plan grid as 04. These are composited screen pixels including furniture and walls.
function lightGrid(scene, png, boxes) {
  const { data, width, height } = PNG.sync.read(png)
  const samples = {}
  for (const engine of engines) {
    const box = boxes[engine]
    samples[engine] = {}
    for (const room of scene.rooms) {
      let n = 0, red = 0, green = 0, blue = 0
      for (const [x0, z0, x1, z1] of room.rects) {
        for (let x = x0 + .15; x < x1 - .1; x += .12) for (let z = z0 + .15; z < z1 - .1; z += .12) {
          const p = project(scene.cameras.overview, [x, .02, z], box.width)
          if (!p) continue
          const u = Math.round(box.x + p[0]), v = Math.round(box.y + p[1])
          assert.ok(u >= 0 && u < width && v >= 0 && v < height)
          const k = 4 * (u + v * width)
          red += data[k]
          green += data[k + 1]
          blue += data[k + 2]
          n++
        }
      }
      assert.ok(n > 0, 'No room samples')
      samples[engine][room.id] = { n, r: red/n, g: green/n, b: blue/n,
        luma: (.2126 * red + .7152 * green + .0722 * blue) / n }
    }
  }
  return samples
}

function difference(one, zero) {
  return Object.fromEntries(Object.keys(one).map(id => {
    const a = one[id], b = zero[id]
    assert.equal(a.n, b.n)
    return [id, { luma: a.luma - b.luma, redMinusBlue: a.r - b.r - (a.b - b.b) }]
  }))
}

function checkLight(deltas) {
  const { studio, ...others } = deltas
  assert.ok(studio.luma > 1, 'Studio luma gain ≤ 1 on 0–255 screen scale')
  assert.ok(studio.redMinusBlue > 0, 'Studio did not warm')
  assert.ok(studio.luma > Math.max(...Object.values(others).map(r => r.luma)), 'Largest gain outside studio')
}

function checkState(scene, s, pose, task, coarse, selected) {
  assert.equal(s.error, null)
  assert.equal(s.ready, true)
  const f = s.frame
  assert.deepEqual([f.pose, f.task, f.coarse], [pose, task, coarse])
  assert.deepEqual(s.levels, scene.levels[task])
  assert.deepEqual(f.overrides, coarse ? scene.cameras.coarse.overrides : {})
  for (const k of ['position', 'target', 'quaternion', 'aspect', 'fov', 'near', 'far']) {
    assert.deepEqual(f.camera[k], scene.cameras[pose][k], k)
  }
  const head = scene.items.find(i => i.id === 'head')
  assert.deepEqual(s.location, { id: 'head', place: coarse ? 'cab' : 's03', point: coarse ? null : head.point })
  assert.equal(f.width, f.height)
  assert.ok(f.width > 0)
  if (!selected) assert.equal(s.selection, null)
  else assert.equal(s.selection.from, selected)
  for (const engine of engines) {
    assert.ok(s.engines[engine])
    if (pose === 'exact') {
      const aim = project(scene.cameras.exact, anchors(scene).head, f.width)
      assert.ok(Math.hypot(s.pins[engine][0] - aim[0], s.pins[engine][1] - aim[1]) < 2)
    } else assert.equal(s.pins[engine], null)
    if (selected) {
      const hit = s.selection[engine]
      assert.equal(hit?.kind, 'item')
      assert.equal(hit.id, 'head')
      assert.equal(scene.nodes[hit.node].item, 'head')
    }
  }
}

function validateSentinel(sample, first, afterReload = false) {
  if (sample.initial === 'unsupported') {
    assert.equal(first.initial, 'unsupported', 'Lost access to the existing sentinel')
    return
  }
  assert.equal(first.initial, 'seeded')
  assert.equal(sample.initial, afterReload ? 'present' : 'seeded')
  assert.equal(sample.preserved, true, 'The synthetic test key changed')
}

function expectedDenial(message) {
  return /^(?:Error: )?(?:Three\.js requires WebGL 2 with float color targets\.|WebGL not supported|Babylon requires WebGL 2)$/.test(message)
}

function verifyShadows(scene, info, gl) {
  const { three, babylon } = info
  const sizes = {}
  for (const name of engines) {
    const software = /swiftshader|llvmpipe|software/i.test(gl[name].renderer)
    sizes[name] = { moon: software ? 1024 : 2048, cube: software ? 256 : 512 }
    assert.equal(info[name].maps, scene.maps.length)
  }
  assert.match(three.shadows, /^PCFSoft\b/)
  const casters = scene.lights.filter(l => l.castShadow && l.one > 0)
  assert.equal(casters.length, 7)
  assert.equal(babylon.shadows.length, 7)
  assert.equal(three.shadowSizes.length, 7)
  for (const [i, light] of casters.entries()) {
    const key = light.room ? 'cube' : 'moon'
    const t = sizes.three[key]
    assert.deepEqual(three.shadowSizes[i], [t, t])
    const b = babylon.shadows.find(x => x.name === (light.room || 'moon'))
    assert.ok(b, 'Missing Babylon shadow for ' + (light.room || 'moon'))
    assert.equal(b.cube, !!light.room)
    assert.equal(b.size, sizes.babylon[key], b.name + ' shadow size ' + b.size)
    if (b.cube) assert.equal(b.filter, 2)
    else assert.ok([2, 6].includes(b.filter), 'Unknown moon filter ' + b.filter)
  }
  return babylon.shadows.find(b => !b.cube).filter === 6 ? 'PCF' : 'Poisson fallback'
}

module.exports = { engines, start, end, GiB, guard, anchors, project, landmarks, projectionError,
  lightGrid, difference, checkLight, checkState, validateSentinel, expectedDenial, verifyShadows }
