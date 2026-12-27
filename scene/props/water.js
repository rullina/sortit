// SPDX-License-Identifier: 0BSD
import { CatmullRomCurve3, LatheGeometry, RingGeometry, TubeGeometry, Vector2, Vector3 } from 'three'

const flat = { r: 0 }
function bend(k, path, radius, mat) {
  const curve = new CatmullRomCurve3(path.map(p => new Vector3(...p)), false, 'catmullrom', 0.4)
  k.add(new TubeGeometry(curve, 16, radius, 8), mat)
}

// Return pulls have flat-ended mounts. Avoid the two sphere caps on each short tube.
export function pull(k, mat, x, y, z, horizontal) {
  const w = horizontal ? 0.106 : 0.012, h = horizontal ? 0.012 : 0.106
  k.box(w, h, 0.012, [x, y - h / 2, z], mat, flat)
  for (const a of [-0.04, 0.04]) {
    k.box(0.01, 0.01, 0.019, [x + (horizontal ? a : 0), y - 0.005 + (horizontal ? 0 : a), z - 0.011], mat, flat)
  }
}

export function hob(k, x, h) {
  k.box(0.58, 0.008, 0.5, [x, h, 0], 'black', { r: 0.003 })
  for (const [a, b, r] of [[-0.14, -0.11, 0.08], [0.14, -0.11, 0.1], [-0.14, 0.12, 0.1], [0.14, 0.12, 0.07]]) {
    const ring = new RingGeometry(r - 0.003, r, 32).rotateX(-Math.PI / 2)
    k.add(ring, 'grey', k.at([x + a, h + 0.009, b]))
  }
  for (let i = 0; i < 4; i++) k.cyl(0.008, 0.002, [x + i * 0.022 + 0.104, h + 0.008, 0.218], 'grey', { seg: 8 })
}

export function mixer(k, x, h, z, height) {
  k.cyl(0.023, 0.016, [x, h, z], 'chrome', { top: 0.017, seg: 12 })
  bend(k, [[x, h, z], [x, h + height * 0.8, z], [x, h + height, z + 0.052],
    [x, h + height * 0.96, z + 0.14], [x, h + height * 0.72, z + 0.16]], 0.011, 'chrome')
  k.cyl(0.014, 0.024, [x, h + height * 0.72 - 0.02, z + 0.16], 'chrome', { seg: 12 })
  k.box(0.066, 0.012, 0.015, [x + 0.029, h + 0.04, z], 'chrome', flat)
}

// Static illustration in the existing clutter zone. It creates no item, slot or power reading.
export function kettle(k, f, w, d, h) {
  const x = Math.max(-w / 2 + 0.128, Math.min(w / 2 - 0.17, (f.clutterAt ?? -0.42) * w))
  const z = -d * 0.23
  if (w < 0.32 || d < 0.32) return
  k.cyl(0.084, 0.015, [x, h, z], 'darkmetal', { seg: 20 })
  k.cyl(0.078, 0.135, [x, h + 0.015, z], 'cream', { top: 0.056, seg: 20 })
  k.cyl(0.058, 0.016, [x, h + 0.15, z], 'darkmetal', { top: 0.044, seg: 20 })
  k.cyl(0.016, 0.019, [x, h + 0.166, z], 'brass', { top: 0.02, seg: 12 })
  bend(k, [[x - 0.05, h + 0.139, z], [x - 0.105, h + 0.145, z],
    [x - 0.105, h + 0.061, z], [x - 0.067, h + 0.048, z]], 0.01, 'darkmetal')
  k.cyl(0.031, 0.116, [x + 0.05, h + 0.063, z], 'cream', { seg: 12, top: 0.014, rz: -0.74 })
  k.cyl(0.012, 0.002, [x + 0.128, h + 0.149, z], 'darkmetal', { seg: 12, rz: -0.74 })
}

// Revolve a shallow ceramic vessel around an inset drain. Reserve the left edge for the live wash kit.
export function vessel(k, w, d, h) {
  const s = Math.min(1, w * 1.24, d * 2.25)
  const profile = [[0.118, -0.011], [0.16, 0.002], [0.19, 0.048], [0.188, 0.052],
    [0.178, 0.052], [0.164, 0.031], [0.13, 0.01], [0.07, 0.004], [0, 0.004]]
  const bowl = new LatheGeometry(profile.map(([r, y]) => new Vector2(r * s, y)), 32)
  k.add(bowl, 'ceramic', k.at([0, h, 0.02]))
  k.cyl(0.017 * s, 0.002, [0, h + 0.004, 0.02], 'chrome', { seg: 16 })
  mixer(k, 0, h - 0.01, -d / 2 + 0.035, 0.2)
  if (w >= 0.58 && d >= 0.34) {
    const x = w * 0.38, z = -d * 0.27
    k.cyl(0.036, 0.095, [x, h - 0.01, z], 'teal', { top: 0.031, seg: 14 })
    k.cyl(0.031, 0.019, [x, h + 0.085, z], 'teal', { top: 0.012, seg: 14 })
    k.cyl(0.01, 0.023, [x, h + 0.104, z], 'chrome', { seg: 10 })
    k.box(0.014, 0.009, 0.056, [x, h + 0.127, z + 0.019], 'chrome', flat)
  }
}
