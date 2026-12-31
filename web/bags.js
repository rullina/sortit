// The bag as the person measured it, over a typical bag of the same kind. Units: cm and kg.
export const KIND = { backpack: ['Рюкзак', ['Ширина', 'Толщина', 'Высота']], suitcase: ['Чемодан', ['Длинная сторона', 'Короткая сторона', 'Толщина']], duffel: ['Спортивная сумка', ['Длина', 'Ширина', 'Высота']] }
const LIMITS = { backpack: [[20, 50], [8, 40], [25, 90]], suitcase: [[30, 95], [20, 65], [12, 50]], duffel: [[25, 100], [15, 50], [15, 50]] }
export const kindOf = place => KIND[place?.look] ? place.look : 'backpack'
// null when the size is fine, otherwise what is wrong with it
export function wrongSize(kind, cm) {
  const i = cm.findIndex((v, i) => !(v >= LIMITS[kind][i][0] && v <= LIMITS[kind][i][1])); return i < 0 ? null : `${KIND[kind][1][i]}: от ${LIMITS[kind][i][0]} до ${LIMITS[kind][i][1]} см`
}
export function specOf(place, BAGS) {
  const base = BAGS[kindOf(place)], cm = place?.sizeMm?.map(v => Math.round(v / 10)); if (!cm || cm.length !== 3 || wrongSize(base.id, cm)) return base
  const [w, d, h] = cm, k = Math.min(1, w / base.w, d / base.d, h / base.h), r = v => Math.round(v * k * 10) / 10
  // a pocket never grows with the bag: nobody has measured it
  return { ...base, w, d, h, rtx: r(base.rtx), rbx: r(base.rbx), rty: r(base.rty), rby: r(base.rby), corner: r(base.corner), pockets: base.pockets.map(p => ({ ...p, w: Math.min(p.w, w), h: Math.min(p.h, p.id === 'straps' ? h + 10 : base.id === 'suitcase' ? d - 4 : h - 3) })) }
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
