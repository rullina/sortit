import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import * as module from 'node:module'
import { PerspectiveCamera } from './vendor/three.module.min.js'

test('replacing MapControls releases only its own document listeners, even with Control held',
  { skip: !module.registerHooks && 'The local Three.js import map requires Node 22.15 or later' }, async t => {
    const hooks = module.registerHooks({
      resolve(name, context, next) {
        if (name !== 'three') return next(name, context)
        return { url: new URL('./vendor/three.module.min.js', import.meta.url).href, shortCircuit: true }
      }
    })
    const { MapControls } = await import('./vendor/MapControls.js').finally(() => hooks.deregister())
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
    const doc = new EventTarget()
    Object.defineProperty(globalThis, 'document', { configurable: true, value: doc })
    t.after(() => previous ? Object.defineProperty(globalThis, 'document', previous) : delete globalThis.document)
    const create = () => {
      const camera = new PerspectiveCamera()
      camera.position.z = 10
      return new MapControls(camera, Object.assign(new EventTarget(), { style: {} }))
    }
    const key = type => doc.dispatchEvent(Object.assign(new Event(type), { key: 'Control' }))
    const counts = (down, up) => {
      assert.equal(getEventListeners(doc, 'keydown').length, down)
      assert.equal(getEventListeners(doc, 'keyup').length, up)
    }
    const live = create()
    let starts = 0
    live.addEventListener('start', () => starts++)
    const zoom = ctrlKey => {
      const before = live.getDistance()
      live.domElement.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: -10, deltaMode: 0, ctrlKey }))
      return live.getDistance() / before
    }
    const ordinary = zoom(false)
    assert.ok(ordinary < 1)
    for (let i = 0; i < 12; i++) {
      const other = create()
      counts(2, 0)
      key('keydown')
      key('keydown')
      counts(2, 2)
      other.dispose()
      other.dispose()
      counts(1, 1)
      assert.ok(Math.abs(zoom(true) - ordinary) < 1e-12)
      key('keyup')
      counts(1, 0)
      assert.ok(zoom(true) < ordinary) // Pinch without physical Control.
    }
    assert.equal(starts, 25)
    key('keydown')
    live.dispose()
    counts(0, 0)
    key('keyup')
    key('keydown')
    counts(0, 0)
    assert.equal(zoom(false), 1)
    assert.equal(starts, 25)
  })
