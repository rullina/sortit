import test from 'node:test'
import assert from 'node:assert/strict'
import { locate, project } from '../inventory/index.js'
import { assembly, fold } from './index.js'
import { availableCable, connection, setupSpare } from './setup-spare.js'

const step = { link: 'lost', from: 'box.usb', to: 'pc.usb', lengthM: 1, carries: 'video', route: 'wall' }
const cable = item => ({ kind: 'item.add', item, label: item, ends: ['USB-C', 'USB-C'], lengthM: 2, carries: 'video' })
const log = [
  { kind: 'place.add', place: 'bin', label: 'Bin' },
  cable('lost'), cable('spare'), { kind: 'seen', item: 'spare', place: 'bin' }
]
const inventory = (...events) => project([...log, ...events].map((e, n) => ({ id: 'e' + n, ...e })))

test('same ends alone cannot confirm a saved signal or length', () => {
  for (const fields of [{ carries: 'charge' }, { carries: 'no video' }, { carries: null }, { lengthM: 0.9 }, { lengthM: null }, { lengthM: Infinity }]) {
    const inv = inventory({ kind: 'item.edit', item: 'spare', ...fields })
    assert.equal(setupSpare(inv, [], step).matches, false)
  }
  for (const fields of [{ carries: null }, { lengthM: 0 }, { lengthM: 3 }]) {
    assert.equal(setupSpare(inventory(), [], { ...step, ...fields }).matches, false)
  }
  for (const ends of [[], ['USB-C'], ['USB-C', 'HDMI'], ['?', '?'], 'USB-C']) {
    assert.equal(setupSpare(inventory({ kind: 'item.edit', item: 'spare', ends }), [], step), null)
  }
})

test('skip unavailable, in-use and reserved cables and keep searching', () => {
  const inv = inventory()
  assert.equal(availableCable(inv, 'lost'), false)
  assert.equal(setupSpare(inv, [{ id: 'spare' }], step), null)
  assert.equal(setupSpare(inv, [], step, undefined, ['spare']), null)
  for (const kind of ['item.retire', 'absent', 'attached', 'packed']) {
    assert.equal(setupSpare(inventory({ kind, item: 'spare', place: 'bin', to: 'lost' }), [], step), null)
  }
  const loan = inventory({ kind: 'place.add', place: 'who', label: 'Recipient', type: 'person' }, { kind: 'place.move', place: 'bin', to: 'who' })
  assert.equal(setupSpare(loan, [], step), null)
  const trip = { departed: new Map([['out', { took: ['spare'] }]]) }, trips = new Map([['trip', trip]])
  assert.equal(setupSpare(inv, [], step, trips), null)
  trip.home = true
  assert.equal(setupSpare(inv, [], step, trips).matches, true)
  const next = inventory({ kind: 'item.edit', item: 'spare', carries: 'charge' }, cable('next'), { kind: 'seen', item: 'next', place: 'bin' })
  assert.equal(setupSpare(next, [], step).item.id, 'next')
})

test('one explicit connection preserves the spare length, original setup and sightings through undo', () => {
  const inv = inventory(), { item, matches } = setupSpare(inv, [], step)
  assert.equal(matches, true)
  const event = { id: 'connected', ...connection(step, item) }
  assert.deepEqual(event, { ...step, kind: 'link.add', id: 'connected', link: 'spare', lengthM: 2 })
  assert.deepEqual(connection(step), { ...step, kind: 'link.add' })
  const setup = { links: [step] }, restored = events => assembly(setup, fold(events).links)[0]
  assert.equal(restored([event]).by, 'spare')
  assert.equal(restored([event, { kind: 'void', id: 'undo', of: event.id }]).state, 'off')
  assert.equal(locate(inventory(event), 'spare').place, 'bin')
  assert.equal(locate(inventory(event), 'lost'), null)
})

test('matching placeholders and negated or unverified notes are not positive signal evidence', () => {
  const matches = carries => {
    const inv = inventory(...['lost', 'spare'].map(item => ({ kind: 'item.edit', item, carries })))
    return setupSpare(inv, [], { ...step, carries }).matches
  }
  for (const text of ['unknown', '  UnKnOwN  ', ' ', null, 'n/a', 'TBD', '?', '0', 'none', 'USB-C', 'no video', 'video?', 'unknown video', 'video + unknown']) {
    assert.equal(matches(text), false, JSON.stringify(text))
  }
  for (const text of ['video', 'audio', 'data', 'video and data', 'power + data', 'charging only', 'Ethernet', 'видео', 'видео и данные', 'интернет']) {
    assert.equal(matches(text), true, text)
  }
})

test('find only the verified 2 m lead in either order among similar unknown leads', () => {
  const leads = ['first', 'verified', 'last'].map(item => [
    { ...cable(item), carries: item === 'verified' ? 'video' : 'unknown' },
    { kind: 'seen', item, place: 'bin' }
  ])
  for (const order of [leads, [...leads].reverse()]) {
    const inv = inventory({ kind: 'item.retire', item: 'spare' }, ...order.flat())
    const { item, matches } = setupSpare(inv, [], step)
    assert.equal(matches, true)
    assert.deepEqual(connection(step, item), { ...step, kind: 'link.add', link: 'verified', lengthM: 2 })
    assert.equal(setupSpare(inv, [], { ...step, carries: 'unknown' }).matches, false)
  }
})

test('a shared connector placeholder is not evidence for a video substitute', () => {
  for (const [end, expected] of [['HDMI', true], ['unknown', false], ['TBD', false], ['?', false], [' Unknown ', false], ['n/a', false]]) {
    const inv = inventory(...['lost', 'spare'].map(item => ({ kind: 'item.edit', item, ends: [end, 'HDMI'] })))
    const saved = { ...step, from: 'camera.HDMI', to: 'capture.HDMI' }
    assert.equal(!!setupSpare(inv, [], saved)?.matches, expected, end)
  }
})

test('conflicting named ports or signals cannot close a saved step', () => {
  const saved = { link: 'original', from: 'camera.HDMI', to: 'capture.HDMI', lengthM: 1, carries: 'video' }
  const live = { id: 'replacement', from: saved.from, to: saved.to, carries: saved.carries }
  const state = (change, step = saved) => assembly({ links: [step] }, [{ ...live, ...change }])[0].state
  assert.equal(state({}), 'on')
  assert.equal(state({ to: 'capture.USB' }), 'off')
  assert.equal(state({ from: 'camera.USB' }), 'off')
  assert.equal(state({ id: saved.link, to: 'capture.USB' }), 'busy')
  assert.equal(state({ id: saved.link, carries: 'power' }), 'busy')
  assert.equal(state({ id: saved.link, carries: null }), 'busy')
  assert.equal(state({ id: saved.link }), 'on')
  assert.equal(state({ from: 'camera.hdmi' }), 'on')
  assert.equal(state({ from: 'camera.b' }), 'on')
  assert.equal(state({}, { ...saved, to: 'capture.a' }), 'on')
  assert.equal(state({ from: 'other.a' }), 'off')
})

test('parallel connections require a unique live record even after another step is confirmed', () => {
  const pair = [1, 2].map(i => ({ link: 'old' + i, from: 'cam.out' + i, to: 'pc.in' + i, carries: 'video' }))
  const [a, b] = pair.map(({ link, ...l }, i) => ({ ...l, id: 'new' + (i + 1) }))
  const x = { id: 'x', from: 'cam.a', to: 'pc.b', carries: 'video' }
  for (const links of [pair, [...pair].reverse()]) {
    for (const records of [[x], [x, a], [a, x], [b, x], [x, b], [x, a, b], [b, a, x], [{ ...x, id: 'old1' }]]) {
      const rows = assembly({ links }, records)
      for (const r of rows) {
        const exact = records.find(l => l.from === r.from)
        if (exact) {
          assert.equal(r.state, 'on')
          assert.equal(r.by, exact.id)
          assert.equal(r.review, undefined)
        } else {
          assert.equal(r.state, 'off')
          assert.deepEqual(r.review, [records.find(l => l.from === x.from).id])
        }
      }
    }
  }
  assert.equal(assembly({ links: [pair[0]] }, [x])[0].by, x.id)
  const fixed = { ...a, id: 'x' }
  assert.deepEqual(assembly({ links: pair }, [fixed, b]).map(r => r.by), ['x', 'new2'])
  assert.deepEqual(assembly({ links: pair }, [x, { ...x, id: 'y' }]).map(r => r.review), [['x', 'y'], ['x', 'y']])
})

test('prefer named sockets and preserve uncertainty on ties and through edit, reload and undo', () => {
  const links = [{ ...step, link: 'one', from: 'cam.out1' }, { ...step, link: 'two', from: 'cam.out2' }]
  const saved = { kind: 'setup.save', id: 's', setup: 'desk', links }
  const cable = { ...connection(links[0]), link: 'new', id: 'a', from: 'cam.a' }
  const edit = { kind: 'link.edit', id: 'b', link: 'new', from: 'cam.out1' }
  const undo = { kind: 'void', id: 'c', of: 'b' }
  function read(...tail) {
    const events = [saved, cable, ...tail], before = JSON.stringify(events)
    const { setups, links } = fold(JSON.parse(before))
    const rows = assembly(setups[0], links)
    assert.equal(JSON.stringify(events), before)
    return rows
  }
  assert.deepEqual(read().map(r => r.review), [['new'], ['new']])
  assert.deepEqual(read(edit).map(r => r.state), ['on', 'off'])
  assert.deepEqual(read(edit, undo), read())
  const live = { ...cable, id: 'new', from: 'cam.out1' }
  const tie = { ...live, id: 'other' }
  for (const records of [[live, tie], [tie, live]]) {
    assert.deepEqual(assembly({ links }, records)[0].review, ['new', 'other'])
    assert.equal(assembly({ links }, [...records, { ...live, id: 'one' }])[0].state, 'on')
  }
})
