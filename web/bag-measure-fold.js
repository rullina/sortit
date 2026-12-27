// Replay integrates each garment's volume across its occupied columns. A global pressure
// setting is not a percentage volume change, and a shoe insert has no replayed fold.
export function foldOf(plan, step) {
  const item = plan.by.get(step.id)
  if (!item?.soft || item.fragile || item.envelopeMm) return null
  if (step.host != null) return { mode: 'nested' }
  const { items, placed } = plan.layout
  const q = placed.find(p => items[p.i].id === step.id)
  if (!q || !step.fold || !Number.isFinite(q.vol) || !Number.isFinite(item.volume) ||
      q.vol <= 0 || item.volume <= 0) return null
  // Drape rounds up to the next fill level. Suppress sub-percent noise near zero.
  const reduction = Math.max(0, Math.round(100 * (1 - q.vol / item.volume)))
  return { mode: 'fold', width: q.w, depth: q.d, reduction }
}
