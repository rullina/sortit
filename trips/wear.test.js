import test from 'node:test'
import assert from 'node:assert/strict'
import { appendAll, locate, project } from '../inventory/index.js'
import { check, depart, fold } from './index.js'

const seed = [
  { kind: 'place.add', place: 'me', type: 'person', label: 'Self' },
  { kind: 'place.add', place: 'bag', type: 'bag', label: 'Bag' },
  { kind: 'item.add', item: 'shirt', label: 'Hoodie', soft: true },
  { kind: 'item.add', item: 'clip', label: 'Clip', fits: 'shirt' },
  { kind: 'item.add', item: 'head', label: 'Head', fits: 'clip' }
]
const off = { kind: 'trip.wear', trip: 'A', item: 'shirt', on: false, id: 'off' }
const on = { ...off, id: 'on', on: true }
const undo = of => ({ kind: 'void', of })
const early = '2026-01-01T10:14:00.0001Z', late = '2026-01-01T10:14:00.0002Z'
const same = '2026-01-01T13:14:00.00020+03:00'

// TripForm allows wear changes before departure. The return cases cover imported events.
for (const leg of ['out', 'back']) {
  const self = { kind: 'packed', item: 'shirt', place: 'me', leg, trip: 'A' }
  const bag = { ...self, place: 'bag' }
  const clip = { kind: 'attached', item: 'clip', to: 'shirt', leg, trip: 'A' }
  const head = { ...clip, item: 'head', to: 'clip' }
  const all = ['shirt', 'clip', 'head']
  function expect(rows, took, need = ['shirt'], wear = ['shirt']) {
    const plan = { kind: 'trip.plan', trip: 'A', bag: 'bag', need, wear }
    const prior = leg === 'back' ? [{ kind: 'trip.depart', trip: 'A', leg: 'out', took: need }] : []
    const log = [...seed, plan, ...prior, ...rows].map((e, i) => ({ id: 'e' + i, ...e }))
    const { events, receipts } = appendAll([], log)
    assert(receipts.every(r => r.status === 'accepted'))
    const inv = project(events), trip = fold(events).get('A'), c = check(inv, trip), d = depart(inv, trip, leg)
    assert.deepEqual(d.took, took)
    assert.deepEqual(d.without, need.filter(i => !took.includes(i)))
    assert.equal(c.ready, took.length === need.length)
    if (prior.length) assert.deepEqual(trip.departed.get('out').took, need)
    return locate(inv, 'shirt')?.place
  }

  test(leg + ' cancelling wear drops old self credit without moving the item', () => {
    assert.equal(expect([self, off], []), 'me')
    expect([self, off, on], [])
    expect([self, off, { ...bag, id: 'fresh' }, undo('fresh')], [])
  })

  test(leg + ' scoped checks, direct bag evidence, undo and unrelated edits remain valid', () => {
    expect([self], ['shirt'], ['shirt'], [])
    expect([self, off, undo('off')], ['shirt'])
    expect([bag, off], ['shirt'])
    expect([self, off, bag], ['shirt'])
    expect([self, off, self], ['shirt'])
    expect([self, off, self, on], ['shirt']) // Outfit checks precede the wear flag.
    expect([self, { ...off, item: 'head' }], ['shirt'])
    expect([self, { kind: 'trip.plan', trip: 'B', wear: ['shirt'] }, { ...off, trip: 'B' }], ['shirt'])
  })

  test(leg + ' wear cancellation uses precise event order and stable ties', () => {
    expect([{ ...off, at: late }, { ...self, at: early, received: same }], [])
    expect([{ ...self, at: late }, { ...off, at: early, received: same }], ['shirt'])
    expect([{ ...self, at: late }, { ...off, received: same }], [])
    expect([{ ...off, received: same }, { ...self, at: late }], ['shirt'])
  })

  test(leg + ' rechecking only a changed host cannot revive older attached parts', () => {
    const worn = [self, clip, head, off]
    expect(worn, [], all)
    for (const fresh of [bag, self]) {
      expect([...worn, fresh], ['shirt'], all)
      expect([...worn, fresh, clip], ['shirt', 'clip'], all)
      expect([...worn, fresh, clip, head], all, all)
    }
    expect([...worn, undo('off')], all, all)
  })

  test(leg + ' an intermediate change keeps its host checked and requests fresh links below it', () => {
    const change = [self, clip, head, { ...off, item: 'clip' }]
    expect(change, ['shirt'], all, ['shirt', 'clip'])
    expect([...change, clip], ['shirt', 'clip'], all, ['shirt', 'clip'])
    expect([...change, clip, head], all, all, ['shirt', 'clip'])
  })
}
