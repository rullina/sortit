import { parse, parseList } from '../capture/index.js'
import { contents, locate, ordered } from '../inventory/index.js'
import { guess } from './guess.js'
import { newId } from './store.js'

const normalize = label => label.toLowerCase().replaceAll('\u0451', '\u0435').replace(/\s+/g, ' ').trim()
const lines = text => text.split(/[\n,;]+|\s+\u0438\s+(?=[\u0430-\u044f\u0451a-z])/i).map(s => s.trim()).filter(Boolean)

// As in paste, X3 and fused suffixes such as RX100 or Box3 can be model
// names. A separate lowercase x3 or a multiplication sign denotes quantity.
const modelSuffix = name => /(?:[X\u0425]|\S[x\u0445])\d+$/.test(name)

// A shelf entry names something physically present. Reject questions and plans
// before the list parser drops punctuation and converts zero counts to one.
function uncertain(text) {
  if (/[?\uFF1F]/.test(text)) return true
  const readings = parse(text, {})
  if (!readings.length || readings.some(p => ['find', 'future', 'negated'].includes(p.status))) return true
  const words = normalize(text).match(/[\p{L}']+/gu) || []
  return words.some(w => /^(?:не|нет|нету|вроде|кажется|ли|наверное|может|no|not|never|absent|missing|lost|unknown|uncertain|maybe|perhaps|where|will|plan|tomorrow|later|need|want|without|won't|can't|didn't|haven't)$/.test(w))
}

// Resolve each entry separately. The general list parser collapses repeated labels
// and picks the last matching record, neither is safe for a physical count.
export function shelfReview(inv, place, text, marks = new Map()) {
  const matches = new Map()
  for (const i of inv.items.values()) {
    if (i.retired) continue
    const labels = [i.label, ...(Array.isArray(i.aliases) ? i.aliases : [])]
    for (const key of new Set(labels.filter(x => typeof x === 'string').map(normalize))) {
      if (!matches.has(key)) matches.set(key, [])
      matches.get(key).push(i)
    }
  }
  const typed = new Set(), rows = lines(text).map(raw => {
    const name = raw.replace(/^(?:[-–—•*]|\d+[.)]|\[.?\])\s+/, '').replace(/\.+$/, '').trim()
    if (modelSuffix(name)) return { label: raw, issue: 'conflict' }
    const amount = /(?:[x\u0445\u00d7]\s*\d+|\d+\s?\u0448\u0442)$/i.test(name)
    const zero = /^0+(?:\s|$)|[x\u0445\u00d7]\s*0+(?!\d)|(?:^|\s)0+\s?\u0448\u0442/i.test(name)
    if (zero || uncertain(name)) {
      return { label: raw, issue: 'input' }
    }
    const [row] = parseList(raw, {})
    if (!row || row.said || !Number.isSafeInteger(row.count)) return { label: raw, issue: 'input' }
    const found = matches.get(normalize(row.label)) || []
    // A model name ending in a quantity marker may itself be an existing identity.
    if (matches.has(normalize(name)) && normalize(name) !== normalize(row.label)) return { ...row, issue: 'conflict' }
    if (found.length === 0) return row
    const [i] = found, at = locate(inv, i.id)
    if (found.length > 1 || typed.has(i.id)) return { ...row, issue: 'duplicate' }
    if (normalize(row.label) !== normalize(i.label) || at?.attached || inv.places.get(at?.place)?.type === 'person' || marks.get(i.id) === 'absent' ||
        ((amount || row.count !== 1) && row.count !== (i.count || 1))) return { ...row, issue: 'conflict' }
    typed.add(i.id)
    return { ...row, label: i.label, known: i.id, count: i.count || 1, from: at?.place }
  })
  const here = contents(inv, place).filter(i => !inv.hosts.has(i.id)).map(i => ({
    ...i, duplicate: matches.get(normalize(i.label)).length > 1, at: locate(inv, i.id),
    typed: typed.has(i.id), mark: typed.has(i.id) ? 'seen' : marks.get(i.id)
  }))
  const blocked = rows.some(r => r.issue) || (!!text.trim() && !rows.length)
  const pending = here.filter(i => !i.mark).length
  const all = !text.trim() && !marks.size && here.length > 0 && here.every(i => !inv.doubts.has(i.id) && !i.duplicate)
  return { place, rows, here, pending, all, blocked }
}

// Only the dedicated button may confirm an empty shelf or every listed item.
export function shelfEvents({ place, rows, here, pending, all, blocked }, explicit = false) {
  if (blocked) return []
  const events = []
  const observe = (item, kind) => events.push({ kind, item, place, source: 'round' })
  for (const row of rows) {
    const item = row.known || newId('i')
    if (!row.known) events.push({ kind: 'item.add', item, label: row.label, ...guess(row.label), count: row.count })
    observe(item, 'seen')
  }
  for (const i of here) {
    if (i.typed) continue
    if (i.mark) observe(i.id, i.mark)
    else if (explicit && all) observe(i.id, 'seen')
  }
  if ((events.length || explicit) && (!pending || (explicit && all))) events.push({ kind: 'zone.checked', zone: place })
  return events
}

// A later partial pass must not inherit the earlier walk's completion badge.
export function reopenedShelves(log, inv) {
  const open = new Set()
  for (const { e } of ordered(log)) {
    if (inv.voided.has(e.id)) continue
    if (e.kind === 'zone.checked') open.delete(e.zone)
    else if (e.kind === 'absent' || e.kind === 'seen') open.add(e.place)
  }
  return open
}
