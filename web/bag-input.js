import { similar } from './guess.js'
import { dimensions } from './bags.js'

const COLORS = { ink: '#22252e', royal: '#4c6fe0', linen: '#efe9dc', peach: '#f4a98d', teal: '#3f9c90', orange: '#ff5b2e', yellow: '#ffc533', navy: '#31416f', grey: '#8d93a0', lilac: '#a995d6', red: '#b8433c', steel: '#c4c9cd' }
const likely = i => !i.pack && !i.sizeMm ? similar(i.label) : null // no size yet: a similar sample thing, and the page says so
export function toPack(item, catalog = window.Catalog) {
  const massG = grams(item.massG) ? item.massG : null
  const t = geometry({ ...item, massG }, catalog)
  if (!t) return null
  const fragile = !!(item.fragile || t.fragile)
  return { ...t, sizeMm: item.sizeMm, massG, fragile, needsCase: fragile && !!(item.soft || t.soft) && !t.envelopeMm }
}
export const grams = g => Number.isSafeInteger(g) && g > 0

function geometry(item, catalog) {
  const { THINGS, resolve, custom } = catalog
  // Explicit protected cases never inherit the sample's proxy, rotation, folds or nesting.
  if ('envelopeMm' in item || 'rotation' in item || 'pocket' in item) {
    if (!dimensions(item.envelopeMm) || !['fixed', 'xy'].includes(item.rotation) ||
        ('pocket' in item && (typeof item.pocket !== 'string' || !item.pocket))) return null
    // Match the one-case check. A turn applies to the closed case, never to its contents alone.
    if (item.sizeMm != null && (!dimensions(item.sizeMm) || item.sizeMm.some((v, i) => v > item.envelopeMm[i]))) return null
    const sample = THINGS.find(t => t.id === item.pack)
    const box = custom({ id: item.id, name: item.label, size: item.envelopeMm.map(v => v / 10),
      kg: (item.massG || 200) / 1000, color: COLORS[item.color] || '#8d93a0', fragile: item.fragile || sample?.fragile })
    return { ...box, envelopeMm: item.envelopeMm, rotation: item.rotation, target: item.pocket, soon: item.soon }
  }
  if (item.sizeMm != null && (!dimensions(item.sizeMm) || item.sizeMm.some(v => v > 2000))) return null
  const like = item.pack || likely(item), t = like && THINGS.find(x => x.id === like), cm = item.sizeMm && item.sizeMm.map(v => v / 10)
  if (t) {
    const rigid = !t.soft || item.soft === false
    if (!cm && t.soft && rigid) return null // A folded sample gives no rigid dimensions.
    const kg = item.massG ? item.massG / 1000 : t.kg
    const unit = { id: item.id, name: item.label, kg, soon: item.soon || t.soon, fragile: item.fragile || t.fragile }
    // Edited exteriors prove neither a sample cavity nor a pocket assignment.
    // Use the full rigid box in every allowed turn, never a scaled display mesh.
    if (cm && rigid) {
      const box = custom({ ...unit, size: cm, color: COLORS[item.color] || t.color })
      return { ...box, ...unit, lay: t.lay || box.lay, first: t.first, last: t.last, must: t.must }
    }
    // Nested contents have no independent retrieval-depth check.
    return { ...resolve(t, cm ? { size: cm } : {}), ...unit, nests: !cm && !unit.soon && t.nests }
  }
  if (!cm) return null
  const c = custom({ id: item.id, name: item.label, size: item.soft ? cm.map(v => Math.max(1, v)) : cm, kg: (item.massG || 200) / 1000, color: COLORS[item.color] || item.color || '#8d93a0', soft: item.soft, fragile: item.fragile })
  const v = c.size[0] * c.size[1] * c.size[2]; return { ...c, ...(item.soon ? { soon: true } : {}), volume: v, min: v * (c.minShare || 1) }
}
