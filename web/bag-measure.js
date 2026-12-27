import { dimensions, plannerSpecOf } from './bags.js'
import { toPack } from './bag-input.js'

const unknown = reason => ({ state: 'unknown', reason })
const mm = text => typeof text === 'string' && /^\d+$/.test(text) ? Number(text) : NaN
const triple = (form, prefix) => ['W', 'D', 'H'].map(axis => mm(form[prefix + axis]))

// One protected unit, alone. The exact aperture stage precedes the heuristic layout search.
export function clearance(item, bag, form, catalog, solver) {
  const { target, rotation } = form
  if (!item || !bag || !['front', 'main'].includes(target) || !['fixed', 'xy'].includes(rotation)) return unknown('choice')
  const envelopeMm = triple(form, 'case'), innerMm = triple(form, 'inner')
  const clearOpeningMm = [mm(form.openW), mm(form.openD)]
  if (!dimensions(envelopeMm) || !dimensions(innerMm) || !dimensions(clearOpeningMm, 2) ||
      [...envelopeMm, ...innerMm, ...clearOpeningMm].some(v => v > 1000)) return unknown('dimensions')
  if (item.sizeMm != null && (!dimensions(item.sizeMm) || item.sizeMm.some((v, i) => v > envelopeMm[i]))) return unknown('case')
  const measured = { innerMm, clearOpeningMm }
  const front = target === 'front'
  const spec = plannerSpecOf(front ? { ...bag, pockets: [{ id: 'front', ...measured }] } : { ...bag, ...measured }, catalog.BAGS)
  if (spec.invalidSize || spec.invalidPockets || (bag.sizeMm &&
      [innerMm, clearOpeningMm].some(size => size.some((v, i) => v > bag.sizeMm[i])))) return unknown('bag')

  const { pocket, ...base } = item
  const unit = toPack({ ...base, envelopeMm, rotation, ...(front && { pocket: 'front' }) }, catalog)
  const parts = solver.solveParts(spec, [unit])
  if (parts.issues.length) return parts.issues[0].reason === 'blocked' ? { state: 'blocked' } : unknown('dimensions')
  if (front ? parts.pockets[0]?.id !== item.id : parts.main[0] !== item.id) return unknown('dimensions')
  // A main assignment has no chosen orientation yet. Check fixed first to explain a necessary quarter turn.
  const turned = rotation === 'xy' && solver.solveParts(spec, [{ ...unit, rotation: 'fixed' }]).issues[0]?.reason === 'blocked'
  const [w, d, h] = envelopeMm
  const size = turned ? [d, w, h] : envelopeMm
  const tight = [innerMm, clearOpeningMm].some(limit => limit.some((v, i) => v === size[i]))
  return { state: 'candidate', size, turned, tight }
}
