import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pixelRect, prepareCrop } from '../../web/lens-image.js'

const full = { x: 0, y: 0, w: 1, h: 1 }
const file = (type = 'image/jpeg') => new File(['synthetic'], 'original', { type })

test('keep only complete pixels, including reverse drags and clipped edges', () => {
  assert.deepEqual(pixelRect(200, 100, { x: .103, y: .207, w: .695, h: .601 }),
    { x: 21, y: 21, w: 138, h: 59 })
  assert.deepEqual(pixelRect(400, 240, { x: .75, y: .875, w: -.5, h: -.75 }),
    { x: 100, y: 30, w: 200, h: 180 })
  assert.deepEqual(pixelRect(80, 64, { x: -.125, y: 1.25, w: .625, h: -1 }),
    { x: 0, y: 16, w: 40, h: 48 })
  assert.deepEqual(pixelRect(16, 16, full), { x: 0, y: 0, w: 16, h: 16 })
})

test('invalid coordinates and fewer than 16 pixels after clipping fail closed', () => {
  for (const n of [0, 1.5, -16, Infinity, NaN, '100']) assert.throws(() => pixelRect(n, 100, full))
  assert.throws(() => pixelRect(100, 100, null))
  for (const rect of [{ w: undefined }, { x: '0' }, { h: NaN }, { y: Infinity }, { x: -1 }, { x: 1.2 },
    { w: 0 }, { y: .85 }, { x: .001, w: .16 }, { h: .159 }]) {
    assert.throws(() => pixelRect(100, 100, { ...full, ...rect }))
  }
})

function browser(t, width, height) {
  const state = { decodes: [], draws: [], canvases: [], encodes: [], closes: 0, url: 'data:image/jpeg;base64,/9j/2Q==' }
  const globals = {
    async createImageBitmap(...args) {
      state.decodes.push(args)
      if (state.unreadable) throw new Error('decode failed')
      return { width, height, close() { state.closes++ } }
    },
    document: {
      createElement(tag) {
        assert.equal(tag, 'canvas')
        const canvas = {
          getContext() {
            return {
              fillRect() { assert.equal(this.fillStyle, '#fff') },
              drawImage(image, ...coords) {
                state.draws.push({ source: state.canvases.indexOf(image), coords,
                  size: [canvas.width, canvas.height], smoothing: this.imageSmoothingEnabled !== false })
              },
              isContextLost() { return state.lost },
            }
          },
          toDataURL(...args) {
            state.encodes.push([state.canvases.indexOf(canvas), ...args])
            return state.url
          },
        }
        state.canvases.push(canvas)
        return canvas
      },
    },
  }
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => { delete globalThis[name] })
  }
  return state
}

test('copy only oriented original pixels at 1:1 and resize the isolated canvas', async t => {
  const state = browser(t, 2400, 4800)
  const original = file()
  const result = await prepareCrop(original, { x: .25, y: .25, w: .5, h: .5 })
  assert.deepEqual(state.decodes, [[original, { imageOrientation: 'from-image' }]])
  assert.deepEqual(state.draws, [
    { source: -1, coords: [600, 1200, 1200, 2400, 0, 0, 1200, 2400], size: [1200, 2400], smoothing: false },
    { source: 0, coords: [0, 0, 512, 1024], size: [512, 1024], smoothing: true },
  ])
  assert.deepEqual(state.encodes, [[1, 'image/jpeg', .8]])
  assert.deepEqual(result, { url: state.url, body: '/9j/2Q==', width: 512, height: 1024, frames: 1, bytes: 4 })
  assert.equal(state.closes, 1)
  assert.ok(state.canvases.every(c => c.width === 0))
})

test('small selection excludes a one-pixel guard on every side without upscaling', async t => {
  const state = browser(t, 64, 32)
  const photo = await prepareCrop(file('image/png'), { x: 1/64, y: 1/32, w: 62/64, h: 30/32 })
  assert.deepEqual(state.draws, [
    { source: -1, coords: [1, 1, 62, 30, 0, 0, 62, 30], size: [62, 30], smoothing: false },
  ])
  assert.deepEqual([photo.width, photo.height], [62, 30])
  assert.deepEqual(state.encodes, [[0, 'image/jpeg', .8]])
})

test('reject lists, prepared previews, empty, unsupported and oversized files before decoding', async t => {
  const state = browser(t, 100, 100)
  const large = Object.defineProperty(file(), 'size', { value: 24 * 1024 * 1024 + 1 })
  for (const input of [[file()], { url: state.url }, new File([], 'empty'), file('image/gif'), large]) {
    await assert.rejects(prepareCrop(input, full))
  }
  assert.equal(state.decodes.length, 0)
})

test('no output on decode, crop, canvas or JPEG failures, release allocated resources', async t => {
  const state = browser(t, 2048, 1024)
  state.unreadable = true
  await assert.rejects(prepareCrop(file(), full), /открыть фото/)
  state.unreadable = false
  await assert.rejects(prepareCrop(file(), { ...full, h: .001 }), /16/)
  state.lost = true
  await assert.rejects(prepareCrop(file(), full), /фрагмент/)
  assert.equal(state.encodes.length, 0)
  state.lost = false
  for (const url of ['data:,', 'data:image/png;base64,AAAA', 'data:image/jpeg;base64,' + 'A'.repeat(2097152)]) {
    state.url = url
    await assert.rejects(prepareCrop(file(), full), /фрагмент/)
  }
  assert.equal(state.closes, 5)
  assert.ok(state.canvases.every(c => c.width === 0))
})
