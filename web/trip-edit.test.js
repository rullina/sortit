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
  const open = (mode = 'edit') => {
    const state = [], trip = store.view.trips.get(id)
    let index, closed = false
    const useState = initial => {
      const key = index++
      if (!(key in state)) state[key] = initial
      return [state[key], value => { state[key] = value }]
    }
    const app = { ...store.view, store, now, trip, setTripId: selected => assert.equal(selected, id),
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
  return { open, store, saved }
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
