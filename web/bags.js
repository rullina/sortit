// The bag as the person measured it, over a typical bag of the same kind. Units: cm and kg.
export const KIND = { backpack: ['Рюкзак', ['Ширина', 'Толщина', 'Высота']], suitcase: ['Чемодан', ['Длинная сторона', 'Короткая сторона', 'Толщина']], duffel: ['Спортивная сумка', ['Длина', 'Ширина', 'Высота']] }
const LIMITS = { backpack: [[20, 50], [8, 40], [25, 90]], suitcase: [[30, 95], [20, 65], [12, 50]], duffel: [[25, 100], [15, 50], [15, 50]] }
export const kindOf = place => Object.hasOwn(KIND, place?.look) ? place.look : 'backpack'
export const dimensions = (a, n = 3) => Array.isArray(a) && a.length === n && [...a].every(v => Number.isSafeInteger(v) && v > 0)
// null when the size is fine, otherwise what is wrong with it
export function wrongSize(kind, cm) {
  const i = cm.findIndex((v, i) => !(v >= LIMITS[kind][i][0] && v <= LIMITS[kind][i][1])); return i < 0 ? null : `${KIND[kind][1][i]}: от ${LIMITS[kind][i][0]} до ${LIMITS[kind][i][1]} см`
}
function shell(place, BAGS) {
  const base = BAGS[kindOf(place)], cm = dimensions(place?.sizeMm) && place.sizeMm.map(v => v / 10)
  if (!cm || wrongSize(base.id, cm)) return base
  // The sample height map has whole-centimetre cells. Never round capacity up.
  return resize(base, cm.map(Math.floor))
}
function resize(base, cm) {
  const [w, d, h] = cm, k = Math.min(1, w / base.w, d / base.d, h / base.h), r = v => Math.round(v * k * 10) / 10
  // a pocket never grows with the bag: nobody has measured it
  return { ...base, w, d, h, rtx: r(base.rtx), rbx: r(base.rbx), rty: r(base.rty), rby: r(base.rby), corner: r(base.corner), pockets: base.pockets.map(p => ({ ...p, w: Math.min(p.w, w), h: Math.min(p.h, p.id === 'straps' ? h + 10 : base.id === 'suitcase' ? d - 4 : h - 3) })) }
}

// Optional measured compartments. Missing values stay missing, even if a sample pocket exists.
export function specOf(place, BAGS) {
  const base = shell(place, BAGS)
  if (!place || !['innerMm', 'clearOpeningMm', 'pockets'].some(k => Object.hasOwn(place, k))) return base
  const spec = { ...base }
  // Match the one-case check. Conflicting readings are unresolved, never clipped
  // to a smaller opening or compared against a guessed catalogue size.
  const bounds = dimensions(place.sizeMm) ? place.sizeMm : null
  const reading = (size, n) => dimensions(size, n) &&
    size.every((v, i) => v <= 1000 && (!bounds || v <= bounds[i])) ? size : null
  const read = p => ({
    innerMm: reading(p.innerMm, 3),
    clearOpeningMm: reading(p.clearOpeningMm, 2)
  })
  if ('innerMm' in place || 'clearOpeningMm' in place) Object.assign(spec, read(place))
  if ('pockets' in place) {
    const pockets = Array.isArray(place.pockets) ? place.pockets : []
    const known = new Set(base.pockets.map(p => p.id))
    spec.invalidPockets = !Array.isArray(place.pockets) || pockets.some(p => !known.has(p?.id)) ||
      new Set(pockets.map(p => p.id)).size !== pockets.length
    if (!spec.invalidPockets) spec.pockets = base.pockets.map(p => {
      const measured = pockets.find(m => m.id === p.id)
      return measured ? { ...p, ...read(measured) } : p
    })
  }
  return spec
}
// A legacy shell fallback is suitable for drawing only. Never plan against a
// larger sample in place of an explicitly malformed or unsupported bag size.
export function plannerSpecOf(place, BAGS) {
  const spec = specOf(place, BAGS)
  if (place?.sizeMm != null && (!dimensions(place.sizeMm) || wrongSize(spec.id, place.sizeMm.map(v => v / 10)))) {
    return { ...spec, invalidSize: true }
  }
  return spec
}
export const litres = s => Math.round(s.w * s.d * s.h / 1000)

// Where the weight sits. parts: [{ kg, x, y, z }] in the axes of the packing solver: x to the right, y towards the back, z up
export function balance(spec, parts) {
  const kg = parts.reduce((a, p) => a + p.kg, 0); if (!kg) return null
  const [x, y, z] = ['x', 'y', 'z'].map(k => parts.reduce((a, p) => a + p.kg * p[k], 0) / kg), side = x / spec.w - 0.5, high = z / spec.h, back = y / spec.d, out = []
  if (spec.heavy === 'back') { if (Math.abs(side) > 0.12) out.push(`тяжёлое ${side > 0 ? 'справа' : 'слева'}, будет тянуть вбок`); if (back < 0.45) out.push('тяжёлое далеко от спины, будет тянуть назад'); if (high > 0.68) out.push('тяжёлое высоко, будет шататься') }
  else if (spec.heavy === 'wheels') { if (side > 0.1) out.push('тяжёлое у ручки, на колёсах будет падать') }
  else if (Math.abs(side) > 0.12) out.push(`тяжёлое ${side > 0 ? 'справа' : 'слева'}, на плече перекосит`)
  return { kg, at: [x, y, z], bad: out }
}
