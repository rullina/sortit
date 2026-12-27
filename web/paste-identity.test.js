import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { h } from './vendor/preact.js'
import htm from './vendor/htm.js'
import * as paste from './paste.js'
import { things } from './format.js'
import { createStore } from './store.js'
import { pathLabel } from '../inventory/index.js'

// Evaluate the real view with local hook slots and vendored VNodes. No DOM or network.
const source = readFileSync(new URL('./views/dialogs.js', import.meta.url), 'utf8')
const view = source.slice(source.indexOf('export function ListDialog'), source.indexOf('export function PlaceEditor'))
const options = source.match(/export const placeOptions = .+/)[0]
const nodes = v => Array.isArray(v) ? v.flatMap(nodes) : v?.props ? [v, ...nodes(v.props.children)] : []
const text = v => Array.isArray(v) ? v.map(text).join('') : v?.props ? text(v.props.children) : String(v ?? '')
const id = 'tripod-' + 'A'.repeat(90)
const places = [
  ['home', null, 'Home'], ['studio', 'home', 'Studio'], ['cab', 'studio', 'Cabinet 01'],
  ['a', 'cab', 'Shelf 03'], ['other', 'studio', 'Cabinet 02'], ['b', 'other', 'Shelf 03']
]

function dialog(value, existing = true, layout = places) {
  const store = createStore({ read() { return this.log }, write(log) { this.log = log } })
  const seed = layout.map(([place, parent, label]) => ({ kind: 'place.add', place, parent, label }))
  if (existing) seed.push({ kind: 'item.add', item: id, label: 'Tripod' },
    { kind: 'seen', item: id, place: 'a' }, { kind: 'item.add', item: 'unknown', label: 'Tripod' })
  assert.ok(store.send(seed).saved)
  const { inv } = store.view, start = store.log.length
  const app = { store, inv, path: place => place ? pathLabel(inv, place) : '', send: batch => store.send(batch).ok }
  let cursor = 0
  const slots = [], useState = init => {
    const n = cursor++
    if (n === slots.length) slots.push(init)
    return [slots[n], val => { slots[n] = val }]
  }
  const scope = { ...paste, useState, useMemo: f => f(), useApp: () => app, html: htm.bind(h), Modal: 'dialog', Btn: 'button', things }
  const render = Function(...Object.keys(scope), options.slice(7) + '\n' + view.slice(7) + '\nreturn ListDialog')(...Object.values(scope))
  function current() {
    cursor = 0
    return nodes(render({ onClose() {} }))
  }
  const input = value => current().find(n => n.type === 'textarea').props.onInput({ target: { value } })
  const selectors = () => current().filter(n => n.type === 'select').map(n => n.props)
  const choose = (index, value) => {
    const control = selectors()[index]
    assert.ok(!control.disabled)
    assert.ok(nodes(control.children).some(n => n.props.value === value && !n.props.disabled))
    control.onChange({ target: { value } })
  }
  input(value)
  return { input, current, selectors, choose, events: () => store.log.slice(start),
    button: () => current().find(n => n.props.kind === 'main').props }
}

test('each existing source and destination has separate full text with identical shelf names', () => {
  const ui = dialog('Tripod\nTripod')
  assert.ok(ui.button().disabled)
  const live = () => ui.current().filter(n => n.props['aria-live']).map(n => n.props.id)
  const before = live()
  assert.equal(before.length, 4)
  ui.choose(0, 'id:' + id)
  ui.choose(1, 'b')
  ui.choose(2, 'id:unknown')
  ui.choose(3, 'cab')
  const controls = ui.selectors(), ids = controls.map(c => c['aria-describedby'])
  assert.equal(new Set(ids).size, 4)
  assert.deepEqual(ids, before)
  assert.equal(new Set(controls.map(c => c['aria-label'])).size, 4)
  assert.ok(controls.every(c => !c.disabled && !c.onKeyDown && c.tabIndex == null))
  const descriptions = ids.map(key => {
    const region = ui.current().find(n => n.props.id === key)
    assert.equal(region.props['aria-live'], 'polite')
    assert.equal(region.props['aria-atomic'], 'true')
    return text(region)
  })
  assert.ok(descriptions[0].includes(id))
  assert.ok(descriptions[0].includes('Studio · Cabinet 01 · Shelf 03'))
  assert.ok(descriptions[1].includes('Studio · Cabinet 02 · Shelf 03'))
  assert.ok(descriptions[2].includes('unknown'))
  assert.ok(!descriptions[2].includes('Cabinet'))
  assert.ok(descriptions[3].includes('Studio · Cabinet 01'))
  assert.ok(!descriptions[3].includes('Shelf'))
  assert.deepEqual(ui.events(), [])
  ui.choose(1, 'cab')
  const changed = ui.current().find(n => n.props.id === ids[1])
  assert.ok(text(changed).includes('Studio · Cabinet 01'))
  assert.ok(!text(changed).includes('Shelf'))
  ui.choose(1, 'b')
  ui.button().onClick()
  assert.deepEqual(ui.events().map(e => [e.item, e.place]), [[id, 'b'], ['unknown', 'cab']])
})

test('source correction clears the previous comparison and never infers a place', () => {
  const ui = dialog('Tripod; Cabinet 01')
  ui.choose(0, 'id:' + id)
  ui.input('Tripod; Lost')
  assert.ok(ui.button().disabled)
  assert.equal(ui.selectors()[0].value, '')
  assert.equal(ui.selectors()[1].value, '')
  ui.choose(0, 'id:unknown')
  assert.ok(ui.button().disabled)
  assert.deepEqual(ui.events(), [])
})

test('one paste and one save still add four independent records with two sightings', () => {
  const ui = dialog('Tripod; Cabinet 01\nTripod; Cabinet 01, Shelf 03\nTripod x3\nTripod; Lost', false)
  assert.equal(ui.selectors().length, 4)
  assert.deepEqual(ui.events(), [])
  ui.button().onClick()
  const added = ui.events().filter(e => e.kind === 'item.add')
  assert.equal(new Set(added.map(e => e.item)).size, 4)
  assert.deepEqual(added.map(e => e.count), [1, 1, 3, 1])
  assert.ok(added.every(e => e.home === null))
  assert.deepEqual(ui.events().filter(e => e.kind === 'seen').map(e => e.place), ['cab', 'a'])
})

test('identical paths require explicit place IDs and keep the same order after reversal', () => {
  const right = 'shelf-' + 'Z'.repeat(78)
  const leftBranch = places.slice(2, 4)
  const rightBranch = [['other', 'studio', 'Cabinet 01'], [right, 'other', 'Shelf 03']]
  for (const branches of [[leftBranch, rightBranch], [rightBranch, leftBranch]]) {
    const layout = [...places.slice(0, 2), ...branches.flat()]
    for (const mode of ['existing', 'fresh', 'new']) {
      const ui = dialog('Tripod; Cabinet 01, Shelf 03', mode !== 'fresh', layout)
      const index = mode === 'fresh' ? 0 : 1
      if (index) ui.choose(0, mode === 'existing' ? 'id:' + id : 'new')
      const options = () => nodes(ui.selectors()[index].children).filter(n => ['a', right].includes(n.props.value))
      assert.equal(ui.selectors()[index].value, '')
      assert.deepEqual(options().map(n => n.props.value), ['a', right])
      for (const option of options()) assert.ok(text(option).endsWith('ID ' + option.props.value))
      const description = k => text(ui.current().find(n => n.props.id === ui.selectors()[k]['aria-describedby']))
      if (mode === 'existing') {
        assert.ok(ui.button().disabled)
        assert.ok(description(0).endsWith('Shelf 03 · ID a'))
        assert.ok(text(nodes(ui.selectors()[0].children).find(n => n.props.value === 'id:' + id)).includes('ID a'))
      }
      ui.choose(index, right)
      assert.ok(description(index).endsWith('Shelf 03 · ID ' + right))
      assert.ok(text(options()[1]).endsWith('ID ' + right))
      assert.deepEqual(ui.events(), [])
      ui.button().onClick()
      assert.deepEqual(ui.events().filter(e => e.kind === 'seen').map(e => e.place), [right])
    }
  }
})
