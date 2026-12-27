import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { appendAll, locate, project } from '../inventory/index.js'
import { check, depart, fold, openEnds, unpacking } from './index.js'

const seed = fromFixture(JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))).slice(0, -4)
const both = ['stand', 'head']
const start = [...seed, { kind: 'place.edit', place: 'bag', type: 'bag' },
  { kind: 'place.add', place: 'second', type: 'bag', label: 'Other' },
  { kind: 'trip.plan', trip: 'A', bag: 'bag', need: both }]
const out = { kind: 'trip.depart', trip: 'A', leg: 'out', took: both }
const undo = of => ({ kind: 'void', of })
function read(log) {
  const rows = log.map((e, i) => ({ id: 'row' + i, ...e }))
  const { events, receipts } = appendAll([], JSON.parse(JSON.stringify(rows)))
  assert.deepEqual(receipts.filter(r => r.status !== 'accepted'), [])
  const inv = project(events), trip = fold(events).get('A'), c = check(inv, trip)
  return { inv, trip, c, d: depart(inv, trip, c.leg), ends: openEnds(inv, trip).map(o => o.origin) }
}

for (const leg of ['out', 'back']) {
  const base = leg === 'out' ? start : [...start, out]
  const host = { kind: 'packed', item: 'stand', trip: 'A', leg, place: 'front' }
  const clip = { kind: 'attached', item: 'head', to: 'stand', trip: 'A', leg }
  const change = bag => ({ kind: 'trip.edit', trip: 'A', bag, id: bag })
  function expect(log, ready) {
    const { c, d } = read(log)
    assert.equal(c.ready, ready)
    assert.deepEqual(d.took, ready ? both : ['stand'])
    assert.deepEqual(d.without, ready ? [] : ['head'])
    assert.deepEqual(c.missing.map(m => m.hostPacked), ready ? [] : [true])
  }

  test(leg + ' requires a fresh attachment after changing bags even when the stand was rechecked', () => {
    const loaded = [...base, host, clip]
    const changed = [...loaded, change('second'), { ...host, place: 'second' }]
    const back = [...loaded, change('second'), change('bag'), host]
    expect(changed, false)
    expect([...changed, clip], true)
    expect(back, false)
    expect([...back, { ...clip, id: 'fresh' }, undo('fresh')], false)
    expect([...back, undo('bag'), undo('second')], true)
    expect([...loaded, change('bag')], true)
  })

  test(leg + ' checks each attachment in a long chain, including stale or disputed inner links', () => {
    const parts = Array.from({ length: 99 }, (_, i) => 'part' + i)
    const path = ['head', ...parts, 'stand']
    const links = path.slice(0, -1).map((item, i) => ({ ...clip, item, to: path[i + 1] }))
    const loaded = [...base, ...parts.map(item => ({ kind: 'item.add', item, label: item })), host]
    expect([...loaded, ...links], true)
    expect([...loaded, ...links, { kind: 'absent', item: parts[30], place: 'bag' }], false)
    expect([...loaded, ...links, { ...links[40], trip: 'B' }], false)
    expect([...loaded, links[40], change('second'), change('bag'), host, ...links.filter((_, i) => i !== 40)], false)
  })
}

const returned = [...start, out, { kind: 'trip.depart', trip: 'A', leg: 'back', id: 'skip',
  took: ['stand'], without: ['head'], pendingVersion: 1 }, { kind: 'trip.home', trip: 'A' }]
const found = { id: 'found', kind: 'seen', trip: 'A', origin: 'skip', item: 'head', place: 'cab' }
const miss = { kind: 'absent', id: 'miss', item: 'head', place: 'cab' }
const detach = [{ kind: 'attached', item: 'head', to: 'stand' }, { kind: 'detached', item: 'head' }]
const retire = [{ kind: 'item.retire', item: 'head' }]
for (const [name, changes] of [['detachment', detach], ['retirement', retire]]) {
  test(name + ' preserves a scoped return without inventing current location or unpacking', () => {
    const log = [...returned, found, ...changes]
    const { inv, trip, ends } = read(log)
    assert.equal(locate(inv, 'head'), null)
    assert.deepEqual(ends, [])
    assert.deepEqual(unpacking(inv, trip).map(u => u.item), ['stand'])
    assert.deepEqual(read([...log, undo('found')]).ends, ['skip'])
    assert.deepEqual(read([...returned, found, miss, ...changes]).ends, ['skip'])
    assert.deepEqual(read([...returned, found, miss, ...changes, undo('miss')]).ends, [])
  })
}

test('a relevant search invalidates the scoped finding until fresh proof or undo', () => {
  const move = { kind: 'seen', item: 'head', place: 's03' }
  const disputed = [...returned, found, miss, move]
  assert.deepEqual(read(disputed).ends, ['skip'])
  assert.deepEqual(read([...disputed, undo('miss')]).ends, [])
  assert.deepEqual(read([...disputed, { ...found, id: 'again' }]).ends, [])
  assert.deepEqual(read([...returned, found, move, { ...miss, place: 'bag' }]).ends, [])
})

test('a scoped sighting in another person’s custody cannot settle a trip loan', () => {
  const log = [...start, out, ...['me', 'P', 'Q'].map(place => ({ kind: 'place.add', type: 'person', place, label: place })),
    { kind: 'place.add', place: 'pocket', parent: 'P', label: 'Pocket' },
    { kind: 'seen', item: 'head', place: 'P' },
    { kind: 'trip.settle', id: 'loan', trip: 'A', item: 'head', leg: 'back', as: 'lent' },
    { ...returned.at(-2), without: [] }, returned.at(-1), { kind: 'trip.close', trip: 'A' }]
  const confirm = place => ({ ...found, origin: 'loan', place })
  for (const place of ['P', 'Q', 'pocket']) {
    assert.deepEqual(read([...log, confirm(place)]).ends, ['loan'])
    assert.deepEqual(read([...log, confirm(place), undo('loan')]).ends, ['skip'])
  }
  assert.deepEqual(read([...log, confirm('pocket'), { kind: 'place.move', place: 'pocket', to: 'room' }]).ends, ['loan'])
  for (const place of ['me', 's03']) {
    assert.deepEqual(read([...log, confirm(place)]).ends, [])
    assert.deepEqual(read([...log, confirm(place), undo('found')]).ends, ['loan'])
  }
})
