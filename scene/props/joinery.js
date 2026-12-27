// SPDX-License-Identifier: 0BSD
// Inlay. The host owns shelf positions and free space. Keep all trim outside the opening.
const flat = { r: 0 }
export function casework(k, f, [w, d, h], levels, t, base) {
  const wood = f.wood || 'walnut', clear = w - 2 * t, front = d / 2
  k.box(w, h, 0.012, [0, 0, -front + 0.006], wood, flat)
  k.box(w, t, d, [0, h - t, 0], wood, { r: 0.005 })
  k.box(w - 0.044, base, d - 0.07, [0, 0, -0.01], 'ink', flat)
  for (const side of [-1, 1]) {
    const x = side * (w - t) / 2
    k.box(t, h - t, d - 0.012, [x, 0, -0.006], wood, flat)
    k.box(t, h - t - 0.024, 0.012, [x, 0.024, front - 0.006], wood, { r: 0.004 })
    k.box(0.006, h - t - base, 0.002, [x, base, front - 0.0005], 'ink', flat)
    k.box(t, 0.024, 0.012, [x, 0, front - 0.006], 'brass', flat)
  }
  levels.forEach((y, i) => {
    k.box(clear, t, d - 0.024, [0, y - t, 0], wood, flat)
    k.box(clear, 0.006, 0.004, [0, y - t, front - 0.010], 'ink', flat)
    if (f.shelves?.[i]) {
      // One blank label holder per supplied shelf. No inferred numbering.
      const x = -w / 2 + 0.103
      k.box(0.114, 0.035, 0.009, [x, y - 0.036, front - 0.0075], 'brass', flat)
      k.box(0.098, 0.024, 0.002, [x, y - 0.030, front - 0.002], 'paperw', flat)
    }
    if (f.led !== false) {
      k.box(w - 0.1, 0.008, 0.012, [0, (levels[i + 1] ?? h) - t - 0.012, -front + 0.03], 'strip', flat)
    }
  })
}

// Open book ledge below a floating drawer. The live surface remains clear on the right.
export function nightstand(k, f, [w, d, h]) {
  const wood = f.wood || 'oak', top = h - 0.02, base = h * 0.22, apron = h * 0.32
  const z = d * 0.5
  for (const side of [-1, 1]) {
    const x = side * w * 0.43
    k.box(w * 0.048, top - 0.022, d * 0.82, [x, 0, 0], wood, flat)
    k.box(w * 0.052, 0.016, d * 0.82, [x, 0, 0], 'brass', flat)
  }
  k.box(w * 0.815, 0.016, d * 0.82, [0, base, 0], wood, flat)
  k.box(w * 0.815, top - base - 0.022, 0.012, [0, base, -d * 0.39], wood, flat)
  k.box(w * 0.812, apron, d * 0.82, [0, top - apron - 0.022, 0], 'ink', flat)
  k.box(w * 0.795, apron * 0.89, 0.014, [0, top - apron - 0.014, d * 0.41], 'cream', { r: 0.006 })
  k.box(w * 0.22, 0.012, 0.018, [0, top - apron * 0.48, d * 0.41 + 0.014], 'brass', flat)
  k.box(w, 0.022, d, [0, top - 0.022, 0], wood, { r: 0.009 })
  if (f.lamp !== false) {
    const x = -w * 0.25, back = -d * 0.16, s = Math.min(1, w / 0.42, d / 0.38)
    const at = y => [x, top + y * s, back]
    k.cyl(0.066 * s, 0.014 * s, at(0), 'brass', { top: 0.059 * s, seg: 16 })
    k.cyl(0.01 * s, 0.21 * s, at(0.014), 'ink', { seg: 10 })
    k.cyl(0.044 * s, 0.053 * s, at(0.014), 'cream', { top: 0.018 * s, seg: 16 })
    k.cyl(0.103 * s, 0.12 * s, at(0.18), 'lamp', { top: 0.058 * s, seg: 16 })
    k.cyl(0.104 * s, 0.006 * s, at(0.174), 'brass', { seg: 16 })
    k.cyl(0.059 * s, 0.01 * s, at(0.30), 'brass', { seg: 16 })
    k.glow(at(0.24), 0.9 * s)
  }
  // A recessed pencil tray with a single pencil, part of the furniture illustration.
  if (w >= 0.4 && d >= 0.36) {
    const x = -w * 0.28, front = z * 0.58
    k.box(0.144, 0.01, 0.048, [x, top, front], 'ink', { r: 0.004 })
    k.box(0.135, 0.002, 0.039, [x, top + 0.01, front], wood, flat)
    k.cyl(0.004, 0.1, [x, top + 0.016, front], 'brass', { axis: 'x', seg: 6 })
    k.cyl(0.004, 0.01, [x + 0.055, top + 0.016, front], 'ink', { axis: 'x', top: 0, seg: 6 })
  }
  k.slot(f.place, [w * 0.16, top, 0.03], w * 0.5, d * 0.7, 0.4)
}
