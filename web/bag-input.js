import { similar } from './guess.js'
import { dimensions } from './bags.js'

const COLORS = { ink: '#22252e', royal: '#4c6fe0', linen: '#efe9dc', peach: '#f4a98d', teal: '#3f9c90', orange: '#ff5b2e', yellow: '#ffc533', navy: '#31416f', grey: '#8d93a0', lilac: '#a995d6', red: '#b8433c', steel: '#c4c9cd' }
const likely = i => !i.pack && !i.sizeMm ? similar(i.label) : null // no size yet: a similar sample thing, and the page says so
export function toPack(item, catalog = window.Catalog) {
  const { THINGS, resolve, custom } = catalog
  // Explicit protected cases never inherit the sample's proxy, rotation, folds or nesting.
  if ('envelopeMm' in item || 'rotation' in item || 'pocket' in item) {
    if (!dimensions(item.envelopeMm) || !['fixed', 'xy'].includes(item.rotation) ||
        ('pocket' in item && (typeof item.pocket !== 'string' || !item.pocket))) return null
    const box = custom({ id: item.id, name: item.label, size: item.envelopeMm.map(v => v / 10),
      kg: (item.massG || 200) / 1000, color: COLORS[item.color] || '#8d93a0', fragile: item.fragile })
    return { ...box, envelopeMm: item.envelopeMm, rotation: item.rotation, target: item.pocket, soon: item.soon }
  }
  if (item.sizeMm != null && (!dimensions(item.sizeMm) || item.sizeMm.some(v => v > 2000))) return null
  const like = item.pack || likely(item), t = like && THINGS.find(x => x.id === like), cm = item.sizeMm && item.sizeMm.map(v => v / 10)
  if (t) return { ...resolve(t, { ...(cm ? { size: cm } : {}), ...(item.massG ? { kg: item.massG / 1000 } : {}) }), ...(item.soon ? { soon: true } : {}), ...(item.fragile ? { fragile: true } : {}), id: item.id, name: item.label }
  if (!cm) return null
  const c = custom({ id: item.id, name: item.label, size: cm.map(v => Math.max(0.5, v)), kg: (item.massG || 200) / 1000, color: COLORS[item.color] || item.color || '#8d93a0', soft: item.soft, fragile: item.fragile })
  const v = c.size[0] * c.size[1] * c.size[2]; return { ...c, ...(item.soon ? { soon: true } : {}), volume: v, min: v * (c.minShare || 1) }
}
