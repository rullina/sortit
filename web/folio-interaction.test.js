import test from 'node:test'
import assert from 'node:assert/strict'
import { project, locate, pathLabel } from '../inventory/index.js'
import { check, fold } from '../trips/index.js'
import { collection } from './folio.js'
import { recent, evidence, locationNote, reconcile, folioTally } from './folio-interaction.js'

const places = [
  ['studio', null, 'room'], ['cab', 'studio', 'cabinet'], ['s03', 'cab', 'shelf'],
  ['bag', 'studio', 'bag'], ['front', 'bag', 'pocket'], ['owner', 'studio', 'person'], ['box', 'owner', 'box']
]
const see = (item, place) => ({ kind: 'seen', item, place })
const absent = (item, place) => ({ kind: 'absent', item, place })
const attach = { kind: 'attached', item: 'head', to: 'stand' }
const pack = (item, leg = 'out') => ({ kind: 'packed', item, leg, place: 'front', trip: 't' })
function sample(...changes) {
  const log = [
    ...places.map(([place, parent, type]) => ({ kind: 'place.add', place, parent, type, label: place })),
    ...['stand', 'head', 'other'].map(item => ({ kind: 'item.add', item, label: 'same', home: 's03' })),
    { kind: 'trip.plan', trip: 't', bag: 'bag', need: ['stand', 'head'] },
    see('stand', 'cab'), see('head', 's03'), ...changes
  ].map((event, id) => ({ id: 'e' + id, at: new Date(id * 1000).toISOString(), ...event }))
  const inv = project(log), trip = fold(log).get('t'), gate = check(inv, trip)
  const app = { inv, trip, roomOf: () => 'studio', path: place => pathLabel(inv, place) }
  const before = structuredClone({ inv, trip, gate })
  const tally = reconcile(app, trip, gate)
  assert.deepEqual({ inv, trip, gate }, before)
  assert.equal(tally.total, 2)
  return { app, inv, gate, ...tally }
}

test('The dated index selects stable IDs once, respects undo and ignores retired, untimed or attached records', () => {
  const { inv } = sample(see('stand', 's03'), { ...see('other', 'cab'), at: undefined })
  assert.deepEqual(recent(inv).map(r => r.id), ['stand', 'head'])
  const event = inv.sightings.get('stand').at(-1).id
  const undone = sample(see('stand', 's03'), { kind: 'void', of: event })
  assert.deepEqual(recent(undone.inv).map(r => r.id), ['head', 'stand'])
  assert.deepEqual(recent(sample(attach).inv).map(r => r.id), ['stand'])
  assert.deepEqual(recent(sample({ kind: 'item.retire', item: 'head' }).inv).map(r => r.id), ['stand'])
})

test('An ordinary cabinet report replaces the shelf, even if the shelf is home', () => {
  assert.deepEqual(evidence(sample().inv, 'head'), { kind: 'exact', place: 's03' })
  const { app, inv } = sample(see('head', 'cab'))
  const fact = evidence(inv, 'head')
  assert.deepEqual(fact, { kind: 'coarse', place: 'cab' })
  assert.doesNotMatch(locationNote(app, fact), /s03/)
  assert.equal(inv.items.get('head').home, 's03')
  assert.deepEqual(evidence(inv, 'other'), { kind: 'unknown' })
})

test('Direct and host disputes, people and bag observations never assign room work', () => {
  for (const [kind, ...events] of [
    ['disputed', absent('head', 'cab')], ['disputed', attach, absent('stand', 'cab')],
    ['person', see('head', 'box')], ['bag', see('head', 'front')]
  ]) {
    const { app, rooms, other } = sample(...events)
    assert.ok(other.get(kind)?.includes('head'))
    assert.ok(!rooms.get('studio')?.includes('head'))
    assert.equal(rooms.get('studio')?.length, collection(app).rooms.get('studio'))
  }
  assert.deepEqual(evidence(sample(absent('head', 'front')).inv, 'head'), { kind: 'exact', place: 's03' })
})

test('A moved bag follows the inventory dispute even after a change of custody', () => {
  for (const type of ['room', 'person']) {
    const { inv, app, rooms, other } = sample(
      { kind: 'place.add', place: 'destination', label: 'destination', type },
      see('head', 'front'), absent('head', 'studio'), { kind: 'place.move', place: 'bag', to: 'destination' })
    assert.equal(recent(inv)[0].id, 'head')
    assert.ok(!rooms.get('studio')?.includes('head'))
    const fact = evidence(inv, 'head')
    // Stock replay rechecks containment. The paired inventory preserves the original dispute.
    if (locate(inv, 'head').doubt) {
      assert.deepEqual(fact, { kind: 'disputed' })
      assert.deepEqual(other.get('disputed'), ['head'])
      assert.doesNotMatch(locationNote(app, fact), /destination|studio|bag|front/)
    } else {
      assert.deepEqual(other.get(type === 'room' ? 'bag' : 'person'), ['head'])
    }
  }
})

test('A disputed part never inherits its host’s new custodian as a target', () => {
  const { inv, app, other } = sample(see('stand', 'front'), attach, absent('head', 'bag'), see('stand', 'box'))
  const fact = evidence(inv, 'head')
  assert.deepEqual(fact, { kind: 'disputed' })
  assert.doesNotMatch(locationNote(app, fact), /owner|box|bag|front/)
  assert.deepEqual(other.get('disputed'), ['head'])
  assert.deepEqual(other.get('person'), ['stand'])
})

test('The stand never confirms its head. The return leg has no home-room suggestions.', () => {
  const out = sample(pack('stand'))
  assert.deepEqual(out.rooms.get('studio'), ['head'])
  const left = [pack('stand'), pack('head'), { kind: 'trip.depart', trip: 't', leg: 'out', took: ['stand', 'head'] }]
  const back = sample(...left, pack('stand', 'back'))
  assert.deepEqual(back.other.get('bag'), ['head'])
  assert.deepEqual(back.gate.packed, ['stand'])
  const seen = sample(...left, see('head', 'cab'))
  assert.equal(seen.rooms.size, 0)
  assert.deepEqual(seen.other.get('outside'), ['head'])
  assert.equal(folioTally(null, null, null, null), null)
})

test('An unresolved exception and a consumed item are separate from checked items', () => {
  const settle = (item, as) => ({ kind: 'trip.settle', trip: 't', leg: 'out', item, as })
  const result = sample(settle('head', 'lost'), settle('stand', 'used'))
  assert.deepEqual(result.open.map(s => s.item), ['head'])
  assert.deepEqual(result.closed.map(s => s.item), ['stand'])
  assert.equal(result.gate.packed.length, 0)
})
