import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanCount, dryAt, foldClothes, laundry } from './clothes.js'

const socks = { id: 'socks', count: 6 }
const inv = { items: new Map([['socks', socks], ['coat', { id: 'coat' }]]) }
const event = (id, item, state, n) => ({ id, kind: 'cloth.set', item, state, n, at: `2026-01-01T0${id}:00:00Z` })

test('partial drying preserves the other garment and the remaining load estimate across replay and undo', () => {
  const start = [event('1', 'socks', 'wash', 3), event('2', 'coat', 'wash')]
  const first = foldClothes(start)
  const partial = [...start, event('3', 'socks', 'wash', 2), event('4', 'socks', 'wash', 1)]
  const replay = foldClothes(JSON.parse(JSON.stringify(partial)))
  assert.equal(cleanCount(first, socks), 3)
  assert.equal(cleanCount(replay, socks), 5)
  assert.equal(replay.get('socks').at, partial.at(-1).at)
  assert.equal(dryAt(replay.get('socks')), dryAt(first.get('socks')))
  assert.deepEqual(replay.get('coat'), first.get('coat'))
  const done = [...partial, event('5', 'socks', 'clean')]
  assert.deepEqual(laundry(inv, foldClothes(done)).wash, ['coat'])
  assert.equal(cleanCount(foldClothes(done), socks), 6)
  assert.deepEqual(foldClothes([...done, { kind: 'void', id: 'undo', of: '5' }]), replay)
})

test('whole group without n can dry in parts, a new load starts a new estimate', () => {
  const events = [event('1', 'socks', 'wash'), event('2', 'socks', 'wash', 5)]
  const partial = foldClothes(events)
  assert.equal(cleanCount(partial, socks), 1)
  assert.equal(dryAt(partial.get('socks')), dryAt(events[0]))
  const next = event('4', 'socks', 'wash', 2)
  assert.equal(dryAt(foldClothes([...events, event('3', 'socks', 'clean'), next]).get('socks')), dryAt(next))
})
