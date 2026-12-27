// What the walls and floors of a room look like. The layout file is the start.
//   finish.set { room, wall?, floor? }    a fact about the real home. A look to try stays outside the log
import { ordered } from '../inventory/index.js'
import { roomAt } from './plan.js'

export const WALLS = [['plaster', 'Белая', '#e9e4da'], ['#e6d5b4', 'Кремовая', '#e6d5b4'], ['pink', 'Розовая', '#dba79a'], ['#b98570', 'Терракотовая', '#b98570'], ['sagewall', 'Шалфей', '#b3bfa2'], ['#4d6b58', 'Тёмно-зелёная', '#4d6b58'], ['blue', 'Голубая', '#a9bcd6'], ['#34466b', 'Синяя', '#34466b'], ['#55575e', 'Графитовая', '#55575e'], ['woodwall', 'Дерево', '#c79a63'], ['tilewall', 'Белая плитка', '#f2f3f1'], ['tealwall', 'Бирюзовая плитка', '#4f9c95']]
export const FLOORS = [['planks_oak', 'Дуб', '#b98550'], ['planks_pale', 'Светлые доски', '#d8c19b'], ['planks_walnut', 'Орех', '#7a4a2c'], ['parquet', 'Паркет', '#a8703c'], ['terracotta', 'Терракотовая плитка', '#b5562f'], ['tile_white', 'Белая плитка', '#e8e8e4'], ['tile_grey', 'Серая плитка', '#8d9196']]
const known = { wall: new Set(WALLS.map(w => w[0])), floor: new Set(FLOORS.map(f => f[0])) }
export const mergeFinish = (...all) => { const out = {}; for (const f of all) for (const [room, v] of Object.entries(f || {})) out[room] = { ...out[room], ...Object.fromEntries(['wall', 'floor'].filter(k => known[k].has(v?.[k])).map(k => [k, v[k]])) }; return out }
export function finishOf(events) {
  const voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of)); return mergeFinish(...ordered(events).filter(({ e }) => e.kind === 'finish.set' && e.room && !voided.has(e.id)).map(({ e }) => ({ [e.room]: e })))
}
// one side of a long wall may face several rooms: [[up to this length, material], ...]
function side(layout, w, s, own, finish) {
  const [a, b, c, d] = w.r, along = c - a >= d - b, len = along ? c - a : d - b, off = 0.12, out = []
  for (let u = 0; u < len; u += 0.04) { const at = Math.min(len, u + 0.02), p = along ? [a + at, s < 0 ? b - off : d + off] : [s < 0 ? a - off : c + off, b + at], room = roomAt(layout, ...p), mat = finish[room]?.wall || own, last = out.at(-1); if (last && last[1] === mat) last[0] = Math.min(len, u + 0.04); else out.push([Math.min(len, u + 0.04), mat]) }
  out.at(-1)[0] = len; return out.length === 1 ? out[0][1] : out
}
export function finished(layout, finish) {
  if (!Object.keys(finish).length) return layout
  return { ...layout, rooms: layout.rooms.map(r => finish[r.id]?.floor ? { ...r, floor: finish[r.id].floor } : r), walls: layout.walls.map(w => { const own = Array.isArray(w.mat) ? w.mat : [w.mat || 'plaster', w.mat || 'plaster']; return { ...w, mat: [side(layout, w, -1, own[0], finish), side(layout, w, 1, own[1], finish)] } }) }
}
