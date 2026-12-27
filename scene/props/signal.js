// SPDX-License-Identifier: 0BSD
// Inlay electronics. Display geometry only. The viewer owns active cable routes.
const flat = { r: 0 }
function inset(k, x, y, z, w, d, mat) {
  const l = x - w / 2, r = x + w / 2, a = z - d / 2, b = z + d / 2
  k.quad([l, y, a], [l, y, b], [r, y, b], [r, y, a], mat)
}

export function laptop(k, c, options = {}) {
  const shell = c || 'steel'
  k.box(0.31, 0.012, 0.22, [0, 0, 0], shell, { r: 0.005 })
  k.box(0.048, 0.003, 0.002, [0, 0.007, 0.11], 'brass', flat)
  for (const side of [-1, 1]) k.box(0.002, 0.004, 0.013, [side * 0.155, 0.005, -0.048], 'ink', flat)
  if (options.open === false) {
    k.box(0.304, 0.002, 0.214, [0, 0.012, 0], 'ink', flat)
    k.box(0.31, 0.006, 0.22, [0, 0.014, 0], shell, { r: 0.0025 })
    return
  }
  // Stagger the keys, leaving one long space bar between the short thumb keys.
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 13; i++) inset(k, (i - 6) * 0.02 + (row % 2 ? 0.003 : -0.003),
      0.0124, -0.075 + row * 0.02, 0.0175, 0.017, 'ink')
  }
  for (const x of [-0.115, -0.09, -0.065, 0.065, 0.09, 0.115]) inset(k, x, 0.0124, 0.005, 0.022, 0.017, 'ink')
  inset(k, 0, 0.0124, 0.005, 0.103, 0.017, 'ink')
  inset(k, 0, 0.0124, 0.059, 0.106, 0.065, '#435775')

  // Shallow rake keeps the lid inside the desk footprint. Matte glass carries no power state.
  const tilt = -0.065
  k.box(0.31, 0.19, 0.007, [0, 0.011, -0.102], 'ink', { rx: tilt, r: 0 })
  const face = (x, y) => [x, 0.011 + y * Math.cos(tilt) - 0.004 * Math.sin(tilt),
    -0.102 + y * Math.sin(tilt) + 0.004 * Math.cos(tilt)]
  k.quad(face(-0.147, 0.013), face(0.147, 0.013), face(0.147, 0.182), face(-0.147, 0.182), '#435775')
}

export function hub(k, c) {
  const shell = c || 'grey'
  k.box(0.12, 0.023, 0.058, [0, 0, 0], shell, { r: 0.006 })
  k.box(0.111, 0.014, 0.005, [0, 0.0045, 0.028], 'ink', flat)
  for (const x of [-0.035, 0, 0.035]) {
    k.box(0.021, 0.008, 0.002, [x, 0.0075, 0.031], shell === 'ink' ? 'grey' : shell, flat)
    k.box(0.017, 0.005, 0.002, [x, 0.009, 0.0315], 'ink', flat)
  }
  for (let i = 0; i < 6; i++) inset(k, -0.041 + i * 0.008, 0.0234, 0, 0.003, 0.031, 'ink')
  inset(k, 0.04, 0.0234, 0, 0.009, 0.031, 'brass')
}

export function charger(k, c) {
  k.box(0.075, 0.038, 0.062, [-0.009, 0, 0], c || 'white', { r: 0.009 })
  k.box(0.01, 0.033, 0.052, [0.03, 0.0025, 0], 'ink', { r: 0.004 })
  for (const z of [-0.01, 0.01]) k.cyl(0.0025, 0.02, [0.045, 0.019, z], 'brass', { axis: 'x', seg: 8 })
  k.box(0.018, 0.007, 0.002, [-0.009, 0.0155, 0.031], 'ink', flat)
  inset(k, 0.01, 0.0384, 0, 0.005, 0.038, 'brass')
}

export function cable(k, c) {
  // One continuous winding with two loose ends. Turn count is illustrative.
  const wire = c || 'ink', points = []
  for (let i = 0; i <= 32; i++) {
    const angle = i * Math.PI / 8
    points.push([0.055 * Math.sin(angle), 0.005 + 0.022 * i / 32, 0.055 * Math.cos(angle)])
  }
  k.tube(points, 0.004, wire, { seg: 56 })
  // A folded keeper bridges the coil. Its visible face is also a solid selection target.
  k.box(0.124, 0.003, 0.032, [0, 0.032, 0], 'brass', flat)
  for (const side of [-1, 1]) k.box(0.003, 0.032, 0.032, [side * 0.0605, 0, 0], 'brass', flat)
  k.box(0.032, 0.003, 0.033, [0, 0.035, 0], wire, flat)
  inset(k, 0, 0.0382, 0, 0.018, 0.006, 'grey')
  for (const [i, side] of [-1, 1].entries()) {
    const y = i ? 0.027 : 0.005
    k.box(0.024, 0.01, 0.018, [side * 0.011, y - 0.005, 0.055], wire, { r: 0.003 })
    k.box(0.009, 0.005, 0.014, [side * 0.027, y - 0.0025, 0.055], 'grey', flat)
  }
}
