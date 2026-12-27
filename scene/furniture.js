// Furniture and fittings. Each builder draws into a Kit: x to the right, y up, front towards +z, origin on the floor.
// f.size = [width, depth, height] overrides the default. Slots tell the scene where the things of a place stand.
const span = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (n === 1 ? 0.5 : i / (n - 1)))

export const DEFAULTS = { // width, depth, height
  rack: [1.1, 0.48, 1.8], wardrobe: [1.8, 0.6, 2.1], cabinet: [1.2, 0.42, 1.9], chest: [1.0, 0.46, 0.86], desk: [1.6, 0.75, 0.74], office: [0.62, 0.62, 1.05], monitor: [0.62, 0.2, 0.46], table: [1.3, 0.85, 0.75], round: [1.0, 1.0, 0.75], chair: [0.46, 0.5, 0.92],
  sofa: [2.2, 0.95, 0.78], armchair: [0.85, 0.85, 0.8], coffee: [0.95, 0.6, 0.38], bed: [1.65, 2.1, 0.95], nightstand: [0.45, 0.4, 0.5], tvunit: [1.7, 0.42, 0.42], tv: [1.25, 0.08, 0.74], rug: [2.4, 1.7, 0.012], plant: [0.5, 0.5, 1.4], floorlamp: [0.4, 0.4, 1.55], pendant: [0.5, 0.5, 0.3],
  curtain: [0.5, 0.1, 2.25], radiator: [0.9, 0.1, 0.55], counter: [2.4, 0.62, 0.9], upper: [2.4, 0.36, 0.75], fridge: [0.62, 0.64, 1.88], oven: [0.6, 0.62, 2.3], bench: [1.0, 0.36, 0.45], hooks: [0.9, 0.08, 0.1], keyrail: [0.4, 0.05, 0.22], shoes: [0.8, 0.32, 0.5], mirror: [0.5, 0.03, 0.8],
  bath: [1.65, 0.72, 0.56], shower: [0.9, 0.9, 1.95], basin: [0.6, 0.45, 0.86], toilet: [0.4, 0.66, 0.78], washer: [0.6, 0.56, 0.85], mat: [0.75, 0.48, 0.015], boxes: [0.8, 0.45, 0.6], treadmill: [0.75, 1.65, 1.3], dock: [0.7, 0.45, 0.02], string: [3, 0.02, 0.2], picture: [0.5, 0.03, 0.66], books: [0.8, 0.25, 0.25], bike: [1.6, 0.5, 1], ringlamp: [0.76, 0.76, 0.5], stools: [0.36, 0.36, 0.62]
}

const legs = (k, w, d, h, mat, r = 0.018, inset = 0.04) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(r, h, [x * (w / 2 - inset), 0, z * (d / 2 - inset)], mat, { top: r * 1.15 }) }
const label = (k, x, y, z, w = 0.09) => k.box(w, 0.04, 0.004, [x, y, z], 'paperw', { r: 0 })
function shelves(k, f, w, d, levels, tops) { // a slot for every numbered shelf, or one common place when shelves have no numbers
  levels.forEach((y, i) => k.slot(f.shelves ? f.shelves[i] : f.place, [0, y, 0], w, d, (tops[i] ?? 0.4)))
}

export const BUILD = {
  rack(k, f, [w, d, h]) {
    const lv = f.levels || (f.shelves ? span(0.08, h - 0.36, f.shelves.length) : [0.08, 0.52, 0.98, 1.44]), frame = f.frame || 'darkmetal'
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.028, h, 0.028, [x * (w / 2 - 0.014), 0, z * (d / 2 - 0.014)], frame, { r: 0.003 })
    for (const y of lv) { k.box(w - 0.01, 0.026, d - 0.01, [0, y - 0.026, 0], f.wood || 'oak', { r: 0.004 }); for (const z of [-1, 1]) k.box(w - 0.04, 0.02, 0.012, [0, y - 0.05, z * (d / 2 - 0.014)], frame, { r: 0 }) }
    for (const x of [-1, 1]) k.tube([[x * (w / 2 - 0.014), lv[0], -d / 2 + 0.014], [x * (w / 2 - 0.014), lv.at(-1), d / 2 - 0.014]], 0.004, frame, { straight: true })
    lv.forEach((y, i) => { if (f.shelves) label(k, -w / 2 + 0.1, y - 0.036, d / 2 - 0.002) })
    if (f.led) k.box(w - 0.08, 0.012, 0.02, [0, h - 0.03, -d / 2 + 0.03], 'strip', { r: 0 })
    shelves(k, f, w - 0.1, d - 0.06, lv, lv.map((y, i) => (lv[i + 1] ?? y + 0.5) - y - 0.05))
  },
  cabinet(k, f, [w, d, h]) { // numbered cabinet with an open front: drawers below, shelves above
    const m = f.wood || 'walnut', t = 0.024, n = f.shelves ? f.shelves.length : f.rows || 4, base = 0.09
    k.box(w, h, 0.012, [0, 0, -d / 2 + 0.006], m, { r: 0 }); for (const x of [-1, 1]) k.box(t, h, d, [x * (w / 2 - t / 2), 0, 0], m, { r: 0.004 })
    k.box(w, t, d, [0, h - t, 0], m, { r: 0.004 }); k.box(w - 0.02, base, d - 0.05, [0, 0, -0.01], 'ink', { r: 0 })
    const lv = span(base + t, h - (h - base) / n + 0.01, n)
    lv.forEach((y, i) => { k.box(w - 2 * t, t, d - 0.02, [0, y - t, 0], m, { r: 0.003 }); if (f.shelves) label(k, -w / 2 + 0.1, y - t - 0.006 + 0.002, d / 2 - 0.008, 0.1); if (f.led !== false) k.box(w - 0.1, 0.008, 0.012, [0, (lv[i + 1] ?? h) - t - 0.012, -d / 2 + 0.03], 'strip', { r: 0 }) })
    for (const y of lv) {
      k.box(w - 2 * t, 0.006, 0.004, [0, y - 0.01, d / 2 - 0.009], 'walnut', { r: 0 })
      if (f.shelves) k.box(0.014, 0.03, 0.002, [-w / 2 + 0.063, y - 0.023, d / 2 - 0.005], 'walnut', { r: 0 })
    }
    shelves(k, f, w - 0.12, d - 0.08, lv, lv.map((y, i) => (lv[i + 1] ?? h) - y - 0.05))
  },
  wardrobe(k, f, [w, d, h]) { // left: shelves, right: rail with clothes
    const m = f.wood || 'oak', t = 0.026, n = f.shelves ? f.shelves.length : 4, mid = -w * 0.06
    k.box(w, h, 0.012, [0, 0, -d / 2 + 0.006], m, { r: 0 }); for (const x of [-w / 2 + t / 2, mid, w / 2 - t / 2]) k.box(t, h, d, [x, 0, 0], m, { r: 0.004 })
    k.box(w, t, d, [0, h - t, 0], m); k.box(w, 0.08, d - 0.04, [0, 0, -0.01], 'ink', { r: 0 })
    const L = mid + w / 2, cx = (mid - w / 2) / 2, lv = span(0.11, h - h / (n + 0.4), n)
    lv.forEach((y, i) => { k.box(L - t, t, d - 0.02, [cx, y - t, 0], m, { r: 0.003 }); if (f.shelves) label(k, cx - L / 2 + 0.1, y - t, d / 2 - 0.008, 0.1) })
    lv.forEach((y, i) => k.slot(f.shelves ? f.shelves[i] : f.place, [cx, y, 0], L - 0.12, d - 0.1, (lv[i + 1] ?? h) - y - 0.05))
    const rx = (mid + w / 2) / 2, rw = w / 2 - mid - t
    k.box(rw, t, d - 0.02, [rx, 0.11 - t, 0], m, { r: 0.003 }); k.tube([[rx - rw / 2, h - 0.2, 0], [rx + rw / 2, h - 0.2, 0]], 0.012, 'chrome', { straight: true })
    const cols = ['navy', 'paperw', 'wool', 'royal', 'sage', 'ink', 'peach', 'grey'], count = Math.floor(rw / 0.075)
    for (let i = 0; i < count - 2; i++) { const x = rx - rw / 2 + 0.07 + i * 0.075, L2 = 0.62 + 0.28 * ((i * 7) % 5) / 5; k.box(0.05, L2, 0.42, [x, h - 0.27 - L2, 0], cols[i % cols.length], { r: 0.024 }); k.tube([[x, h - 0.27, -0.14], [x, h - 0.21, 0], [x, h - 0.27, 0.14]], 0.004, 'chrome') }
    if (f.rail) k.slot(f.rail, [rx, 0.11, 0], rw - 0.1, d - 0.1, 0.5)
    if (f.led !== false) k.box(rw - 0.1, 0.01, 0.014, [rx, h - 0.045, d / 2 - 0.06], 'strip', { r: 0 })
  },
  chest(k, f, [w, d, h]) {
    const m = f.wood || 'oak', n = f.rows || 3; k.box(w, h - 0.12, d, [0, 0.1, 0], m, { r: 0.012 }); legs(k, w, d, 0.1, 'darkmetal', 0.014, 0.06); k.box(w + 0.02, 0.024, d + 0.02, [0, h - 0.024, 0], m)
    const s = (h - 0.16) / n; for (let i = 0; i < n; i++) { k.box(w - 0.04, s - 0.02, 0.016, [0, 0.12 + i * s, d / 2], f.front || 'white', { r: 0.006 }); for (const x of w > 0.8 ? [-w / 4, w / 4] : [0]) k.cyl(0.012, 0.022, [x, 0.12 + i * s + s / 2, d / 2 + 0.018], 'brass', { axis: 'z' }) }
    k.slot(f.place, [0, h, 0], w - 0.1, d - 0.08, 0.5)
  },
  desk(k, f, [w, d, h]) {
    k.box(w, 0.032, d, [0, h - 0.032, 0], f.wood || 'oak', { r: 0.01 }); for (const x of [-1, 1]) { k.box(0.05, 0.03, d - 0.12, [x * (w / 2 - 0.12), 0, 0], 'darkmetal'); k.box(0.05, h - 0.05, 0.07, [x * (w / 2 - 0.12), 0.02, -0.06], 'darkmetal') }
    k.box(w - 0.3, 0.05, 0.03, [0, h - 0.09, -d / 2 + 0.1], 'darkmetal')
    if (f.drawers !== false) { k.box(0.4, 0.42, d - 0.16, [w / 2 - 0.36, h - 0.46, 0.01], 'white', { r: 0.012 }); for (let i = 0; i < 3; i++) { k.box(0.37, 0.12, 0.014, [w / 2 - 0.36, h - 0.45 + i * 0.137, d / 2 - 0.07], 'white', { r: 0.005 }); k.box(0.1, 0.008, 0.014, [w / 2 - 0.36, h - 0.355 + i * 0.137, d / 2 - 0.058], 'ink', { r: 0 }) } }
    k.slot(f.place, [f.mount ? w * 0.3 : 0, h, f.mount ? 0.02 : 0], f.mount ? w * 0.36 : w - 0.14, d - 0.14, 0.6)
    if (f.mount) { // monitor, keyboard and a mat for work
      const x = -w * 0.14; k.box(0.24, 0.012, 0.18, [x, h, -d / 2 + 0.2], 'ink'); k.box(0.04, 0.2, 0.03, [x, h, -d / 2 + 0.17], 'darkmetal'); k.box(0.68, 0.4, 0.024, [x, h + 0.13, -d / 2 + 0.19], 'ink', { r: 0.01 }); k.box(0.655, 0.372, 0.004, [x, h + 0.145, -d / 2 + 0.203], 'screenon', { r: 0 })
      k.box(0.72, 0.004, 0.32, [x, h, d / 2 - 0.22], 'navy', { r: 0.002 }); k.box(0.36, 0.014, 0.12, [x - 0.08, h + 0.004, d / 2 - 0.2], 'white', { r: 0.005 });
      for (let row = 0; row < 4; row++) for (let col = 0; col < 13; col++) {
        const space = row === 3 && col === 4
        if (row === 3 && col > 4 && col < 9) continue
        const dx = 0.026 * (col - 6 + (space ? 2 : 0))
        k.box(space ? 0.127 : 0.023, 0.006, 0.021, [x - 0.08 + dx, h + 0.017, d / 2 - 0.243 + row * 0.028], col === 0 || space ? 'navy' : 'grey', { r: 0 })
      }
      k.tube([[x, h + 0.17, -d / 2 + 0.17], [x + 0.12, h + 0.022, -d / 2 + 0.15], [x + 0.28, h + 0.005, -d / 2 + 0.045]], 0.003, 'ink')
      k.box(0.055, 0.026, 0.095, [x + 0.22, h + 0.004, d / 2 - 0.2], 'white', { r: 0.012 })
    }
  },
  office(k, f, [w, d]) {
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.tube([[0, 0.09, 0], [0.27 * Math.sin(a), 0.06, 0.27 * Math.cos(a)]], 0.016, 'darkmetal', { straight: true }); k.ball(0.028, [0.28 * Math.sin(a), 0.028, 0.28 * Math.cos(a)], 'ink') }
    k.cyl(0.026, 0.34, [0, 0.08, 0], 'chrome'); k.box(0.5, 0.09, 0.48, [0, 0.42, 0.02], f.color || 'sofa', { r: 0.04 }); k.box(0.46, 0.52, 0.07, [0, 0.55, -0.24], f.color || 'sofa', { r: 0.034, rx: -0.1 }); k.box(0.05, 0.26, 0.03, [0, 0.4, -0.27], 'darkmetal')
    for (const x of [-1, 1]) { k.tube([[x * 0.25, 0.46, 0], [x * 0.29, 0.6, -0.04], [x * 0.29, 0.66, 0]], 0.012, 'darkmetal'); k.box(0.06, 0.03, 0.24, [x * 0.29, 0.66, 0.02], 'ink', { r: 0.014 }) }
  },
  monitor(k, f, [w, , h]) { k.box(0.22, 0.012, 0.16, [0, 0, 0], 'ink'); k.box(0.04, 0.16, 0.02, [0, 0, -0.03], 'darkmetal'); k.box(w, h - 0.1, 0.022, [0, 0.1, 0], 'ink', { r: 0.008 }); k.box(w - 0.03, h - 0.13, 0.004, [0, 0.115, 0.012], 'screenon', { r: 0 }) },
  table(k, f, [w, d, h]) { k.box(w, 0.035, d, [0, h - 0.035, 0], f.wood || 'walnut', { r: 0.014 }); legs(k, w, d, h - 0.03, f.wood || 'walnut', 0.022, 0.07); k.slot(f.place, [0, h, 0], w - 0.2, d - 0.16, 0.5) },
  round(k, f, [w, d, h]) {
    k.cyl(0.5, 0.034, [0, h - 0.034, 0], f.top || 'marble', { scale: [w, 1, d], seg: 56 })
    for (const [x, z] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) k.tube([[x * w * 0.24, 0, z * d * 0.24], [-x * w * 0.05, h - 0.03, -z * d * 0.05]], 0.02, 'darkmetal', { straight: true })
    if (f.set) for (const a of f.set) { const x = Math.sin(a) * w * 0.36, z = Math.cos(a) * d * 0.36; k.cyl(0.115, 0.012, [x, h, z], 'ceramic', { top: 0.125 }); k.cyl(0.075, 0.008, [x, h + 0.012, z], 'sage'); k.cyl(0.028, 0.09, [x * 0.62 + 0.09, h, z * 0.62], 'glass', { top: 0.034 }) }
    if (f.vase) { k.cyl(0.05, 0.17, [0, h, 0], 'smoke', { top: 0.035 }); k.leaves([0, h + 0.3, 0], 0.16, 0.12, 130, 0.034) }
    k.slot(f.place, [f.vase ? w * 0.2 : 0, h, 0], w * (f.vase ? 0.42 : 0.66), d * 0.6, 0.5)
  },
  chair(k, f) {
    const c = f.color || 'sage'; k.box(0.44, 0.07, 0.42, [0, 0.42, 0], c, { r: 0.03 }); k.box(0.42, 0.42, 0.05, [0, 0.5, -0.2], c, { r: 0.024, rx: -0.12 })
    for (const x of [-1, 1]) { k.tube([[x * 0.21, 0, 0.2], [x * 0.17, 0.43, 0.15]], 0.013, 'darkmetal', { straight: true }); k.tube([[x * 0.21, 0, -0.23], [x * 0.17, 0.43, -0.16], [x * 0.17, 0.62, -0.2]], 0.013, 'darkmetal', { straight: true }) }
  },
  sofa(k, f, [w, d, h]) {
    const c = f.color || 'sofa', c2 = f.color2 || 'sofa2', n = w > 1.8 ? 3 : 2
    k.box(w, 0.24, d, [0, 0.1, 0], c2, { r: 0.05 }); k.box(w, h - 0.18, 0.24, [0, 0.14, -d / 2 + 0.12], c, { r: 0.09 }); for (const x of [-1, 1]) k.box(0.2, 0.48, d, [x * (w / 2 - 0.1), 0.12, 0], c, { r: 0.08 })
    const s = (w - 0.42) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + 0.21 + s * (i + 0.5); k.box(s - 0.012, 0.18, d - 0.26, [x, 0.32, 0.12], c, { r: 0.055 }); k.box(s - 0.03, 0.36, 0.16, [x, 0.46, -d / 2 + 0.29], c, { r: 0.07, rx: -0.16 }) }
    const p = (x, m, a) => k.box(0.4, 0.36, 0.13, [x, 0.5, -d / 2 + 0.44], m, { r: 0.06, rx: -0.3, ry: a }); p(-w / 2 + 0.42, f.pillow || 'wool', 0.3); p(w / 2 - 0.44, 'linen', -0.35)
    if (f.throw !== false) { k.box(0.5, 0.02, d * 0.72, [w * 0.2, 0.5, 0.14], 'wool', { r: 0.009 }); k.box(0.5, 0.2, 0.02, [w * 0.2, 0.31, d / 2 + 0.002], 'wool', { r: 0.009 }) }
    if (f.throw !== false) {
      for (const y of [0.345, 0.365]) k.box(0.49, 0.008, 0.002, [w * 0.2, y, d / 2 + 0.012], 'linen', { r: 0 })
      for (let i = 0; i < 20; i++) k.box(0.009, 0.038, 0.003, [w * 0.2 - 0.228 + i * 0.024, 0.279, d / 2 + 0.006], 'wool', { r: 0 })
    }
    legs(k, w, d, 0.1, 'walnut', 0.02, 0.1); k.slot(f.place, [-w * 0.05, 0.5, 0.14], w * 0.3, d * 0.4, 0.5)
  },
  armchair(k, f, s) { BUILD.sofa(k, { throw: false, ...f }, s) },
  coffee(k, f, [w, d, h]) { k.box(w, 0.03, d, [0, h - 0.03, 0], f.wood || 'walnut', { r: 0.014 }); k.box(w - 0.12, 0.018, d - 0.1, [0, 0.12, 0], f.wood || 'walnut'); legs(k, w, d, h - 0.02, 'darkmetal', 0.012, 0.05); k.box(0.22, 0.02, 0.29, [-w * 0.24, h, 0.02], 'royal', { ry: 0.2 }); k.box(0.2, 0.018, 0.27, [-w * 0.24, h + 0.02, 0.02], 'paperw', { ry: 0.05 }); k.cyl(0.036, 0.085, [w * 0.05, h, d * 0.2], 'ceramic', { top: 0.042 }); k.slot(f.place, [w * 0.22, h, 0], w * 0.42, d * 0.7, 0.4) },
  bed(k, f, [w, d]) {
    k.box(w, 0.22, d, [0, 0.1, 0], f.wood || 'oak', { r: 0.02 }); k.box(w + 0.04, 0.95, 0.07, [0, 0, -d / 2 + 0.035], f.head || f.wood || 'oak', { r: 0.03 }); k.box(w - 0.08, 0.2, d - 0.14, [0, 0.3, 0.02], 'linen', { r: 0.07 })
    k.box(w + 0.02, 0.13, d * 0.64, [0, 0.43, d * 0.165], 'duvet', { r: 0.06 }); k.box(w + 0.04, 0.07, d * 0.22, [0, 0.5, d * 0.34], f.color || 'sofa', { r: 0.03 }); k.box(w + 0.01, 0.06, 0.24, [0, 0.52, -d * 0.12], 'linen', { r: 0.028 })
    for (const x of [-1, 1]) { k.box(w * 0.42, 0.14, 0.4, [x * w * 0.23, 0.49, -d / 2 + 0.33], 'linen', { r: 0.065, rx: 0.18 }); k.box(w * 0.32, 0.12, 0.28, [x * w * 0.22, 0.58, -d / 2 + 0.44], f.color || 'sofa', { r: 0.055, rx: 0.5 }) }
    for (const z of [0.28, 0.3, 0.41]) k.box(w - 0.045, 0.002, 0.012, [0, 0.57, d * z], 'linen', { r: 0 })
    for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) k.box(0.008, 0.002, d * 0.245, [w * x, 0.56, d * 0.105], 'linen', { r: 0 })
    legs(k, w, d, 0.1, 'darkmetal', 0.02, 0.08); k.slot(f.place, [0, 0.57, d * 0.24], w * 0.6, d * 0.3, 0.5)
  },
  nightstand(k, f, [w, d, h]) {
    k.box(w, h - 0.14, d, [0, 0.12, 0], f.wood || 'oak', { r: 0.014 }); legs(k, w, d, 0.12, 'darkmetal', 0.012, 0.05); k.box(w - 0.04, 0.13, 0.014, [0, h - 0.2, d / 2], 'white'); k.cyl(0.01, 0.02, [0, h - 0.135, d / 2 + 0.015], 'brass', { axis: 'z' })
    if (f.lamp !== false) { k.cyl(0.06, 0.012, [-w * 0.22, h - 0.02, -0.06], 'brass'); k.cyl(0.008, 0.2, [-w * 0.22, h - 0.02, -0.06], 'brass'); k.cyl(0.1, 0.15, [-w * 0.22, h + 0.16, -0.06], 'shade', { top: 0.07 }); k.glow([-w * 0.22, h + 0.24, -0.06], 0.9) }
    k.slot(f.place, [w * 0.16, h - 0.02, 0.03], w * 0.5, d * 0.7, 0.4)
  },
  tvunit(k, f, [w, d, h]) {
    k.box(w, h - 0.08, d, [0, 0.07, 0], f.wood || 'oak', { r: 0.012 }); const n = 3; for (let i = 0; i < n; i++) k.box(w / n - 0.02, h - 0.13, 0.014, [-w / 2 + (i + 0.5) * w / n, 0.095, d / 2], 'white', { r: 0.005 }); legs(k, w, d, 0.07, 'darkmetal', 0.014, 0.08)
    if (f.tv !== false) { k.box(0.5, 0.014, 0.2, [0, h - 0.01, -0.04], 'ink'); k.box(0.06, 0.1, 0.03, [0, h, -0.08], 'darkmetal'); k.box(w * 0.76, w * 0.43, 0.03, [0, h + 0.06, -0.08], 'ink', { r: 0.008 }); k.box(w * 0.745, w * 0.415, 0.004, [0, h + 0.068, -0.064], 'screenon', { r: 0 }) }
    k.slot(f.place, [w * 0.3, h - 0.01, 0.1], w * 0.36, d * 0.42, 0.3)
  },
  rug(k, f, [w, d]) { k.box(w, 0.012, d, [0, 0, 0], f.pattern || 'rug', { r: 0.004 }) },
  plant(k, f, [w, , h]) { k.cyl(0.13, 0.3, [0, 0, 0], f.pot || 'pot', { top: 0.17 }); k.cyl(0.155, 0.012, [0, 0.29, 0], 'soil'); k.tube([[0, 0.3, 0], [0.03, h * 0.5, 0], [-0.02, h * 0.75, 0.02]], 0.017, 'trunk'); k.leaves([0, h * 0.72, 0], w * 0.62, h * 0.3, 380, 0.07) },
  floorlamp(k, f, [, , h]) {
    k.cyl(0.15, 0.02, [0, 0, 0], 'darkmetal')
    k.cyl(0.011, h - 0.25, [0, 0.02, 0], 'brass')
    k.cyl(0.19, 0.27, [0, h - 0.27, 0], 'shade', { top: 0.14 })
    k.ring(0.188, 0.007, [0, h - 0.263, 0], 'brass')
    k.ring(0.14, 0.006, [0, h - 0.006, 0], 'brass')
    k.glow([0, h - 0.13, 0], 1.7)
  },
  pendant(k, f, [w, , h]) { const y = f.y || 1.75; k.cyl(0.004, 2.5 - y - h, [0, y + h * 0.5, 0], 'ink'); k.cyl(w / 2, h * 0.5, [0, y, 0], f.color || 'orange2', { top: 0.05 }); k.ball(0.07, [0, y + 0.01, 0], 'lamp'); k.glow([0, y, 0], 1.3) },
  ringlamp(k, f, [w]) { const y = f.y || 2.05; k.ring(w / 2, 0.026, [0, y + 0.03, 0], 'darkmetal'); k.ring(w / 2, 0.02, [0, y, 0], 'lamp'); k.cyl(0.07, 0.03, [0, 2.5, 0], 'darkmetal'); for (let i = 0; i < 3; i++) k.tube([[w / 2 * Math.cos(i * 2.1), y + 0.03, w / 2 * Math.sin(i * 2.1)], [0, 2.52, 0]], 0.006, 'darkmetal', { straight: true }); k.glow([0, y, 0], 1.5) },
  curtain(k, f, [w, , h]) { k.curtain(w, h, [0, f.y ?? 0.03, 0], f.color || 'beige', Math.max(3, Math.round(w / 0.13)), f.amp ?? 0.04) },
  radiator(k, f, [w, , h]) { const y = 0.12, n = Math.round(w / 0.085); for (const x of span(-w / 2 + 0.03, w / 2 - 0.03, n)) k.box(0.05, h - 0.06, 0.08, [x, y, 0], 'white', { r: 0.02 }); for (const q of [0.05, h - 0.13]) k.box(w, 0.03, 0.04, [0, y + q, 0], 'white') },
  counter(k, f, [w, d, h]) {
    const m = f.wood || 'cherry', n = Math.max(2, Math.round(w / 0.5)), s = w / n
    k.box(w, 0.1, d - 0.08, [0, 0, -0.03], 'ink', { r: 0 }); k.box(w, h - 0.14, d - 0.02, [0, 0.1, -0.01], m, { r: 0.003 }); k.box(w + 0.02, 0.04, d + 0.03, [0, h - 0.04, 0.012], f.top || 'cream', { r: 0.012 })
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * s, dr = i === (f.drawers ?? 1), rows = dr ? 3 : 1, rh = (h - 0.16) / rows
      for (let q = 0; q < rows; q++) { k.box(s - 0.012, rh - 0.012, 0.018, [x, 0.115 + q * rh, d / 2 - 0.018], m, { r: 0.006 }); if (f.panel !== false) k.box(s - 0.12, rh - (dr ? 0.07 : 0.14), 0.008, [x, 0.115 + q * rh + (dr ? 0.03 : 0.06), d / 2 - 0.006], f.wood2 || 'cherry2', { r: 0.003 }); k.tube(dr ? [[x - 0.05, 0.115 + (q + 0.5) * rh, d / 2 + 0.018], [x + 0.05, 0.115 + (q + 0.5) * rh, d / 2 + 0.018]] : [[x + s * 0.36, h - 0.3, d / 2 + 0.014], [x + s * 0.36, h - 0.2, d / 2 + 0.014]], 0.007, f.handle || 'ceramic', { straight: true }) } }
    if (f.hob != null) { const x = f.hob * w; k.box(0.58, 0.008, 0.5, [x, h, 0], 'black', { r: 0.003 }); for (const [a, b, r] of [[-0.14, -0.11, 0.08], [0.14, -0.11, 0.1], [-0.14, 0.12, 0.1], [0.14, 0.12, 0.07]]) k.ring(r, 0.003, [x + a, h + 0.009, b], 'grey') }
    if (f.sink != null) { const x = f.sink * w; k.box(0.66, 0.008, 0.46, [x, h, 0.02], 'steel', { r: 0.003 }); for (const a of [-0.15, 0.15]) k.box(0.27, 0.004, 0.36, [x + a, h + 0.007, 0.03], 'darkmetal', { r: 0 }); k.tube([[x, h, -0.18], [x, h + 0.28, -0.18], [x, h + 0.34, -0.11], [x, h + 0.26, -0.02]], 0.012, 'chrome') }
    if (f.clutter !== false) {
      const x = (f.clutterAt ?? -0.42) * w
      for (let i = 0; i < 3; i++) {
        const offset = (i - 1) * 0.024
        k.tube([[x, h + 0.16, -0.14], [x + offset * 2.3, h + 0.31 + i * 0.016, -0.14 + offset]], 0.004, 'oak', { straight: true })
        k.cyl(0.019, 0.007, [x + offset * 2.3, h + 0.31 + i * 0.016, -0.14 + offset], 'oak', { axis: 'z' })
      }
      for (const offset of [0.19, 0.28]) k.box(0.063, 0.003, 0.012, [x + offset, h + 0.13, -0.17], 'darkmetal', { r: 0 })
      k.cyl(0.065, 0.2, [x, h, -0.14], 'darkmetal', { top: 0.05 }); k.box(0.22, 0.13, 0.12, [x + 0.24, h, -0.17], 'oak', { r: 0.02 }) }
    k.slot(f.place, [(f.free ?? 0.3) * w, h, 0], Math.min(0.7, w * 0.3), d - 0.16, 0.4)
  },
  upper(k, f, [w, d, h]) {
    const m = f.wood || 'cherry', y = f.y || 1.42, n = Math.max(2, Math.round(w / 0.45)), s = w / n; k.box(w, h, d - 0.02, [0, y, -0.01], m, { r: 0.004 }); k.box(w + 0.03, 0.04, d + 0.02, [0, y + h, 0], f.wood2 || 'cherry2'); k.box(w - 0.05, 0.012, 0.03, [0, y - 0.012, -d / 2 + 0.06], 'strip', { r: 0 })
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * s; k.box(s - 0.012, h - 0.02, 0.018, [x, y + 0.01, d / 2 - 0.018], m, { r: 0.006 }); if (f.glass === i) k.box(s - 0.12, h - 0.16, 0.008, [x, y + 0.08, d / 2 - 0.006], 'black', { r: 0.003 }); else if (f.panel !== false) k.box(s - 0.12, h - 0.16, 0.008, [x, y + 0.08, d / 2 - 0.006], f.wood2 || 'cherry2', { r: 0.003 }); k.cyl(0.01, 0.02, [x + s * 0.36, y + 0.08, d / 2 + 0.008], f.handle || 'ceramic', { axis: 'z' }) }
  },
  fridge(k, f, [w, d, h]) { k.box(w, h, d, [0, 0, 0], 'steel', { r: 0.02 }); k.box(w - 0.006, 0.006, 0.006, [0, h * 0.36, d / 2], 'ink', { r: 0 }); for (const [a, b] of [[h * 0.41, 0.6], [h * 0.12, 0.34]]) k.tube([[w / 2 - 0.07, a, d / 2 + 0.03], [w / 2 - 0.07, a + b, d / 2 + 0.03]], 0.011, 'chrome', { straight: true }); k.box(0.14, 0.18, 0.003, [-0.12, h * 0.68, d / 2 + 0.001], 'paperw', { r: 0 }); k.box(0.03, 0.03, 0.01, [-0.12, h * 0.77, d / 2 + 0.002], 'orange') },
  oven(k, f, [w, d, h]) { const m = f.wood || 'cherry'; k.box(w, h, d, [0, 0, 0], m); k.box(w + 0.03, 0.07, d + 0.03, [0, h, 0], f.wood2 || 'cherry2'); for (const [y, q] of [[0.72, 0.52], [1.3, 0.4]]) { k.box(w - 0.05, q, 0.03, [0, y, d / 2], 'white'); k.box(w - 0.13, q - 0.16, 0.01, [0, y + 0.05, d / 2 + 0.014], 'black'); k.tube([[-w * 0.3, y + q - 0.06, d / 2 + 0.04], [w * 0.3, y + q - 0.06, d / 2 + 0.04]], 0.009, 'chrome', { straight: true }) } for (const [y, q] of [[0.12, 0.54], [1.82, 0.42]]) k.box(w - 0.1, q, 0.012, [0, y, d / 2], f.wood2 || 'cherry2') },
  bench(k, f, [w, d, h]) { k.box(w, 0.06, d, [0, h - 0.06, 0], f.wood || 'oak', { r: 0.02 }); for (const x of [-1, 1]) k.box(0.03, h - 0.06, d - 0.06, [x * (w / 2 - 0.1), 0, 0], 'darkmetal'); if (f.low !== false) k.box(w - 0.24, 0.02, d - 0.08, [0, 0.12, 0], 'darkmetal'); k.slot(f.place, [0, h, 0], w - 0.12, d - 0.04, 0.6) },
  hooks(k, f, [w]) {
    const y = f.y || 1.0; k.box(w, 0.09, 0.024, [0, y, 0], f.wood || 'door'); const xs = span(-w / 2 + 0.1, w / 2 - 0.1, 4); for (const x of xs) k.cyl(0.014, 0.05, [x, y + 0.045, 0.03], 'brass', { axis: 'z' })
    if (f.coat !== false) { k.box(0.36, 0.66, 0.13, [xs[0] + 0.05, y - 0.62, 0.09], f.coat || 'navy', { r: 0.06 }); k.box(0.1, 0.5, 0.1, [xs[0] - 0.11, y - 0.56, 0.12], f.coat || 'navy', { r: 0.045, rz: -0.1 }); k.box(0.12, 0.34, 0.06, [xs[1] + 0.12, y - 0.3, 0.06], 'wool', { r: 0.028 }) }
    k.slot(f.place, [w * 0.3, y - 0.34, 0.1], w * 0.3, 0.16, 0.3, { hang: true })
  },
  keyrail(k, f, [w]) { const y = f.y || 0.98; k.box(w, 0.2, 0.03, [0, y - 0.02, 0], f.wood || 'oak'); k.box(w, 0.02, 0.1, [0, y - 0.03, 0.05], f.wood || 'oak'); for (const x of span(-w / 2 + 0.07, w / 2 - 0.07, 4)) k.cyl(0.008, 0.035, [x, y + 0.13, 0.03], 'brass', { axis: 'z' }); k.slot(f.place, [0, y - 0.01, 0.055], w - 0.06, 0.08, 0.15) },
  shoes(k, f, [w, d, h]) {
    for (const x of [-1, 1]) k.box(0.02, h, d, [x * (w / 2 - 0.01), 0, 0], f.wood || 'oak'); for (const y of [0.1, 0.32]) k.box(w - 0.04, 0.016, d - 0.02, [0, y, 0], f.wood || 'oak'); k.box(w, 0.024, d, [0, h - 0.024, 0], f.wood || 'oak')
    const shoe = (x, y, m) => { for (const q of [-0.05, 0.05]) { k.box(0.085, 0.022, 0.25, [x + q, y, 0.01], 'white', { r: 0.01 }); k.box(0.08, 0.05, 0.24, [x + q, y + 0.018, 0.01], m, { r: 0.024 }); k.box(0.076, 0.07, 0.11, [x + q, y + 0.03, -0.055], m, { r: 0.03 }) } }
    shoe(-w * 0.28, 0.116, 'royal'); shoe(w * 0.05, 0.116, 'ink'); shoe(w * 0.3, 0.336, 'red'); k.slot(f.place, [0, h, 0], w - 0.1, d - 0.06, 0.4)
  },
  mirror(k, f, [w, , h]) { const y = f.y || 0.25; k.box(w, h, 0.02, [0, y, 0], f.frame || 'oak'); k.box(w - 0.06, h - 0.06, 0.004, [0, y + 0.03, 0.011], 'chrome', { r: 0 }); if (f.lamp) { k.box(w - 0.06, 0.03, 0.04, [0, y + h + 0.02, 0.02], 'lamp'); k.glow([0, y + h + 0.03, 0.06], 0.9) } },
  bath(k, f, [w, d, h]) {
    k.box(w, h * 0.3, d, [0, 0, 0], 'ceramic', { r: 0.03 }); for (const z of [-1, 1]) k.box(w, h - 0.02, 0.08, [0, 0.02, z * (d / 2 - 0.04)], 'ceramic', { r: 0.034 }); for (const x of [-1, 1]) k.box(0.1, h - 0.02, d, [x * (w / 2 - 0.05), 0.02, 0], 'ceramic', { r: 0.034 })
    k.box(w - 0.18, 0.01, d - 0.14, [0, h * 0.62, 0], 'water', { r: 0 }); k.tube([[w / 2 - 0.05, h, 0], [w / 2 - 0.05, h + 0.14, 0], [w / 2 - 0.18, h + 0.14, 0]], 0.012, 'chrome');
    for (const [i, m] of ['peach', 'teal', 'lilac'].entries()) {
      const x = -w / 2 + 0.12 + i * 0.07, z = -d / 2 + 0.045, height = 0.12 + i * 0.02
      k.cyl(0.024, height, [x, h, z], m)
      k.cyl(0.025, 0.04, [x, h + 0.04, z], 'ceramic')
      k.cyl(0.015, 0.02, [x, h + height, z], 'chrome')
    }
  },
  shower(k, f, [w, d, h]) { k.box(w, 0.08, d, [0, 0, 0], 'ceramic', { r: 0.02 }); k.box(w - 0.02, h - 0.08, 0.008, [0, 0.08, d / 2 - 0.02], 'glass', { r: 0 }); k.box(0.008, h - 0.08, d - 0.02, [w / 2 - 0.02, 0.08, 0], 'glass', { r: 0 }); for (const [x, z] of [[w / 2 - 0.02, d / 2 - 0.02], [-w / 2 + 0.01, d / 2 - 0.02], [w / 2 - 0.02, -d / 2 + 0.01]]) k.cyl(0.012, h - 0.08, [x, 0.08, z], 'chrome'); k.tube([[-w / 2 + 0.05, 0.9, -d / 2 + 0.05], [-w / 2 + 0.05, h - 0.05, -d / 2 + 0.05], [-w / 2 + 0.25, h, -d / 2 + 0.2]], 0.01, 'chrome'); k.cyl(0.1, 0.015, [-w / 2 + 0.27, h - 0.03, -d / 2 + 0.22], 'chrome') },
  basin(k, f, [w, d, h]) {
    k.box(w, h - 0.1, d, [0, 0.03, 0], f.wood || 'white', { r: 0.012 }); k.box(w + 0.02, 0.05, d + 0.02, [0, h - 0.06, 0], 'ceramic', { r: 0.02 }); for (const x of [-0.25, 0.25]) k.box(w / 2 - 0.02, h - 0.2, 0.014, [x * w, 0.06, d / 2], f.wood || 'white'); k.cyl(0.16, 0.05, [0, h - 0.02, 0.02], 'ceramic', { top: 0.2 }); k.cyl(0.165, 0.004, [0, h + 0.029, 0.02], 'water')
    for (const side of [-1, 1]) k.box(w * 0.16, 0.014, 0.018, [side * 0.17 * w, h - 0.16, d / 2 + 0.011], 'chrome')
    k.cyl(0.018, 0.003, [0, h + 0.033, 0.02], 'chrome')
    k.tube([[0, h, -d / 2 + 0.07], [0, h + 0.15, -d / 2 + 0.07], [0, h + 0.14, -0.02]], 0.011, 'chrome'); k.slot(f.place, [-w * 0.36, h, -d * 0.16], w * 0.24, d * 0.5, 0.3)
  },
  toilet(k, f, [w, d]) { k.box(w, 0.4, 0.18, [0, 0.38, -d / 2 + 0.09], 'ceramic', { r: 0.03 }); k.cyl(0.02, 0.012, [0, 0.78, -d / 2 + 0.09], 'chrome'); k.cyl(0.12, 0.36, [0, 0, 0.02], 'ceramic', { top: 0.17 }); k.cyl(0.19, 0.05, [0, 0.36, 0.1], 'ceramic', { scale: [1, 1, 1.25] }); k.cyl(0.13, 0.006, [0, 0.41, 0.11], 'water', { scale: [1, 1, 1.25] }) },
  washer(k, f, [w, d, h]) { k.box(w, h, d, [0, 0, 0], 'white', { r: 0.016 }); k.ring(0.17, 0.022, [0, h * 0.46, d / 2 + 0.005], 'chrome', { up: true }); k.cyl(0.155, 0.02, [0, h * 0.46, d / 2 + 0.004], 'smoke', { axis: 'z' }); k.box(w - 0.04, 0.09, 0.008, [0, h - 0.12, d / 2], 'cream'); k.cyl(0.024, 0.02, [w * 0.05, h - 0.075, d / 2 + 0.012], 'chrome', { axis: 'z' }); k.box(0.09, 0.03, 0.004, [w * 0.3, h - 0.09, d / 2 + 0.005], 'screenon', { r: 0 }); k.box(0.3, 0.05, 0.22, [-0.08, h, 0], 'duvet', { r: 0.024 }); k.box(0.28, 0.05, 0.21, [-0.08, h + 0.05, 0], 'peach', { r: 0.024 }); k.slot(f.place, [w * 0.3, h, 0], w * 0.3, d * 0.6, 0.4) },
  mat(k, f, [w, d]) { k.box(w, 0.015, d, [0, 0, 0], f.color || 'curtain', { r: 0.006 }) },
  boxes(k, f, [w, d]) { k.box(w * 0.52, 0.3, d, [-w * 0.23, 0, 0], 'card', { r: 0.008 }); k.box(0.05, 0.302, d + 0.002, [-w * 0.23, 0, 0], 'paperw', { r: 0 }); k.box(w * 0.42, 0.24, d * 0.86, [w * 0.27, 0, 0], 'card', { r: 0.008, ry: 0.08 }); k.box(w * 0.4, 0.22, d * 0.8, [-w * 0.2, 0.3, 0], 'card', { r: 0.008, ry: -0.12 }); label(k, -w * 0.3, 0.13, d / 2 + 0.002, 0.12); k.slot(f.place, [w * 0.27, 0.24, 0], w * 0.36, d * 0.7, 0.4) },
  treadmill(k, f, [w, d, h]) { k.box(w, 0.14, d, [0, 0.02, 0], 'ink', { r: 0.03 }); k.box(w - 0.24, 0.008, d - 0.26, [0, 0.158, 0.04], 'black', { r: 0.003 }); for (const x of [-1, 1]) { k.box(0.09, 0.016, d - 0.2, [x * (w / 2 - 0.06), 0.158, 0.04], 'grey'); k.tube([[x * (w / 2 - 0.05), 0.1, -d / 2 + 0.16], [x * (w / 2 - 0.05), h - 0.12, -d / 2 + 0.03]], 0.026, 'darkmetal', { straight: true }); k.tube([[x * (w / 2 - 0.05), h - 0.2, -d / 2 + 0.06], [x * (w / 2 - 0.05), h - 0.2, -d / 2 + 0.44]], 0.018, 'ink', { straight: true }) } k.box(w - 0.02, 0.2, 0.05, [0, h - 0.2, -d / 2 + 0.06], 'ink', { rx: -0.6, r: 0.02 }); k.box(0.28, 0.1, 0.004, [0, h - 0.12, -d / 2 + 0.075], 'screenon', { rx: -0.6, r: 0 }); k.box(0.1, 0.03, 0.06, [0, h - 0.24, -d / 2 + 0.12], 'orange') },
  dock(k, f, [w, d]) { k.box(w, 0.012, d, [0, 0, 0], 'ink', { r: 0.004 }); k.box(0.2, 0.05, 0.12, [-w * 0.32, 0.012, -d * 0.24], 'white', { r: 0.014 }); for (let i = 0; i < 4; i++) k.ball(0.005, [-w * 0.32 - 0.06 + i * 0.04, 0.05, -d * 0.24 + 0.06], 'led'); k.tube([[-w * 0.32, 0.03, -d * 0.24 - 0.06], [-w * 0.2, 0.012, -d * 0.55], [w * 0.1, 0.012, -d * 0.6]], 0.005, 'ink'); k.slot(f.place, [w * 0.12, 0.012, 0.02], w * 0.66, d * 0.8, 0.4) },
  string(k, f, [w]) { const y = f.y || 2.2, n = Math.round(w * 9), p = []; for (let i = 0; i <= n; i++) { const t = i / n, q = y - 0.16 * Math.abs(Math.sin(t * Math.PI * 3)); p.push([(t - 0.5) * w, q + 0.02, 0]); k.ball(0.018, [(t - 0.5) * w, q, 0], 'lamp') } k.tube(p, 0.003, 'ink', { straight: true }) },
  picture(k, f, [w, , h]) { const y = f.y || 0.5; k.box(w, h, 0.025, [0, y, 0], f.frame || 'walnut'); k.box(w - 0.06, h - 0.06, 0.004, [0, y + 0.03, 0.013], 'paperw', { r: 0 }); const [a, b] = f.art || ['orange', 'royal']; k.cyl(w * 0.2, 0.004, [w * 0.08, y + h * 0.6, 0.017], a, { axis: 'z' }); k.box(w * 0.6, h * 0.2, 0.004, [0, y + h * 0.16, 0.016], b, { r: 0 }) },
  books(k, f, [w, d]) { let x = -w / 2; const cols = ['royal', 'peach', 'paperw', 'teal', 'red', 'navy', 'yellow', 'sage', 'ink']; for (let i = 0; x < w / 2 - 0.05; i++) { const t = 0.022 + 0.02 * ((i * 5) % 4) / 4, h = 0.18 + 0.07 * ((i * 3) % 5) / 5; k.box(t, h, d * 0.75, [x + t / 2, f.y || 0, 0], cols[i % 9], { r: 0.003 }); x += t + 0.002 } },
  stools(k, f, [w, , h]) { k.cyl(w / 2, 0.04, [0, h - 0.04, 0], f.wood || 'oak'); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.tube([[w * 0.5 * Math.sin(a), 0, w * 0.5 * Math.cos(a)], [w * 0.28 * Math.sin(a), h - 0.03, w * 0.28 * Math.cos(a)]], 0.012, 'darkmetal', { straight: true }) } }
}
export const sizeOf = f => f.size || DEFAULTS[f.type] || [0.5, 0.5, 0.5]
