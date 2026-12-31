// A long dictated text, said on the way and pasted later. Sentence by sentence it becomes proposals with the time they are about.
// Like every part of this module it never writes: the form shows each line before anything is saved.
import { neat, parse } from './index.js'
import { isTrip } from './plan.js'
import { parseLoan } from './loan.js'
import { heard } from '../care/clothes.js'

const UNITS = { один: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, пару: 2, полтора: 1.5 }
const DAYS = [['воскресен', 0], ['понедельник', 1], ['вторник', 2], ['сред', 3], ['четверг', 4], ['пятниц', 5], ['суббот', 6]], PART = { утром: 9, днем: 14, вечером: 20, ночью: 23 }
const E = '(?=[\\s,.:;!)\\]-]|$)', B = '(?:^|[\\s,(\\[])'
// what time a sentence is about. { at: ms | null, sure: a clock time was said, rest: text without those words }
export function whenSaid(text, now = Date.now()) {
  let rest = text, day = null, time = null, at = null; const flat = () => rest.toLowerCase().replaceAll('ё', 'е')
  const cut = re => { const m = flat().match(re); if (m) rest = (rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length)); return m }, back = d => { const x = new Date(now); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - d); return x }
  let m
  if (m = cut(new RegExp(`${B}(\\d+|${Object.keys(UNITS).join('|')})\\s+(минут|час)[а-я]*\\s+назад${E}`))) at = now - (UNITS[m[1]] ?? +m[1]) * (m[2] === 'час' ? 36e5 : 6e4)
  else if (m = cut(new RegExp(`${B}(час|полчаса)\\s+назад${E}`))) at = now - (m[1] === 'час' ? 36e5 : 18e5)
  else if (cut(new RegExp(`${B}только что${E}`))) at = now
  if (at != null) return { at, sure: true, rest: tidy(rest) }
  if (m = cut(/(?:^|[\s[(])(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?=[\s,\])]|$)/)) { const y = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : new Date(now).getFullYear(), d = new Date(y, +m[2] - 1, +m[1]); if (+m[2] >= 1 && +m[2] <= 12 && +m[1] <= 31) { if (!m[3] && d > now) d.setFullYear(y - 1); day = d } else return { at: null, sure: false, rest: text } }
  else if (cut(new RegExp(`${B}позавчера${E}`))) day = back(2); else if (cut(new RegExp(`${B}вчера${E}`))) day = back(1); else if (cut(new RegExp(`${B}сегодня${E}`))) day = back(0)
  else for (const [w, d] of DAYS) if (cut(new RegExp(`${B}во?\\s+(?:прошл[а-я]+\\s+)?${w}[а-я]{0,2}${E}`))) { day = back((new Date(now).getDay() - d + 7) % 7 || 7); break }
  if (m = cut(new RegExp(`(?:^|[\\s,\\[(])(?:в\\s+)?(\\d{1,2}):(\\d{2})(?::\\d{2})?${E}`)) || cut(new RegExp(`${B}в\\s+(\\d{1,2})\\s*()(?:час[а-я]*)?\\s*(утра|дня|вечера)${E}`))) { let h = +m[1]; if ((m[3] === 'дня' || m[3] === 'вечера') && h < 12) h += 12; if (h < 24 && +(m[2] || 0) < 60) time = [h, +(m[2] || 0)] }
  const part = cut(new RegExp(`${B}(${Object.keys(PART).join('|')})${E}`)); if (!day && !time && !part) return { at: null, sure: false, rest: text }
  const d = new Date(day || back(0)), [h, mi] = time || [part ? PART[part[1]] : 12, 0]; d.setHours(h, mi, 0, 0); if (!day && d > now) d.setDate(d.getDate() - 1)
  return { at: Math.min(+d, now), sure: !!time, rest: tidy(rest) }
}
const tidy = s => s.replace(/[[\]()]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.:;–—-]+/, '').replace(/\s+([,.!?])/g, '$1').trim()
// sentences, without breaking 14.05 or "и т.д."
const sentences = text => text.replace(/\r/g, '').split(/\n+|(?<=[.!?;])\s+(?=[^\s])/).map(s => s.trim()).filter(s => /[a-zа-яё]/i.test(s))
const PRONOUN = /(^|\s)(ее|её|его|их)(?=[\s,.!]|$)/i, OPEN = /^\s*(а\s+)?(нет|потом|затем|еще|ещё|и|ну|короче|так|значит|слушай|запиши|отметь)(\s*[,:]?\s+)/i

// "купил отвёртку" names an Отвёртка. A guess, the form lets it be corrected
export function called(name, text) {
  const own = text.match(/[a-zа-яё0-9-]+/gi) || [], back = w => own.find(o => o.toLowerCase().replaceAll('ё', 'е') === w) || w
  const s = name.split(' ').map(back).map(w => w.length < 4 ? w : w.replace(/ую$/, 'ая').replace(/юю$/, 'яя').replace(/([^аеиоуыэюяё])у$/i, '$1а').replace(/([ьийлнр])ю$/i, '$1я')).join(' '); return neat(s)
}
// talk that is not about things
const TALK = /^(приш|уш[еёл]|поех|приех|прилет|вернулс|поел|позавтрак|поужин|лег |легла|проснул|устал|сделал|был[аи]?( |$)|дума|пош[её]л|пошла|вышел|вышла|работал|поработал|смотрел|звонил|да$|нет$|ок)/i
// rows: { text, at, kind: 'move' | 'loan' | 'cloth' | 'trip' | 'new' | 'skip', ... }. ready rows carry what is needed to write them
export function readNotes(text, { items = [], places = [], people = [], wearable = () => false, now = Date.now() } = {}) {
  const rows = []; let last = null, day = null
  // one sentence may hold a loan, laundry and plain moves. A part without its own verb belongs to its neighbour
  const named = t => parse(t, { items, places }).flatMap(p => p.items || []), clauses = line => {
    const out = []; let bare = ''
    for (const c of line.split(/,\s+|\s+а\s+(?=[^,]*\s)/).map(x => x.trim()).filter(Boolean)) {
      const prev = out.at(-1), t = bare ? `${bare}, ${c}` : c, loan = parseLoan(c, { items: items.filter(i => !i.owner), people, now }), state = heard(c), cloth = state ? [...new Set(named(t))].filter(wearable) : []
      if (/^(до|на)\s/i.test(c) && prev?.loan && !named(c).length) { const l = parseLoan(`${prev.text} ${c}`, { items: items.filter(i => !i.owner), people, now }); if (l) Object.assign(prev, { loan: l, text: `${prev.text}, ${c}` }); continue }
      if (loan) { if (bare) out.push({ text: bare }); out.push({ text: c, loan }) } else if (cloth.length) out.push({ text: t, cloth, state })
      else if (!/\s(в|во|на|под|за|у|к)\s/i.test(' ' + c) && named(c).length && !parse(c, { items, places })[0].verb) { if (prev?.loan && prev.loan.dir === 'out' && !bare) { const [one] = named(c); out.push({ text: c, loan: { ...prev.loan, item: one.id, name: '', options: [] } }) } else { bare = t } continue }
      else if (prev && !prev.loan && !prev.cloth && !bare) prev.text += ', ' + c; else out.push({ text: t })
      bare = ''
    }
    if (bare) { const p = out.at(-1); if (p && !p.loan && !p.cloth) p.text += ', ' + bare; else out.push({ text: bare }) }
    return out
  }
  for (const said of sentences(text)) {
    const w = whenSaid(said, now), at = w.at ?? day; if (w.at != null) day = w.at // a time holds until another one is said
    let line = w.rest; for (let n = 0; n < 3 && OPEN.test(line); n++) line = line.replace(OPEN, '')
    if (!/[a-zа-яё]/i.test(line)) continue
    if (PRONOUN.test(line) && last) line = line.replace(PRONOUN, `$1${last.label}`)
    const start = rows.length, row = { text: said, at: at ?? null }, add = o => rows.push({ ...row, id: rows.length, ...o })
    if (/\?\s*$/.test(line)) { add({ kind: 'skip', why: 'question' }); continue }
    const units = clauses(line), special = units.some(u => u.loan || u.cloth); if (!special && isTrip(line) && !parse(line, { items, places }).some(p => p.status === 'ready')) { add({ kind: 'trip', phrase: said, ready: true }); continue }
    for (const u of special ? units : [{ text: line }]) {
      if (u.loan) { add({ kind: 'loan', loan: u.loan, part: u.text, ready: !!u.loan.item || !!u.loan.name && !u.loan.options.length }); if (u.loan.item) last = items.find(i => i.id === u.loan.item); continue }
      if (u.cloth) { add({ kind: 'cloth', state: u.state, items: u.cloth.map(i => i.id), part: u.text, ready: true }); last = u.cloth.at(-1); continue }
      for (const p of parse(u.text, { items, places })) {
        if (p.items?.length === 1) last = p.items[0]
        if (p.status === 'ready') add({ kind: 'move', ready: true, event: p.event, items: p.items.map(i => i.id), places: (p.places || []).map(x => x.id), part: p.text })
        else if (p.status === 'pending' && p.ask !== 'host') add({ kind: 'move', ready: false, event: null, items: p.items.map(i => i.id), places: (p.places || []).map(x => x.id), missing: p.missing, part: p.text })
        else if ((p.status === 'new' || p.status === 'unknown') && p.name && !TALK.test(p.name)) add({ kind: 'new', ready: false, name: called(p.name, u.text), places: (p.places || []).map(x => x.id), part: p.text })
        else if (p.status === 'negated' && p.items.length === 1) add({ kind: 'lost', ready: true, items: [p.items[0].id], part: p.text })
        else if (p.status === 'future' || p.items?.length) add({ kind: 'skip', why: p.status === 'future' ? 'plan' : 'unclear', part: p.text })
      }
    }
    if (rows.length === start) add({ kind: 'skip', why: 'unclear' })
  }
  return rows
}
