// Saved setups compare recorded facts only. A matching plug cannot establish what a cable carries.
import { chain, locate } from '../inventory/index.js'
import { spares } from './index.js'

export function availableCable(inv, id, trips = new Map()) {
  const cable = inv.items.get(id), at = locate(inv, id)
  if (!cable || cable.retired || !at?.place || at.doubt || at.attached || at.kind === 'packed') return false
  if (!inv.places.has(at.place) || chain(inv, at.place).some(p => p.type === 'person')) return false
  for (const t of trips.values()) {
    if (!t.closed && !t.home && t.departed.size && [...t.departed.values()].at(-1).took.includes(id)) return false
  }
  return true
}

// Use the connector names offered by the item editor. Other free text needs manual review.
const connectors = new Set(['usb-c', 'usb-a', 'micro-usb', 'lightning', 'hdmi', 'mini-hdmi', 'micro-hdmi', 'displayport', 'xlr', '3,5 мм', '6,3 мм', 'ethernet'])
// Only affirmative signal names and lists support a one-click replacement.
// Free-form notes, placeholders and qualifiers stay visible for manual review.
const signal = /^(?:video|audio|sound|data|power|charge|charging|charging only|power only|data only|ethernet|network|internet|видео|данные|заряд|звук|интернет)$/iu
const hasSignal = s => typeof s === 'string' && s.trim().split(/\s+(?:and|и)\s+|\s*[,;+&]\s*/iu).every(part => signal.test(part))
const pair = ends => Array.isArray(ends) && ends.length === 2 && ends.every(s => typeof s === 'string' && connectors.has(s.trim().toLowerCase()))
export function setupSpare(inv, links, step, trips, reserved = []) {
  const original = inv.items.get(step.link), need = step.lengthM ?? original?.lengthM
  if (!pair(original?.ends)) return null
  const comparable = hasSignal(step.carries) && Number.isFinite(need) && need > 0
  let review = null
  const items = [...inv.items.values()].filter(i => pair(i.ends))
  for (const { id } of spares(links, items, step.link)) {
    const i = inv.items.get(id)
    if (reserved.includes(id) || !availableCable(inv, id, trips)) continue
    // Both fields are free text. A broader claim or a partial word match would be a guess.
    if (comparable && i.carries === step.carries && Number.isFinite(i.lengthM) && i.lengthM >= need) return { item: i, matches: true }
    review ??= { item: i, matches: false }
  }
  return review
}

// Confirm a connection only. A device's location is not a sighting of its cable.
export function connection(step, spare) {
  const { link, from, to, carries, route, lengthM } = step
  return { kind: 'link.add', from, to, carries, route, link: spare ? spare.id : link, lengthM: spare ? spare.lengthM : lengthM }
}
