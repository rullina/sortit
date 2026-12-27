// What to start and when, counted backwards from the moment of leaving. Times are estimates and are named so.
import { check, stage } from './index.js'
import { locate } from '../inventory/index.js'
import { plan } from '../equipment/index.js'

export const TIMES = { pick: 1.5, last: 10, unplug: 3 } // minutes: one thing, the last round, one cable
const H = 36e5, M = 6e4
// Reserve time from the last reading. A running timer cannot confirm a new level.
const validLevel = n => Number.isFinite(n) && n >= 0 && n <= 1
export function chargePlan(items, gear, hoursLeft) {
  const batteries = items.filter(i => i.power).map(({ id, power }) => {
    const level = gear.readings.get(id)?.level
    return { id, level: validLevel(level) ? level : null, hours: Number.isFinite(power.hours) && power.hours > 0 ? power.hours : null }
  })
  return { ...plan(batteries, gear.chargers, hoursLeft), chargers: gear.chargers }
}
// A full reading does not free a socket. Starts need not identify a charger,
// so count running devices against every station they could share with this job.
function hasRoom(chargers, on, offered, id) {
  if (!chargers) return true // callers supplying a bare equipment.plan
  const fits = (c, item) => !c.fits || c.fits.includes(item)
  const stations = chargers.filter(c => fits(c, id))
  const free = stations.reduce((n, c) => n + Math.floor(c.channels) - (offered.get(c.id) || 0), 0)
  return [...on].filter(item => stations.some(c => fits(c, item))).length < free
}
// charge: result of equipment.plan for the needed batteries. on: ids already standing on a charger. wash: { dirty: [ids], washing: [[id, ready at]], hours }
// two devices may be joined by a cable when they share a place or both stand in the open. One of them on a shelf says no
export const together = (inv, a, b) => { const [p, q] = [a, b].map(id => locate(inv, id)?.place); return p === q || [p, q].every(x => inv.places.get(x)?.type === 'surface') }
export function prepare(inv, trip, { now, charge = null, on = new Set(), wash = { dirty: [], washing: [], hours: 12 }, links = [], late = () => false }) {
  if (!trip.leaveAt || stage(trip) !== 'pack') return null
  const leave = Date.parse(trip.leaveAt), c = check(inv, trip), missing = c.missing.map(m => m.item), tail = c.missing.filter(late).map(m => m.item), first = missing.filter(id => !tail.includes(id)), steps = []
  const add = (id, by, items, more) => steps.push({ id, by, items, late: by < now, ...more }), min = n => Math.ceil(n) * M
  const lastAt = leave - Math.max(TIMES.last, tail.length * TIMES.pick) * M
  const plugged = links.filter(l => { const [a, b] = [l.from, l.to].map(p => p.split('.')[0]); return [a, b, l.id].some(id => missing.includes(id)) && together(inv, a, b) })
  const pickAt = lastAt - min(first.length * TIMES.pick), plugAt = pickAt - min(plugged.length * TIMES.unplug)
  if (charge) {
    const jobs = charge.jobs
    const idle = j => !on.has(j.id) && missing.includes(j.id)
    const start = jobs.filter(j => (j.status === 'in-time' || j.status === 'late') && idle(j))
    const short = jobs.filter(j => j.status === 'late')
    const verify = jobs.filter(j => j.status === 'no-charger' || j.status === 'unknown-time' || j.status === 'in-time' && !idle(j))
    if (start.length) {
      const base = Math.max(now, leave - charge.ends * H), offered = new Map()
      const queue = start.map(j => {
        const waiting = j.start > 0 || !hasRoom(charge.chargers, on, offered, j.id)
        if (!waiting) offered.set(j.charger, (offered.get(j.charger) || 0) + 1)
        return { item: j.id, by: base + j.start * H, unknown: j.unknown, waiting }
      })
      const by = Math.min(...queue.map(j => j.by)), waiting = queue.every(j => j.waiting)
      const next = queue.filter(j => j.by === by && j.waiting === waiting)
      add('charge', by, next.map(j => j.item), { queue, waiting, unknown: next.filter(j => j.unknown).map(j => j.item), short: [] })
    }
    if (short.length) add('short', now, short.map(j => j.id), { short: short.map(j => ({ id: j.id, reach: j.unknown || !validLevel(j.reach) ? null : j.reach })), late: true })
    if (verify.length) add('verify', now, verify.map(j => j.id), {
      jobs: verify.map(({ id, status, unknown }) => ({ id, status, unknown })),
      late: verify.some(j => j.status !== 'in-time')
    })
  }
  if (wash.dirty.length) add('wash', pickAt - wash.hours * H, wash.dirty)
  const wet = wash.washing.filter(([, at]) => at > pickAt); if (wet.length) add('wet', now, wet.map(x => x[0]), { late: true })
  if (plugged.length) add('unplug', plugAt, plugged.map(l => l.id))
  if (first.length) add('pick', pickAt, first, { minutes: Math.ceil(first.length * TIMES.pick) })
  if (tail.length) add('last', lastAt, tail)
  steps.sort((a, b) => a.by - b.by)
  return { leave, steps, next: steps[0] || null, late: steps.some(s => s.late), done: !steps.length }
}

// ---- two trips that want the same thing at the same time
export const span = trip => { if (!trip.leaveAt) return null; const from = Date.parse(trip.leaveAt); return [from, from + (trip.nights ? trip.nights * 24 : 6) * H] }
export function conflicts(trip, trips) {
  const mine = span(trip), out = []; if (!mine) return out
  for (const t of trips) {
    if (t.id === trip.id || t.closed || t.home) continue
    const other = span(t), gone = t.departed.size > 0; if (!other || !gone && (other[0] >= mine[1] || mine[0] >= other[1]) || gone && other[1] <= mine[0]) continue
    const items = trip.need.filter(id => (gone ? [...t.departed.values()].at(-1).took : t.need).includes(id)), bag = !!trip.bag && trip.bag === t.bag
    if (items.length || bag) out.push({ trip: t.id, title: t.title, items, bag, gone })
  }
  return out
}
