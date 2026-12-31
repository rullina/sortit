// Only RGBA bytes enter the matcher. Assumes one bright subject on the fixed dark mat.
const size = 128
const grid = 64

function describe(bytes) {
  if (!(bytes instanceof Uint8ClampedArray) || bytes.length !== size * size * 4) {
    throw new RangeError('Expected one 128 × 128 RGBA sample.')
  }
  let left = size, top = size, right = -1, bottom = -1, area = 0
  const rgb = [0, 0, 0]
  const mask = new Uint8Array(size * size)
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4
    if (bytes[p + 3] !== 255 || Math.max(bytes[p], bytes[p + 1], bytes[p + 2]) < 80) continue
    mask[i] = 1
    const x = i % size, y = Math.floor(i / size)
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
    for (let j = 0; j < 3; j++) rgb[j] += bytes[p + j]
    area++
  }
  if (area < 64 || left === 0 || top === 0 || right === size - 1 || bottom === size - 1) return null
  const step = Math.max(right - left + 1, bottom - top + 1) / grid
  const x0 = (left + right + 1 - step * grid) / 2
  const y0 = (top + bottom + 1 - step * grid) / 2
  const shape = new Uint8Array(grid * grid)
  for (let i = 0; i < shape.length; i++) {
    const x = Math.floor(x0 + (i % grid + 0.5) * step)
    const y = Math.floor(y0 + (Math.floor(i / grid) + 0.5) * step)
    if (x >= 0 && x < size && y >= 0 && y < size) shape[i] = mask[y * size + x]
  }
  return { rgb: rgb.map(n => n / area), shape }
}

function overlap(a, b) {
  let intersection = 0, union = 0
  for (let i = 0; i < a.length; i++) {
    intersection += a[i] & b[i]
    union += a[i] | b[i]
  }
  return union ? intersection / union : 0
}

export function createMatcher(references) {
  const bank = references.map(describe)
  if (bank.length < 2 || bank.includes(null)) throw new Error('Missing or unusable references.')
  return pixels => {
    const query = describe(pixels)
    if (!query) return { reason: 'unusable', guess: null, color: null, ranked: [] }
    const ranked = bank.map((ref, id) => ({
      id,
      score: overlap(query.shape, ref.shape),
      distance: ref.rgb.reduce((sum, n, i) => sum + (n - query.rgb[i]) ** 2, 0)
    }))
    const color = ranked.reduce((a, b) => a.distance <= b.distance ? a : b).id
    ranked.sort((a, b) => b.score - a.score)
    const [first, second] = ranked
    const reason = first.score < 0.75 ? 'unfamiliar'
      : first.score - second.score < 0.08 ? 'ambiguous' : 'suggestion'
    return { reason, color, guess: reason === 'suggestion' ? first.id : null, ranked }
  }
}
