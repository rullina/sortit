// Things that run out. The amount is the ordinary count of a thing, its history is the log itself.
//   item.add / item.edit { item, count, supply: { min } }   buy.add { buy, label }   buy.done { buy }   buy.drop { buy }
import { ordered } from '../inventory/index.js'
import { stems } from '../capture/index.js'

const DAY = 864e5
export function foldSupplies(events) {
  const items = new Map(), wants = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  for (const { e, t } of ordered(events)) { if (voided.has(e.id)) continue
    if (e.kind === 'item.add') items.set(e.item, { id: e.item, label: e.label, n: 1, min: null, points: [] })
    if (e.kind === 'item.retire') items.delete(e.item)
    const s = items.get(e.item); if (s && (e.kind === 'item.add' || e.kind === 'item.edit')) { if (e.label) s.label = e.label; if (e.count != null) { s.n = e.count; s.points.push([Date.parse(t), e.count]) } if (e.supply !== undefined) s.min = e.supply ? e.supply.min ?? 0 : null }
    if (e.kind === 'buy.add') wants.set(e.buy, { id: e.buy, label: e.label, at: t }); if (e.kind === 'buy.done' || e.kind === 'buy.drop') wants.delete(e.buy) }
  return { list: [...items.values()].filter(s => s.min != null).map(s => ({ ...s, low: s.n <= s.min, until: lasts(s) })), wants: [...wants.values()] }
}
// when it runs out at the pace seen so far. Two uses over three days are the least that says anything
export function lasts({ points, n }) {
  let used = 0, times = 0; for (let i = 1; i < points.length; i++) if (points[i][1] < points[i - 1][1]) { used += points[i - 1][1] - points[i][1]; times++ }
  const span = points.length ? points.at(-1)[0] - points[0][0] : 0; return n > 0 && times > 1 && span >= 3 * DAY ? points.at(-1)[0] + n / used * span : null
}
// what was bought last time is the best guess for the next time
export const usualBuy = s => { for (let i = s.points.length - 1; i > 0; i--) if (s.points[i][1] > s.points[i - 1][1]) return s.points[i][1] - s.points[i - 1][1]; return Math.max(1, s.min * 2 || 1) }

// ---- told in words: "кончились салфетки", "осталось 2 батарейки", "купил батарейки 8 шт", "купить изоленту и мыло"
const NUM = { один: 1, одна: 1, одно: 1, два: 2, две: 2, пара: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10 }, UNIT = '(?:шт\\S*|пач\\S*|рулон\\S*|упаков\\S*|бутыл\\S*|флакон\\S*|короб\\S*)?'
function amount(text) { const m = new RegExp(`(?:^|\\s)(\\d{1,4}|${Object.keys(NUM).join('|')})\\s*${UNIT}(?=\\s|$)`).exec(text); return m ? { n: NUM[m[1]] ?? +m[1], rest: (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim() } : { n: null, rest: text.trim() } }
const near = (a, b) => { if (a === b) return true; const n = Math.min(a.length, b.length); let k = 0; while (k < n && a[k] === b[k]) k++; return k >= 5 && k >= n - 2 } // батареек, батарейки
function matchesFor(name, items) {
  const want = stems(name).filter(s => s.length > 1)
  if (!want.length) return []
  return items.filter(i => {
    const own = stems([i.label, ...(i.aliases || [])].join(' '))
    return want.every(w => own.some(o => near(w, o)))
  })
}
export function findOne(name, items) {
  const matches = matchesFor(name, items)
  return matches.length === 1 ? matches[0] : null
}
// "купить лампочку" is a lamp in the list. Only the clear endings are changed
const plain = s => s.split(/\s+/).map(w => w.replace(/ую$/, 'ая').replace(/юю$/, 'яя').replace(/([бвгджзйклмнпрстфхцчшщ])у$/, '$1а').replace(/([влмнрьч])ю$/, '$1я')).join(' ')
export function hearSupply(text, items, { wants = [], includeAmbiguous = false } = {}) {
  // Never send an ambiguous purchase to the unknown-item or shopping-list fallback.
  function resolve(kind, name, n) {
    if (!name) return null
    const hits = matchesFor(name, items)
    const matches = kind === 'bought' && !hits.length ? matchesFor(name, wants) : hits
    if (matches.length > 1) return includeAmbiguous ? { kind: 'ambiguous', name, matches } : null
    const item = hits[0] ?? null
    if (kind === 'left') return item && { kind, item, n }
    return { kind, item, n, name }
  }
  const t = text.toLowerCase().replaceAll('ё', 'е').replace(/[.!]+\s*$/, '').trim(); if (/\?/.test(t) || /(^|\s)не\s/.test(t)) return null
  let m = /^(?:у меня\s+)?(?:все\s+)?(?:за)?кончил[а-я]*\s+(.+)$/.exec(t) || /^(.+?)\s+(?:за)?кончил[а-я]*$/.exec(t); if (m) return resolve('left', m[1], 0)
  m = /^остал[а-я]*\s+(?:всего\s+)?(.+)$/.exec(t) || /^(.+?)\s+остал[а-я]*\s+(.+)$/.exec(t); if (m) { const { n, rest } = amount(m.slice(1).join(' ')); return n == null ? null : resolve('left', rest, n) }
  m = /^(?:я\s+)?(?:до)?купил[аи]?\s+(.+)$/.exec(t); if (m) { const { n, rest } = amount(m[1]); return resolve('bought', rest, n) }
  m = /^(?:надо|нужно)?\s*(?:бы\s+)?(?:до)?купить\s*:?\s+(.+)$/.exec(t); if (m) { const raw = text.trim().slice(-m[1].length).replace(/[.!]+\s*$/, ''); return { kind: 'want', names: raw.split(/\s*,\s*|\s+и\s+/).map(s => plain(s.trim())).filter(Boolean) } }
  return null
}
