import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { h, render, options } from './vendor/preact.js'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { pathLabel } from '../inventory/index.js'

// Resolve the browser import map locally. Only the surrounding modal and controls are placeholders.
const url = path => new URL(path, import.meta.url).href
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const moduleUrl = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64')
const hooks = moduleUrl(read('./vendor/preact-hooks.js').replace('"preact"', JSON.stringify(url('./vendor/preact.js'))))
const ui = moduleUrl(`
  import { h, createContext } from '${url('./vendor/preact.js')}'
  import htm from '${url('./vendor/htm.js')}'
  import { useContext } from '${hooks}'
  export { useEffect, useState, useRef } from '${hooks}'
  export const html = htm.bind(h), App = createContext(null), useApp = () => useContext(App)
  export const Btn = 'button', Icon = 'i', Modal = 'section'
`)
const { App } = await import(ui)
const { askLabels } = await import(moduleUrl(read('./views/labels.js')
  .replace('../ui.js', ui).replaceAll("from '../", "from '" + url('./'))))

// Preact needs a mutable tree and event listeners. Trace one rectangle per tag.
class Element {
  constructor(tag) {
    this.localName = tag
    this.nodeType = tag ? 1 : 3
    this.attributes = []
    this.childNodes = []
    this.style = {}
    this.listeners = {}
    this.checked = this.disabled = false
    this.value = ''
  }
  get firstChild() { return this.childNodes[0] || null }
  get nextSibling() { const list = this.parentNode?.childNodes; return list?.[list.indexOf(this) + 1] || null }
  setAttribute(key, value) { this.attributes[key] = String(value) }
  removeAttribute(key) { delete this.attributes[key] }
  addEventListener(key, fn) { this.listeners[key] = fn }
  removeEventListener(key) { delete this.listeners[key] }
  remove() {
    const list = this.parentNode?.childNodes
    if (list) list.splice(list.indexOf(this), 1)
    this.parentNode = null
  }
  insertBefore(node, next) {
    if (node === next) return
    node.remove()
    this.childNodes.splice(next ? this.childNodes.indexOf(next) : this.childNodes.length, 0, node)
    node.parentNode = this
  }
  replaceChildren(...nodes) {
    for (const node of [...this.childNodes]) node.remove()
    for (const node of nodes) this.insertBefore(node, null)
  }
  getContext() {
    this.tags = 0
    return {
      scale() {}, fillRect() {}, setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
      fillText() {}, measureText: s => ({ width: s.length }), strokeRect: () => this.tags++
    }
  }
  async fire(type) {
    assert.ok(!this.disabled)
    this.listeners[type].call(this, { type, currentTarget: this, target: this })
    await tick()
  }
}
const tick = () => new Promise(setImmediate)
const walk = node => [node, ...node.childNodes.flatMap(walk)]

test('a superseded canvas disappears at commit and Retry requires fresh selections in both modes', async t => {
  const root = new Element('root'), frames = [], fonts = []
  const prior = globalThis.document, schedule = options.requestAnimationFrame
  t.after(() => {
    render(null, root)
    options.requestAnimationFrame = schedule
    if (prior === undefined) delete globalThis.document
    else globalThis.document = prior
  })
  options.requestAnimationFrame = run => frames.push(run)
  globalThis.document = {
    createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
    createTextNode: () => new Element(), fonts: { load: () => new Promise(resolve => fonts.push(resolve)) }
  }
  const draw = () => {
    while (frames.length) frames.shift()()
    const loads = fonts.splice(0)
    assert.ok(loads.length)
    return async () => { loads.forEach(resolve => resolve([])); await tick() }
  }
  let disk, dialog
  const storage = { read: () => disk, write: text => { disk = text } }
  const store = createStore(storage)
  store.replace(seedEvents(demo))
  const app = { store, get inv() { return store.view.inv }, get gear() { return store.view.gear },
    path: id => pathLabel(store.view.inv, id), setDialog: next => { dialog = next } }
  const refresh = () => render(h(App.Provider, { value: app }, dialog.body(() => {})), root)
  const canvas = () => walk(root).find(node => node.localName === 'canvas')
  const tab = index => walk(root).filter(node => 'aria-pressed' in node.attributes)[index].fire('click')
  const flip = id => {
    const box = walk(root).find(node => node.value === id || node.attributes.id === id)
    box.checked = !box.checked
    return box.fire('change')
  }
  askLabels(app)
  refresh()
  await draw()()
  assert.equal(canvas().tags, 18)
  await tab(1)
  assert.equal(canvas(), undefined)
  const old = draw()
  await flip('c01')
  await old()
  assert.equal(canvas(), undefined)
  await draw()()
  assert.equal(canvas().tags, 6)
  await tab(0)
  await draw()()
  await flip('all-places')
  assert.equal(canvas(), undefined)
  await flip('s03')
  await draw()()
  assert.equal(canvas().tags, 1)
  const peer = createStore(storage)
  assert.ok(peer.send({ kind: 'item.edit', item: 'head', note: 'unrelated' }).saved)
  store.sync()
  refresh()
  assert.equal(canvas(), undefined)
  const retry = walk(root).find(node => node.localName === 'button' && !node.attributes.kind && !('aria-pressed' in node.attributes))
  await retry.fire('click')
  refresh()
  for (const index of [0, 1]) {
    await tab(index)
    assert.ok(walk(root).some(node => node.localName === 'input'))
    assert.ok(!walk(root).some(node => node.checked))
    assert.ok(walk(root).find(node => node.attributes.kind === 'main').disabled)
    assert.equal(canvas(), undefined)
  }
})
