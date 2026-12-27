// SPDX-License-Identifier: 0BSD
// Synthetic visual models in metres. The stand ends at a bare mount.
const ochre = '#dfa34d'

export function head(k) {
  // Pan ring, tapered socket and exposed ball.
  k.cyl(0.04, 0.014, [0, 0, 0], 'ink', { seg: 16 })
  k.cyl(0.036, 0.005, [0, 0.014, 0], 'steel', { seg: 16 })
  k.cyl(0.035, 0.032, [0, 0.019, 0], 'ink', { top: 0.029, seg: 16 })
  k.lathe([[0.023, 0.049], [0.027, 0.058], [0.027, 0.067], [0.023, 0.077], [0.014, 0.085], [0.009, 0.087]], [0, 0, 0], 'steel', 16)
  k.cyl(0.013, 0.019, [0, 0.085, 0], 'ink', { seg: 12 })
  k.cyl(0.012, 0.012, [0.0335, 0.035, 0], ochre, { axis: 'x', seg: 12 })
  k.box(0.002, 0.004, 0.016, [0.039, 0.033, 0], 'ink', { r: 0 })

  // Quick-release saddle, twin rails and split grip pads.
  k.box(0.072, 0.01, 0.047, [0, 0.104, 0], 'ink', { r: 0 })
  k.box(0.052, 0.012, 0.069, [0, 0.114, 0], ochre, { r: 0.003 })
  for (const side of [-1, 1]) {
    k.box(0.008, 0.008, 0.047, [side * 0.03, 0.114, 0], 'steel', { r: 0 })
    k.box(0.013, 0.004, 0.061, [side * 0.015, 0.126, 0], 'ink', { r: 0 })
  }
  k.cyl(0.006, 0.003, [0, 0.126, 0], 'steel', { seg: 8 })
}

export function camera(k, c) {
  const shell = c || 'ink'
  k.box(0.14, 0.084, 0.052, [0, 0, -0.045], shell, { r: 0.009 })
  k.box(0.032, 0.079, 0.05, [-0.054, 0.002, -0.017], shell, { r: 0.009 })
  k.box(0.084, 0.055, 0.004, [0.01, 0.012, -0.073], 'screen', { r: 0 })
  k.box(0.042, 0.029, 0.042, [0.01, 0.081, -0.048], shell, { r: 0.005 })
  k.box(0.026, 0.014, 0.007, [0.01, 0.091, -0.071], 'screen', { r: 0 })
  k.cyl(0.014, 0.009, [0.051, 0.083, -0.045], 'grey', { seg: 12 })
  k.cyl(0.008, 0.006, [-0.053, 0.083, -0.031], ochre, { seg: 10 })

  // Lens mount, focus barrel, thin index band and front glass.
  const lens = (z, r, depth, mat) => k.cyl(r, depth, [0.01, 0.043, z], mat, { axis: 'z', seg: 16 })
  lens(-0.012, 0.041, 0.016, 'grey')
  lens(0.024, 0.036, 0.056, 'ink')
  lens(0.054, 0.038, 0.004, ochre)
  lens(0.064, 0.041, 0.016, 'ink')
  lens(0.073, 0.032, 0.002, 'screen')
  lens(0.0744, 0.018, 0.0006, 'ink')
  k.cyl(0.004, 0.0005, [0.001, 0.054, 0.07475], 'grey', { axis: 'z', seg: 10 })
}

export function stand(k, c, options = {}) {
  const h = options.h || 1.35
  const rise = h * 0.59, run = 0.071
  for (let i = 0; i < 3; i++) {
    const ry = i * Math.PI * 2 / 3
    const x = 0.086 * Math.sin(ry), z = 0.086 * Math.cos(ry)
    k.cyl(0.014, h * 0.025, [x, 0, z], 'ink', { top: 0.012, seg: 8 })
    k.cyl(0.008, Math.hypot(run, rise), [x, h * 0.016, z], 'ink',
      { top: 0.012, rx: -Math.atan2(run, rise), ry, seg: 8 })
  }
  k.cyl(0.014, h * 0.25, [0, h * 0.35, 0], 'grey', { seg: 10 })
  k.cyl(0.028, h * 0.043, [0, h * 0.59, 0], 'ink', { top: 0.023, seg: 12 })
  k.cyl(0.024, h * 0.012, [0, h * 0.633, 0], ochre, { seg: 12 })
  k.cyl(0.015, h * 0.185, [0, h * 0.645, 0], 'ink', { seg: 10 })
  k.cyl(0.019, h * 0.021, [0, h * 0.83, 0], 'ink', { seg: 10 })
  k.cyl(0.01, h * 0.132, [0, h * 0.851, 0], 'grey', { seg: 10 })
  k.cyl(0.023, h * 0.017, [0, h * 0.983, 0], 'ink', { seg: 12 })
}
