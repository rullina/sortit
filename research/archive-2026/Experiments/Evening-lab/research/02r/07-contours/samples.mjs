// Procedural fixtures only. All measurements below are in synthetic design pixels.
export const samples = [
  { name: 'Tripod head', tint: [245, 165, 83] },
  { name: 'Stand', tint: [139, 181, 236] },
  { name: 'Mug', tint: [229, 128, 113] },
  { name: 'Battery', tint: [97, 193, 163] },
  { name: 'Drive', tint: [189, 149, 236] },
  { name: 'Tape roll', tint: [245, 165, 83] },
  { name: 'Toy replica', tint: [139, 181, 236] }
]
export const referenceCount = 5
export const variants = [
  { label: 'Original' },
  { label: 'Recolored', tintShift: 1, dx: 8, dy: -6, scale: 0.86 },
  { label: 'Tilted', degrees: 23, scale: 0.92 },
  { label: 'Obscured', cut: 12 }
]

const block = (x, y, w, h, radius = 0) => {
  const u = Math.abs(x) - w + radius
  const v = Math.abs(y) - h + radius
  return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(Math.max(u, v), 0) - radius
}
const rib = x => Math.cos(1.75 * x) * 0.09
const shine = x => 0.92 + 0.19 * Math.cos(0.13 * (x + 8)) - x * 0.009

// The toy deliberately shares the head's contour. Its different finish is visible.
function surface(id, x, y) {
  switch (id) {
    case 0:
    case 6:
      if (block(x, y + 39, 24, 5, 2) <= 0) return 0.92 + rib(x)
      if (block(x, y + 48, 5, 4, 1) <= 0) return 0.92 + rib(y)
      if (block(x, y + 33, 9, 8) <= 0) return shine(x) * 0.71
      if (block(x, y - 38, 26, 6, 3) <= 0) return 0.83 + rib(x)
      if (block(x, y - 13, 22, 22, 4) <= 0) {
        if (id === 6) return 0.87 + 0.21 * Math.cos(x / 4 + y / 4)
        return shine(x) * (Math.abs(y - 26) < 1.25 ? 0.62 : 1)
      }
      if (block(x - 34, y - 7, 6, 10, 2) <= 0) return 0.79 + rib(y)
      if (block(x - 24, y - 7, 8, 5) <= 0) return 0.63
      if (Math.hypot(x, y + 14) < 16) return 0.87 - (x + y + 14) / 45
      break
    case 1:
      if (block(x, y + 42, 12, 5, 2) <= 0) return shine(x)
      if (block(x, y + 6, 4, 42) <= 0) return shine(3 * x)
      if (Math.abs(y - 3) < 8 && Math.abs(x) < 11) return 0.81 + rib(y)
      if (y >= 2 && y < 46 && Math.abs(Math.abs(x) - y * 0.74) < 4) return 0.96 - x / 230
      break
    case 2:
      if (block(x + 9, y, 32, 36, 9) <= 0) return y < -30 ? 1.18 : shine(0.62 * x)
      if (Math.abs(Math.hypot(x - 25, y + 6) - 18) < 5) return 0.91 - y / 145
      break
    case 3:
    case 4:
      if (block(x, y, 29, 41, id === 3 ? 4 : 9) <= 0) {
        if (id === 3 && Math.abs(x) < 20 && Math.abs(y + 25) < 6) return 0.63 + rib(x)
        if (id === 4 && Math.hypot(x + 16, y - 30) < 2.6) return 1.65
        return 0.96 - (x + y) / 255
      }
      break
    case 5: {
      const r = Math.hypot(x, y)
      if (r < 42 && r > 21) return r < 25 ? 0.65 : 1 + 0.12 * Math.cos(r * 2.8)
    }
  }
  return 0
}

export const side = 128
export function generate(id, { degrees = 0, tintShift = 0, dx = 0, dy = 0, scale = 1, cut = Infinity } = {}) {
  const pixels = new Uint8ClampedArray(side * side * 4)
  const tint = samples[(id + tintShift) % samples.length].tint
  const c = Math.cos(degrees * Math.PI / 180) / scale
  const s = Math.sin(degrees * Math.PI / 180) / scale
  for (let p = 0; p < pixels.length; p += 4) {
    const u = p / 4 % side - 63.5 - dx
    const v = Math.floor(p / 4 / side) - 63.5 - dy
    const light = u < cut && surface(id, u * c + v * s, v * c - u * s)
    pixels[p] = light ? tint[0] * light : 28
    pixels[p + 1] = light ? tint[1] * light : 32
    pixels[p + 2] = light ? tint[2] * light : 40
    pixels[p + 3] = 255
  }
  return pixels
}
