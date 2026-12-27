// Run inside the 11G worktree layout. Use the studio fixture and pinned module read-only.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as pc from '../../../../evidence/11G/vendor/playcanvas/playcanvas.min.mjs'
import { fixture, anchors } from '../../../11g-00-studio/scene/lab11g/fixture.mjs'
import { camera, anchor, projection, resolveHit, interpolate } from '../../../11g-00-studio/scene/lab11g/model.mjs'
import { make } from './adapter.mjs'

const pocket = {
  width: 960, height: 600, eye: [.44, .865, 1], target: anchors.front,
  fov: 34, near: .01, far: 30, offset: 0, place: 'front', packed: true, lamp: true
}
const shelf = { ...pocket, eye: [-.738, .9985, 1], target: anchors.s03, place: 's03', packed: false }

function setup(t) {
  const device = new pc.NullGraphicsDevice({ id: 'test', width: 960, height: 600 })
  const adapter = make(pc, device, fixture)
  const app = pc.AppBase.getApplication()
  const node = name => app.root.findByName(name)
  const at = point => adapter.pick(...adapter.project(point))
  t.after(adapter.dispose)
  return { ...adapter, app, node, at, device }
}

test('native camera and triangles distinguish a window, empty space and opaque rear', t => {
  const { draw, node, at, project, device } = setup(t)
  draw(pocket)
  assert.deepEqual(at(anchors.front).slice(0, 3), ['window', 'front-ball', 'lining'])
  assert.deepEqual(at([.485, .885, .2765]).slice(0, 2), ['window', 'lining'])
  // Ray crosses a corner of the ball's box but misses its triangles.
  const corner = [.457, .883, .225]
  const eye = new pc.Vec3(...pocket.eye)
  const ray = new pc.Ray(eye, new pc.Vec3(...corner).sub(eye).normalize())
  assert.ok(node('front-ball').render.meshInstances[0].aabb.intersectsRay(ray))
  assert.equal(at(corner).includes('front-ball'), false)
  assert.equal(at([.44, .84, .225])[1], 'front-base')
  draw({ ...pocket, width: 640, height: 480, eye: [.44, .865, -.25] })
  assert.deepEqual([device.width, device.height], [640, 480])
  const [x, y] = project(anchors.front)
  assert.ok(Math.hypot(x - 320, y - 240) < .001)
  assert.deepEqual(at(anchors.front).slice(0, 4), ['body', 'lining', 'front-ball', 'window'])
})

test('coarse update hides the head, packed stand disappears, moving and undo restore the same shelf', t => {
  const { draw, node, at } = setup(t)
  const source = JSON.stringify(fixture)
  draw(shelf)
  assert.equal(at(anchors.s03)[0], 's03-ball')
  draw({ ...shelf, place: 'cab' })
  assert.equal(node('stand1').enabled, true)
  assert.equal(at(anchors.s03).includes('s03-ball'), false)
  draw({ ...shelf, place: 'cab', packed: true })
  for (const p of fixture.parts.filter(p => ['head', 'stand'].includes(p.id))) assert.equal(node(p.key).enabled, false)
  draw({ ...shelf, offset: .20 })
  assert.equal(at(anchors.s03).includes('s03-ball'), false)
  assert.equal(at([anchors.s03[0] + .20, ...anchors.s03.slice(1)])[0], 's03-ball')
  draw(shelf)
  assert.equal(at(anchors.s03)[0], 's03-ball')
  assert.equal(JSON.stringify(fixture), source)
})

test('one native render per draw, dynamic lamp, one translucent part and clean disposal', t => {
  const { info, draw, node, app, device, dispose } = setup(t)
  const mat = key => node(key).render.meshInstances[0].material
  const before = device.renderVersion
  draw(pocket)
  assert.equal(info.version, '2.25.0')
  assert.deepEqual(info.shadow, { resolution: 1024, pcf5: true })
  const lamp = node('lamp')
  const map = lamp.light.light.shadowMap.texture
  assert.deepEqual([map.width, map.height], [1024, 1024])
  const toLamp = lamp.getPosition().clone().sub(new pc.Vec3(...fixture.light.target)).normalize()
  assert.ok(lamp.up.dot(toLamp) > .99999)
  assert.equal(node('fill').light.castShadows, false)
  assert.equal(mat('window').depthWrite, false)
  assert.equal(fixture.parts.filter(p => mat(p.key).opacity < 1).length, 1)
  draw({ ...pocket, lamp: false })
  assert.equal(lamp.enabled, false)
  assert.equal(mat('bulb').emissiveIntensity, 0)
  draw(pocket)
  assert.equal(lamp.enabled, true)
  assert.equal(mat('bulb').emissiveIntensity, 2)
  assert.equal(device.renderVersion - before, 3)
  assert.ok(!app.frameRequestId)
  const mesh = node('window').render.meshInstances[0].mesh
  dispose()
  assert.equal(mesh.refCount, 0)
  assert.equal(app.graphicsDevice, null)
  assert.equal(pc.AppBase.getApplication(), null)
})

test('studio camera, interrupted flight and host hit resolution agree across sizes', t => {
  const { draw, project, at } = setup(t)
  for (const width of [960, 630]) {
    const pose = view => camera(view, .2, width, 600)
    const interrupted = interpolate(pose('room'), pose('s03'), .42)
    for (const view of ['room', 'interrupted', 'cab', 's03', 'front', 'rear', 'desk']) {
      const cameraState = view === 'interrupted' ? interpolate(interrupted, pose('cab'), .3) : pose(view)
      const frame = { ...(view === 's03' ? shelf : pocket), ...cameraState, offset: .2 }
      if (view === 'interrupted' || view === 'cab') frame.place = 'cab'
      draw(frame)
      const point = anchor(frame) ?? frame.target
      const [x, y] = project(point)
      const [u, v] = projection(point, frame)
      assert.ok(Math.hypot(x - u, y - v) < .001, view)
      const selected = resolveHit(at(point), frame)
      if (frame.place === 'cab') assert.notEqual(selected, 'head')
      else assert.equal(selected, view === 'rear' ? 'bag' : 'head', view)
    }
  }
})
