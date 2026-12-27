import assert from 'node:assert/strict'
import test from 'node:test'
import { dialogControls, focusDialog, focusSearchCard, isTopDialog } from './keyboard.js'

test('Search targets only the requested item card, including a second selection of the same ID', () => {
  let count = 0, modal = null
  const title = { dataset: { focusItem: 'head' }, focus: () => count++ }
  const doc = { querySelector: selector => selector === '[aria-modal="true"]' ? modal : title }
  const first = { item: 'head' }, second = { item: 'head' }
  focusSearchCard(first, first, doc)
  focusSearchCard(second, second, doc)
  assert.equal(count, 2)
  focusSearchCard(first, second, doc)
  modal = {}
  focusSearchCard(second, second, doc)
  modal = null
  title.dataset.focusItem = 'stand'
  focusSearchCard(second, second, doc)
  assert.equal(count, 2)
})

test('Dialog focus skips unavailable controls, preserves the tab cycle and falls back safely', t => {
  const previous = globalThis.getComputedStyle
  globalThis.getComputedStyle = el => ({ visibility: el.visibility })
  t.after(() => {
    if (previous) globalThis.getComputedStyle = previous
    else delete globalThis.getComputedStyle
  })
  let active
  const control = (props = {}) => ({
    tabIndex: 0, visibility: 'visible', ...props,
    classList: { contains: name => name === 'close' && props.close },
    matches: () => props.disabled, closest: () => props.inert,
    getClientRects: () => props.hidden ? [] : [{}],
    focus() { active = this }
  })
  const close = control({ close: true }), action = control(), link = control()
  const nodes = [close, control({ disabled: true }), control({ inert: true }), control({ hidden: true }),
    control({ visibility: 'hidden' }), control({ tabIndex: -1 }), action, link]
  const root = { querySelectorAll: () => nodes, focus() { active = this } }
  assert.deepEqual(dialogControls(root), [close, action, link])
  focusDialog(root)
  assert.equal(active, action)
  nodes.length = 1
  focusDialog(root)
  assert.equal(active, close)
  nodes.length = 0
  focusDialog(root)
  assert.equal(active, root)
})

test('Only the front dialog handles initial focus, Tab and Escape', () => {
  const layers = [], ownerDocument = { querySelectorAll: () => layers }
  const parent = { ownerDocument }, child = { ownerDocument }
  layers.push(parent)
  assert.equal(isTopDialog(parent), true)
  layers.push(child)
  assert.equal(isTopDialog(parent), false)
  assert.equal(isTopDialog(child), true)
  layers.pop()
  assert.equal(isTopDialog(parent), true)
  assert.equal(isTopDialog(child), false)
})
