import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createContext, runInContext, SourceTextModule } from 'node:vm'
import { readFileSync } from 'node:fs'
import { build } from './build.mjs'

const html = await build()
const scripts = Array.from(html.matchAll(/<script(?: type="\w+")?>([\s\S]*?)<\/script>/g), match => match[1])
const [map, setup, entry] = scripts
const window = {}, blobs = new Map()
runInContext(setup, createContext({ window, Blob, URL: { createObjectURL(blob) {
  const id = 'blob:' + blobs.size
  blobs.set(id, blob)
  return id
} } }))
const { SORTIT_FILES: files } = window
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8').replaceAll('\r\n', '\n')

test('deterministic self-contained page with both fonts, licenses and exact CSP hashes', async () => {
  assert.equal(await build(), html)
  assert.equal(scripts.length, 3)
  assert.equal(entry, 'import "web/app.js"')
  assert.match(html, /connect-src 'none'/)
  for (const src of scripts) assert(html.includes("'sha256-" + createHash('sha256').update(src).digest('base64') + "'"))
  for (const name of ['cyrillic', 'latin']) {
    const font = readFileSync(new URL('../web/fonts/manrope-' + name + '-wght-normal.woff2', import.meta.url))
    assert(html.includes('data:font/woff2;base64,' + font.toString('base64')))
  }
  for (const notice of ['web/vendor/LICENSES.txt', 'scene/vendor/THREE-LICENSE.txt', 'web/fonts/OFL.txt', 'scene/props/LICENSE.txt'])
    assert(html.includes(read(notice).replaceAll('&', '&amp;').replaceAll('<', '&lt;')))
  assert.deepEqual(JSON.parse(JSON.stringify(files.layout)), JSON.parse(read('scene/layouts/demo.json')))
})

test('embedded modules link and open the demo without fetch, then replay a cabinet-only observation', async t => {
  const context = createContext({ window, URLSearchParams, location: { search: '' } })
  const modules = new Map()
  for (const [id, url] of Object.entries(JSON.parse(map).imports)) {
    assert.match(url, /^data:text\/javascript;base64,/)
    const src = Buffer.from(url.split(',')[1], 'base64').toString()
    modules.set(id, new SourceTextModule(src, { context, identifier: id }))
  }
  t.diagnostic(modules.size + ' embedded modules')
  await modules.get('web/app.js').link(id => modules.get(id))
  for (const mod of modules.values()) assert.equal(mod.status, 'linked')
  async function use(id) {
    const mod = modules.get(id)
    await mod.evaluate()
    return mod.namespace
  }
  const { openHome } = await use('web/home.js'), { seedEvents } = await use('web/seed.js')
  const { createStore } = await use('web/store.js'), { locate } = await use('inventory/index.js')
  const home = await openHome()
  assert.equal(home.own, false)
  let data = null
  const open = () => createStore({ read: () => data, write: raw => { data = raw } })
  const store = open()
  store.replace(seedEvents(home.seed))
  assert.equal(locate(store.view.inv, 'head').place, 's03')
  assert(store.send({ kind: 'seen', item: 'head', place: 'cab', at: new Date().toISOString() }).saved)
  const seen = locate(open().view.inv, 'head')
  assert.equal(seen.place, 'cab')
  assert.equal(seen.exact, false)
})

test('embedded packing scripts match the originals and run the worker protocol', async () => {
  const source = async file => blobs.get(files[file]).text()
  for (const file of ['things.js', 'view.js', 'solver.js']) assert.equal(await source(file), read('packing/' + file))
  const demo = {}
  runInContext(await source('things.js'), createContext({ self: demo }))
  const { BAGS, THINGS, resolve } = demo.Catalog
  const messages = [], worker = createContext({ self: {}, performance, importScripts() {}, postMessage: msg => messages.push(msg) })
  runInContext(await source('solver.js'), worker)
  worker.onmessage({ data: { job: 7, bag: BAGS.backpack, things: THINGS.slice(0, 3).map(t => resolve(t, {})), options: { seed: 7, ms: 1500 } } })
  const { job, result } = messages.at(-1)
  assert.equal(job, 7)
  assert.equal(result.plan.length + result.left.length + result.parts.pockets.length + result.parts.nested.length, 3)
})
