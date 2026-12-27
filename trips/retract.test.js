import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { createStore, readBackup } from '../web/store.js'
import { check, currentLeg, depart, legsFor, openEnds } from './index.js'

const seed = fromFixture(JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))).slice(0, -4)
const need = ['stand', 'head']
const event = (kind, id, more = {}) => ({ id, kind: 'trip.' + kind, trip: 'A', ...more })
const start = (multi = false, took = need) => [...seed,
  event('plan', 'p', { bag: 'bag', need, legs: legsFor(multi ? ['A', 'B'] : []) }),
  event('depart', 'out', { leg: 'out', took, without: need.filter(i => !took.includes(i)) })]
const mark = (leg, as = 'lost', item = 'head') => event('settle', 's', { leg, as, item })
const packed = (leg, item) => ({ id: leg + item, kind: 'packed', item, trip: 'A', leg, place: 'bag' })
const withdraw = (of = 's') => ({ id: 'journal-' + of, kind: 'void', of })
const found = (origin, item = 'head') => ({ id: 'proof', kind: 'seen', item, place: 'cab', trip: 'A', origin })
const finish = [event('home', 'home'), event('close', 'closed')]
function read(events) {
  let raw
  const disk = { read: () => raw, write: data => { raw = data } }
  createStore(disk).replace(events)
  const store = createStore(disk)
  const copy = readBackup(store.export())
  assert.deepEqual(copy.bad, [])
  assert.deepEqual(copy.events, events)
  const { inv, trips } = store.view, trip = trips.get('A')
  return { store, trip, inv, c: check(inv, trip), open: openEnds(inv, trip).map(o => [o.item, o.as || 'pending', o.origin]) }
}
function leave(log, id) {
  const { inv, trip } = read(log)
  return [...log, { id, ...depart(inv, trip, currentLeg(trip)) }]
}

test('Journal withdrawal after a closed return restores one unchecked head and preserves both snapshots', () => {
  for (const as of ['lost', 'lent', 'left', 'gave', 'used']) {
    const log = [...leave([...start(), packed('back', 'stand'), mark('back', as)], 'return'), ...finish]
    const before = read(log), snapshots = [...before.trip.departed]
    assert.deepEqual(before.open, ['gave', 'used'].includes(as) ? [] : [['head', as, 's']])
    assert.deepEqual(before.trip.departed.get('back').without, [])
    const receipt = before.store.send(withdraw())
    assert.ok(receipt.ok && receipt.saved)
    const restored = read(readBackup(before.store.export()).events)
    assert.deepEqual(restored.open, [['head', 'pending', 'return']])
    assert.deepEqual([...restored.trip.departed], snapshots)
    assert.equal(restored.c.ready, false)
    assert.deepEqual(read([...restored.store.log, { ...withdraw(), id: 'again' }]).open, restored.open)
    assert.deepEqual(read([...restored.store.log, found('return')]).open, [])
    assert.deepEqual(read([...restored.store.log, found('return'), withdraw('proof')]).open, restored.open)
  }
})

test('a withdrawn stop exception is due on the active leg until confirmed or deliberately settled', () => {
  const log = [...leave([...start(true), packed('s1', 'stand'), mark('s1', 'lent')], 'stop'), packed('back', 'stand'), withdraw()]
  const r = read(log)
  assert.deepEqual(r.open, [['head', 'pending', 'stop']])
  assert.deepEqual(r.c.missing.map(m => [m.item, m.hostPacked]), [['head', true]])
  assert.equal(r.c.ready, false)
  const skipped = [...leave(log, 'return'), ...finish]
  assert.deepEqual(read(skipped).open, r.open)
  const yes = [...log, packed('back', 'head')]
  assert.equal(read(yes).c.ready, true)
  assert.deepEqual(read([...leave(yes, 'return'), ...finish]).open, [])
  const later = [...log, { ...mark('back', 'left'), id: 'later', origin: 'stop' }]
  assert.deepEqual(read(later).open, [['head', 'left', 'later']])
  assert.deepEqual(read([...later, withdraw('later')]).open, r.open)
})

test('legacy departures without a without array retain gained units, prior skips keep their first origin', () => {
  const legacy = [...start(), { kind: 'item.add', id: 'new', item: 'gift', label: 'Gift' },
    event('gain', 'g', { item: 'gift', leg: 'back' }), mark('back', 'lost', 'gift'),
    event('depart', 'd', { leg: 'back', took: need }), ...finish, withdraw()]
  assert.deepEqual(read(legacy).open, [['gift', 'pending', 'd']])
  assert.deepEqual(read([...legacy, withdraw('g')]).open, [])
  const stop = leave([...start(true), packed('s1', 'stand')], 'first')
  const closed = [...leave([...stop, packed('back', 'stand'), { ...mark('back'), origin: 'first' }], 'second'), ...finish]
  assert.deepEqual(read([...closed, withdraw()]).open, [['head', 'pending', 'first']])
  assert.deepEqual(read([...closed, found('s'), withdraw()]).open, [])
})

test('withdrawing an older disposition cannot undo a later independent finding or a newer loan', () => {
  const prior = [...leave([...start(), packed('back', 'stand'), mark('back')], 'd'), ...finish]
  const confirmed = [...prior, found('s'), withdraw()]
  assert.deepEqual(read(confirmed).open, [])
  assert.deepEqual(read([...confirmed, withdraw('proof')]).open, [['head', 'pending', 'd']])
  assert.deepEqual(read([...prior, { ...found('s'), trip: 'B' }, withdraw()]).open, [['head', 'pending', 'd']])
  assert.deepEqual(read([...prior, { ...mark('back', 'lent'), id: 'loan' }, withdraw()]).open, [['head', 'lent', 'loan']])
})

test('unrelated voids, invalid recipients, outbound exclusions and confirmed units create no extra reminder', () => {
  for (const bad of [{ item: 'unlisted' }, { trip: 'B' }, { leg: 'out' }, { leg: 'nowhere' }, { as: 'future' }]) {
    const log = [...start(false, ['stand']), { ...mark('back'), ...bad },
      event('depart', 'd', { leg: 'back', took: ['stand'] }), ...finish, withdraw()]
    assert.deepEqual(read(log).open, [])
  }
  const complete = [...start(), mark('back'), packed('back', 'head'), packed('back', 'stand')]
  const trip = [...leave(complete, 'd'), ...finish]
  assert.deepEqual(read([...trip, withdraw()]).open, [])
  assert.deepEqual(read([...trip, withdraw('backstand')]).open, [])
  assert.deepEqual(read([...start(), mark('back'), withdraw()]).open, [])
})

test('a stale finding cannot be reassigned after a departure is replaced or its origin changes', () => {
  const partial = id => event('depart', id, { leg: 'back', took: ['stand'], without: [], pendingVersion: 1 })
  const before = [...start(), mark('back'), partial('old'), withdraw('old'), partial('new'), ...finish]
  assert.deepEqual(read([...before, found('s'), withdraw()]).open, [['head', 'pending', 'new']])
  const wrong = [...start(), { ...mark('back'), origin: 'unrelated' }, partial('new'), ...finish]
  assert.deepEqual(read([...wrong, found('s'), withdraw()]).open, [['head', 'pending', 'new']])
  assert.deepEqual(read([...start(), found('s'), mark('back'), partial('new'), ...finish, withdraw()]).open, [['head', 'pending', 'new']])
  assert.deepEqual(read([...start(), mark('back'), partial('new'), ...finish, found('s', 'stand'), withdraw()]).open, [['head', 'pending', 'new']])
})

test('an older return snapshot resolves a prior exception only with surviving proof from that leg', () => {
  const stop = event('depart', 'stop', { leg: 's1', took: ['stand'], without: [] })
  const before = [...start(true), packed('s1', 'stand'), mark('s1'), stop, packed('back', 'stand')]
  const gained = event('gain', 'new', { item: 'head', leg: 'back' })
  const proof = { ...packed('back', 'head'), place: 'front' }
  const attached = { id: 'a', kind: 'attached', trip: 'A', item: 'head', leg: 'back', to: 'stand' }
  const returned = event('depart', 'return', { leg: 'back', took: need, without: [] })
  const miss = { kind: 'absent', item: 'head', place: 'bag', id: 'miss' }
  const pending = [['head', 'pending', 'stop']]
  const replay = (middle = [], later = [], departure = returned) => {
    const result = read([...before, ...middle, departure, ...finish, ...later, withdraw()])
    assert.deepEqual(result.trip.departed.get('s1').took, ['stand'])
    assert.deepEqual(result.trip.departed.get('back').took, departure.took)
    assert.deepEqual(result.trip.departed.get('back').without, departure.without)
    return result.open
  }
  assert.deepEqual(replay([gained, proof]), [])
  assert.deepEqual(replay([proof]), [])
  assert.deepEqual(replay([attached]), [])
  assert.deepEqual(replay([proof], [{ kind: 'seen', id: 'move', item: 'head', place: 'cab' }]), [])
  assert.deepEqual(replay([proof, { ...miss, place: 'cab' }]), [])
  assert.deepEqual(replay([proof, miss], [withdraw('miss')]), [])
  for (const m of [[], [gained], [proof, miss], [{ ...proof, place: 'cab' }], [{ ...proof, leg: 's1' }],
    [{ ...proof, trip: 'B' }], [{ ...proof, item: 'stand' }], [{ id: 'old', kind: 'packed', item: 'head', leg: 'back', place: 'front' }],
    [{ ...attached, trip: 'B' }], [attached, { ...miss, item: 'stand' }]]) assert.deepEqual(replay(m), pending)
  assert.deepEqual(replay([], [proof]), pending)
  assert.deepEqual(replay([proof], [withdraw('backhead')]), pending)
  assert.deepEqual(replay([attached], [withdraw('a')]), pending)
  assert.deepEqual(replay([proof], [], { ...returned, took: ['stand'] }), pending)
  assert.deepEqual(replay([proof], [], { ...returned, pendingVersion: 8 }), pending)
  assert.deepEqual(replay([proof], [], { ...returned, without: ['head'] }), pending)
})

test('older return checks cannot be inferred from a host, a stale check, or a later bag change', () => {
  const stop = event('depart', 'stop', { leg: 's1', took: ['stand'], without: ['head'] })
  const proof = packed('back', 'head'), base = [...start(true), packed('s1', 'stand')]
  const end = [event('depart', 'return', { leg: 'back', took: need }), ...finish]
  const later = [stop, packed('back', 'stand')]
  const pending = [['head', 'pending', 'stop']]
  assert.deepEqual(read([...base, proof, ...later, ...end]).open, pending)
  assert.deepEqual(read([...base, ...later, ...end]).open, pending)
  assert.deepEqual(read([...base, ...later, proof, ...end, event('edit', 'edit', { bag: 'cab' })]).open, [])
  const duo = [...start(true), { ...stop, took: [], without: need }, packed('back', 'stand'), proof]
  assert.deepEqual(read([...duo, ...end]).open, [])
  assert.deepEqual(read([...duo, ...end, withdraw('backhead')]).open, pending)
})
