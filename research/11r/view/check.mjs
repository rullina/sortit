// Run node check.mjs <path-to-exported-scene.json> with sibling scene.bin. No GL, browser or network.
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { webcrypto } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const html = read('index.html')
const scene = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const buffer = Uint8Array.from(readFileSync(join(dirname(process.argv[2]), 'scene.bin'))).buffer
const source = '2155444f6d7597b64202627a297b8b1f1c65eeb1'
assert.equal(scene.source, source)
assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m => m[1]), [
  'vendor/three.js', 'vendor/babylon.js', 'fixture/data.js', 'fixture/maps.js',
  'three.js', 'babylon.js', 'state.js', 'selection.js', 'view.js'
])
assert.match(html, /connect-src 'none'/)
assert.doesNotMatch(html, /https?:\/\//)
const head = scene.nodes.findIndex(n => n.type === 'Mesh' && n.item === 'head')
const cabinet = scene.nodes.findIndex(n => n.type === 'Mesh' && n.furniture === 'cabinet')
const surface = scene.nodes.findIndex(n => n.type === 'Mesh' && !n.item && !n.furniture && !n.room && !n.place && n.visible)
assert.ok([head, cabinet, surface].every(i => i >= 0))
const flush = () => new Promise(done => setImmediate(done))
async function until(test) {
  const end = Date.now() + 5000
  while (!test()) {
    assert.ok(Date.now() < end, 'Viewer startup timeout')
    await new Promise(done => setTimeout(done, 1))
  }
}

export async function boot(fault = '', guarded = false, options = {}) {
  let sample = () => [head, cabinet]
  let width = 560, resize, pause = false, resolve
  const disposed = [], draws = [], initial = []
  class Element {
    constructor(id) { Object.assign(this, { id, style: {}, classList: { add() {} }, events: {} }) }
    addEventListener(key, callback) { this.events[key] = callback }
    setAttribute(key, value) { this[key] = value }
    getBoundingClientRect() { return { width, height: width, left: this.id === 'three' ? 20 : 600, top: 150 } }
    click() { this.events.click({ clientX: this.getBoundingClientRect().left + 55, clientY: 213 }) }
  }
  const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, new Element(id)]))
  const document = new Element()
  document.getElementById = id => elements[id]
  document.querySelectorAll = () => []
  const factory = async (canvas, s, binary, maps, firstFrame) => {
    initial.push({ s, binary, maps, firstFrame })
    if (canvas.id === 'babylon') {
      await flush()
      if (fault === 'webgl') throw Error('WebGL2 unavailable')
    }
    return {
      info: { name: canvas.id },
      async draw(frame) {
        draws.push({ name: canvas.id, frame })
        if (pause && canvas.id === 'babylon') {
          pause = false
          await new Promise(done => { resolve = done })
        }
        if (fault !== 'resize') canvas.width = canvas.height = frame.width
      },
      // Stale head deliberately injected first. The host must suppress it in coarse mode.
      pick: (x, y) => sample(canvas.id, x, y),
      project: () => [width * .452, width * .474],
      dispose: () => disposed.push(canvas.id)
    }
  }
  const context = {
    document, URLSearchParams, location: { search: guarded ? '?reflections=1&selection=1&shadows=1' : '' },
    ArrayBuffer, setTimeout, clearTimeout, apartmentBinary: buffer, crypto: webcrypto, TextEncoder,
    apartmentScene: fault === 'missing' ? undefined : scene, buildMaps: () => scene.maps,
    createThree: factory, createBabylon: factory,
    ResizeObserver: class { constructor(callback) { resize = callback } observe() {} }
  }
  options.before?.(context)
  context.window = context
  const policy = fault === 'policy' ? '' : read('selection.js')
  runInNewContext([read('state.js'), policy, read('view.js')].join('\n;\n'), context)
  const viewer = context.viewer11R
  assert.equal(viewer.snapshot().ready, false)
  assert.equal(viewer.snapshot().location, null)
  assert.equal(elements.exact.disabled, true)
  assert.equal(initial.length, 0)
  options.pending?.(context)
  await until(() => viewer.snapshot().ready || viewer.snapshot().error)
  if (!fault && !options.before) {
    elements.exact.click()
    elements.coarse.click()
    assert.equal(viewer.snapshot().location.point, null)
    await flush()
  }
  return {
    elements, disposed, draws, initial, viewer, model: context.apartmentView,
    pause: () => { pause = true }, resume: () => resolve(),
    resize: size => { width = size; resize() },
    setSample: fn => { sample = fn },
    assess: context.selection11R?.assess,
    key: (key, shiftKey = false, target = elements.three) =>
      document.events.keydown({ key, shiftKey, target, preventDefault() {} })
  }
}

const test = await boot()
const { elements: el, viewer, model, key } = test
const snapshot = viewer.snapshot
assert.equal(snapshot().ready, true)
assert.equal(snapshot().frame.pose, 'coarse')
assert.equal(test.initial.length, 2)
for (const key of ['s', 'binary', 'maps', 'firstFrame']) assert.equal(test.initial[0][key], test.initial[1][key])
assert.equal(viewer.pick('three', 10, 10).id, 'cabinet')
assert.equal(viewer.pick('babylon', -1, 0), null)
assert.equal(model.hit(scene, snapshot().frame, [surface, cabinet]).id, null)
key('r')
await flush()
assert.equal(snapshot().frame.pose, 'overview')
assert.equal(snapshot().levels.studio, 1.15)
assert.equal(snapshot().levels.hall, .16)
el.exact.click()
await flush()
assert.equal(snapshot().location.place, 's03')
assert.equal(el['three-pin'].hidden, false)
assert.equal(snapshot().frame.camera.fov, 24)
key('Enter')
assert.equal(snapshot().selection.three.id, 'head')
assert.equal(snapshot().selection.decision, undefined)
assert.equal(snapshot().selection.babylon.id, 'head')
const x = snapshot().selection.x
key('ArrowLeft', true)
key('Enter')
assert.equal(snapshot().selection.x, x - 1)
key('Escape')
assert.equal(snapshot().selection, null)
el.babylon.click()
assert.equal(snapshot().selection.from, 'babylon')
assert.equal(snapshot().selection.x, 55)
assert.equal(snapshot().selection.y, 63)
test.pause()
key('4')
assert.equal(snapshot().ready, false)
assert.equal(snapshot().selection, null)
assert.equal(snapshot().location.point, null)
assert.equal(el['three-pin'].hidden, true)
assert.equal(el['babylon-pin'].hidden, true)
assert.equal(el.location.textContent, 'Cabinet 01 only')
key('3')
key('4')
key('l')
key('2')
test.resize(685)
assert.equal(viewer.pick('babylon', 10, 10), null)
test.resume()
await flush()
const last = snapshot()
assert.equal(last.ready, true)
assert.equal(last.frame.pose, 'studio')
assert.equal(last.frame.width, 685)
assert.equal(last.frame.coarse, true)
assert.ok(Object.values(last.levels).every(x => x === .16))
assert.equal(el.three.width, el.babylon.width)
assert.equal(viewer.pick('babylon', 10, 10).id, 'cabinet')
assert.equal(test.draws.length % 2, 0)
for (let i = 0; i < test.draws.length; i += 2) assert.equal(test.draws[i].frame, test.draws[i + 1].frame)
last.frame.camera.position[0] = null
assert.notEqual(snapshot().frame.camera.position[0], null)
el.reset.click()
await flush()
assert.equal(snapshot().frame.coarse, false)
assert.equal(snapshot().frame.task, 'one')
el.three.events.webglcontextlost()
assert.match(snapshot().error, /lost its graphics/)
assert.equal(snapshot().ready, false)
assert.equal(test.disposed.length, 2)
el.coarse.click()
assert.equal(snapshot().location.place, 'cab')
for (const fault of ['webgl', 'missing', 'resize']) {
  const test = await boot(fault)
  if (fault === 'resize') { test.resize(610); await flush() }
  assert.equal(test.viewer.snapshot().ready, false)
  assert.ok(test.viewer.snapshot().error)
  assert.equal(test.elements.retry.hidden, false)
  if (fault === 'webgl') assert.deepEqual(test.disposed, ['three'])
}
console.log('PASS · real fixture, mock DOM and renderers · shared inputs and frames, startup, interrupted draws, stale-head rejection, ID picks, keyboard, reset, resize, room levels, unavailable paths and disposal.')

const trial = await boot('', true)
const { elements: panes, viewer: lab, setSample, assess } = trial
const decision = () => lab.snapshot().selection?.decision
const result = () => lab.snapshot().selection
const checkLocation = coarse => {
  const { location, pins } = lab.snapshot()
  assert.equal(location.place, coarse ? 'cab' : 's03')
  assert.equal(location.point === null, coarse)
  assert.equal(pins.three === null, coarse)
  assert.equal(pins.babylon === null, coarse)
}
assert.equal(panes.hint.hidden, true)
assert.equal(panes['selection-guide'].hidden, false)
assert.equal(lab.pick('three', 10, 10), null)
panes.three.click()
assert.equal(decision().reason, 'unavailable')
assert.equal(result().three, null)
assert.equal(panes['three-hit'].textContent, 'Unavailable')
checkLocation(true)
setSample(() => [cabinet])
panes.babylon.click()
assert.equal(decision().candidate.id, 'cabinet')
assert.equal(decision().queries, 10)
assert.deepEqual(Object.keys(decision().candidate), ['kind', 'id'])
checkLocation(true)
trial.key('3')
await flush()
assert.equal(result(), null)
for (const pane of [panes.babylon, panes.three]) {
  let calls = 0
  setSample(() => { calls++; return [head, cabinet] })
  trial.key('Enter', false, pane)
  assert.equal(result().from, pane.id)
  assert.equal(decision().candidate.id, 'head')
  assert.equal(calls, 10)
  assert.equal(panes.decision.textContent, 'Candidate only · head')
  assert.match(panes.spoken.textContent, /Candidate only/)
  const { x, y } = result()
  trial.key('ArrowRight', true, pane)
  assert.equal(result(), null)
  assert.doesNotMatch(panes.decision.textContent, /head/)
  trial.key(' ', false, pane)
  assert.equal(result().x, x + .5)
  assert.equal(result().y, y)
  trial.key('Escape', false, pane)
  assert.equal(result(), null)
  checkLocation(false)
}
const scenarios = [
  [() => [], 'miss', null, null],
  [() => [surface, head], 'surface', null, null],
  [n => n === 'three' ? [head] : [surface, head], 'disagree', 'head', null],
  [n => n === 'three' ? [head] : [cabinet], 'disagree', 'head', 'cabinet'],
  [n => n === 'three' ? [] : [head], 'disagree', null, 'head'],
  [n => n === 'three' ? undefined : [head], 'unavailable', null, 'head'],
  [() => [null, head], 'unavailable', null, null],
  [() => [-1, head], 'unavailable', null, null],
  [() => [head, , cabinet], 'unavailable', null, null],
  [(n, x) => x === 55 ? [head] : [cabinet], 'edge', 'head', 'head'],
  [(n, x) => x === 55 ? [head] : undefined, 'unavailable', 'head', 'head']
]
for (const [fn, reason, left, right] of scenarios) {
  setSample(fn)
  panes.babylon.click()
  assert.equal(decision().reason, reason)
  assert.equal(decision().candidate, null)
  assert.equal(result().three?.id ?? null, left)
  assert.equal(result().babylon?.id ?? null, right)
  checkLocation(false)
}
setSample(() => [head])
panes.babylon.click()
assert.equal(decision().candidate.id, 'head')
trial.pause()
trial.key('4')
assert.equal(lab.snapshot().ready, false)
assert.equal(result(), null)
panes.babylon.click()
assert.equal(result(), null)
assert.doesNotMatch(panes.spoken.textContent, /head/)
checkLocation(true)
trial.key('l')
trial.key('1')
trial.resize(523)
trial.resume()
await flush()
checkLocation(true)
setSample(n => n === 'three' ? [cabinet, head] : [cabinet])
panes.three.click()
assert.equal(decision().reason, 'unavailable')
assert.equal(result().three, null)
assert.equal(result().babylon.id, 'cabinet')
assert.doesNotMatch(panes.spoken.textContent, /head/)
checkLocation(true)
trial.key('r')
await flush()
assert.equal(result(), null)
assert.equal(lab.snapshot().location.place, 's03')
assert.equal(lab.snapshot().frame.task, 'one')
panes.three.events.webglcontextlost()
assert.equal(result(), null)
assert.equal(panes.decision.textContent, 'Picking unavailable')
const missing = await boot('policy', true)
assert.match(missing.viewer.snapshot().error, /Missing selection/)
assert.equal(missing.viewer.snapshot().ready, false)

const frame = { width: 640, height: 640, coarse: false }
const opts = { frame, x: 50, y: 50 }
const object = { kind: 'item', id: 'head', node: head }
for (const mode of ['three', 'babylon']) {
  const seen = []
  const hit = assess({ ...opts, mode, pick(n) { seen.push(n); return object } })
  assert.deepEqual(seen, Array(5).fill(mode))
  assert.equal(hit.candidate.id, 'head')
}
for (const invalid of [{ mode: 'auto' }, { radius: 0 }, { radius: NaN }, { x: 640 }, { y: Infinity }]) {
  assert.equal(assess({ ...opts, ...invalid }).reason, 'unavailable')
}
assert.equal(assess({ ...opts, x: 0, pick: () => object }).reason, 'edge')
assert.equal(assess({ ...opts, frame: { ...frame, coarse: true }, pick: () => object }).reason, 'unavailable')
assert.equal(assess({ ...opts, pick: n => n === 'three' ? object : { ...object, kind: 'place' } }).reason, 'disagree')
assert.equal(assess({ ...opts, pick: n => n === 'three' ? object : { ...object, node: head + 1 } }).reason, 'stable')
console.log('PASS · opt-in and default, independent single and paired picks, coarse and precise, stale stacks, missing hits, occlusion, edge, both keyboard paths, interrupted redraw, loss and reset.')

// Mutations are made after decoding. A valid ID on the wrong mesh must also fail.
const item = s => s.items.find(i => i.id === 'head')
const shelf = s => s.places.find(p => p.id === 's03')
const conflicting = s => ({ ...item(s), place: 'cab', point: null })
assert.equal(head, 408)
assert.ok(scene.items.some(i => i.id === 'cam'))
assert.equal(scene.nodes.filter(n => n.item === 'head' && n.type === 'Mesh').length, 4)
assert.ok(scene.places.some(p => scene.rooms.some(r => r.id === p.id)))
assert.ok(scene.places.some(p => scene.furniture.some(f => f.id === p.id)))
const faults = {
  'head missing': s => { s.items = s.items.filter(i => i.id !== 'head') },
  'duplicate first': s => s.items.unshift(conflicting(s)),
  'duplicate last': s => s.items.push(conflicting(s)),
  'duplicate same count': s => { s.items[s.items.findIndex(i => i.id === 'cam')] = item(s) },
  'absent item ID': s => { delete item(s).id },
  'unknown mesh ID': s => { s.nodes[408].item = 'no-such-item' },
  'existing mesh ID': s => { s.nodes[408].item = 'cam' },
  'missing mesh ID': s => { delete s.nodes[408].item },
  'extra head tag': s => { s.nodes[surface].item = 'head' },
  'group changed': s => { s.nodes[407].item = 'cam' },
  'mesh moved': s => { s.nodes[408].parent = cabinet },
  'override missing': s => { delete s.cameras.coarse.overrides[408] },
  'head at cabinet': s => { item(s).place = 'cab' },
  'shelf absent': s => { s.places = s.places.filter(p => p.id !== 's03') },
  'duplicate shelf': s => s.places.push(shelf(s)),
  'wrong parent': s => { shelf(s).parent = 'studio' },
  'orphan': s => { shelf(s).parent = 'no-such-place' },
  'cycle': s => { shelf(s).parent = 's03' },
  'unlisted shelf': s => { s.furniture.find(f => f.id === 'cabinet').shelves = [] },
  'absent point coordinate': s => item(s).point.pop(),
  'nonfinite foot': s => { item(s).foot[0] = Infinity },
  'malformed': s => { s.items = null },
  'cyclic JSON': s => { s.loop = s },
  'absent scene': (_, c) => { delete c.apartmentScene },
  'absent buffer': (_, c) => { delete c.apartmentBinary },
  'short buffer': (_, c) => { c.apartmentBinary = buffer.slice(0, 16) },
  'changed geometry': (_, c) => {
    c.apartmentBinary = buffer.slice(0)
    new Uint8Array(c.apartmentBinary)[0] ^= 1
  },
  'absent crypto': (_, c) => { delete c.crypto },
  'digest failed': (_, c) => { c.crypto = { subtle: { digest: async () => { throw Error('unavailable') } } } }
}
for (const guarded of [false, true]) for (const fault of ['', 'webgl']) {
  const mode = [guarded ? 'guarded' : 'raw', fault || 'available'].join(' ')
  for (const [name, mutate] of Object.entries(faults)) {
    let maps = 0
    const denied = await boot(fault, guarded, { before(c) {
      c.apartmentScene = structuredClone(scene)
      mutate(c.apartmentScene, c)
      c.buildMaps = () => { maps++; return scene.maps }
    } })
    const s = denied.viewer.snapshot(), ui = denied.elements
    assert.match(s.error, /Cannot verify/, name)
    assert.equal(s.ready, false)
    assert.equal(s.frame, undefined)
    assert.equal(s.location, null)
    assert.equal(s.levels, null)
    assert.equal(s.selection, null)
    assert.equal(ui.location.textContent, 'Location unknown')
    assert.equal(ui.exact.disabled, true)
    assert.equal(ui.exact.hidden, true)
    assert.equal(ui.coarse.hidden, true)
    assert.equal(ui.coarse.events.click, undefined)
    assert.equal(maps, 0)
    assert.equal(denied.initial.length, 0)
    for (const n of ['three', 'babylon']) {
      assert.equal(s.pins[n], null)
      assert.equal(ui[n + '-hit'].textContent, '')
      assert.equal(ui[n + '-pin'].hidden, true)
      assert.equal(denied.viewer.pick(n, 200, 200), null)
    }
    if (guarded) assert.equal(ui.decision.textContent, 'Picking unavailable')
  }

  const verified = await boot(fault, guarded, {
    before(c) {
      c.apartmentScene = structuredClone(scene)
      c.apartmentBinary = buffer.slice(0)
    },
    pending(c) {
      c.apartmentScene.nodes[408].item = 'cam'
      item(c.apartmentScene).place = 'cab'
      new Uint8Array(c.apartmentBinary)[0] ^= 1
    }
  })
  const { elements, initial, viewer } = verified
  assert.equal(initial.length, 2)
  assert.equal(elements.exact.hidden, false)
  assert.equal(elements.coarse.hidden, false)
  for (const { s, binary } of initial) {
    assert.ok(Object.isFrozen(s.nodes[408]) && Object.isFrozen(item(s).point))
    assert.equal(s.nodes[408].item, 'head')
    assert.equal(item(s).place, 's03')
    assert.deepEqual(new Uint8Array(binary), new Uint8Array(buffer))
  }
  for (const action of ['exact', 'coarse', 'overview', 'reset']) {
    const coarse = action === 'coarse' || action === 'overview'
    elements[action].click()
    await flush()
    const s = viewer.snapshot()
    assert.equal(s.ready, !fault)
    assert.equal(s.location.place, coarse ? 'cab' : 's03')
    assert.equal(s.location.point === null, coarse)
    assert.equal(elements.location.textContent, coarse ? 'Cabinet 01 only' : 'Cabinet 01 · Shelf 03')
    assert.equal(s.selection, null)
    elements.three.click()
    const pick = viewer.snapshot().selection
    if (fault) {
      assert.match(s.error, /WebGL2 unavailable/)
      assert.equal(pick, null)
    } else {
      assert.equal(pick.three?.id ?? null, coarse ? guarded ? null : 'cabinet' : 'head')
      assert.equal(pick.decision?.candidate?.id, guarded && !coarse ? 'head' : undefined)
    }
  }
  console.log('PASS ·', mode, '· rejected', Object.keys(faults).length, 'fixtures before map or adapter access · valid immutable metadata, geometry copy and transitions')
}

// At width 640 an integer clamp used to substitute counter for fridge or studio
// for rug. These synthetic stacks test input transfer independently of ray casts.
for (const guarded of [false, true]) {
  const current = await boot('', guarded)
  const { elements, key, viewer } = current
  current.resize(640)
  await flush()
  const selection = () => viewer.snapshot().selection
  const click = (x, y) => elements.three.events.click({ clientX: 20 + x, clientY: 150 + y })
  current.setSample((_, x, y) => x > 639.25 ? [234] : y > 639.25 ? [182] : [226])
  for (const [x, y, id] of [[639.5, 347.5, 'fridge'], [73.5, 639.5, 'rug'], [74.5, 639.5, 'rug']]) {
    click(x, y)
    assert.equal(selection().x, x)
    assert.equal(selection().y, y)
    assert.equal(selection().three.id, id)
    assert.equal(selection().babylon.id, id)
    assert.equal(selection().decision?.candidate?.id, guarded ? id : undefined)
    assert.equal(viewer.snapshot().location.point, null)
  }
  if (guarded) {
    click(639, 347.5)
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown']) key(k, true)
    key('Enter')
    assert.equal(selection().x, 639.5)
    assert.equal(selection().y, 348)
    assert.equal(selection().decision.candidate.id, 'fridge')
    click(639.99, 347)
    assert.equal(selection().decision.reason, 'edge')
    assert.equal(selection().decision.candidate, null)
  }
  for (const [x, y] of [[640, 2], [-1, 0], [10, 640], [1, -1], [NaN, 0], [0, Infinity]]) {
    click(639.5, 347.5)
    assert.ok(selection())
    click(x, y)
    assert.equal(selection(), null)
    assert.equal(viewer.pick('three', x, y), null)
  }
}
console.log('PASS · fractional last row and column, half-step keyboard, partial probe and out-of-bounds rejection')
