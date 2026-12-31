import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describePixels, photoDistance, photoTwins } from '../../web/photo-match.js'

const GRID = 16
const palette = [[44, 69, 86], [165, 115, 77], [209, 201, 158], [65, 148, 92]]
const scene = (x, y) => palette[(Math.floor(x / 4) + 2 * Math.floor(y / 4)) % palette.length]
const adjusted = (x, y) => scene(x, y).map((channel, i) => channel + [4, -3, 6][i])
const blank = () => [240, 240, 240]

function sample(color) {
  const rgba = new Uint8ClampedArray(GRID * GRID * 4)
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) rgba.set([...color(x, y), 255], (y * GRID + x) * 4)
  }
  return rgba
}

test('recognizes detailed repeats and ranks mild color changes below an identical sample', () => {
  const original = describePixels(sample(scene), 720, 540)
  assert.equal(photoDistance(original, describePixels(sample(scene), 1440, 1080)), 0)
  const distance = photoDistance(original, describePixels(sample(adjusted), 721, 540))
  assert.ok(distance > 0)
})

test('rejects blank scenes, smooth gradients, rearranged colors, and stretched scenes', () => {
  const original = describePixels(sample(scene), 720, 540)
  const empty = describePixels(sample(blank), 720, 540)
  const gradient = describePixels(sample(x => [x * 16, x * 16, x * 16]), 720, 540)
  const rearranged = describePixels(sample((x, y) => scene((x + 4) % GRID, y)), 720, 540)
  const stretched = describePixels(sample(scene), 720, 720)
  assert.equal(photoDistance(empty, empty), null)
  assert.equal(photoDistance(gradient, gradient), null)
  assert.equal(photoDistance(original, rearranged), null)
  assert.equal(photoDistance(original, stretched), null)
})

test('checks foreground detail even when most of the background is identical', () => {
  const objectOnWhite = foreground => sample((x, y) =>
    x >= 5 && x <= 10 && y >= 5 && y <= 10 ? foreground : [210, 210, 210])
  const original = describePixels(objectOnWhite([80, 75, 65]), 720, 540)
  const changed = describePixels(objectOnWhite([112, 108, 99]), 720, 540)
  assert.equal(original.detailed, true)
  assert.equal(changed.detailed, true)
  assert.equal(photoDistance(original, changed), null)
})

test('returns the three strongest matches, skips failures, and checks changed URLs again', async t => {
  const images = new Map([
    ['scene', sample(scene)],
    ['adjusted', sample(adjusted)],
    ['blank', sample(blank)],
    ['blank-resaved', sample(blank)],
  ])
  const routes = new Map([
    ['/similar', 'adjusted'],
    ['/exact-a', 'scene'],
    ['/exact-b', 'scene'],
    ['/exact-c', 'scene'],
    ['/unreadable', 'broken'],
    ['/white-a', 'blank'],
    ['/white-b', 'blank-resaved'],
  ])
  const file = content => new File([content], 'image.jpg', { type: 'image/jpeg' })
  const fetched = []
  let active = 0
  let peak = 0
  let draws = 0
  let closes = 0
  const globals = {
    document: {
      baseURI: 'http://127.0.0.1:18741/',
      createElement() {
        let pixels
        return {
          getContext() {
            return {
              fillRect() {},
              drawImage(image) { pixels = image.pixels; draws++ },
              getImageData(_x, _y, width, height) {
                assert.equal(width, GRID)
                assert.equal(height, GRID)
                return { data: pixels }
              },
            }
          },
        }
      },
    },
    async createImageBitmap(blob) {
      const pixels = images.get(await blob.text())
      if (!pixels) throw new Error('Unreadable image')
      return { width: 720, height: 540, pixels, close() { closes++ } }
    },
  }
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => { delete globalThis[name] })
  }
  t.mock.method(globalThis, 'fetch', async url => {
    fetched.push(url)
    active++
    peak = Math.max(active, peak)
    try {
      await new Promise(resolve => setImmediate(resolve))
      const address = new URL(url)
      assert.equal(address.origin, 'http://127.0.0.1:18741')
      const content = routes.get(address.pathname)
      return content === undefined ? new Response(null, { status: 404 }) : new Response(file(content))
    } finally {
      active--
    }
  })

  const entries = [
    { id: 'similar', url: '/similar' },
    { id: 'exact-a', url: '/exact-a' },
    { id: 'exact-b', url: '/exact-b' },
    { id: 'exact-c', url: '/exact-c' },
    { id: 'missing', url: '/missing' },
    { id: 'unreadable', url: '/unreadable' },
    { id: 'external', url: 'https://example.test/photo' },
  ]
  assert.deepEqual(await photoTwins(file('scene'), entries), {
    matches: ['exact-a', 'exact-b', 'exact-c'].map(id => ({ id, reason: 'То же фото' })),
    skipped: 3,
  })
  assert.equal(peak, 3)
  assert.equal(fetched.length, 6)
  assert.equal(draws, 2)

  assert.deepEqual(await photoTwins(file('scene'), entries.slice(0, 2)), {
    matches: [{ id: 'exact-a', reason: 'То же фото' }, { id: 'similar', reason: 'Похожее фото' }],
    skipped: 0,
  })
  assert.equal(draws, 2)

  routes.set('/similar', 'blank')
  assert.deepEqual(await photoTwins(file('scene'), entries.slice(0, 1)), { matches: [], skipped: 0 })
  assert.equal(draws, 3)
  assert.equal(closes, draws)

  const whiteEntries = [{ id: 'white-a', url: '/white-a' }, { id: 'white-b', url: '/white-b' }]
  const whiteMatch = { matches: [{ id: 'white-a', reason: 'То же фото' }], skipped: 0 }
  assert.deepEqual(await photoTwins(file('blank'), whiteEntries), whiteMatch)
  t.mock.getter(globalThis, 'crypto', () => undefined)
  assert.deepEqual(await photoTwins(file('blank'), whiteEntries), whiteMatch)
  await assert.rejects(photoTwins(file('broken'), []), /Не удалось открыть фото/)
  await assert.rejects(photoTwins(file(''), []), /Не удалось открыть фото/)
})
