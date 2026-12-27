// SPDX-License-Identifier: 0BSD
// An observation naming several shelf surfaces cannot choose one for us.
export function placement(place, slots, rooms) {
  const list = slots.get(place)
  return !rooms.has(place) && list?.length === 1 ? list[0] : null
}

export function sharedPiece(list) {
  const owner = list?.[0]?.F
  return owner && list.every(s => s.F === owner) ? owner : null
}

// Logical cable routes touch visible objects. They do not model real sockets.
export function linkPoint(spot) {
  return spot?.exact && spot.foot ? spot.foot.clone().lerp(spot.p, 0.65) : null
}

export function focusElevation(t) {
  if (t.foot && t.p?.y - t.foot.y > 0.8) return 0.88
  // Following a moved selection frames the whole destination before the item settles.
  if (t.exact && !t.F && !t.inside && !t.foot && t.p?.y < 0.3) return 1.30
  // Look over cut walls when a small item stands near a floor-level partition.
  if (t.exact && !t.F && t.foot?.y < 0.3) return 1.05
  // Clear the bed and the cut wall in front of a low wardrobe shelf.
  if (t.F?.f.type === 'wardrobe' && t.foot?.y < 0.3) return 0.45
  if (t.F?.f.shelves) return t.exact ? 0.29 : 0.36
  if (!t.exact) return 0.5
  if (t.foot && t.F?.f.type === 'keyrail') return 0.96
  if (!t.foot && t.F?.f.type === 'desk') return 1.25
  if (t.foot && t.F?.f.type === 'desk' && t.size < 0.17) return 1.45
  return 0.62
}

// Display only. A low shelf can show the closed laptop without changing its recorded dimensions.
export function laptopOpen(item, clearance, scale) {
  if (item.look !== 'laptop') return undefined
  const heightScale = Math.max(0.45, Math.min(2.2, (item.sizeMm?.[2] ?? 20) / 20))
  return clearance >= 0.202 * scale * heightScale
}
