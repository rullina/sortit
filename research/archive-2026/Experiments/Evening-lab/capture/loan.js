// A loan said in one phrase: "одолжил Саше штатив до пятницы", "взял у Лены дрель на неделю". Returns a draft for the form, never an event.
import { parse } from './index.js'

const L = '[а-яёa-z]', DAYS = ['воскрес', 'понедел', 'вторн', 'сред', 'четверг', 'пятниц', 'суббот'], MONTHS = ['янв', 'фев', 'мар', 'апр', 'ма', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const OUT = new RegExp(`(?:^|\\s)(?:одолжил|отдал|дал)[аи]?(?=\\s)`, 'i'), IN = new RegExp(`(?:^|\\s)(?:одолжил|взял|занял)[аи]?(?=\\s)`, 'i')
const cap = s => s[0].toUpperCase() + s.slice(1)
export function nominative(name, from) { // the case after "кому" or "у кого" back to the plain name. A guess: the form shows it and it can be corrected
  const rules = from === 'dat' ? [[/ии$/, 'ия'], [/ье$/, 'ья'], [/е$/, 'а'], [/ю$/, 'й'], [/у$/, '']] : [[/ии$/, 'ия'], [/ьи$/, 'ья'], [/[ыи]$/, 'а'], [/я$/, 'й'], [/а$/, '']]
  for (const [re, to] of rules) if (re.test(name) && name.length > 2) return name.replace(re, to)
  return name
}
export function parseLoan(text, { items = [], people = [], now = Date.now() } = {}) {
  let rest = ' ' + text.trim().replace(/\s+/g, ' ').replace(/[.!]+$/, '') + ' '; if (/\?\s*$/.test(rest)) return null
  const day = n => { const d = new Date(now); d.setHours(20, 0, 0, 0); d.setDate(d.getDate() + n); return d }, cut = re => { const m = rest.match(re); if (m) rest = rest.replace(m[0], ' '); return m }
  const from = IN.test(rest) && rest.match(new RegExp(`\\sу\\s(${L}+)(?=[\\s,])`, 'i')), out = !from && OUT.test(rest); if (!from && !out) return null
  let due = null, m
  if (cut(/\sдо завтра(?=[\s,])/i)) due = day(1); else if (cut(/\sна неделю(?=[\s,])/i)) due = day(7); else if (cut(/\sна месяц(?=[\s,])/i)) due = day(30)
  else if (m = cut(new RegExp(`\\sдо (${DAYS.join('|')})${L}*(?=[\\s,])`, 'i'))) { const k = DAYS.indexOf(m[1].toLowerCase()); due = day((k - new Date(now).getDay() + 6) % 7 + 1) }
  else if (m = cut(new RegExp(`\\sдо (\\d{1,2}) (${MONTHS.join('|')})${L}*(?=[\\s,])`, 'i'))) { due = day(0); due.setMonth(MONTHS.indexOf(m[2].toLowerCase()), +m[1]); if (due < now) due.setFullYear(due.getFullYear() + 1) }
  let who = null; const known = w => people.find(p => [w, nominative(w, from ? 'gen' : 'dat')].some(x => x.toLowerCase() === p.toLowerCase()))
  if (from) { who = known(from[1]) || cap(nominative(from[1], 'gen')); rest = rest.replace(from[0], ' ') }
  else { const w = rest.replace(OUT, ' ').match(/[А-ЯЁA-Z][а-яёa-z]+/g)?.filter((x, i, a) => known(x) || !items.some(it => it.label.includes(x)))[0] || rest.trim().split(/[\s,]+/).find(known); if (w) { who = known(w) || nominative(w, 'dat'); rest = rest.replace(w, ' ') } }
  if (!who) return null
  const said = rest.replace(from ? IN : OUT, ' ').replace(/[,]/g, ' ').replace(/\s+/g, ' ').trim(), found = said ? parse(`Где ${said}?`, { items, places: [] })[0]?.items || [] : []
  return { dir: from ? 'in' : 'out', who, item: !from && found.length === 1 ? found[0].id : null, options: from ? [] : found.map(i => i.id), name: said ? cap(said) : '', due: due ? due.toISOString() : null }
}
