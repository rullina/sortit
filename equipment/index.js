// W08 · Connected equipment and power. Signal paths and charging are separate questions and stay separate here.
import { ordered } from '../inventory/index.js'

const device = port => port.split('.')[0]
// 'camera.HDMI' names a socket. One letter only means that nobody wrote it down
export const portName = port => { const p = port.split('.').slice(1).join('.'); return p.length < 2 ? '' : /^(hdmi|usb)/.test(p) ? p.toUpperCase() : p }

// ---- state from the shared log
export function fold(events) {
  const links = new Map(), readings = new Map(), charging = new Map(), chargers = new Map(), setups = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  for (const { e, t } of ordered(events)) {
    if (voided.has(e.id)) continue
    if (e.kind === 'link.add') links.set(e.link, { id: e.link, from: e.from, to: e.to, carries: e.carries, route: e.route, lengthM: e.lengthM, label: e.label, at: t })
    if (e.kind === 'link.edit' && links.has(e.link)) { const l = links.get(e.link); for (const k of ['from', 'to', 'carries', 'route', 'lengthM', 'label']) if (e[k] !== undefined) l[k] = e[k] ?? undefined }
    if (e.kind === 'link.cut') links.delete(e.link)
    if (e.kind === 'setup.save') setups.set(e.setup, { id: e.setup, label: e.label, trip: e.trip, links: (e.links || []).map(l => ({ ...l })), at: t })
    if (e.kind === 'setup.drop') setups.delete(e.setup)
    if (e.kind === 'charge.reading') readings.set(e.item, { level: e.level, at: t })
    if (e.kind === 'charge.start') charging.set(e.item, { channel: e.channel, at: t })
    if (e.kind === 'charge.stop') charging.delete(e.item)
    if (e.kind === 'charger.set') { if (e.channels > 0) chargers.set(e.charger, { id: e.charger, label: e.label, channels: e.channels }); else chargers.delete(e.charger) }
  }
  return { links: [...links.values()], readings, charging, chargers: [...chargers.values()], setups: [...setups.values()] }
}

// ---- signal
export function trace(links, from, to) { // shortest chain of links between two devices, or null
  const queue = [[from, []]], seen = new Set([from])
  while (queue.length) {
    const [at, path] = queue.shift()
    if (at === to) return path
    for (const l of links) if (device(l.from) === at && !seen.has(device(l.to))) { seen.add(device(l.to)); queue.push([device(l.to), [...path, l]]) }
  }
  return null
}
export function reach(links, from) { // every device fed by this one
  const out = new Set(), walk = d => { for (const l of links) if (device(l.from) === d && !out.has(device(l.to))) { out.add(device(l.to)); walk(device(l.to)) } }
  walk(from); return out
}
// what stops working when one cable is pulled: pairs source → sink that were connected and no longer are
export function impact(links, id) {
  const rest = links.filter(l => l.id !== id), devices = new Set(links.flatMap(l => [device(l.from), device(l.to)]))
  const fed = new Set(links.map(l => device(l.to))), feeds = new Set(links.map(l => device(l.from))), lost = []
  for (const s of devices) if (!fed.has(s)) {
    const before = reach(links, s), after = reach(rest, s)
    for (const d of before) if (!after.has(d) && !feeds.has(d)) lost.push({ from: s, to: d })
  }
  return { known: links.some(l => l.id === id), lost, safe: !lost.length }
}

// ---- spares: another cable with the same two ends that nothing uses. What was never written down is said, not assumed
export function spares(links, items, id) {
  const l = links.find(x => x.id === id), me = items.find(i => i.id === id), key = e => [...e].sort().join('|'); if (!me?.ends) return null
  const need = l?.lengthM ?? me.lengthM ?? null
  return items.filter(i => i.id !== id && !i.retired && i.ends && key(i.ends) === key(me.ends) && !links.some(x => x.id === i.id)).map(i => ({ id: i.id, short: need != null && i.lengthM != null && i.lengthM < need, unknown: [i.lengthM == null && need != null && 'length', !i.carries && 'carries'].filter(Boolean) })).sort((a, b) => a.short - b.short || a.unknown.length - b.unknown.length)
}

// ---- setups: how it was connected, kept so that it can be put together again
const FIELDS = ['from', 'to', 'carries', 'route', 'lengthM'], bare = (l, link = l.id) => ({ link, ...Object.fromEntries(FIELDS.filter(k => l[k] != null).map(k => [k, l[k]])) })
export const saveSetup = (setup, label, links, more = {}) => ({ kind: 'setup.save', setup, label, links: links.map(l => bare(l, l.link || l.id)), ...more })
// A one-letter legacy port is unspecified. Two named ports must agree on the same device.
function sameEndpoint(a, b) {
  const left = portName(a).trim(), right = portName(b).trim()
  return device(a) === device(b) && (!left || !right || left.toLowerCase() === right.toLowerCase())
}
// the steps from the source to the last device. A cable that now serves elsewhere is not taken silently
export function assembly(setup, links) {
  const left = setup.links.map(l => ({ ...l })), out = [], fed = new Set(left.map(l => device(l.to))), lit = new Set(left.map(l => device(l.from)).filter(d => !fed.has(d)))
  while (left.length) { const i = Math.max(0, left.findIndex(l => lit.has(device(l.from)))), [l] = left.splice(i, 1); lit.add(device(l.to)); out.push(l) }
  // Check each live record against the whole setup, including already matched rows.
  // Filling one socket cannot identify the socket of an anonymous parallel cable.
  const named = l => portName(l.from).trim() && portName(l.to).trim()
  const rows = out.map(step => ({ step, matches: [], review: [] }))
  for (const x of links) {
    const possible = rows.filter(({ step: l }) =>
      sameEndpoint(x.from, l.from) && sameEndpoint(x.to, l.to) &&
      (x.id === l.link && !l.carries || (x.carries || '') === (l.carries || '')))
    const exact = named(x) ? possible.filter(r => named(r.step)) : []
    const targets = exact.length ? exact : possible
    const own = exact.filter(r => r.step.link === x.id)
    const row = own.length === 1 ? own[0] : targets.length === 1 ? targets[0] : null
    if (row) row.matches.push(x)
    else for (const r of targets) r.review.push(x.id)
  }
  return rows.map(({ step: l, matches, review }) => {
    const exact = named(l) ? matches.filter(named) : []
    const best = exact.length ? exact : matches
    const match = best.find(x => x.id === l.link) || (best.length === 1 && best[0])
    if (match) return match.id === l.link ? { ...l, state: 'on' } : { ...l, state: 'on', by: match.id }
    const busy = links.some(x => x.id === l.link) && !review.includes(l.link)
    const check = [...review, ...best.map(x => x.id)].sort()
    return { ...l, state: busy ? 'busy' : 'off', ...(check.length && { review: check }) }
  })
}
// cables that cannot still be connected once these things have left: one end is away, or the cable itself
export const parted = (links, gone) => { const g = new Set(gone); return links.filter(l => { const a = g.has(device(l.from)), b = g.has(device(l.to)); return a !== b || g.has(l.id) && !(a && b) }) }

// ---- power
// a level measured earlier keeps growing while the thing stands on a charger. That part is an estimate.
// Without a reading only a whole charging time on the charger says something
export function levelNow(gear, item, now) { const r = gear.readings.get(item.id), c = gear.charging.get(item.id); if (!r) return c && now - Date.parse(c.at) >= item.power.hours * 36e5 ? 1 : null; const from = c && Math.max(Date.parse(c.at), Date.parse(r.at)); return c ? Math.min(1, r.level + (now - from) / 36e5 / item.power.hours) : r.level }
// batteries: { id, hours (empty to full), level (0..1 or null when nobody looked) }
// chargers: { id, channels, fits?: [battery ids] }. Longest job first onto the channel that frees up first.
export function plan(batteries, chargers, hoursLeft) {
  const slots = chargers.flatMap(c => Array.from({ length: c.channels }, (_, k) => ({ charger: c.id, channel: k + 1, fits: c.fits, free: 0 })))
  const jobs = batteries.map(b => ({ ...b, unknown: b.level == null, need: b.hours == null ? null : b.hours * (1 - (b.level ?? 0)) }))
  const out = [], done = jobs.filter(j => j.need === 0)
  for (const j of jobs.filter(j => j.need !== 0).sort((a, b) => (b.need ?? 1e9) - (a.need ?? 1e9))) {
    const slot = slots.filter(s => !s.fits || s.fits.includes(j.id)).sort((a, b) => a.free - b.free)[0]
    if (!slot || j.need == null) { out.push({ id: j.id, unknown: j.unknown, status: slot ? 'unknown-time' : 'no-charger' }); continue }
    const start = slot.free, end = start + j.need; slot.free = end
    out.push({ id: j.id, unknown: j.unknown, charger: slot.charger, channel: slot.channel, start, end, status: end <= hoursLeft + 1e-9 ? 'in-time' : 'late', reach: end <= hoursLeft ? 1 : Math.max(0, Math.min(1, (j.level ?? 0) + Math.max(0, hoursLeft - start) / j.hours)) })
  }
  for (const j of done) out.push({ id: j.id, unknown: false, status: 'full' })
  return { jobs: out, ready: out.every(j => j.status === 'full' || j.status === 'in-time'), ends: Math.max(0, ...out.map(j => j.end || 0)) }
}
// a reading is a statement about a moment. Without one the answer is unknown, not zero and not full
export const powerState = reading => reading == null || reading.level == null ? 'unknown' : reading.level >= 0.95 ? 'full' : reading.level >= 0.4 ? 'partial' : 'low'
