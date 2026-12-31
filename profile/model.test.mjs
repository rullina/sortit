import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { compute } from './sun.mjs'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const layout = JSON.parse(read('layout.json'))
const yard = JSON.parse(read('yard.json'))
const outside = read('outside.html')
const ids = entries => new Set(entries.map(entry => entry.id))

test('the apartment retains all room, viewpoint and furniture references', () => {
  assert.equal(layout.id, 'private-home')
  assert.equal(layout.daylight, true)
  const rooms = ids(layout.rooms)
  assert.deepEqual(rooms, new Set(['blue','rose','hall','kitchen','wc','bath','balcony','store']))
  assert.equal(layout.rooms.length, rooms.size)
  assert.equal(layout.views.length, 12)
  assert.deepEqual(new Set(layout.views.map(v => v.room)), rooms)
  assert.equal(layout.furniture.length, 21)
  assert.equal(ids(layout.furniture).size, layout.furniture.length)
  assert.ok(ids(layout.furniture).has('entry-cupboard'))
  for (const piece of layout.furniture) {
    assert.ok(rooms.has(piece.room), piece.id)
    assert.ok(piece.size.length === 3 && piece.size.every(v => Number.isFinite(v) && v > 0), piece.id)
  }
  for (const view of layout.views) {
    assert.ok([...view.at, ...view.target, view.fov].every(Number.isFinite))
    assert.notDeepEqual(view.at, view.target)
  }
})

test('the courtyard and indoor renderer use the same building map and furniture IDs', () => {
  const scene = JSON.parse(outside.match(/const site=(\{[^\n]+\})/)[1])
  // Only the indoor renderer needs the window anchor to align the street with the room.
  const { anchor, ...shared } = yard
  assert.equal(anchor.length, 3)
  assert.ok(anchor.every(Number.isFinite))
  assert.deepEqual(scene, shared)
  assert.ok(yard.buildings.some(b => b.own))
  assert.ok(yard.roads.length > 0)
  assert.match(yard.credit, /OpenStreetMap/)
  const mesh = inflateSync(Buffer.from(outside.match(/payload=Uint8Array\.from\(atob\('([^']+)'/)[1], 'base64'))
  // Three colour bytes followed by three signed XYZ points at two bytes per coordinate.
  const stride = 21
  assert.equal(mesh.length % stride, 0)
  assert.ok(mesh.length > stride)
  const ranges = JSON.parse(outside.match(/const ranges=(\[[^\n]+\])/)[1])
  const fixtures = ids(layout.furniture)
  let previous = -1
  for (const [offset, item] of ranges) {
    assert.ok(offset > previous && offset < mesh.length && offset % stride === 0)
    previous = offset
    if (item) assert.ok(fixtures.has(item[0]), item[0])
  }
})

test('local noon and midnight produce different sun angles and finite daylight estimates', () => {
  const date = '2026-06-21'
  const noon = compute({ date, clock: 720 })
  const midnight = compute({ date, clock: 0 })
  assert.ok(noon.sun.alt > 0 && midnight.sun.alt < 0)
  assert.deepEqual(ids(noon.rooms), new Set(['blue','rose','kitchen']))
  assert.ok(noon.rooms.some(r => r.area > 0))
  assert.ok(noon.rooms.every(r => Number.isFinite(r.area) && r.area >= 0))
  assert.ok(midnight.rooms.every(r => r.area === 0))
  assert.equal(JSON.parse(read('weather.json')).utcOffset, 5)
})
