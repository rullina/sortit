// SPDX-License-Identifier: 0BSD

const flat = { r: 0 }
const origin = [0, 0, 0]

export function keys(k) {
  // Two cut blades fan out under the ring and an ochre tab.
  k.lathe([[0.012, 0], [0.014, 0.002], [0.014, 0.004], [0.012, 0.006],
    [0.01, 0.004], [0.01, 0.002], [0.012, 0]], [-0.022, 0.005, 0], 'brass', 12)
  k.box(0.017, 0.012, 0.029, [-0.035, 0, 0], '#cd813b', { r: 0.004 })
  k.cyl(0.003, 0.001, [-0.035, 0.012, 0], 'brass', { seg: 8 })
  for (const side of [-1, 1]) {
    const y = side < 0 ? 0 : 0.005
    const angle = -side * 0.31
    const at = (x, z) => [x * Math.cos(angle) + z * Math.sin(angle), y,
      side * 0.004 - x * Math.sin(angle) + z * Math.cos(angle)]
    k.cyl(0.011, 0.005, at(-0.002, 0), 'brass', { seg: 10 })
    if (side > 0) k.cyl(0.009, 0.006, [-0.002, 0.01, 0.0034], '#cd813b', { seg: 10, top: 0.007 })
    k.box(0.039, 0.003, 0.006, at(0.023, 0), 'brass', { r: 0, ry: angle })
    for (const x of [0.026, 0.033, 0.04]) {
      k.box(0.004, 0.003, 0.004, at(x, side * 0.005), 'brass', { r: 0, ry: angle })
    }
  }
}

export function book(k, c) {
  const cloth = c || 'royal'
  // Recess the leaves inside two hard boards. A slim brass clip folds over the fore edge.
  for (const y of [0, 0.026]) k.box(0.15, 0.003, 0.21, [0, y, 0], cloth, flat)
  k.box(0.01, 0.023, 0.21, [-0.07, 0.003, 0], cloth, flat)
  k.box(0.136, 0.023, 0.202, [0.003, 0.003, 0], 'paperw', flat)
  k.box(0.026, 0.001, 0.011, [0.063, 0.029, -0.063], 'brass', flat)
  k.box(0.001, 0.019, 0.011, [0.0755, 0.01, -0.063], 'brass', flat)
  k.box(0.018, 0.001, 0.011, [0.067, 0.009, -0.063], 'brass', flat)
}

export function bottle(k, c) {
  // Rolled base, narrow shoulder and a brass collar. No fill marks.
  const enamel = c || 'teal'
  k.lathe([[0, 0], [0.032, 0], [0.037, 0.006], [0.037, 0.177],
    [0.034, 0.187], [0.02, 0.204], [0.019, 0.212]], origin, enamel, 12)
  k.cyl(0.022, 0.005, [0, 0.212, 0], 'brass', { seg: 12 })
  k.lathe([[0.021, 0.217], [0.023, 0.22], [0.023, 0.242], [0.02, 0.246],
    [0, 0.246]], origin, enamel, 12)
}

export function brush(k, c) {
  // Hollow porcelain tumbler and a centred handle share the original brush pivot.
  const grip = c || 'teal'
  k.cyl(0.026, 0.004, origin, 'brass', { seg: 16 })
  k.lathe([[0.025, 0.004], [0.028, 0.008], [0.033, 0.098],
    [0.029, 0.098], [0.024, 0.012], [0, 0.012]], origin, 'ceramic', 16)
  k.cyl(0.006, 0.123, [0, 0.012, 0], grip, { seg: 10, top: 0.009 })
  k.cyl(0.009, 0.026, [0, 0.135, 0], grip, { seg: 10, top: 0.005 })
  k.box(0.014, 0.029, 0.009, [0, 0.16, 0], grip, { r: 0.003 })
  for (let i = 0; i < 5; i++) {
    k.box(0.012, 0.004, i % 2 ? 0.01 : 0.013, [0, 0.162 + i * 0.005, 0.009], 'ceramic', flat)
  }
}
