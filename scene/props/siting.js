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
  if (t.F?.f.shelves) return t.exact ? 0.29 : 0.36
  if (!t.exact) return 0.5
  if (t.foot && t.p?.y - t.foot.y > 0.8) return 0.88
  if (t.foot && t.F?.f.type === 'desk' && t.size < 0.17) return 1.45
  return 0.62
}
