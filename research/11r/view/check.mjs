// Run node check.mjs <path-to-exported-scene.json>. No GL, browser or network.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const html = read('index.html')
const scene = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const source = '2155444f6d7597b64202627a297b8b1f1c65eeb1'
assert.equal(scene.source, source)
assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m => m[1]), [
  'vendor/three.js', 'vendor/babylon.js', 'fixture/data.js', 'fixture/maps.js',
  'three.js', 'babylon.js', 'state.js', 'view.js'
])
assert.match(html, /connect-src 'none'/)
assert.doesNotMatch(html, /https?:\/\//)
const head = scene.nodes.findIndex(n => n.type === 'Mesh' && n.item === 'head')
const cabinet = scene.nodes.findIndex(n => n.type === 'Mesh' && n.furniture === 'cabinet')
const surface = scene.nodes.findIndex(n => n.type === 'Mesh' && !n.item && !n.furniture && !n.room && !n.place && n.visible)
assert.ok([head, cabinet, surface].every(i => i >= 0))
const flush = () => new Promise(done => setImmediate(done))

async function boot(fault = '') {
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
      pick: () => [head, cabinet],
      project: () => [width * .452, width * .474],
      dispose: () => disposed.push(canvas.id)
    }
  }
  const context = {
    document, ArrayBuffer, setTimeout, clearTimeout, apartmentBinary: new ArrayBuffer(0),
    apartmentScene: fault === 'missing' ? undefined : scene, buildMaps: () => scene.maps,
    createThree: factory, createBabylon: factory,
    ResizeObserver: class { constructor(callback) { resize = callback } observe() {} }
  }
  context.window = context
  runInNewContext(read('state.js') + '\n;\n' + read('view.js'), context)
  const viewer = context.viewer11R
  assert.equal(viewer.snapshot().ready, false)
  if (!fault) {
    elements.exact.click()
    elements.coarse.click()
    assert.equal(viewer.snapshot().location.point, null)
  }
  await flush()
  await flush()
  return {
    elements, disposed, draws, initial, viewer, model: context.apartmentView,
    pause: () => { pause = true }, resume: () => resolve(),
    resize: size => { width = size; resize() },
    key: (key, shiftKey = false) => document.events.keydown({ key, shiftKey, target: elements.three, preventDefault() {} })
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
