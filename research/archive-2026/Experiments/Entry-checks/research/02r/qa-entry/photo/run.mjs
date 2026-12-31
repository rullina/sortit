import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.env.SORTIT_QA_SRC
assert(root && isAbsolute(root), 'Set SORTIT_QA_SRC to the absolute snapshot directory')
const read = (...parts) => readFileSync(join(root, ...parts), 'utf8')
const versions = ['b02ad84', 'f05ddc6', '35eb273', '9dece67', '814d21d']
const hashes = JSON.parse(read('pins.json'))
const pins = Object.fromEntries([...versions, '04bf38c'].map(id => {
  assert.equal(hashes[id]?.slice(0, 7), id)
  return [id, hashes[id]]
}))
const cases = []
const contours = name => import(pathToFileURL(join(root, '04bf38c/research/02r/07-contours', name)))
const { openTrial } = await contours('trial.mjs')
const { samples, variants } = await contours('samples.mjs')
const trial = openTrial()
assert.equal(trial.view().result, null)
assert.deepEqual(samples[0].tint, samples[5].tint)
trial.optIn()
const fixtures = {}
for (const [id, n, mode] of [['head', 0, 0], ['toy', 6, 0], ['tilt', 0, 2], ['tape', 5, 0]]) {
  trial.choose(n, mode)
  const { pixels, result } = trial.view()
  const { reason, color, guess, ranked } = result
  fixtures[id] = { type: 'image/png', pixels }
  const observations = {
    sample: samples[n].name, view: variants[mode].label, reason,
    overlap: Number(ranked[0].score.toFixed(5)),
    nearestColor: samples[color].name, suggestion: samples[guess]?.name ?? null
  }
  if (mode === 0 && n !== 5) {
    assert.equal(guess, 0)
    assert.equal(ranked[0].score, 1)
  } else {
    assert.equal(guess, null)
    if (n === 5) assert.equal(color, 0)
  }
  cases.push({
    id: '04bf38c-' + id,
    expected: { classSuggestion: id === 'head' ? samples[0].name : null, unitEvidence: false },
    observations, verdict: id === 'toy' ? 'wrong class suggestion' : 'pass'
  })
}
trial.reset()
assert.equal(trial.view().result, null)
cases.push({ id: '04bf38c-consent', expected: 'No suggestion before opt-in or after reset',
  observations: { before: null, reset: null }, verdict: 'pass' })

// No real browser globals. Preserve Photo and photo decisions, replace UI imports and module syntax.
function bind(env, body) {
  return Function(...Object.keys(env), '"use strict";\n' + body)(...Object.values(env))
}
function request(result) {
  const req = { result }
  queueMicrotask(() => req.onsuccess?.())
  return req
}

async function exercise(pin, name, selected, fixture, reuse = false) {
  const ids = ['unit-a', 'unit-b', 'unclassified']
  const { appendAll, project } = await import(pathToFileURL(join(root, pin, 'inventory/index.js')))
  const seed = appendAll([], ids.map(item => ({
    kind: 'item.add', id: 'add-' + item, item, label: item === 'unclassified' ? 'Unknown' : 'Head'
  })))
  assert(seed.receipts.every(r => r.status === 'accepted'))
  const log = seed.events, inv = project(log)
  assert.equal(inv.items.size, 3)
  const attempts = [], puts = [], events = [], pending = []
  const record = (...args) => events.push(args)
  let notify
  const store = {
    log, gen: 'g1', view: { inv }, readOnly: false, sync: () => false,
    subscribe: fn => { notify = fn }, send: record
  }
  const app = { store, report: record, send: record, say() {} }
  const db = {
    transaction(table, mode) {
      assert.equal(table, 'photos')
      const tx = { objectStore: () => ({
        getAllKeys: () => request([]),
        put(blob, key) {
          assert.equal(mode, 'readwrite')
          assert.equal(blob.pixels, fixture.pixels)
          puts.push(key)
          const req = request(key)
          queueMicrotask(() => tx.oncomplete?.())
          return req
        }
      }) }
      return tx
    }
  }
  const document = {
    querySelector: () => null,
    createElement(tag) {
      assert.equal(tag, 'canvas')
      let drawn
      return {
        getContext: () => ({ fillRect() {}, drawImage(img) { drawn = img.pixels } }),
        toBlob(cb) { cb({ pixels: drawn }) }
      }
    }
  }
  const decoding = Promise.withResolvers(), release = Promise.withResolvers()
  const hooks = {
    useState: value => [value, () => {}], useEffect() {},
    useRef: value => ({ current: value ?? { isConnected: true } })
  }
  const api = bind({
    ...hooks, document, indexedDB: { open: () => request(db) },
    URL: { createObjectURL: () => 'blob:fixture', revokeObjectURL() {} },
    async createImageBitmap(file) {
      decoding.resolve()
      if (reuse) await release.promise
      return { pixels: file.pixels, width: 128, height: 128, close() {} }
    }
  }, read(pin, 'web/photos.js').replace(/^import .*from '.\/ui.js'.*$/m, '').replace(/^export /gm, '') +
    '\nreturn { openPhotos, keepPhoto, photoOf, canKeep, usePhotos, dropPhoto, photoTarget: typeof photoTarget === "function" ? photoTarget : null }')
  await api.openPhotos('room', store)
  assert(api.canKeep())
  const source = read(pin, 'web/views/cards.js')
  assert(source.includes('<${Photo} id=${id} label=${i.label} />'))
  const photo = source.match(/^function Photo\(.*?^\}/ms)?.[0]
  assert(photo)
  let change
  const Photo = bind({
    ...api, ...hooks, document, useApp: () => app, Icon() {},
    html(parts, ...values) {
      parts.forEach((part, i) => { if (part.endsWith('onChange=')) change = values[i] })
    },
    keepPhoto(...args) {
      attempts.push(args[0])
      const promise = api.keepPhoto(...args)
      pending.push(promise)
      return promise
    }
  }, photo + '\nreturn Photo')
  const select = () => {
    change = null
    Photo(store.view.inv.items.get(selected))
    assert.equal(typeof change, 'function')
    change({ target: { files: fixture ? [fixture] : [] } })
  }
  const inspect = (suffix, allowed) => {
    const observed = ids.filter(id => api.photoOf(id))
    const targets = allowed ? [selected] : []
    const stale = !allowed && reuse && pin === 'b02ad84'
    const wanted = stale ? [selected] : targets
    const owner = suffix ? 'new-owner' : 'add-' + selected
    assert.deepEqual(attempts, fixture ? [selected] : [])
    assert.deepEqual(puts, wanted.map(id => pin === 'b02ad84' ? 'room/' + id : ['room', 'g1', id, owner]))
    assert.deepEqual(observed, wanted)
    assert.deepEqual(events, [])
    cases.push({
      id: pin + '-' + name + suffix,
      expected: { attachTo: targets, reports: 0 },
      observations: { picker: selected, mediaRequests: [...attempts], mockPuts: [...puts],
        photoOfVisible: observed, reportOrSendCalls: events.length },
      verdict: stale ? 'stale attachment' : 'pass'
    })
  }
  select()
  if (reuse) {
    await decoding.promise
    const change = appendAll(log, [
      { kind: 'void', id: 'remove-owner', of: 'add-' + selected },
      { kind: 'item.add', id: 'new-owner', item: selected, label: 'Replacement' }
    ])
    assert.deepEqual(change.receipts.map(r => r.status), ['accepted', 'accepted'])
    store.log = change.events
    store.view.inv = project(change.events)
    assert(store.view.inv.voided.has('add-' + selected))
    assert.equal(store.view.inv.items.get(selected).label, 'Replacement')
    notify?.()
    release.resolve()
  }
  await Promise.all(pending)
  inspect('', !!fixture && !reuse)
  if (reuse) {
    attempts.length = puts.length = pending.length = 0
    select()
    await Promise.all(pending)
    inspect('-fresh-picker', true)
  }
}

for (const pin of versions) {
  await exercise(pin, 'toy-a', 'unit-a', fixtures.toy)
  await exercise(pin, 'toy-b', 'unit-b', fixtures.toy)
  await exercise(pin, 'unknown-tape', 'unclassified', fixtures.tape)
  await exercise(pin, 'empty-picker', 'unit-b', null)
  await exercise(pin, 'reuse-during-decode', 'unit-b', fixtures.head, true)
}
console.log(JSON.stringify({ panel: 'photo', pins, cases, limits: [
  'Separate contour and attachment tests. Synthetic bytes passed through a canvas stub.',
  'Photo onChange only. Mock hooks, connected input, sync, decode, URL and storage.',
  'No durable receipt, native browser, privacy, warnings or trip readiness test. Owner replacement uses real inventory append and projection in a mock store.'
] }))
