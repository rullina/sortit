// W09 · Order, cleaning and service. After a break it asks for one zone, never for a full recount.
import { ordered, locate, within, atHome } from '../inventory/index.js'

const DAY = 864e5
export function fold(events) {
  const tasks = new Map(), done = new Map(), devices = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  // A later selective undo must not rebind an untagged manual to an earlier model.
  const modelHistory = new Map(), undoneSoFar = new Set()
  for (const { e, t } of ordered(events)) {
    if (e.kind === 'void') undoneSoFar.add(e.of)
    if (e.kind === 'device.set' && e.model !== undefined) {
      if (!modelHistory.has(e.device)) modelHistory.set(e.device, [])
      modelHistory.get(e.device).push(e)
    }
    if (voided.has(e.id)) continue
    if (e.kind === 'care.task') tasks.set(e.task, { id: e.task, label: e.label, zone: e.zone ?? null, days: e.days ?? null, minutes: e.minutes ?? null, item: e.item ?? null, how: e.how, howto: e.howto ?? null, basis: e.basis ?? null, since: t })
    if (e.kind === 'care.edit' && tasks.has(e.task)) for (const k of ['label', 'zone', 'days', 'minutes', 'how', 'howto']) if (e[k] !== undefined) tasks.get(e.task)[k] = e[k]
    if (e.kind === 'care.drop') tasks.delete(e.task)
    if (e.kind === 'care.done') done.set(e.task, t)
    if (e.kind === 'zone.checked') done.set('zone:' + e.zone, t)
    if (e.kind === 'device.set') {
      const device = { ...devices.get(e.device), id: e.device }
      // A model edit expires the previous selection. A replacement can travel with the edit.
      if (e.model !== undefined && e.model !== device.model) device.manual = null
      for (const k of ['label', 'model', 'manual', 'furniture']) if (e[k] !== undefined) device[k] = e[k]
      if (e.manual && e.manual.model === undefined && e.model === undefined) {
        const models = modelHistory.get(e.device) || []
        while (models.length && undoneSoFar.has(models.at(-1).id)) models.pop()
        if (models.at(-1)?.model !== device.model) device.manual = null
      }
      devices.set(e.device, device)
    }
  }
  return { tasks, done, devices }
}

// ---- what is due. Being late does not pile up: one task is one task however many times it was missed
export function dueTasks(care, now) {
  return [...care.tasks.values()].filter(t => t.days).map(t => {
    const last = care.done.get(t.id), from = Date.parse(last || t.since || now), over = (Date.parse(now) - from) / DAY - (last ? t.days : 0)
    return { ...t, last: last || null, overdue: Math.floor(over), due: over >= 0 }
  }).sort((a, b) => b.overdue / b.days - a.overdue / a.days)
}
// something that fits into the minutes a person actually has, most neglected first
export function session(care, now, minutes) {
  const out = []; let left = minutes
  for (const t of dueTasks(care, now)) if (t.due && (t.minutes ?? 5) <= left) { out.push(t); left -= t.minutes ?? 5 }
  return out
}

// ---- recovery after a break: the one zone where a check is worth most
// uncertain = things whose last report is coarse, old, or missing; critical ones weigh more
export function nextZone(inv, care, zones, now, stale = 14) {
  const rate = zones.map(z => {
    const checked = care.done.get('zone:' + z), things = []
    for (const i of inv.items.values()) {
      if (i.retired) continue
      const l = locate(inv, i.id), place = l && l.place ? l.place : i.home
      if (!place || !within(inv, place, z)) continue
      const newest = [l && l.at, checked].filter(Boolean).sort().at(-1), age = newest ? (Date.parse(now) - Date.parse(newest)) / DAY : Infinity
      const why = !l ? 'never-seen' : l.doubt ? 'not-found' : age >= stale ? 'old' : !l.exact && !checked ? 'coarse' : null
      if (why) things.push({ item: i.id, why })
    }
    return { zone: z, things, weight: things.reduce((a, t) => a + (inv.items.get(t.item).critical ? 3 : 1), 0) }
  }).filter(z => z.weight)
  return rate.sort((a, b) => b.weight - a.weight)[0] || null
}

// ---- things away from home, and homes that do not match what happens
export const strays = (inv, skip = () => false) => [...inv.items.values()].filter(i => { const l = locate(inv, i.id); return !i.retired && i.home && l && l.place && !l.attached && !skip(l.place) && !atHome(inv, i.id) }).map(i => i.id)
// The same thing keeps ending up in one other place lately: offer it as a home. Three of its last five reports, the newest among them,
// or silence. Never moves anything itself
export function homeHints(inv, places, min = 3, recent = 5) {
  const out = []
  for (const i of inv.items.values()) {
    if (i.retired || !i.home) continue
    const n = new Map(), seen = (inv.sightings.get(i.id) || []).filter(s => s.kind === 'seen').slice(-recent), last = seen.at(-1)?.place
    for (const s of seen) if (inv.places.has(s.place) && !within(inv, s.place, i.home) && places(s.place)) n.set(s.place, (n.get(s.place) || 0) + 1)
    const [place, count] = [...n].sort((a, b) => b[1] - a[1])[0] || []
    if (count >= min && place === last) out.push({ item: i.id, place, count })
  }
  return out
}

// ---- service: nothing is prescribed for a device whose exact model and manual are unknown
export function service({ model, manual }) {
  if (typeof model !== 'string' || !model.trim()) return { step: 'identify model', lubrication: false, tasks: [] }
  // Legacy selections can omit the model tag. An explicit tag must match exactly.
  const tasks = manual?.tasks
  if ((manual?.model !== undefined && manual.model !== model) || !Array.isArray(tasks) ||
      tasks.some(t => typeof t?.kind !== 'string' || !t.kind.trim())) {
    return { step: 'find manual', lubrication: false, tasks: [] }
  }
  return { step: 'follow manual', lubrication: tasks.some(t => t.kind === 'lubrication'), tasks }
}
