import { parse, parseList } from '../capture/index.js'
import { locate } from '../inventory/index.js'
import { guess } from './guess.js'
import { newId } from './store.js'

const norm = s => s.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim()

// Recover the literal item name before parseList interprets a model suffix
// as a quantity. Only the place span reported by that parser may be removed.
function literalName(line, said) {
  const raw = line.replace(/^(?:[-–—•*]|\d+[.)]|\[.?\])\s+/, '').replace(/[.,;]+$/, '').trim()
  const name = said && raw.endsWith(said) ? raw.slice(0, -said.length).replace(/\s*[,;:\t–—-]?\s*$/, '') : raw
  return name.replace(/[.,;]+$/, '').trim()
}

// Parse each source line separately. The shared parser combines equal names
// across lines and chooses a single existing ID, both unsafe in this dialog.
export function pasteRows(text, inv) {
  const places = [...inv.places.values()].filter(p => p.parent && p.type !== 'person')
  const matches = new Map()
  for (const item of inv.items.values()) {
    if (item.retired) continue
    const key = norm(item.label)
    if (!matches.has(key)) matches.set(key, [])
    matches.get(key).push(item)
  }
  const rows = []
  const uncertain = s => /[?]|(?:^|\s)(?:не|кажется|вроде|наверное|возможно)(?:\s|$)/i.test(s) ||
    parse(s, {}).some(p => ['find', 'future', 'negated'].includes(p.status))
  let header = ''
  for (const [index, raw] of text.split(/\r\n?|\n/).entries()) {
    const line = raw.trim()
    if (!line) continue
    if (line.endsWith(':')) { header = uncertain(line.slice(0, -1)) ? '' : line; continue }
    const [row] = parseList(line, { places })
    const literal = literalName(line, row?.said)
    const zero = /[xх×]\s*0+(?!\d)|(?<!\d)0+\s*шт|^0+(?:\s|$)/i.test(literal)
    const exact = matches.has(norm(literal))
    // Do not turn a new model code (Camera X3, RX100, Box3) into stock.
    // A separate lowercase x3 or multiplication sign still denotes quantity.
    const model = !exact && /(?:[XХ]|\S[xх])\d+$/.test(literal)
    const invalid = !row || !Number.isSafeInteger(row.count) || zero || model
    if (invalid || uncertain(line)) {
      rows.push({ line: index + 1, label: line, blocked: true, matches: [] })
      continue
    }
    // An unresolved inline description must never fall back to a header.
    const inline = /,|\s(?:в|во|на|под|за|у|около|возле|внутри)\s/i.test(line)
    const [proposal] = header && !row.said && !inline ? parseList(header + '\n' + line, { places }) : [row]
    // A literal known name wins over a different counted name, even when
    // both exist. Keep the default Skip until an ID is explicitly selected.
    const label = exact ? literal : proposal.label
    const quantity = exact ? 1 : proposal.count
    const choices = (matches.get(norm(label)) || []).map(item => {
      const last = locate(inv, item.id), count = item.count ?? 1
      return { id: item.id, count, last: last?.doubt ? null : last?.place, disabled: !!last?.attached || count !== quantity }
    })
    rows.push({ ...proposal, label, count: quantity, line: index + 1, matches: choices })
  }
  return rows
}

// Keep choices above an edit. Below it, a header, row number or identity may change.
export function editPaste(draft, text, inv) {
  const picks = {}
  const before = draft.text.split(/\r\n?|\n/), after = text.split(/\r\n?|\n/)
  if (draft.inv === inv) {
    for (let i = 0; i < before.length && before[i] === after[i]; i++) {
      if (draft.picks[i + 1]) picks[i + 1] = draft.picks[i + 1]
    }
  }
  const reset = Object.keys(picks).length < Object.keys(draft.picks).length
  return { text, inv, picks, reset: reset || draft.reset }
}

// By default only unmatched new records are included. Existing IDs need
// an explicit choice and a destination. A location never sets a usual home.
export function reviewPaste(rows, picks) {
  const used = new Set()
  const preview = rows.map(row => {
    const pick = picks[row.line]
    const target = pick?.target ?? (row.matches.length || row.blocked ? '' : 'new')
    const place = pick?.place ?? row.place ?? ''
    const item = target.startsWith('id:') ? target.slice(3) : null
    const conflict = item && used.has(item)
    if (item) used.add(item)
    return { ...row, target, item, place, conflict }
  })
  const chosen = preview.filter(r => r.target)
  const ready = chosen.length > 0 && chosen.every(r => !r.blocked && (r.target === 'new' ||
    (r.place && !r.conflict && r.matches.some(i => i.id === r.item && !i.disabled))))
  const fresh = chosen.filter(r => !r.item).length
  return { preview, ready, used, fresh, moved: chosen.length - fresh, skipped: rows.length - chosen.length }
}

export function pasteEvents({ preview, ready }, category) {
  if (!ready) return []
  return preview.filter(r => r.target).flatMap(r => {
    const item = r.item || newId('i'), events = []
    if (!r.item) events.push({ kind: 'item.add', item, label: r.label, ...guess(r.label),
      ...(category.trim() ? { category: category.trim() } : {}), home: null, count: r.count })
    if (r.place) events.push({ kind: 'seen', item, place: r.place, source: 'tap' })
    return events
  })
}

// Another tab can write before its storage event reaches this dialog.
// Refresh the view before sending. Never replay an old choice on new data.
export function submitPaste(app, draft, review, category, note) {
  if (!review.ready) return 'rejected'
  app.store.sync()
  if (app.store.trouble === 'read' || app.store.view.inv !== draft.inv) return 'stale'
  return app.send(pasteEvents(review, category), note) ? 'sent' : 'rejected'
}
