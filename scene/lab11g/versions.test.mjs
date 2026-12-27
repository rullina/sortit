import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { routes, verify } from '../../../11g-00-studio/scene/lab11g/serve.mjs'
import { fixture, anchors } from '../../../11g-00-studio/scene/lab11g/fixture.mjs'
import { camera, interpolate, projection, readTrip, resolveHit, visible } from '../../../11g-00-studio/scene/lab11g/model.mjs'

const files = routes()
verify(files)
const trip = JSON.parse(readFileSync(files.get('/trip.json')))
const original = JSON.stringify([trip, fixture])
const url = path => pathToFileURL(files.get(path)).href
const base = '/vendor/three/three.module.min.js'
const current = '/vendor/current/three.module.js'

// Resolve browser paths to the same local files without starting a server or changing source.
const loaded = new Set()
const hooks = registerHooks({
  resolve(name, context, next) {
    const result = next(files.has(name) ? url(name) : name, context)
    loaded.add(result.url)
    return result
  }
})
const entry = await import('./adapter.mjs')
const blocked = { getContext(type) { assert.equal(type, 'webgl2'); return null } }
await assert.rejects(entry.create(blocked, fixture), /WebGL 2 unavailable/)
assert.ok(loaded.has(url(current)) && loaded.has(url('/vendor/current/three.core.js')))
assert.ok(!loaded.has(url(base)), 'current must never load r160')
const { build } = await import('/three/adapter.mjs')
const versions = [await import(base), await import(current)]
hooks.deregister()
assert.deepEqual(versions.map(T => T.REVISION), ['160', '188'])

for (const [width,height] of [[960,600], [720,540]]) {
  test('r160 vs r188 scene, projection and ordered ray hits '+width+'x'+height, t => {
    const pair = versions.map(T => build(T, fixture))
    t.after(() => pair.forEach(m => m.release()))
    const frame = (n, view, offset=0, lamp=true) =>
      ({...readTrip(trip,n), ...camera(view,offset,width,height), offset, lamp})
    let rays = 0, maxDelta = 0
    function compare(f, probes=[]) {
      for (const [i,m] of pair.entries()) {
        m.update(f)
        assert.ok(m.camera instanceof versions[i].PerspectiveCamera)
        assert.equal(m.spot.visible, f.lamp)
        assert.deepEqual(m.spot.shadow.mapSize.toArray(), [1024,1024])
        assert.equal(m.scene.getObjectByName('bulb').material.emissiveIntensity, f.lamp ? 2 : 0)
        for (const part of fixture.parts) {
          const obj = m.scene.getObjectByName(part.key)
          assert.equal(obj.userData.id, part.id)
          assert.equal(obj.visible, visible(part,f))
          assert.equal(obj.position.x, part.p[0] + (part.movable ? f.offset : 0))
          assert.ok(obj.material instanceof versions[i].MeshStandardMaterial)
          assert.equal(obj.material.depthWrite, part.key !== 'window')
          assert.equal(obj.material.opacity, part.alpha)
        }
      }
      function ray(x,y) {
        const a = pair[0].pick(x,y), b = pair[1].pick(x,y)
        assert.deepEqual(b,a,'different hit order at '+x+','+y+' step '+f.n)
        rays++
        return b
      }
      // Pixel centres include misses, overlapping objects and silhouettes.
      for (let y=7.5; y<height; y+=31)
        for (let x=9.5; x<width; x+=31) ray(x,y)
      for (const [point,id,first] of probes) {
        const [x,y] = projection(point,f)
        assert.ok(x>0 && x<width && y>0 && y<height)
        for (const m of pair) {
          const [u,v] = m.project(point)
          maxDelta = Math.max(maxDelta,Math.abs(u-x),Math.abs(v-y))
          assert.ok(maxDelta < 1e-6)
        }
        const hits = ray(x,y)
        assert.deepEqual(hits.slice(0,first.length), first)
        assert.equal(resolveHit(hits,f), id)
        assert.equal(resolveHit(ray(Math.round(x),Math.round(y)),f),id)
      }
    }
    const front = [anchors.front,'head',['window','front-ball']]
    const mid = interpolate(frame(4,'room'),frame(1,'s03'),.38)
    compare(frame(4,'room'),[front])
    compare(mid)
    const before = pair.map(m => m.camera.matrixWorld.clone())
    compare(interpolate(mid,frame(2,'cab'),0))
    pair.forEach((m,i) => assert.ok(m.camera.matrixWorld.equals(before[i])))
    compare(frame(2,'cab'))
    compare(frame(3,'desk'))
    for (const n of [4,5,6]) {
      compare(frame(n,'front',0,n!==5),[front,[[.485,.885,.2765],'front',['window','lining']]])
      compare(frame(n,'rear'),[[anchors.front,'bag',['body','lining','front-ball','window']]])
    }
    for (const offset of [0,.20,0]) {
      const [x,y,z] = anchors.s03
      compare(frame(1,'s03',offset),[[[x+offset,y,z],'head',['s03-ball']]])
    }
    assert.equal(JSON.stringify([trip, fixture]),original)
    t.diagnostic(JSON.stringify({width,height,rays,maxDelta}))
  })
}
