// Direct loan observations only. Never infer a handoff from an attachment or a trip.
import { locate, ordered } from '../inventory/index.js'
import { newId } from './store.js'
import { guess, lookOf } from './guess.js'

const isPerson = p => p?.type === 'person' && p.id !== 'me'
export const peopleOf = inv => [...inv.places.values()].filter(isPerson)
export const nameKey = name => name.trim().toLowerCase()

export function loans(inv, now) {
  const list = []
  for (const i of inv.items.values()) {
    if (i.retired) continue
    const p = inv.places.get(locate(inv, i.id)?.place)
    if (!i.owner && !isPerson(p)) continue
    const due = i.due || null
    list.push({ item: i.id, dir: i.owner ? 'in' : 'out', who: i.owner || p.label, due, late: !!due && Date.parse(due) < now })
  }
  const deadline = l => Number.isFinite(Date.parse(l.due)) ? Date.parse(l.due) : Infinity
  return list.sort((a, b) => deadline(a) - deadline(b))
}

// Retired records still need distinct identities in history.
export function loanNames(inv) {
  const seen = new Set(), repeated = new Set()
  for (const i of inv.items.values()) {
    const key = nameKey(i.label)
    if (seen.has(key)) repeated.add(key)
    seen.add(key)
  }
  return i => repeated.has(nameKey(i.label)) ? i.label + ' · #' + i.id : i.label
}

// The notes importer supplies a shared map for people added in the same batch.
export function lendEvents(inv, { item, name, who, due = null, utterance, at }, people = new Map()) {
  const key = nameKey(who), old = peopleOf(inv).find(p => nameKey(p.label) === key)?.id || people.get(key)
  const place = old || newId('who'), id = item || newId('i')
  people.set(key, place)
  const events = []
  if (!old) events.push({ kind: 'place.add', place, parent: null, label: who, type: 'person' })
  if (!item) events.push({ kind: 'item.add', item: id, label: name, ...guess(name) })
  events.push({ kind: 'seen', item: id, place, source: 'tap', ...(utterance ? { utterance } : {}) }, { kind: 'item.edit', item: id, due })
  return at ? events.map(e => ({ ...e, at })) : events
}

export function borrowEvents({ name, who, due = null, place }) {
  const item = newId('i')
  const events = [{ kind: 'item.add', item, label: name, category: 'Чужое', look: lookOf(name), owner: who, due }]
  if (place) events.push({ kind: 'seen', item, place, source: 'tap' })
  return events
}

// The store caches each projection until the log changes. Pin the one the user
// reviewed, including all attached hosts, places and names, even across redraws.
export const loanContext = app => ({ inv: app.inv, generation: app.store.gen })
export const currentLoanContext = (store, start) => start.generation === store.gen && start.inv === store.view.inv
export function checkLoanContext(store, start) {
  store.sync()
  return store.trouble !== 'read' && currentLoanContext(store, start)
}

// A return is one undoable action, including the due date. A bag is not a packing check.
export function returnEvents(inv, item, place) {
  const i = inv.items.get(item)
  if (!i || i.retired) return []
  if (i.owner) return place ? [] : [{ kind: 'item.retire', item, evidence: 'loan-return' }]
  const destination = inv.places.get(place)
  if (!destination || destination.type === 'person' || !isPerson(inv.places.get(locate(inv, item)?.place))) return []
  return [{ kind: 'seen', item, place, source: 'tap', evidence: 'loan-return' }, { kind: 'item.edit', item, due: null }]
}

// Only explicit returns get that label. Older observations and generic retirements
// show the recorded change, since they cannot prove a return.
export function loanHistory(log, inv) {
  const rows = [], holders = new Map(), people = new Map(), used = new Set()
  const hosts = new Map()
  const holderOf = item => {
    const visited = new Set()
    while (hosts.has(item) && !visited.has(item)) {
      visited.add(item)
      item = hosts.get(item)
    }
    return holders.get(item)
  }
  const sightings = new Set()
  for (const list of inv.sightings.values()) for (const s of list) sightings.add(s.id)
  for (const { e } of ordered(log)) {
    if (inv.voided.has(e.id) || used.has(e.id)) continue
    used.add(e.id)
    if (e.kind === 'place.add' && isPerson({ id: e.place, type: e.type })) people.set(e.place, e.label)
    if (e.kind === 'place.edit' && people.has(e.place) && e.label) people.set(e.place, e.label)
    if (e.kind === 'place.retire') people.delete(e.place)
    const item = e.item, i = inv.items.get(item)
    if (!i) continue
    if (e.kind === 'attached') hosts.set(item, e.to)
    if (e.kind === 'detached' || e.kind === 'item.retire') hosts.delete(item)
    const row = { id: e.id, item, at: e.at || e.received || null }
    if (e.kind === 'item.add' && e.owner) rows.push({ ...row, action: 'in', who: e.owner, due: e.due })
    if (e.kind === 'item.retire' && i.retired === e.id && (i.owner || holders.has(item))) {
      rows.push({ ...row, action: i.owner && e.evidence === 'loan-return' ? 'given' : 'retired', who: i.owner || holders.get(item).who })
      holders.delete(item)
    }
    if (e.kind === 'item.edit' && holders.has(item) && e.due !== undefined) holders.get(item).due = e.due
    if (!sightings.has(e.id)) continue
    const returned = e.evidence === 'loan-return'
    const previous = returned ? holderOf(item) : holders.get(item)
    hosts.delete(item)
    if (i.owner) continue
    const who = people.get(e.place)
    if (who) {
      const loan = { ...row, action: 'out', who }
      holders.set(item, loan)
      rows.push(loan)
    } else if (previous || returned) {
      rows.push({ ...row, action: returned ? 'back' : 'seen', place: e.place, who: previous?.who })
      holders.delete(item)
    }
  }
  return rows.reverse()
}
