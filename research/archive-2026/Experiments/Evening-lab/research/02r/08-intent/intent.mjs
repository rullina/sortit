import { parse } from '../../../capture/index.js'
import { whenSaid } from '../../../capture/notes.js'
import fixture from '../../../contracts/v1/room-trip.json' with { type: 'json' }
import w from './lexicon.json' with { type: 'json' }

export const sample = fixture.events.find(e => e.id === 'obs2').utterance
export const ambiguous = fixture.capture.ambiguous.utterance
export const join = (...words) => words.join(' ')
export const limit = 160
const normal = s => s.toLowerCase().trim().replace(/[ \t]+/g, ' ')
const label = name => name[0].toUpperCase() + name.slice(1)

export function context(second = false) {
  const cables = fixture.capture.ambiguous.candidates.map((id, i) => ({
    id, label: label(w.cable) + ' ' + w.prefix.toUpperCase() + '0' + (i + 1),
    aliases: [join(w.black, w.cable)]
  }))
  const items = [...fixture.items, ...cables, { id: 'cam', label: label(w.camera) + ' ' + w.suffix.toUpperCase() }]
  const places = [...fixture.places, { id: 'desk', label: label(w.desk), parent: 'room' }]
  if (second) places.push({ id: 'cab2', label: label(w.cabinet) + ' 02', parent: 'room' },
    { id: 't03', label: label(w.shelf) + ' 03', parent: 'cab2' })
  return { items: items.filter(i => !i.retired), places: places.filter(p => p.parent) }
}

// Reproduce Command's text preparation and all-ready gate only. Never import the app or its store.
export function current(text, ctx) {
  const said = whenSaid(text, new Date(2026, 0, 14, 21).getTime())
  const rows = text.trim() ? parse(said.at == null ? text : said.rest, ctx) : []
  const ok = rows.length > 0 && rows.every(r => r.status === 'ready')
  return { rows, events: ok ? rows.map(r => r.event) : [], dated: said.at != null }
}

const itemForms = { head: [w.head, w.headNom], stand: [w.stand], cam: [w.camera, w.cameraAcc] }
function itemsAt(slot, ctx) {
  return ctx.items.filter(item => [item.label, ...(item.aliases || []), ...(itemForms[item.id] || []),
    ...(fixture.capture.ambiguous.candidates.includes(item.id) ? [w.cable] : [])].some(name => normal(name) === slot))
}

// A numbered shelf can only be grounded in its stated parent. No implicit home.
function destinations(ctx) {
  const out = new Map()
  function add(key, place) {
    if (!out.has(key)) out.set(key, new Set())
    out.get(key).add(place)
  }
  for (const p of ctx.places) {
    if (p.id === 'bag' || p.id === 'front') add(join(w.inside, normal(p.label)), p)
    if (p.id === 'desk') for (const name of [w.desk, w.deskLoc]) add(join(w.on, name), p)
    if (normal(p.label).startsWith(w.cabinet + ' ')) {
      const number = normal(p.label).split(' ').at(-1)
      for (const form of [w.cabinet, w.cabinetLoc]) {
        for (const n of ['', number, String(+number)]) add(join(w.inside, form, n).trim(), p)
      }
    }
  }
  const outer = [...out]
  for (const p of ctx.places.filter(p => normal(p.label) === w.shelf + ' 03')) {
    const shelves = [join(w.on, w.third, w.shelfAcc)]
    for (const form of [w.shelfAcc, w.shelfLoc]) {
      for (const n of ['3', '03']) shelves.push(join(w.on, form, n))
    }
    for (const shelf of shelves) {
      add(shelf, p)
      for (const [key, matches] of outer) {
        if ([...matches].some(m => m.id === p.parent)) add(join(key, shelf), p)
      }
    }
  }
  return out
}

function clause(text, ctx, places) {
  const clean = normal(text)
  const tokens = clean.split(' ')
  const any = words => tokens.some(t => words.includes(t))
  const hold = (status, reason, extra) => ({ text, status, reason, ...extra })
  if (clean.includes('?') || any([...w.search, w.what, w.question])) return hold('find', 'A question is not a sighting.')
  if (any([w.no, ...w.negations])) return hold('negated', 'A denial or loss cannot confirm a place.')
  if (any(w.future)) return hold('future', 'A plan gives no evidence of a completed move.')
  if (any([w.would, w.perhaps, w.seems])) return hold('uncertain', 'Conditional or uncertain wording. Check the item first.')
  if (any([w.under, w.near])) return hold('relation', 'Nearby does not establish containment.')
  const verb = tokens.filter(t => [w.put, w.stored, w.lies, w.replaced].includes(t))
  if (verb.length !== 1) return hold('review', 'Use one explicit move or sighting per sentence.')
  const split = tokens.findIndex(t => [w.inside, w.on].includes(t))
  const action = tokens.indexOf(verb[0])
  // A fronted destination must be followed by the verb and a complete item.
  const boundary = split < 0 ? tokens.length : split
  const fronted = split === 0
  if (!fronted && action !== 0 && action !== boundary - 1) {
    return hold('review', 'Keep the item and action together.')
  }
  const subject = fronted ? tokens.slice(action + 1) : tokens.slice(0, boundary).filter(t => t !== verb[0])
  const dest = fronted ? tokens.slice(0, action).join(' ') : tokens.slice(boundary).join(' ')
  const items = itemsAt(subject.join(' '), ctx)
  const matches = [...(places.get(dest) || [])]
  const start = fronted || action === 0 ? action + 1 : 0
  const candidates = { items, places: matches, start, count: subject.length }
  if (!items.length) return hold('unknown', 'The complete item name must match a known label.', candidates)
  if (items.length > 1) return hold('pending', 'Choose one physical item. Matching color is insufficient.', candidates)
  if (!matches.length && any([w.shelf, w.shelfAcc, w.shelfLoc])) {
    return hold('pending', 'Which shelf number? Give an existing number and check the cabinet.', candidates)
  }
  if (matches.length !== 1) return hold('pending', matches.length
    ? 'Several destinations match. Add the cabinet number.'
    : 'Give one known destination. Check its number and spelling.', candidates)
  return { text, status: 'ready', ...candidates, event: { kind: 'seen', item: items[0].id, place: matches[0].id } }
}

export function chooseItem(row, id) {
  if (row.status !== 'pending' || row.items.length < 2) return null
  const item = row.items.find(i => i.id === id)
  if (!item) return null
  const tokens = row.text.trim().split(/[ \t]+/)
  tokens.splice(row.start, row.count, item.label)
  return tokens.join(' ')
}

export function trial(text, ctx) {
  const stop = (status, reason) => ({ rows: [{ status, reason }], events: [] })
  if (!text.trim()) return stop('empty', 'Choose a phrase to start.')
  if (text.length > limit || /[\r\n]/.test(text)) return stop('review', 'Use one short line.')
  const { at } = whenSaid(text, new Date(2026, 0, 14, 21).getTime())
  if (at != null) return stop('dated', 'Check the time separately before proposing a move.')
  const segments = text.trim().replace(/\.$/, '').split(/[.;]/)
  if (segments.length > 4 || segments.some(s => !s.trim())) return stop('review', 'Use one to four complete sentences.')
  const places = destinations(ctx)
  const rows = segments.map(s => clause(s.trim(), ctx, places))
  const allReady = rows.every(r => r.status === 'ready')
  const repeated = new Set(rows.map(r => r.event?.item).filter(Boolean)).size < rows.filter(r => r.event).length
  if (repeated || !allReady) {
    // Never expose a ready sub-event from a rejected batch.
    for (const row of rows) if (row.event) {
      delete row.event
      row.status = 'held'
      row.reason = repeated ? 'One item appears twice. Clarify the correction.' : 'Another sentence needs review. The whole batch is held.'
    }
    return { rows, events: [] }
  }
  return { rows, events: rows.map(r => r.event) }
}

export function compare(text, second = false) {
  const ctx = context(second)
  if (text.length > limit || /[\r\n]/.test(text)) return { current: { rows: [{ status: 'notes' }], events: [] }, trial: trial(text, ctx) }
  return { current: current(text, ctx), trial: trial(text, ctx) }
}
