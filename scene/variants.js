// Named looks of the same home to compare. They are only drawn: nothing in them says where the real furniture stands.
//   variant.save { variant, label, moves: { furn: { at, rot } }, looks: { room: { wall?, floor? } } }   the last save wins
//   variant.name { variant, label }
//   variant.drop { variant }
import { ordered } from '../inventory/index.js'
import { mergeFinish } from './finish.js'

const spot = m => m && Array.isArray(m.at) && m.at.length === 2 && m.at.every(Number.isFinite) && Number.isFinite(m.rot || 0)
export function variantsOf(events) {
  const voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of)), all = new Map()
  for (const { e } of ordered(events)) {
    if (!String(e.kind).startsWith('variant.') || !e.variant || voided.has(e.id)) continue; const was = all.get(e.variant)
    if (e.kind === 'variant.save') all.set(e.variant, { id: e.variant, label: e.label || was?.label || 'Вариант', moves: Object.fromEntries(Object.entries(e.moves || {}).filter(x => spot(x[1])).map(([k, m]) => [k, { at: m.at, rot: m.rot || 0 }])), looks: mergeFinish(e.looks) })
    if (e.kind === 'variant.name' && was && e.label) all.set(e.variant, { ...was, label: e.label })
    if (e.kind === 'variant.drop') all.delete(e.variant)
  }
  return all
}
const flat = (moves, looks) => JSON.stringify([Object.entries(moves || {}).sort(([a], [b]) => a < b ? -1 : 1).map(([k, m]) => [k, ...m.at.map(v => Math.round(v * 100)), ((m.rot || 0) % 360 + 360) % 360]), Object.entries(looks || {}).filter(([, l]) => l.wall || l.floor).sort(([a], [b]) => a < b ? -1 : 1).map(([k, l]) => [k, l.wall || 0, l.floor || 0])])
export const sameLook = (a, b) => flat(a?.moves, a?.looks) === flat(b?.moves, b?.looks)
export function freeName(all) { const used = new Set([...all.values()].map(v => v.label)); let n = 1; while (used.has(`Вариант ${n}`)) n++; return `Вариант ${n}` }
