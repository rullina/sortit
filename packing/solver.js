// Packing solver. Units: cm and kg. x = left to right, y = front to back, z = up.
// The bag is a 1 cm height map: every thing is lowered straight down onto what already lies there,
// so the loading order it returns can always be carried out by hand.
// Soft things keep their volume, not their shape: they drape over bumps and flow into hollows.
// Runs in the page, in a Web Worker and in Node.
(function (root) {
  const EPS = 0.05
  const DIP = 3.4 // cm a folded garment can sag into a hollow beyond its own thickness

  function rng(seed) {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  // Measurements use integer mm, x across, y back, z up. Only the footprint under
  // the centred top opening is reachable by straight insertion. Never round it up.
  const measured = p => p && ('innerMm' in p || 'clearOpeningMm' in p)
  const mm = (a, n) => Array.isArray(a) && a.length === n && [...a].every(v => Number.isSafeInteger(v) && v > 0 && v <= 1000)
  function aperture(p) {
    if (!mm(p?.innerMm, 3) || !mm(p.clearOpeningMm, 2)) return null
    const [w, d, h] = p.innerMm, [x, y] = p.clearOpeningMm
    return [Math.min(w, x), Math.min(d, y), h]
  }
  function orientations(t) {
    const [x, y, z] = t.envelopeMm
    return t.rotation === 'xy' ? [[x, y, z], [y, x, z]] : [[x, y, z]]
  }

  // ---- bag: floor and ceiling height of every column
  function makeBag(b) {
    const span = aperture(b)
    if (span) {
      const W = Math.ceil(span[0] / 10), D = Math.ceil(span[1] / 10), H = span[2] / 10, n = W * D
      return { W, D, H, n, floor: new Float32Array(n), ceil: new Float32Array(n).fill(H), volume: W * D * H, spec: b, span }
    }
    const W = b.w, D = b.d, H = b.h, n = W * D
    const floor = new Float32Array(n), ceil = new Float32Array(n)
    const round = (p, size, r) => { // how far the rounded edge eats into the height at position p
      const e = Math.min(p, size - p)
      return e >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - e) * (r - e)))
    }
    let volume = 0
    for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5, py = y + 0.5, i = y * W + x
      const ex = Math.min(px, W - px), ey = Math.min(py, D - py), rc = b.corner
      const cut = ex < rc && ey < rc && Math.hypot(rc - ex, rc - ey) > rc
      floor[i] = Math.max(round(px, W, b.rbx), round(py, D, b.rby))
      ceil[i] = H - Math.max(round(px, W, b.rtx), round(py, D, b.rty))
      if (cut) floor[i] = ceil[i] = H
      volume += ceil[i] - floor[i]
    }
    return { W, D, H, n, floor, ceil, volume, spec: b }
  }

  // ---- rigid shapes: boxes and elliptic cylinders, turned by quarter turns
  // turn = [axis that becomes x, axis that becomes y, axis that becomes z, sign x, sign y, sign z]
  const UPRIGHT = [[0, 1, 2, 1, 1, 1], [1, 0, 2, 1, -1, 1], [0, 1, 2, -1, -1, 1], [1, 0, 2, -1, 1, 1]]
  const FLIP = [[0, 1, 2, 1, -1, -1], [1, 0, 2, 1, 1, -1]]
  const ON_SIDE = [[0, 2, 1, 1, -1, 1], [2, 0, 1, 1, 1, 1], [0, 2, 1, 1, 1, -1], [2, 0, 1, -1, 1, -1]]
  const ON_END = [[1, 2, 0, 1, 1, 1], [2, 1, 0, -1, 1, 1], [1, 2, 0, -1, 1, -1], [2, 1, 0, 1, 1, -1]]
  const TURNS = { up: UPRIGHT, flip: FLIP, side: ON_SIDE, end: ON_END }

  function turnPrim(p, t) {
    const c = [0, 1, 2].map(k => p.c[t[k]] * t[k + 3]), h = [0, 1, 2].map(k => p.h[t[k]])
    return { c, h, axis: p.axis == null ? null : t.indexOf(p.axis) }
  }
  function raster(prims, turn, sampleMesh = false) {
    const ps = prims.map(p => turnPrim(p, turn))
    const lo = [0, 1, 2].map(k => Math.min(...ps.map(p => p.c[k] - p.h[k])))
    const hi = [0, 1, 2].map(k => Math.max(...ps.map(p => p.c[k] + p.h[k])))
    // Only the unedited multi-part catalogue models contain overlapping seam
    // allowances baked into shipped presets. Never subtract them from real sizes.
    const cellsAcross = axis => Math.max(1, Math.ceil(hi[axis] - lo[axis] - (sampleMesh ? 0.15 : 1e-9)))
    const w = cellsAcross(0), d = cellsAcross(1)
    const mx = (hi[0] + lo[0]) / 2, my = (hi[1] + lo[1]) / 2
    const bot = new Float32Array(w * d).fill(1e9), top = new Float32Array(w * d).fill(-1)
    for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) for (const p of ps) {
      const cx = x + 0.5 - w / 2 + mx - p.c[0], cy = y + 0.5 - d / 2 + my - p.c[1]
      const dx = Math.max(0, Math.abs(cx) - 0.45), dy = Math.max(0, Math.abs(cy) - 0.45)
      if (dx >= p.h[0] || dy >= p.h[1]) continue
      let hz = p.h[2]
      if (p.axis === 2) { if ((dx / p.h[0]) ** 2 + (dy / p.h[1]) ** 2 >= 1) continue }
      else if (p.axis === 0) hz *= Math.sqrt(1 - (dy / p.h[1]) ** 2)
      else if (p.axis === 1) hz *= Math.sqrt(1 - (dx / p.h[0]) ** 2)
      const i = y * w + x, z = p.c[2] - lo[2]
      bot[i] = Math.min(bot[i], z - hz); top[i] = Math.max(top[i], z + hz)
    }
    // columns that something can rest on, and columns used at all
    const cells = []
    for (let i = 0; i < w * d; i++) if (top[i] >= 0) cells.push(i)
    let mt = 0
    for (const j of cells) mt += top[j]
    return { w, d, h: hi[2] - lo[2], bot, top, cells, meanTop: mt / cells.length, turn, centre: [mx, my, lo[2]] }
  }

  function prepare(things, bag) {
    const list = things.map((t, index) => {
      const it = { ...t, index }
      if (t.envelopeMm) {
        // Reserve complete cells for every touched column. Keep exact spans for
        // the final edge check, including turns whose rounded extents coincide.
        it.shapes = orientations(t).map((size, i) => {
          const [w, d, h] = size.map(v => v / 10)
          const shape = raster([{ c: [0, 0, h / 2], h: [Math.ceil(w) / 2, Math.ceil(d) / 2, h / 2] }], UPRIGHT[0])
          return { ...shape, size, turn: UPRIGHT[i] }
        })
      } else if (t.soft) {
        it.shapes = []
        t.forms.forEach((f, form) => {
          it.shapes.push({ w: f.w, d: f.d, form, turned: false, max: f.max || 99 })
          if (f.w !== f.d) it.shapes.push({ w: f.d, d: f.w, form, turned: true, max: f.max || 99 })
        })
      } else {
        const seen = new Set()
        const sampleMesh = t.prims.length > 1 && !t.sizeMm && t.scale?.every(v => v === 1)
        it.shapes = (t.lay || ['up']).flatMap(k => TURNS[k]).map(turn => raster(t.prims, turn, sampleMesh)).filter(s => {
          const key = s.w + 'x' + s.d + ':' + Array.from(s.bot, (v, i) => v.toFixed(1) + '/' + s.top[i].toFixed(1)).join()
          return !seen.has(key) && seen.add(key)
        })
      }
      return it
    })
    if (bag) for (const it of list) if (!it.soft) for (const s of it.shapes) { // flat arrays for the hot loop
      s.off = Int32Array.from(s.cells, j => ((j / s.w) | 0) * bag.W + j % s.w)
      s.under = Float32Array.from(s.cells, j => s.bot[j]); s.over = Float32Array.from(s.cells, j => s.top[j])
    }
    return list
  }

  const squeeze = (it, p) => it.volume * (1 - (1 - it.min / it.volume) * p)

  // ---- height of a soft thing over uneven ground, volume preserved
  function drape(bag, h, x0, y0, s, volume, out, high) {
    const { W, ceil } = bag, { w, d } = s
    // columns that take no cloth: already full or, for a pile that may stick out (high), only the cut corners
    const shut = high ? i => ceil[i] - bag.floor[i] < 0.3 : i => ceil[i] - h[i] < 0.3
    let n = 0, lo = 1e9, hi = -1e9, sum = 0, off = 0
    for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
      const i = (y0 + y) * W + x0 + x
      if (shut(i)) { off++; continue }
      n++; sum += h[i]; if (h[i] < lo) lo = h[i]; if (h[i] > hi) hi = h[i]
    }
    if (!n || off > 0.1 * w * d) return null
    const T = volume / n, tmin = T * 0.45, tmax = Math.min(T * 1.7, T + DIP)
    let a = lo + tmin, b = hi + tmax + 2
    const fill = t => {
      let v = 0
      for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
        const i = (y0 + y) * W + x0 + x
        if (shut(i)) continue
        const k = t - h[i]
        v += k < tmin ? tmin : k > tmax ? tmax : k
      }
      return v
    }
    for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (fill(m) < volume) a = m; else b = m }
    const t = b
    if (!out) return { t, tmin, tmax, T }
    let gap = 0, over = 0, bridge = 0, topMax = 0, zLow = 1e9
    for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
      const i = (y0 + y) * W + x0 + x, j = y * w + x
      if (shut(i)) { out.bot[j] = NaN; out.top[j] = NaN; continue }
      const k = t - h[i], thick = k < tmin ? tmin : k > tmax ? tmax : k
      const base = k > tmax ? t - tmax : h[i]
      out.bot[j] = base; out.top[j] = base + thick
      gap += base - h[i]; if (base - h[i] > 0.6) bridge++
      over = Math.max(over, base + thick - ceil[i]); topMax = Math.max(topMax, base + thick); zLow = Math.min(zLow, base)
    }
    return { t, gap, over, bridge: bridge / n, topMax, z: zLow, n }
  }

  // ---- decode an order into a real layout
  const WEIGHTS = { top: 1, gap: 1.6, wall: 5, place: 7, fragile: 9 }

  function decode(bag, items, gene, opt) {
    const { W, D, ceil } = bag, h = Float32Array.from(bag.floor), owner = new Int16Array(bag.n).fill(-1)
    const w = gene.w, placed = [], left = []
    const step = gene.step || 2, spec = bag.spec
    const W1 = W + 1, sat = new Float64Array(W1 * (D + 1)), dead = new Int32Array(W1 * (D + 1))
    const sum4 = (t, x, y, a, b) => t[(y + b) * W1 + x + a] - t[y * W1 + x + a] - t[(y + b) * W1 + x] + t[y * W1 + x]
    for (const idx of gene.order) {
      for (let y = 0; y < D; y++) for (let x = 0, r = 0, q = 0; x < W; x++) { // running sums of the height map
        const i = y * W + x, off = ceil[i] - h[i] < 0.3
        if (off) q++; else r += h[i]
        sat[(y + 1) * W1 + x + 1] = sat[y * W1 + x + 1] + r; dead[(y + 1) * W1 + x + 1] = dead[y * W1 + x + 1] + q
      }
      const it = items[idx], volume = it.soft ? squeeze(it, gene.p) : 0, lock = gene.lock[idx]
      let cand = [], done = null
      // first look at the few best spots; only if none of them holds, look at all of them
      for (let keep = 6; keep <= 240 && !done; keep *= 40) {
      cand = []
      const worst = () => cand.length < keep ? 1e9 : cand[keep - 1].cost
      for (let si = 0; si < it.shapes.length; si++) {
        if (lock != null && lock % it.shapes.length !== si) continue
        const s = it.shapes[si]
        if (s.w > W || s.d > D) continue
        const T = it.soft ? volume / (s.w * s.d) : 0
        if (it.soft && T > s.max) continue
        for (let y0 = 0; ; y0 += step) {
          if (y0 > D - s.d) { if (y0 - step === D - s.d) break; y0 = D - s.d }
          for (let x0 = 0; ; x0 += step) {
            if (x0 > W - s.w) { if (x0 - step === W - s.w) break; x0 = W - s.w }
            let cost
            if (it.soft) {
              const n = s.w * s.d, bad = sum4(dead, x0, y0, s.w, s.d)
              if (bad > 0.1 * n) { if (x0 >= W - s.w) break; continue }
              cost = w.top * (sum4(sat, x0, y0, s.w, s.d) / (n - bad) + T)
              if (cost - w.wall > worst()) { if (x0 >= W - s.w) break; continue }
              let hi = -1, lo = 1e9
              for (let y = 0; y < s.d; y += 2) for (let i = (y0 + y) * W + x0, e = i + s.w; i < e; i += 2) {
                const v = h[i]
                if (ceil[i] - v < 0.3) continue
                if (v > hi) hi = v; if (v < lo) lo = v
              }
              if (hi - lo > T + DIP) { if (x0 >= W - s.w) break; continue }
              cost += 0.25 * (hi - lo)
            } else {
              let z = -1, bad = false
              const c = s.off, sb = s.under, st = s.over, at = y0 * W + x0, m = c.length
              const stop = Math.min(bag.H + 2 - s.h, (worst() + w.wall) / w.top - s.meanTop)
              for (let k = 0; k < m; k += 7) { const v = h[at + c[k]] - sb[k]; if (v > z) z = v }
              if (z <= stop) for (let k = 0; k < m; k++) { const v = h[at + c[k]] - sb[k]; if (v > z) z = v }
              if (z > stop) { if (x0 >= W - s.w) break; continue }
              let gap = 0, topSum = 0
              for (let k = 0; k < m; k++) {
                const i = at + c[k], t = z + st[k]
                if (t > ceil[i] + EPS) { bad = true; break }
                gap += z + sb[k] - h[i]; topSum += t
              }
              if (bad) { if (x0 >= W - s.w) break; continue }
              cost = w.top * topSum / m + w.gap * gap / m
              if (it.kg > 0.25) {
                const yc = (y0 + s.d / 2) / D, xc = (x0 + s.w / 2) / W, zc = (z + s.h / 2) / bag.H
                cost += w.place * Math.min(1.5, it.kg) * (spec.heavy === 'back' ? 1 - yc : spec.heavy === 'wheels' ? xc : Math.abs(xc - 0.5) + zc)
              }
              if (it.fragile) {
                const wall = Math.min(x0, W - x0 - s.w, y0 + (spec.heavy === 'back' ? 3 : 0), D - y0 - s.d + (spec.heavy === 'back' ? 3 : 0))
                if (wall < 2) cost += w.fragile * 0.5
                if (z < 1.5) cost += w.fragile
              }
            }
            // hug walls and taller neighbours
            let touch = 0, m = 0
            const zref = h[(y0 + (s.d >> 1)) * W + x0 + (s.w >> 1)] + 1
            for (let x = 0; x < s.w; x += 2) {
              m += 2
              if (y0 === 0 || h[(y0 - 1) * W + x0 + x] > zref) touch++
              if (y0 + s.d === D || h[(y0 + s.d) * W + x0 + x] > zref) touch++
            }
            for (let y = 0; y < s.d; y += 2) {
              m += 2
              if (x0 === 0 || h[(y0 + y) * W + x0 - 1] > zref) touch++
              if (x0 + s.w === W || h[(y0 + y) * W + x0 + s.w] > zref) touch++
            }
            cost -= w.wall * touch / m
            if (cost < worst()) {
              const e = { cost, si, x0, y0 }
              let k = cand.length; while (k && cand[k - 1].cost > cost) k--
              cand.splice(k, 0, e); if (cand.length > keep) cand.pop()
            }
            if (x0 >= W - s.w) break
          }
          if (y0 >= D - s.d) break
        }
      }
      for (const c of cand) { const r = settle(bag, h, owner, items, it, c, gene.p, true); if (r) { done = r; break } }
      if (!cand.length) break
      }
      if (done) { commit(bag, h, owner, done, idx); placed.push(done) } else left.push(idx)
    }
    return { placed, left, h, owner }
  }

  // exact resting place of one candidate; strict = refuse overflow and unstable footing
  function settle(bag, h, owner, items, it, c, p, strict) {
    const { W, ceil } = bag, s = it.shapes[c.si], n = s.w * s.d
    if (!Number.isInteger(c.x0) || !Number.isInteger(c.y0) || c.x0 < 0 || c.y0 < 0 ||
        c.x0 + s.w > W || c.y0 + s.d > bag.D) return null
    if (bag.span) {
      const [x, y, z] = s.size
      if (c.x0 * 10 + x > bag.span[0] || c.y0 * 10 + y > bag.span[1] || z > bag.span[2]) return null
      // No inferred support, compression or load bearing for protected cases.
      for (const j of s.cells) if (h[(c.y0 + Math.floor(j / s.w)) * W + c.x0 + j % s.w] > 0) return null
    }
    if (it.soft) {
      const out = { bot: new Float32Array(n), top: new Float32Array(n) }
      let r = drape(bag, h, c.x0, c.y0, s, squeeze(it, p), out)
      if (!r && !strict) r = drape(bag, h, c.x0, c.y0, s, squeeze(it, p), out, true)
      if (!r || (strict && (r.over > EPS || r.bridge > 0.3))) return null
      return { i: it.index, si: c.si, x: c.x0, y: c.y0, z: r.z, w: s.w, d: s.d, bot: out.bot, top: out.top, gap: r.gap, over: Math.max(0, r.over), zTop: r.topMax }
    }
    let z = -1
    for (const j of s.cells) { const i = (c.y0 + ((j / s.w) | 0)) * W + c.x0 + j % s.w; z = Math.max(z, h[i] - s.bot[j]) }
    let over = 0, gap = 0, contact = 0, base = 0, sx = 0, sy = 0
    const bot = new Float32Array(n).fill(NaN), top = new Float32Array(n).fill(NaN), low = Math.min(...s.cells.map(j => s.bot[j])) + 1
    for (const j of s.cells) {
      const x = j % s.w, y = (j / s.w) | 0, i = (c.y0 + y) * W + c.x0 + x
      over = Math.max(over, z + s.top[j] - ceil[i])
      const g = z + s.bot[j] - h[i]; gap += g
      const o = owner[i], give = o >= 0 && items[o].soft ? 1.8 : 0.6 // cloth yields under a hard thing
      if (s.bot[j] < low) base++
      if (g < give) { contact++; sx += x + 0.5; sy += y + 0.5 }
      if (strict && o >= 0 && items[o].fragile && it.kg > 0.3 && g < 0.6) return null // nothing hard and heavy rests on glass
      bot[j] = z + s.bot[j]; top[j] = z + s.top[j]
    }
    if (strict) {
      if (over > EPS || contact < 0.35 * base) return null
      if (Math.abs(sx / contact - s.w / 2) > 0.24 * s.w + 0.3 || Math.abs(sy / contact - s.d / 2) > 0.24 * s.d + 0.3) return null
    }
    return { i: it.index, si: c.si, x: c.x0, y: c.y0, z, w: s.w, d: s.d, bot, top, gap, over: Math.max(0, over), zTop: z + s.h }
  }
  function commit(bag, h, owner, r, idx) {
    for (let y = 0; y < r.d; y++) for (let x = 0; x < r.w; x++) {
      const t = r.top[y * r.w + x]
      if (t === t) { const i = (r.y + y) * bag.W + r.x + x; if (t > h[i]) { h[i] = t; owner[i] = idx } }
    }
  }

  // same order, same folds, same spots, another squeeze: this is what the squeeze slider shows
  function replay(bag, items, plan, p) {
    const h = Float32Array.from(bag.floor), owner = new Int16Array(bag.n).fill(-1), placed = []
    let over = 0
    for (const q of plan) {
      const r = settle(bag, h, owner, items, items[q.i], { si: q.si, x0: q.x, y0: q.y }, p, false)
      if (!r) { over = 99; continue }
      over = Math.max(over, r.over); commit(bag, h, owner, r, q.i); placed.push(r)
    }
    return { placed, over, h, owner }
  }

  // ---- how good a finished layout is; also feeds the numbers on screen
  function measure(bag, items, res, p) {
    const { W, D, H } = bag
    let used = 0, holes = 0, kg = 0, mx = 0, my = 0, mz = 0, top = 0, risky = 0, buried = 0
    for (const r of res.placed) {
      const it = items[r.i]
      holes += r.gap; top = Math.max(top, r.zTop); kg += it.kg
      let v = 0, zc = 0
      for (let j = 0; j < r.bot.length; j++) if (r.bot[j] === r.bot[j]) { v += r.top[j] - r.bot[j]; zc += (r.top[j] + r.bot[j]) / 2 * (r.top[j] - r.bot[j]) }
      used += v; r.vol = v
      mx += it.kg * (r.x + r.w / 2); my += it.kg * (r.y + r.d / 2); mz += it.kg * zc / v
    }
    if (kg) { mx /= kg; my /= kg; mz /= kg }
    const at = new Map(res.placed.map((r, k) => [r.i, k]))
    for (const r of res.placed) {
      const it = items[r.i], k = at.get(r.i)
      if (it.fragile) {
        const pad = cushion(bag, items, res, r)
        r.pad = pad; risky += Math.max(0, 0.75 - pad)
      }
      if (it.soon) { // how much has to be lifted out to reach it
        let above = 0
        for (let m = k + 1; m < res.placed.length; m++) {
          const q = res.placed[m]
          if (q.x < r.x + r.w && r.x < q.x + q.w && q.y < r.y + r.d && r.y < q.y + q.d && q.z > r.z) above++
        }
        r.above = above; buried += above
      }
    }
    const spec = bag.spec
    const balance = spec.heavy === 'back' ? 1.2 * (1 - my / D) + Math.abs(mz / H - 0.45) + 1.5 * Math.abs(mx / W - 0.5)
      : spec.heavy === 'wheels' ? mx / W + Math.abs(my / D - 0.5) : 2 * Math.abs(mx / W - 0.5) + Math.abs(my / D - 0.5) + mz / H
    let missing = 0
    for (const i of res.left) missing += 120 + 40 * items[i].kg + (items[i].must ? 200 : 0)
    const score = missing + (missing ? 8 : 40) * p + 70 * holes / bag.volume + 30 * risky + 5 * buried + 18 * balance + 6 * top / H
    return { score, used, holes, kg, centre: [mx, my, mz], top, risky, buried, balance }
  }

  // share of a fragile thing's surroundings (6 sides) that is soft or empty air instead of shell or hard gear
  function cushion(bag, items, res, r) {
    const { W, D } = bag
    let good = 0, all = 0
    const see = (x, y, z, wgt) => {
      all += wgt
      if (x < 0 || y < 0 || x >= W || y >= D) { if (y >= D && bag.spec.heavy === 'back') good += wgt * 0.7; return }
      const i = y * W + x
      if (z < bag.floor[i] || z > bag.ceil[i]) return
      for (const q of res.placed) {
        if (q === r || x < q.x || y < q.y || x >= q.x + q.w || y >= q.y + q.d) continue
        const j = (y - q.y) * q.w + x - q.x
        if (z >= q.bot[j] - 0.3 && z <= q.top[j] + 0.3) { good += items[q.i].soft ? wgt : items[q.i].fragile ? 0.3 * wgt : 0.4 * wgt; return }
      }
      good += wgt * 0.6
    }
    const zm = (r.z + r.zTop) / 2
    for (const z of [zm - (zm - r.z) * 0.5, zm + (r.zTop - zm) * 0.5]) {
      for (let x = r.x; x < r.x + r.w; x += 2) { see(x, r.y - 1, z, 1); see(x, r.y + r.d, z, 1) }
      for (let y = r.y; y < r.y + r.d; y += 2) { see(r.x - 1, y, z, 1); see(r.x + r.w, y, z, 1) }
    }
    for (let y = 0; y < r.d; y += 2) for (let x = 0; x < r.w; x += 2) {
      const j = y * r.w + x
      if (r.bot[j] === r.bot[j]) { see(r.x + x, r.y + y, r.bot[j] - 0.8, 1); see(r.x + x, r.y + y, r.top[j] + 0.8, 1) }
    }
    return good / all
  }

  // ---- things that never go into the main space: laptop sleeve, pockets, straps, inside shoes
  function assign(bagSpec, things) {
    const main = [], pockets = [], nested = [], issues = []
    const room = (bagSpec.pockets || []).map(p => ({ ...p, rows: [], y: 0, kg: 0 }))
    const hosts = things.filter(t => t.holds && !t.needsCase).map(t => ({ t, free: t.holds }))
    const sorted = [...things].sort((a, b) => (b.pocketSize || [0, 0])[1] - (a.pocketSize || [0, 0])[1])
    for (const t of sorted) {
      const reject = reason => issues.push({ id: t.id, reason })
      if (bagSpec.invalidSize || bagSpec.invalidPockets || t.needsCase) { reject('unknown'); continue }
      if ('envelopeMm' in t || measured(bagSpec) || room.some(p => measured(p) && t.pocket?.includes(p.id))) {
        const target = t.target == null ? bagSpec : room.find(p => p.id === t.target)
        const span = aperture(target)
        if (!span || !mm(t.envelopeMm, 3) || !['fixed', 'xy'].includes(t.rotation)) { reject('unknown'); continue }
        const fits = orientations(t).filter(size => size.every((v, i) => v <= span[i]))
        if (!fits.length) { reject('blocked'); continue }
        if (target === bagSpec) { main.push(t); continue }
        // The pocket viewer supports a single front-facing row. Reserve the
        // whole pocket for one case. Failure to add another is inconclusive.
        if (target.used) { reject('partial'); continue }
        const [w, d, h] = fits[0].map(v => v / 10), flat = bagSpec.id === 'suitcase'
        pockets.push({ id: t.id, pocket: target.id, u: 0, v: 0, w, h: flat ? d : h, t: flat ? h : d, sizeMm: fits[0] })
        target.used = true
        continue
      }
      let put = null
      for (const p of room) {
        if (!(t.pocket || []).includes(p.id) || !t.pocketSize) continue
        const [w, h, d] = t.pocketSize
        if (w > p.w || h > p.h || d > p.t) continue
        let row = p.rows.find(r => r.x + w <= p.w && h <= r.h)
        if (!row) { if (p.y + h > p.h) continue; row = { x: 0, y: p.y, h }; p.rows.push(row); p.y += h + 0.6 }
        put = { id: t.id, pocket: p.id, u: row.x, v: row.y, w, h, t: d }; row.x += w + 0.6; break
      }
      if (put) { pockets.push(put); continue }
      if (t.nests) {
        const host = hosts.find(x => x.free >= t.min)
        if (host) { host.free -= t.min; nested.push({ id: t.id, host: host.t.id }); continue }
      }
      main.push(t)
    }
    return { main: things.filter(t => main.includes(t)), pockets, nested, issues }
  }

  // ---- search: simulated annealing over the loading order, the folds and the squeeze
  function* search(bagSpec, things, options) {
    const opt = options || {}, rand = rng(opt.seed || 1), bag = makeBag(bagSpec)
    const parts = assign(bagSpec, things), items = prepare(parts.main, bag), N = items.length
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
    const t0 = now(), budget = opt.ms ?? 4000, stats = { tried: 0, full: 0, naive: null, naiveOf: 0 }
    const inTime = () => now() - t0 < budget
    let best = null
    const evaluate = gene => {
      const res = decode(bag, items, gene, opt); stats.tried++
      if (!res.left.length) stats.full++
      const e = { gene, res, m: measure(bag, items, res, gene.p) }
      // Any yield can exhaust the budget, including during the random comparison.
      if (!best || e.m.score < best.m.score) best = e
      return e
    }
    const jitter = () => Object.fromEntries(Object.entries(WEIGHTS).map(([k, v]) => [k, v * (0.6 + 0.8 * rand())]))
    const fresh = kind => {
      const key = items.map(it => {
        const hard = it.soft ? 0 : 1
        if (kind === 'random') return rand()
        const size = it.soft ? it.volume : it.shapes[0].w * it.shapes[0].d * it.shapes[0].h
        return (it.soon ? 3 : 0) + (it.last ? 2 : 0) - (it.first ? 1.5 : 0) - (!it.soft && Math.max(...it.shapes.map(q => q.w / bag.W)) > 0.75 ? 2 : 0) - hard * 0.5 * rand() - 0.6 * Math.min(1, size / 3000) + rand() * 0.9 - (it.kg > 0.5 ? 0.3 : 0)
      })
      return { order: items.map((_, i) => i).sort((a, b) => key[a] - key[b]), lock: items.map(() => null), w: kind === 'random' ? { ...WEIGHTS } : jitter(), p: 0.8 }
    }
    if (!N) return { bag, items, parts, best: null, stats }
    // what tossing things in at random gives, for comparison
    const naive = []
    for (let k = 0; k < 9 && inTime(); k++) {
      const g = fresh('random'); g.p = 0; naive.push(evaluate(g).res.placed.length); yield { stats, best }
    }
    if (naive.length === 9) { stats.naive = naive.sort((a, b) => a - b)[4]; stats.naiveOf = N }
    if (opt.start && opt.start.order.length === N && inTime()) evaluate({ ...opt.start, order: [...opt.start.order], lock: [...opt.start.lock] })
    for (let k = 0; k < 14 && now() - t0 < budget * 0.1; k++) {
      evaluate(fresh('smart')); yield { stats, best }
    }
    // several short independent runs, then a long polish of the best one: a single run often gets stuck
    let cur = best, round = 0
    while (best && inTime()) {
      const f = (now() - t0) / budget, r4 = Math.min(3, Math.floor(f / 0.16))
      if (f >= 1) break
      if (r4 !== round) {
        round = r4
        if (r4 === 3) cur = best
        else {
          cur = null
          for (let k = 0; k < 8 && inTime(); k++) {
            const e = evaluate(fresh('smart'))
            if (!cur || e.m.score < cur.m.score) cur = e
            yield { stats, best }
          }
          if (!cur || !inTime()) break
        }
      }
      const q = r4 < 3 ? f / 0.16 - r4 : (f - 0.48) / 0.52, temp = (r4 < 3 ? 14 : 9) * (1 - q) * (1 - q) + 0.05
      const g = { order: [...cur.gene.order], lock: [...cur.gene.lock], w: { ...cur.gene.w }, p: cur.gene.p, step: f > (bag.n > 1000 ? 0.88 : 0.7) ? 1 : 2 }
      const moves = 1 + (rand() < 0.35 ? 1 : 0)
      for (let m = 0; m < moves; m++) {
        const r = rand(), a = (rand() * N) | 0, b = (rand() * N) | 0
        if (r < 0.32) { const t = g.order[a]; g.order[a] = g.order[b]; g.order[b] = t }
        else if (r < 0.62) g.order.splice(b, 0, g.order.splice(a, 1)[0])
        else if (r < 0.8) g.lock[a] = rand() < 0.35 ? null : (rand() * items[a].shapes.length) | 0
        else if (r < 0.86) g.w = jitter()
        else g.p = Math.min(1, Math.max(0, g.p + (rand() - (cur.res.left.length ? 0.25 : 0.62)) * 0.25))
        if (cur.res.left.length && rand() < 0.4) { // bring a rejected thing forward
          const u = cur.res.left[(rand() * cur.res.left.length) | 0], at = g.order.indexOf(u)
          g.order.splice((rand() * at) | 0, 0, g.order.splice(at, 1)[0]); if (rand() < 0.5) g.p = Math.min(1, g.p + 0.15)
        }
      }
      if (!inTime()) break
      const e = evaluate(g), d = e.m.score - cur.m.score
      if (d < 0 || rand() < Math.exp(-d / temp)) cur = e
      if (e !== best && rand() < 0.004) cur = best
      yield { stats, best }
    }
    return { bag, items, parts, best, stats }
  }

  // smallest squeeze at which this exact layout still closes
  function relax(bag, items, plan, p) {
    let lo = 0, hi = p
    if (replay(bag, items, plan, 0).over <= EPS) return 0
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (replay(bag, items, plan, m).over <= EPS) hi = m; else lo = m }
    return hi
  }

  function finish(out) {
    const { bag, items, best, stats } = out, parts = strip(out.parts)
    const plan = best ? best.res.placed.map(r => ({ i: r.i, si: r.si, x: r.x, y: r.y })) : []
    const left = best ? best.res.left.map(i => items[i].id) : [...parts.main]
    for (const issue of parts.issues) left.push(issue.id)
    const hosts = new Set([...plan.map(q => parts.main[q.i]), ...parts.pockets.map(p => p.id)])
    parts.nested = parts.nested.filter(n => {
      if (hosts.has(n.host)) return true
      left.push(n.id)
      return false
    })
    if (!best) return { plan, p: 0, left, parts, stats, timedOut: items.length > 0 }
    const p = relax(bag, items, plan, best.gene.p)
    return {
      plan, p, left, parts, stats,
      start: { order: best.gene.order, lock: best.gene.lock, w: best.gene.w, p: best.gene.p, step: best.gene.step }, score: best.m.score
    }
  }
  const strip = parts => ({ main: parts.main.map(t => t.id), pockets: parts.pockets, nested: parts.nested, issues: parts.issues })

  function solve(bagSpec, things, options) {
    const run = search(bagSpec, things, options)
    let s = run.next(); while (!s.done) s = run.next()
    return finish(s.value)
  }

  const solveParts = (bagSpec, things) => strip(assign(bagSpec, things))
  const api = { solveParts, makeBag, prepare, replay, measure, search, finish, solve, squeeze, TURNS }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.Solver = api

  // worker entry
  if (typeof importScripts === 'function') {
    onmessage = e => {
      const { bag, things, options, job } = e.data, run = search(bag, things, options)
      let s = run.next(), last = 0
      while (!s.done) {
        const t = performance.now()
        if (t - last > 120) { last = t; const b = s.value.best; postMessage({ job, progress: { tried: s.value.stats.tried, placed: b ? b.res.placed.length : 0 } }) }
        s = run.next()
      }
      postMessage({ job, result: finish(s.value) })
    }
  }
})(typeof self !== 'undefined' ? self : this)
