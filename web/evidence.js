// Spatial hints are separate from the last-known text and from trip checks.
import { chain, locate } from '../inventory/index.js'

function apartmentPath(inv, place) {
  const path = chain(inv, place)
  return path.length && path.at(-1).parent == null && !path.some(p => p.type === 'person') ? path : []
}

// Validate attachments before recursive lookup. A disputed link breaks the entire path.
export function itemLocation(inv, item) {
  const seen = new Set()
  while (inv.hosts.has(item)) {
    const part = inv.items.get(item)
    if (!part || part.retired || seen.has(item) || inv.doubts.has(item)) return null
    seen.add(item)
    item = inv.hosts.get(item)?.to
  }
  const source = inv.items.get(item)
  if (!source || source.retired) return null
  const at = locate(inv, item)
  if (!at?.place || at.doubt || !apartmentPath(inv, at.place).length) return null
  return { location: at.place, exact: at.exact }
}

function standMount(inv, id) {
  const host = inv.hosts.get(id)?.to
  return inv.items.get(id)?.look === 'head' && inv.items.get(host)?.look === 'stand' ? { mount: host } : {}
}

export function sceneState(inv, viewer) {
  const items = [], places = [...inv.places.values()].map(p => ({ id: p.id, parent: p.parent, look: p.look, color: p.color }))
  for (const i of inv.items.values()) {
    const at = itemLocation(inv, i.id)
    if (!at || (!at.exact && viewer?.hasSlot(at.location))) continue
    items.push({ id: i.id, look: i.look, color: i.color, sizeMm: i.sizeMm, place: at.location, ...standMount(inv, i.id) })
  }
  return { items, places }
}

export function selectionMark(inv, sel) {
  if (!sel.item) return sel.place && apartmentPath(inv, sel.place).length ? { place: sel.place } : null
  const at = itemLocation(inv, sel.item)
  return at && { item: sel.item, ...at, ...standMount(inv, sel.item) }
}

// The viewer can resolve an unmodelled pocket to an ancestor's point. Never pin it.
export function viewerMark(viewer, mark) {
  if (!mark?.item) return mark
  if (mark.mount && mark.exact && !viewer.at.item(mark.item)) return null
  if (viewer.at.isExact(mark.item) && (!mark.exact || !viewer.hasSlot(mark.location))) return null
  return { item: mark.item }
}

// A moving item's mesh still sits at its old position when setThings returns.
// Aim the camera at the destination slot. Keep the highlight bound to the item.
export function focusTarget(viewer, sel, last, mark, jump = false) {
  const changed = last?.item && last.item === sel.item &&
    (last.location !== mark?.location || last.exact !== mark?.exact || last.mount !== mark?.mount)
  if (!jump && !changed) return null
  if (changed && mark?.exact && viewer.hasSlot(mark.location) && viewer.at.isExact(mark.item)) {
    return mark.mount ? { item: mark.item, destination: true } : { place: mark.location }
  }
  return viewerMark(viewer, mark) || (!sel.item && sel.room ? { room: sel.room } : { all: true })
}

export function pinPoint(viewer, mark) {
  if (!mark?.item) return mark?.place ? viewer.at.place(mark.place) : null
  return mark.exact && viewer.hasSlot(mark.location) && viewer.at.isExact(mark.item) ? viewer.at.item(mark.item) : null
}

export function flatPlaces(inv, sel) {
  const place = sel.item ? itemLocation(inv, sel.item)?.location : sel.place
  return new Set(apartmentPath(inv, place).map(p => p.id))
}

export function nearFurniture(inv, near, f) {
  const shelves = f.shelves || []
  if ([f.place, ...shelves, f.rail].some(id => id && near.has(id))) return true
  // Some cabinets only expose their numbered shelves in the layout.
  const cabinet = inv.places.get(shelves[0])?.parent
  return !!cabinet && near.has(cabinet) && inv.places.get(cabinet)?.type === 'cabinet'
}
