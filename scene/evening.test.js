import test from 'node:test'
import assert from 'node:assert/strict'
import { lampLevel, commonShelf, slotOf } from './evening.js'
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
