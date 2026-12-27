// Exercise the actual form handlers without a browser. Native keyboard dispatch needs a DOM test.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import htm from './vendor/htm.js'
import demo from './demo.js'
import { seedEvents } from './seed.js'
import { createStore, newId } from './store.js'
import { localInput, things, count } from './format.js'
import { legsFor, stopsOf, quantity } from '../trips/index.js'
import { planTrip } from '../capture/plan.js'

const source = readFileSync(new URL('./views/trips.js', import.meta.url), 'utf8')
const review = source.match(/^function currentReview\([\s\S]+?^}/m)[0]
const form = source.match(/^function TripForm\([\s\S]+?^}/m)[0]
const html = htm.bind((tag, props, ...children) => ({ tag, props: props || {}, children }))
const nodes = root => root?.tag ? [root, ...root.children.flat(Infinity).flatMap(nodes)] : []
const now = new Date(2026, 11, 27, 16, 30).getTime()
const id = 'demo-trip'

function editor() {
  let raw = JSON.stringify({ format: 'sortit-log', version: 1, gen: 'demo', events: seedEvents(demo, now) })
  const disk = { read: () => raw, write: text => { raw = text } }
  const store = createStore(disk, { now: () => new Date(now).toISOString() })
  const saved = () => createStore(disk).view.trips.get(id)
  const peer = createStore(disk, { now: () => new Date(now + 1000).toISOString() })
  const warnings = []
  const open = (mode = 'edit') => {
    const state = [], trip = store.view.trips.get(id)
    let index, closed = false
    const useState = initial => {
      const key = index++
      if (!(key in state)) state[key] = initial
      return [state[key], value => { state[key] = value }]
    }
    const app = { ...store.view, store, now, trip, say: (message, kind) => warnings.push(kind), setTripId: selected => mode === 'edit' ? assert.equal(selected, id) : assert.ok(store.view.trips.has(selected)),
      send(events) { const r = store.send(events); assert.ok(r.ok && r.saved); return true } }
    const env = { html, useApp: () => app, useState, useEffect() {}, Modal: 'Modal', Btn: 'Btn',
      localInput, things, count, legsFor, stopsOf, quantity, newId, planTrip }
    const Form = new Function(...Object.keys(env), review + '\nreturn ' + form)(...Object.values(env))
    const draw = () => {
      index = 0
      return nodes(Form({ trip: mode === 'edit' ? trip : null, from: mode === 'repeat' ? trip : null, onClose() { closed = true } }))
    }
    const field = type => draw().find(n => n.tag === 'input' && n.props.type === type).props
    const input = (type, value) => field(type).onInput({ target: { value } })
    const submit = () => draw().find(n => n.tag === 'form').props.onSubmit({ preventDefault() {} })
    return { draw, field, input, submit, closed: () => closed }
  }
  return { open, store, saved, peer, warnings }
}

test('clearing departure survives reopening and a title-only save', () => {
  const { open, saved, store } = editor(), { need, leaveAt } = saved()
  assert.ok(leaveAt && need.includes('head'))
  const first = open()
  first.input('datetime-local', '')
  first.submit()
  assert.equal(saved().leaveAt, null)
  const next = open()
  const shown = next.field('datetime-local').value
  next.input(undefined, 'New title')
  next.submit()
  assert.equal(saved().title, 'New title')
  assert.deepEqual(saved().need, need)
  assert.equal(saved().closed, null)
  assert.deepEqual([shown, store.log.at(-1).leaveAt, saved().leaveAt], ['', null, null])
})

test('item search prevents Enter only and neither writes nor closes the form', () => {
  const { open, store, saved } = editor(), first = open()
  first.input('datetime-local', '')
  first.submit()
  const before = store.log.length, initial = saved()
  assert.equal(initial.leaveAt, null)
  for (const mode of ['edit', 'new', 'repeat']) {
    const view = open(mode)
    view.input('search', 'ZZZ0')
    assert.equal(view.draw().filter(n => n.props.type === 'checkbox').length, 0)
    const prevented = []
    for (const key of ['Tab', 'Enter', 'Escape']) view.field('search').onKeyDown?.({ key, preventDefault() { prevented.push(key) } })
    assert.deepEqual(prevented, ['Enter'], mode)
    assert.equal(view.closed(), false)
    assert.equal(store.log.length, before)
    assert.deepEqual(saved().need, initial.need)
    assert.equal(saved().leaveAt, initial.leaveAt)
  }
})

test('new and repeated trips suggest tomorrow while edits preserve explicit departures', () => {
  const { open, saved } = editor()
  for (const mode of ['new', 'repeat']) assert.equal(open(mode).field('datetime-local').value, '2026-12-28T16:00')
  const view = open()
  assert.equal(view.field('datetime-local').value, localInput(saved().leaveAt))
  const at = '2027-01-05T09:45'
  view.input('datetime-local', at)
  view.submit()
  assert.ok(view.closed())
  assert.equal(saved().leaveAt, new Date(at).toISOString())
  assert.equal(open().field('datetime-local').value, at)
})

const precise = '2027-01-05T09:45:56.123Z'
function scheduled(leaveAt = precise) {
  const e = editor()
  assert.ok(e.store.send({ kind: 'trip.edit', trip: id, leaveAt }).saved)
  assert.equal(e.saved().leaveAt, leaveAt)
  return e
}

function titleOnly(leaveAt) {
  const { open, saved, store } = scheduled(leaveAt)
  const original = saved(), length = store.log.length, view = open()
  assert.equal(view.field('datetime-local').value, localInput(leaveAt))
  view.input(undefined, 'New title')
  view.submit()
  assert.equal(store.log.length, length + 1)
  assert.equal(store.log.at(-1).kind, 'trip.edit')
  assert.equal(store.log.at(-1).leaveAt, leaveAt)
  assert.equal(saved().leaveAt, leaveAt)
  assert.equal(saved().title, 'New title')
  assert.deepEqual(saved().need, original.need)
  assert.ok(store.undo())
  assert.equal(saved().title, original.title)
  assert.equal(saved().leaveAt, leaveAt)
}

test('title-only edits retain seconds and milliseconds', () => titleOnly(precise))
test('title-only edits preserve the original offset verbatim', () => titleOnly('2027-01-05T15:30:00+05:45'))

test('title-only edits keep both instants in a repeated local hour', () => {
  const prior = process.env.TZ
  try {
    process.env.TZ = 'America/New_York'
    for (const stamp of ['2027-11-07T05:45:00.000Z', '2027-11-07T06:45:00.000Z']) {
      assert.equal(localInput(stamp), '2027-11-07T01:45')
      titleOnly(stamp)
    }
  } finally {
    if (prior === undefined) delete process.env.TZ
    else process.env.TZ = prior
  }
})

test('explicit clearing or re-entry replaces an exact departure', () => {
  for (const value of ['', localInput(precise), '2027-01-06T11:35']) {
    const { open, saved } = scheduled(), view = open()
    view.input('datetime-local', '')
    if (value) view.input('datetime-local', value)
    view.input(undefined, 'New title')
    view.submit()
    assert.equal(saved().leaveAt, value ? new Date(value).toISOString() : null)
  }
})

test('new and repeated trip phrases replace the suggestion only when they supply a date', () => {
  const cases = [['Workshop, 05.01', '2027-01-05T09:00'], ['Workshop', '2026-12-28T16:00']]
  for (const mode of ['new', 'repeat']) for (const [phrase, expected] of cases) {
    const { open, saved, store } = scheduled(), view = open(mode)
    const before = store.log.length
    view.input(undefined, phrase)
    view.field(undefined).onKeyDown({ key: 'Enter', preventDefault() {} })
    assert.equal(view.field('datetime-local').value, expected)
    assert.equal(store.log.length, before)
    if (mode === 'new') view.field('checkbox').onChange()
    view.submit()
    const event = store.log.at(-1)
    assert.equal(event.kind, 'trip.plan')
    assert.equal(event.title, 'Workshop')
    assert.equal(event.leaveAt, new Date(expected).toISOString())
    assert.equal(saved().leaveAt, precise)
  }
})

test('a stale save warns and cannot replace a newer exact departure', () => {
  for (const explicit of [false, true]) {
    const { open, saved, store, peer, warnings } = scheduled(), view = open()
    view.input(undefined, 'Stale title')
    if (explicit) view.input('datetime-local', '2027-01-06T11:35')
    const leaveAt = '2027-01-05T09:45:57.234Z'
    assert.ok(peer.send({ kind: 'trip.edit', trip: id, leaveAt }).saved)
    assert.equal(saved().leaveAt, leaveAt)
    view.submit()
    assert.deepEqual(warnings, ['bad'])
    assert.deepEqual(store.log, peer.log)
    assert.equal(saved().leaveAt, leaveAt)
    assert.notEqual(saved().title, 'Stale title')
  }
})
