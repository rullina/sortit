// Geometry of a home without any drawing: rooms, collisions, walking routes. Plan units are metres, x to the right, y down the page.
import { sizeOf } from './furniture.js'

export const roomAt = (layout, x, y) => (layout.rooms.find(r => r.rects.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) || {}).id ?? null
export const bounds = rects => rects.reduce((b, r) => [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[2]), Math.max(b[3], r[3])], [1e9, 1e9, -1e9, -1e9])
export function middle(room) { // the centre of the largest part, so that it always lies on the floor
  const [a, b, c, d] = [...room.rects].sort((p, q) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1]))[0]; return [(a + c) / 2, (b + d) / 2]
}
export const area = room => room.rects.reduce((s, [a, b, c, d]) => s + (c - a) * (d - b), 0)

// ---- footprint of a piece of furniture as four corners
export function corners(f, grow = 0) {
  const [w, d] = sizeOf(f), t = (f.rot || 0) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const x = i * (w / 2 + grow), y = j * (d / 2 + grow); return [f.at[0] + x * c + y * s, f.at[1] - x * s + y * c] })
}
function apart(P, Q) { // separating axis test for two convex shapes
  for (const S of [P, Q]) for (let i = 0; i < S.length; i++) {
    const [a, b] = S[i], [c, d] = S[(i + 1) % S.length], n = [d - b, a - c], q = X => X.map(p => p[0] * n[0] + p[1] * n[1]), p = q(P), r = q(Q)
    if (Math.max(...p) <= Math.min(...r) + 1e-6 || Math.max(...r) <= Math.min(...p) + 1e-6) return true
  }
  return false
}
const FLAT = new Set(['rug', 'mat', 'curtain', 'pendant', 'ringlamp', 'string', 'picture', 'upper', 'hooks', 'keyrail', 'mirror', 'books', 'monitor'])
export const isObstacle = f => !FLAT.has(f.type)
const SEAT = new Set(['chair', 'office', 'stools']), TOP = new Set(['table', 'round', 'desk']), tucked = (a, b) => (SEAT.has(a.type) && TOP.has(b.type)) || (SEAT.has(b.type) && TOP.has(a.type))
// what a piece of furniture bumps into: 'wall', 'outside' or the id of another piece
export function collision(layout, f) {
  if (!isObstacle(f)) return null
  const P = corners(f, -0.01)
  if (P.some(([x, y]) => !roomAt(layout, x, y))) return 'outside'
  for (const w of layout.walls) { const [a, b, c, d] = w.r; if (!apart(P, [[a, b], [c, b], [c, d], [a, d]])) return 'wall' }
  for (const o of layout.furniture) if (o.id !== f.id && isObstacle(o) && !tucked(f, o) && !apart(P, corners(o, -0.01))) return o.id
  return null
}

// a small binary heap of [cost, cell]
function push(q, e) { let i = q.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (q[p][0] <= e[0]) break; q[i] = q[p]; i = p } q[i] = e }
function pop(q) {
  const top = q[0], e = q.pop(); if (!q.length) return top
  for (let i = 0; ;) { let k = 2 * i + 1; if (k >= q.length) { q[i] = e; break } if (k + 1 < q.length && q[k + 1][0] < q[k][0]) k++; if (q[k][0] >= e[0]) { q[i] = e; break } q[i] = q[k]; i = k }
  return top
}

// ---- routes on a 10 cm grid. paint says what each cell costs, everything not painted is closed
const STEP = 0.1, box = f => bounds(corners(f).map(([x, y]) => [x, y, x, y]))
function router(layout, paint, soften = 2) {
  const [x0, y0, x1, y1] = bounds([...layout.rooms.flatMap(r => r.rects), ...(layout.gaps || []).map(g => g.r)]), W = Math.ceil((x1 - x0) / STEP) + 1, H = Math.ceil((y1 - y0) / STEP) + 1
  const cost = new Float32Array(W * H).fill(Infinity)
  const fill = ([a, b, c, d], v, m = 0) => { for (let j = Math.max(0, Math.ceil((b - m - y0) / STEP)); j <= Math.min(H - 1, Math.floor((d + m - y0) / STEP)); j++) for (let i = Math.max(0, Math.ceil((a - m - x0) / STEP)); i <= Math.min(W - 1, Math.floor((c + m - x0) / STEP)); i++) cost[j * W + i] = typeof v === 'function' ? v(cost[j * W + i]) : v }
  for (const r of layout.rooms) for (const q of r.rects) fill(q, 1)
  paint(fill)
  const cell = ([x, y]) => { // nearest cell one can stand on
    const i = Math.round((x - x0) / STEP), j = Math.round((y - y0) / STEP); let best = -1, bd = 1e9
    for (let r = 0; r < 14 && best < 0; r++) for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { const a = i + p, b = j + q; if (a < 0 || b < 0 || a >= W || b >= H || cost[b * W + a] > CLOSED) continue; const d = p * p + q * q; if (d < bd) { bd = d; best = b * W + a } }
    return best
  }
  const find = (from, to) => {
    const s = cell(from), t = cell(to); if (s < 0 || t < 0) return null
    const g = new Float64Array(W * H).fill(Infinity), shut = new Uint8Array(W * H), back = new Int32Array(W * H).fill(-1), open = [[0, s]], h = c => Math.hypot(c % W - t % W, (c / W | 0) - (t / W | 0))
    g[s] = 0
    while (open.length) {
      const c = pop(open)[1]; if (c === t) break
      if (shut[c]) continue
      shut[c] = 1
      const cx = c % W, cy = c / W | 0
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
        const a = cx + p, b = cy + q, n = b * W + a; if ((!p && !q) || a < 0 || b < 0 || a >= W || b >= H || cost[n] === Infinity) continue
        if (p && q && (cost[cy * W + a] === Infinity || cost[b * W + cx] === Infinity)) continue
        const v = g[c] + Math.hypot(p, q) * cost[n]; if (!shut[n] && v < g[n]) { g[n] = v; back[n] = c; push(open, [v + h(n), n]) }
      }
    }
    if (g[t] === Infinity) return null
    const out = []; for (let c = t; c >= 0; c = back[c]) out.push([x0 + (c % W) * STEP, y0 + (c / W | 0) * STEP])
    out.reverse(); let r = out.filter((p, i) => !i || i === out.length - 1 || i % 3 === 0)
    for (let n = 0; n < soften; n++) r = r.map((p, i) => !i || i === r.length - 1 ? p : [(r[i - 1][0] + 2 * p[0] + r[i + 1][0]) / 4, (r[i - 1][1] + 2 * p[1] + r[i + 1][1]) / 4])
    return r
  }
  find.cost = ([x, y]) => cost[Math.round((y - y0) / STEP) * W + Math.round((x - x0) / STEP)] ?? Infinity; return find
}
// walking: over floors and doorways, a little away from walls and furniture
const CLOSED = 30 // one can squeeze past, but not start or stop here
export const walker = layout => router(layout, fill => {
  for (const w of layout.walls) fill(w.r, v => v < Infinity ? 6 : v, 0.25)
  for (const f of layout.furniture) if (isObstacle(f)) { fill(box(f), v => v < Infinity ? 5 : v, 0.18); fill(box(f), v => v < Infinity ? 40 : v) }
  for (const g of layout.gaps || []) fill(g.r, 1, 0.06)
  for (const w of layout.walls) fill(w.r, Infinity)
  // Account for the open leaf and leave room for the smoothed route around its tip.
  for (const d of layout.routeDoors || []) fill(d.r, Infinity, 0.16)
})
// a cable that nobody trips over: along the walls and behind the furniture, across the open floor only when there is no other way
const OPEN = 7
export function runner(layout) {
  const find = router(layout, fill => {
    for (const r of layout.rooms) for (const q of r.rects) fill(q, OPEN)
    for (const w of layout.walls) fill(w.r, v => v < Infinity ? 1 : v, 0.14)
    for (const f of layout.furniture) if (isObstacle(f)) fill(box(f), v => v === OPEN ? 2.5 : v)
    for (const g of layout.gaps || []) fill(g.r, OPEN, 0.06)
    for (const w of layout.walls) fill(w.r, Infinity)
  }, 0)
  const walk = (path, see) => path.slice(1).forEach((q, i) => { const p = path[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.ceil(L / 0.05)); for (let j = 0; j < k; j++) { const t = (j + 0.5) / k; see(find.cost([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]), L / k) } })
  find.open = path => { let n = 0; walk(path, (c, d) => { if (c >= OPEN && c < Infinity) n += d }); return n } // metres where people walk
  find.blocked = path => { let hit = false; walk(path, c => { hit ||= c === Infinity }); return hit } // a wall is in the way
  return find
}
export const pathLength = p => p ? p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0) : 0
// shortest order through a handful of stops, ending at the door
export function tour(walk, start, stops, end) {
  const ids = stops.map(s => s.id), memo = new Map(), len = (a, b) => { const k = a + '|' + b; if (!memo.has(k)) { const at = i => i === '<' ? start : i === '>' ? end : stops.find(s => s.id === i).at; memo.set(k, walk(at(a), at(b))) } return memo.get(k) }
  let best = null
  const go = (left, last, d, order) => { if (best && d >= best.d) return; if (!left.length) { const e = end ? d + pathLength(len(last, '>')) : d; if (!best || e < best.d) best = { d: e, order }; return } for (const i of left) go(left.filter(x => x !== i), i, d + pathLength(len(last, i)), [...order, i]) }
  if (ids.length <= 8) go(ids, '<', 0, []); else best = { order: ids }
  const seq = ['<', ...best.order, ...(end ? ['>'] : [])]
  return { order: best.order, legs: seq.slice(1).map((b, i) => len(seq[i], b)).filter(Boolean) }
}
// a layout is a file people may edit by hand: say what is wrong with it instead of drawing half a home
export function problems(layout) {
  const out = [], ids = new Set()
  if (!layout || !Array.isArray(layout.rooms) || !layout.rooms.length) return ['Нет комнат']
  for (const r of layout.rooms) if (!r.id || !Array.isArray(r.rects) || !r.rects.length || r.rects.some(q => q.length !== 4 || !(q[2] > q[0] && q[3] > q[1]))) out.push(`Комната «${r.label || r.id}»: неверные размеры`)
  for (const k of ['walls', 'furniture']) if (!Array.isArray(layout[k])) out.push(`Нет списка ${k}`)
  for (const f of layout.furniture || []) { if (!f.id || ids.has(f.id)) out.push(`Мебель без своего имени: ${f.type}`); ids.add(f.id); if (!Array.isArray(f.at)) out.push(`Мебель «${f.id}»: нет места`) }
  return out
}
