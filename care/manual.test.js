import test from 'node:test'
import assert from 'node:assert/strict'
import { fold, service } from './index.js'

const set = (id, fields) => ({ kind: 'device.set', device: 'demo', id, ...fields })
const manual = { model: 'A', tasks: [{ kind: 'lubrication' }] }
const selected = set('one', { model: 'A', manual })
const change = set('two', { model: 'B' })
const device = (...events) => fold(events).devices.get('demo')
const blocked = { step: 'find manual', lubrication: false, tasks: [] }

test('editing a model detaches its manual on replay, even after changing back', () => {
  const log = [selected, change]
  assert.deepEqual(service(device(...log)), blocked)
  assert.equal(device(...JSON.parse(JSON.stringify(log))).manual, null)
  assert.deepEqual(service(device(...log, set('three', { model: 'A' }))), blocked)
  assert.equal(service(device(...log, { id: 'undo', kind: 'void', of: change.id })).lubrication, true)
  assert.equal(selected.manual.model, 'A')
})

test('model edits also detach legacy manuals without a model tag', () => {
  const first = set('first', { model: 'A', manual: { tasks: manual.tasks } })
  assert.equal(service(device(first, set('same', { label: 'New name', model: 'A' }))).lubrication, true)
  assert.deepEqual(service(device(first, change)), blocked)
  assert.deepEqual(service(device(first, set('clear', { manual: null }))), blocked)
})

test('replacement manual works in the same edit or later, only for its model', () => {
  const replacement = { model: 'B', tasks: [] }
  const expected = { step: 'follow manual', lubrication: false, tasks: [] }
  assert.deepEqual(service(device(selected, { ...change, manual: replacement })), expected)
  assert.deepEqual(service(device(selected, change, set('three', { manual: replacement }))), expected)
  assert.deepEqual(service(device(selected, change, set('three', { manual }))), blocked)
})

test('unknown model, contradictory tag and malformed manual activate no tasks', () => {
  assert.deepEqual(service({ model: ' ', manual }), { ...blocked, step: 'identify model' })
  for (const invalid of [manual, {}, { tasks: 1 }, { tasks: [null] }, { tasks: [{}] }]) {
    assert.deepEqual(service({ model: 'B', manual: invalid }), blocked)
  }
})

test('selective undo cannot reassign a later untagged manual to the previous model', () => {
  const pick = set('pick', { manual: { tasks: [{ kind: 'task-B' }] } })
  const undo = { id: 'undo', kind: 'void', of: change.id }
  const log = [selected, change, pick]
  assert.deepEqual(service(device(...log)).tasks, pick.manual.tasks)
  const replayed = device(...JSON.parse(JSON.stringify([...log, undo])))
  assert.equal(replayed.model, 'A')
  assert.deepEqual(service(replayed), blocked)
  assert.deepEqual(service(device(...log, undo, set('again', { manual: { tasks: manual.tasks } }))).tasks, manual.tasks)
  assert.equal(service(device(...log, undo, { id: 'undo-pick', kind: 'void', of: pick.id })).lubrication, true)
})

test('selective undo respects explicit replacements and independent devices', () => {
  const undo = { id: 'undo', kind: 'void', of: change.id }
  const pick = set('pick', { manual: { model: 'B', tasks: [{ kind: 'task-B' }] } })
  assert.deepEqual(service(device(selected, change, pick, undo)), blocked)
  const other = { ...change, device: 'other' }
  const legacy = set('legacy', { manual: { tasks: manual.tasks } })
  assert.equal(service(device(selected, other, legacy, undo)).lubrication, true)
  const same = set('confirm', { model: 'B' })
  assert.equal(service(device(selected, change, same, legacy, undo)).lubrication, true)
})
