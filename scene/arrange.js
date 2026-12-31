// The real furniture: the layout file is the start, later facts from the log move, resize, add and remove pieces.
//   furn.add  { furn, type, label, pos, rot, size, place?, shelves? }    pos is the spot on the plan: `at` means time in the log. Shelves are listed from the bottom up
//   furn.edit { furn, label?, pos?, rot?, size? }
//   furn.drop { furn }
import { ordered } from '../inventory/index.js'
import { collision, corners, roomAt } from './plan.js'
import { DEFAULTS } from './furniture.js'

const FIELDS = ['type', 'label', 'at', 'rot', 'size', 'place', 'shelves', 'rail']
const pick = ({ at, ...e }) => Object.fromEntries(FIELDS.map(k => [k, k === 'at' ? e.pos : e[k]]).filter(x => x[1] !== undefined))
const whole = f => DEFAULTS[f.type] && Array.isArray(f.at) && f.at.length === 2 && f.at.every(Number.isFinite) && (!f.size || (f.size.length === 3 && f.size.every(v => v > 0 && v < 8)))
export const facts = events => { const voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of)); return ordered(events).map(x => x.e).filter(e => String(e.kind).startsWith('furn.') && !voided.has(e.id)) }
export function arrange(layout, list) { // list comes from facts(); a broken fact is skipped, the home still opens
  if (!list.length) return layout
  const all = new Map(layout.furniture.map(f => [f.id, f]))
  for (const e of list) {
    const was = all.get(e.furn)
    if (e.kind === 'furn.add' && !was) { const f = { id: e.furn, ...pick(e) }; if (whole(f)) all.set(f.id, f) }
    if (e.kind === 'furn.edit' && was) { const f = { ...was, ...pick(e), type: was.type }; if (f.size !== was.size) delete f.levels; if (whole(f)) all.set(f.id, f) }
    if (e.kind === 'furn.drop') all.delete(e.furn)
  }
  return { ...layout, furniture: [...all.values()] }
}

// a place for a new piece: back to a wall, clear of doors, not in front of a window when it is tall, and of everything that already stands there
export function freeSpot(layout, room, f) {
  const R = layout.rooms.find(r => r.id === room); if (!R) return null
  const [w, d, h] = f.size || DEFAULTS[f.type], windows = layout.walls.flatMap(q => (q.windows || []).filter(o => h > o.sill + 0.05).map(o => { const [a, b, c, e] = q.r; return c - a > e - b ? [a + o.from, b - 0.35, a + o.to, e + 0.35] : [a - 0.35, b + o.from, c + 0.35, b + o.to] })), doors = (layout.gaps || []).map(g => g.r), free = new Set(['table', 'round', 'chair', 'office', 'coffee', 'rug', 'stools']).has(f.type); let best = null
  for (const [a, b, c, e] of R.rects) for (let x = a + 0.1; x < c; x += 0.1) for (let y = b + 0.1; y < e; y += 0.1) for (const rot of [0, 90, 180, 270]) {
    const across = rot % 180 !== 0, hx = (across ? d : w) / 2, hy = (across ? w : d) / 2; if (x - hx < a || x + hx > c || y - hy < b || y + hy > e) continue
    const back = { 0: y - hy - b, 180: e - y - hy, 90: x - hx - a, 270: c - x - hx }[rot], side = Math.min(across ? y - hy - b : x - hx - a, across ? e - y - hy : c - x - hx)
    const cost = free ? Math.hypot(x - (a + c) / 2, y - (b + e) / 2) + rot / 1000 : back * 3 + side * 0.2 + rot / 10000 + (windows.some(q => x + hx > q[0] && x - hx < q[2] && y + hy > q[1] && y - hy < q[3]) ? 2 : 0); if (best && cost >= best.cost) continue
    if (doors.some(q => x + hx > q[0] - 0.45 && x - hx < q[2] + 0.45 && y + hy > q[1] - 0.45 && y - hy < q[3] + 0.45)) continue
    const at = [Math.round(x * 20) / 20, Math.round(y * 20) / 20], g = { ...f, at, rot }; if (collision(layout, g) || corners(g, -0.01).some(p => roomAt(layout, ...p) !== room)) continue
    best = { at, rot, cost }
  }
  return best && { at: best.at, rot: best.rot }
}
