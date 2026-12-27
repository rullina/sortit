import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from './vendor/three.module.min.js'
import { lampLevel, fillGain, coneAim, practicalLights, commonShelf, slotOf } from './evening.js'
import { BUILD } from './furniture.js'

test('a quiet room stays readable below neutral and work levels', () => {
  const values = [0, 0.16, 0.4, 0.9, 1.15].map(lampLevel)
  assert.equal(values[0], 0)
  for (let i = 1; i < values.length; i++) assert.ok(values[i] > values[i - 1])
  assert.ok(values[1] < values[3] * 0.15)
})

test('bad light levels cannot send infinity or negative values to the renderer', () => {
  for (const value of [-1, Infinity, NaN, undefined, null]) assert.equal(lampLevel(value), 0)
  assert.equal(lampLevel(200), lampLevel(1.5))
})

test('the display keeps explicit shelves separate and never guesses a level from a shared cabinet ID', () => {
  const F = {}, choices = [{ F }, { F }]
  assert.equal(commonShelf(choices), F)
  assert.equal(slotOf(choices), null)
  assert.equal(commonShelf([choices[0]]), null)
  assert.equal(slotOf([choices[0]]), choices[0])
  assert.equal(commonShelf([{ F }, { F: {} }]), null)
  assert.equal(slotOf([{ F }, { F: {} }]), null)
  assert.equal(slotOf(undefined), null)
  assert.equal(slotOf([]), null)
})

test('cabinet detailing preserves slot count, IDs, clearances and bottom-up order', () => {
  const slots = [], kit = { box() {}, slot(place, pos, w, d, h) { slots.push({ place, pos, w, d, h }) } }
  const shelves = ['low', 'middle', 'high']
  BUILD.cabinet(kit, { place: 'cab', shelves }, [1.3, 0.42, 1.95])
  assert.deepEqual(slots.map(s => s.place), shelves)
  for (let i = 0; i < slots.length; i++) {
    const { pos, w, d, h } = slots[i]
    assert.ok(pos[1] > 0 && w > 1.1 && d > 0.3 && h > 0)
    assert.ok(pos[1] + h < (slots[i + 1]?.pos[1] ?? 1.95))
  }
})

test('light aims into the local rectangle and never uses a position in a gap', () => {
  const rects = [[0, 0, 4, 4], [4, 0, 8, 1]]
  assert.deepEqual(coneAim(rects, 2, 2, 2), [2, 0, 2])
  assert.deepEqual(coneAim(rects, 7.99, 2, 0.1), [6.95, 0, 0.5])
  assert.equal(coneAim(rects, 6, 2, 2), null)
  assert.equal(coneAim(rects, 2, 0, 2), null)
  assert.equal(fillGain({ rects: [[0, 0, 4, 3]] }), 1)
  assert.equal(fillGain({ rects: [[0, 0, 40, 30]] }), 1.45)
  assert.equal(fillGain({ rects: [[0, 0, 1, 1]] }), 0.72)
})

test('six unshadowed cones at most, with pose, power, removal and fallback', () => {
  const scene = new THREE.Scene()
  const R = { room: { rects: [[0, 0, 9, 9]] }, power: 12, level: 1.15 }
  const rig = practicalLights(THREE, scene, new Map([['test', R]]))
  const fixtures = Array.from({ length: 8 }, (_, i) => {
    const group = new THREE.Group()
    group.position.set(i + 1, 0, 3)
    return { group, emitter: [0, 1.5, 0.1], room: 'test' }
  })
  const lights = () => scene.children.filter(l => l.isSpotLight)
  rig.update(fixtures, true)
  assert.equal(lights().length, 6)
  assert.ok(lights().every(l => !l.castShadow && l.visible && l.intensity > 0))
  const lamp = lights()[0]
  assert.deepEqual(lamp.position.toArray(), [1, 1.5, 3.1])
  fixtures[0].group.rotation.y = Math.PI / 2
  fixtures[0].group.position.set(5, 0, 4)
  rig.moved()
  rig.update(fixtures.slice(0, 1), true)
  assert.equal(lights().length, 1)
  assert.deepEqual(lamp.position.toArray(), [5.1, 1.5, 4])
  R.level = 0
  rig.update(fixtures, false)
  assert.equal(lamp.visible, false)
  assert.equal(lamp.intensity, 0)
  R.power = 0
  rig.moved()
  rig.update(fixtures, true)
  assert.equal(scene.children.length, 0)
  R.power = 10
  rig.moved()
  rig.update(fixtures, true)
  rig.dispose()
  assert.equal(scene.children.length, 0)
})
