import test from 'node:test'
import assert from 'node:assert/strict'
import { append, appendAll, project, locate, contents, history, atHome } from './index.js'

const at = n => new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString()
const item = item => ({ kind: 'item.add', id: 'add-' + item, item, label: item })
const link = (item, to) => ({ kind: 'attached', id: 'link-' + item, item, to })
const undo = of => ({ kind: 'void', id: 'undo-' + of, of })
const base = [
  { id: 'cabinet', kind: 'place.add', place: 'cab', label: 'Cabinet' },
  { id: 'shelf', kind: 'place.add', place: 's03', parent: 'cab', type: 'shelf', label: 'Shelf' },
  { id: 'rack', kind: 'place.add', place: 'rack', label: 'Rack' },
  { ...item('head'), home: 's03' }, item('stand'),
  { id: 'old', kind: 'seen', item: 'head', place: 's03', at: at(1) }
]
const rack = { id: 'host', kind: 'seen', item: 'stand', place: 'rack', at: at(2) }
const clip = { ...link('head', 'stand'), at: at(3) }
const miss = { kind: 'absent', id: 'miss', item: 'stand', place: 'rack', at: at(4) }
const remove = { kind: 'detached', id: 'loose', item: 'head', at: at(5) }
const found = { kind: 'seen', id: 'fresh', item: 'head', place: 'cab', at: at(6) }
const read = (...events) => project(JSON.parse(JSON.stringify([...base, ...events])))
const focus = (...events) => locate(read(...events), 'head')

test('detach leaves a location unknown and keeps direct history through reload and correction', () => {
  const priorMiss = { ...miss, id: 'prior', item: 'head', place: 'cab', at: at(2) }
  for (const events of [[clip], [rack, clip], [rack, clip, miss], [priorMiss, rack, clip]]) {
    const state = read(...events, remove)
    assert.equal(locate(state, 'head'), null)
    assert.equal(state.hosts.has('head'), false)
    assert.deepEqual(history(state, 'head').map(s => s.id), ['old'])
    assert.equal(atHome(state, 'head'), false)
    assert.deepEqual(contents(state, 's03'), [])
    assert.deepEqual(focus(...events, remove, undo('loose')), focus(...events))
    const current = focus(...events, remove, found)
    assert.equal(current.event, 'fresh')
    assert.equal(current.exact, false)
    assert.equal(current.before.id, 'old')
    assert.equal(focus(...events, remove, found, undo('fresh')), null)
  }
  assert.equal(focus(rack, clip, remove, undo(clip.id)).event, 'old')
  assert.equal(focus(clip).place, null)
  assert.equal(focus(rack, clip, { kind: 'item.retire', id: 'gone', item: 'stand' })?.place ?? null, null)
})

test('validate late links and removals where they occurred, including later corrections', () => {
  const events = [...base, rack, clip, found]
  const cycle = { ...link('stand', 'head'), at: at(4) }
  assert.equal(append(events, cycle).reason, 'cycle')
  assert.equal(append([...base, cycle], clip).reason, 'cycle')
  assert.equal(append([...base, { ...found, at: at(4) }, cycle], clip).status, 'accepted')
  assert.equal(append(events, remove).status, 'accepted')
  for (const strict of [true, false]) {
    const r = appendAll(events, [cycle, remove, undo('fresh'), undo('loose'), cycle], { strict })
    assert.deepEqual(r.receipts.map(r => r.reason || r.status), ['cycle', 'accepted', 'accepted', 'accepted', 'cycle'])
    assert.equal(locate(project(r.events), 'head').event, clip.id)
  }
  assert.equal(focus(rack, clip, found, remove).event, 'fresh')
  assert.equal(focus(rack, clip, found, remove, undo('fresh')), null)
  assert.equal(append([...events, undo(clip.id)], remove).reason, 'not-attached')
})

test('a correction cannot create a cyclic projection or discard an unrelated late attachment', () => {
  const reverse = { ...link('stand', 'head'), at: at(7) }
  const corrected = [...base, item('cap'), rack, clip, found, reverse, undo(found.id)]
  const state = project(corrected)
  assert.equal(state.hosts.has('stand'), false)
  assert.equal(locate(state, 'head').place, 'rack')
  const cap = { ...link('cap', 'head'), at: at(6) }
  const r = append(corrected, cap)
  assert.equal(r.status, 'accepted')
  assert.equal(locate(project(r.events), 'cap').place, 'rack')
  const again = { ...clip, id: 'recheck', leg: 'back', at: at(8) }
  assert.equal(append(corrected, again).status, 'accepted')
})

test('detachment cannot reissue old packing evidence on either leg', () => {
  for (const leg of ['out', 'back']) {
    const packed = { ...found, id: 'packed', kind: 'packed', leg, trip: 't', at: at(2) }
    assert.equal(focus(packed, clip, remove), null)
    const fresh = { ...packed, id: 'again', at: at(7) }
    assert.deepEqual(focus(packed, clip, remove, fresh), focus(packed, fresh))
  }
})

test('reject the 100th cyclic edge and replay old logs without losing valid neighbors', () => {
  const nodes = Array.from({ length: 101 }, (_, i) => 'part-' + i)
  const edges = nodes.slice(0, 99).map((id, i) => link(id, nodes[i + 1]))
  const last = nodes[99], cycle = link(last, nodes[0])
  const events = [...base, ...nodes.map(item), ...edges, { ...rack, item: last }]
  const search = { ...miss, item: nodes[0] }
  assert.equal(append(events, cycle).reason, 'cycle')
  assert.equal(append(events, link(last, nodes[100])).status, 'accepted')
  const old = [...events, cycle, search, found], copy = structuredClone(old)
  const s = project(old)
  assert.deepEqual(old, copy)
  assert.equal(s.hosts.size, 99)
  assert.equal(locate(s, nodes[0]).doubt.id, search.id)
  assert.equal(locate(s, 'head').event, found.id)
  assert.equal(append(old, cycle).status, 'duplicate')
  assert.equal(appendAll([], old, { strict: false }).receipts.at(-3).reason, 'cycle')
  s.hosts.set(last, cycle)
  assert.equal(locate(s, nodes[0]), null)
})

test('deep acyclic chains keep the nearest dispute, first link and unrelated searches separate', () => {
  const nodes = Array.from({ length: 12001 }, (_, i) => 'part-' + i)
  const edges = nodes.slice(0, -1).map((id, i) => link(id, nodes[i + 1]))
  const direct = { ...miss, id: 'direct', item: nodes[0] }
  const other = { ...direct, id: 'other', place: 'cab' }
  const s = read(...nodes.map(item), ...edges, { ...rack, item: nodes.at(-1) }, { ...miss, item: nodes[3] }, direct, other)
  const l = locate(s, nodes[0])
  assert.equal(l.place, 'rack')
  assert.equal(l.event, edges[0].id)
  assert.equal(l.via, nodes[1])
  assert.equal(l.doubt.id, direct.id)
  assert.equal(locate(s, nodes[1]).doubt.id, miss.id)
})
