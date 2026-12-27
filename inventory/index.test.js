import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { append, appendAll, project, locate, contents, history, atHome, pathLabel, within } from './index.js'
import { fromFixture } from './fixture.js'

const d = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const feed = list => list.reduce((log, e) => { const r = append(log, e); assert.equal(r.status, 'accepted', JSON.stringify([e, r.reason])); return r.events }, [])
const until = id => { const all = fromFixture(d); return all.slice(0, all.findIndex(e => e.id === id) + 1) }

test('a cabinet-only report replaces the shelf and keeps it as history', () => {
  const s = project(feed(until('obs2'))), l = locate(s, 'head')
  assert.equal(l.place, 'cab'); assert.equal(l.exact, false)
  assert.equal(l.before.place, 's03'); assert.equal(l.utterance, 'Головку убрал в шкаф')
  assert.deepEqual(contents(s, 's03'), []); assert.deepEqual(contents(s, 'cab').map(i => i.id), ['head'])
})
test('the same message twice is one record', () => {
  const log = feed(until('obs2')), obs2 = log.at(-1), again = append(log, { ...obs2 })
  assert.equal(again.status, 'duplicate'); assert.equal(again.events.length, log.length)
  assert.equal(history(project([...log, obs2]), 'head').length, 2)
  assert.equal(append(log, { ...obs2, place: 's03' }).status, 'conflict')
})
test('focus follows every fixture check', () => {
  for (const c of d.trip.checks) assert.equal(locate(project(feed(until(c.after))), 'head').place, c.focus)
})
test('a place cannot be put inside itself', () => {
  const log = feed(until('obs2'))
  assert.equal(append(log, { id: 'm1', kind: 'place.move', place: 'cab', to: 's03' }).reason, 'cycle')
  assert.equal(append(log, { id: 'm2', kind: 'place.move', place: 'cab', to: 'cab' }).reason, 'cycle')
  const moved = append(log, { id: 'm3', kind: 'place.move', place: 's03', to: 'bag' })
  assert.equal(moved.status, 'accepted'); assert.ok(within(project(moved.events), 's03', 'bag'))
})
test('an old report that arrives late does not override a newer one', () => {
  const base = feed(until('obs1')).slice(0, -1)
  const log = [{ id: 'new', kind: 'seen', item: 'head', place: 'front', at: '2026-01-02T10:00:00Z' }, { id: 'old', kind: 'seen', item: 'head', place: 's03', at: '2026-01-01T10:00:00Z' }]
  const s = project([...base, ...log])
  assert.equal(locate(s, 'head').place, 'front'); assert.equal(locate(s, 'head').before.place, 's03')
})
test('a refinement must fit the report it refines', () => {
  const log = feed(until('obs2'))
  assert.equal(append(log, { id: 'r1', kind: 'seen', item: 'head', place: 'front', refines: 'obs2' }).reason, 'not-a-refinement')
  assert.equal(append(log, { id: 'r2', kind: 'seen', item: 'head', place: 's03', refines: 'nope' }).reason, 'unknown-event')
  const ok = append(log, { id: 'r3', kind: 'seen', item: 'head', place: 's03', refines: 'obs2' })
  assert.equal(locate(project(ok.events), 'head').exact, true)
})
test('undo restores the previous location, unknown things are refused', () => {
  const log = feed(until('obs2')), undone = append(log, { id: 'v1', kind: 'void', of: 'obs2' })
  assert.equal(locate(project(undone.events), 'head').place, 's03')
  assert.equal(append(log, { id: 'x', kind: 'seen', item: 'ghost', place: 'cab' }).reason, 'unknown-item')
  assert.equal(append(log, { id: 'x', kind: 'seen', item: 'head', place: 'moon' }).reason, 'unknown-place')
  assert.equal(append(log, { id: 'x', kind: 'wat' }).reason, 'unknown-kind')
})
test('an attached part follows its host until it is seen on its own', () => {
  let log = feed([...until('obs2'), { id: 'a1', kind: 'attached', item: 'head', to: 'stand' }, { id: 's1', kind: 'seen', item: 'stand', place: 'bag' }])
  let l = locate(project(log), 'head')
  assert.equal(l.place, 'bag'); assert.equal(l.via, 'stand')
  assert.equal(append(log, { id: 'a2', kind: 'attached', item: 'stand', to: 'head' }).reason, 'cycle')
  log = feed([...log, { id: 's2', kind: 'seen', item: 'head', place: 's03' }]); l = locate(project(log), 'head')
  assert.equal(l.place, 's03'); assert.equal(l.via, undefined); assert.equal(atHome(project(log), 'head'), true)
})
test('silence changes nothing: no report means no location', () => {
  const s = project(feed(until('obs1')))
  assert.equal(locate(s, 'stand'), null); assert.equal(atHome(s, 'stand'), false)
  assert.equal(pathLabel(s, 's03'), 'Шкаф 01 · Полка 03')
})
test('a place with things in it is not removed', () => {
  const log = feed(until('obs2'))
  assert.equal(append(log, { id: 'x', kind: 'place.retire', place: 'cab' }).reason, 'has-places')
  assert.equal(append(log, { id: 'x', kind: 'place.retire', place: 's03' }).status, 'accepted')
})
test('looking and not finding keeps the last place and marks it doubtful', () => {
  let log = feed([...until('obs1'), { id: 'n', kind: 'absent', item: 'head', place: 'cab' }]), l = locate(project(log), 'head')
  assert.equal(l.place, 's03'); assert.equal(l.doubt.id, 'n')
  log = feed([...log, { id: 'f', kind: 'seen', item: 'head', place: 's03' }]); assert.equal(locate(project(log), 'head').doubt, null)
})

test('many events at once end where one by one does', () => {
  const at = n => `2026-12-0${n}T10:00:00Z`, list = [
    { id: '1', kind: 'place.add', place: 'r', label: 'R', at: at(1) }, { id: '2', kind: 'item.add', item: 'a', label: 'A', at: at(1) }, { id: '2', kind: 'item.add', item: 'a', label: 'A', at: at(1) },
    { id: '3', kind: 'seen', item: 'a', place: 'r', at: at(4) }, { id: '4', kind: 'seen', item: 'b', place: 'r', at: at(4) }, { id: '5', kind: 'item.add', item: 'b', label: 'B', at: at(3) }, { id: '6', kind: 'seen', item: 'b', place: 'r', at: at(5) },
    { id: '7', kind: 'void', of: '5' }, { id: '8', kind: 'item.add', item: 'b', label: 'B again', at: at(6) }, { id: '9', kind: 'void', of: 'nothing' }, { id: '6', kind: 'seen', item: 'b', place: 'nowhere', at: at(5) }, null ]
  let one = []; const said = list.map(e => { if (!e) return 'rejected'; const r = append(one, e); one = r.events; return r.status })
  for (const strict of [true, false]) { const all = appendAll([], list, { strict }); assert.deepEqual(all.receipts.map(r => r.status), said); assert.deepEqual(all.events, one) }
})
