// A trip said in one phrase: "завтра в 9 снимаю интервью, ночую две ночи у Саши". Returns a draft for the form, never an event.
import { stems } from './index.js'

const UNITS = { один: 1, одну: 1, одна: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, пару: 2 }
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'ма', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const DAYS = [['воскрес', 0], ['понедел', 1], ['вторн', 2], ['сред', 3], ['четверг', 4], ['пятниц', 5], ['суббот', 6]]
const L = '[а-яa-z]', N = `(\\d{1,2}|${Object.keys(UNITS).join('|')})`, num = s => UNITS[s] ?? +s
// what people do on a trip, and how a set for it may be called
const TOPICS = [[/^(сним|съемк|сня|интервью|ролик|видео|фото)/, /^(съемк|съёмк|сним|фото|видео)/], [/^(ноч|переноч)/, /^(ноч|ночев)/], [/^(трен|спортзал|бассейн|пробежк|йог)/, /^(трен|спорт|зал|бассейн|йог)/], [/^(офис|работ|коворк|встреч)/, /^(офис|работ|встреч)/], [/^(пляж|море|купат)/, /^(пляж|мор)/], [/^(поход|лес|кемпинг)/, /^(поход|кемпинг)/]]
export const isTrip = text => /(^|\s)(еду|едем|поеду|поедем|уезжа\S*|выезжа\S*|лечу|летим|ночую|переночую|снимаю|снимаем|съемка|съёмка|командировк\S*|поездк\S*)(\s|,|$)/i.test(text.replaceAll('ё', 'е')) && !/\?\s*$/.test(text)

export function planTrip(text, { kits = [], now = Date.now() } = {}) {
  let rest = ' ' + text.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim() + ' ', nights = 0, date = null, time = null; const said = []
  const cut = re => { const m = rest.match(re); if (!m) return null; said.push(m[0].trim()); rest = rest.replace(m[0], ' ').replace(/\s+/g, ' '); return m }
  const base = new Date(now), at = d => { const x = new Date(base); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + d); return x }
  let m, invalid = false, approximate = false
  const calendar = (day, month) => {
    const year = base.getFullYear() + Number(month < base.getMonth() || month === base.getMonth() && day < base.getDate())
    const d = new Date(year, month, day)
    if (d.getMonth() !== month || d.getDate() !== day) invalid = true
    return d
  }
  // how long
  if (cut(/ (?:без ночевки|без ночевок|не ночую|не ночуем|не буду ночевать)(?= |,|\.)/)) nights = 0
  else if (m = cut(new RegExp(`(?: на| ночую| переночую)? ${N} (?:ноч|ночев)${L}*(?= |,|\\.)`))) nights = num(m[1])
  else if (m = cut(new RegExp(` на ${N} (?:дн|ден)${L}*(?= |,|\\.)`))) nights = Math.max(0, num(m[1]) - 1)
  else if (m = cut(/ на неделю(?= |,|\.)/)) nights = 6
  else if (m = cut(/ на выходные(?= |,|\.)/)) { nights = 1; date = at((6 - base.getDay() + 7) % 7) }
  else if (/ (с ночевкой|ночую|переночую|на ночь)(?= |,|\.)/.test(rest)) nights = 1
  // which day
  if (m = cut(new RegExp(` через ${N} (дн|ден|недел)${L}*(?= |,|\\.)`))) date = at(num(m[1]) * (m[2] === 'недел' ? 7 : 1))
  else if (cut(/ через неделю(?= |,|\.)/)) date = at(7)
  else if (cut(/ послезавтра(?= |,|\.)/)) date = at(2)
  else if (cut(/ завтра(?= |,|\.)/)) date = at(1)
  else if (cut(/ сегодня(?= |,|\.)/)) date = at(0)
  else if (m = cut(new RegExp(` (\\d{1,2}) (${MONTHS.join('|')})${L}*(?= |,|\\.)`))) date = calendar(+m[1], MONTHS.indexOf(m[2]))
  else if (m = cut(/ (\d{1,2})\.(\d{2})(?= |,)/)) date = calendar(+m[1], +m[2] - 1)
  else for (const [w, d] of DAYS) if (cut(new RegExp(` во? (?:этот |эту |это |следующ${L}+ )?${w}${L}*(?= |,|\\.)`))) { date = at(((d - base.getDay() + 7) % 7) || 7); break }
  // what hour
  if (m = cut(/ (?:в|к|около) (\d{1,2})(?::(\d{1,2}))?(?: (?:час\S*))?(?: (утра|дня|вечера|ночи))?(?= |,|\.)/)) {
    let h = +m[1]
    if ((m[3] === 'дня' || m[3] === 'вечера') && h < 12) h += 12
    if (m[3] === 'ночи' && h === 12) h = 0
    if (h >= 24 || m[2] && (m[2].length !== 2 || +m[2] >= 60)) invalid = true
    else time = [h, +(m[2] || 0)]
    approximate = m[0].includes('около')
  }
  if ((m = cut(/ (утром|днем|вечером|ночью)(?= |,|\.)/)) && !time) {
    time = [{ утром: 9, днем: 13, вечером: 19, ночью: 23 }[m[1]], 0]
    approximate = true
  }
  let leaveAt = null
  if (!invalid && (date || time)) {
    const d = date || at(0), [h, mi] = time || [9, 0]
    d.setHours(h, mi, 0, 0)
    if (!date && d <= base) d.setDate(d.getDate() + 1)
    if (d.getHours() !== h || d.getMinutes() !== mi) invalid = true
    else leaveAt = d.toISOString()
  }
  const timing = invalid ? 'invalid' : !leaveAt ? 'unknown' : approximate || !date || !time ? 'estimated' : 'exact'
  // sets: by their own name, or by what is going to happen
  const heard = rest.match(/[а-яa-z0-9-]+/g) || [], st = new Set(stems(rest)), topics = TOPICS.filter(([a]) => heard.some(w => a.test(w)) || (nights > 0 && a.source.includes('ноч'))).map(t => t[1])
  const fit = kits.filter(k => { const names = [k.label, ...(k.words || [])].join(' ').toLowerCase().replaceAll('ё', 'е').match(/[а-яa-z0-9-]+/g) || []; const own = stems([k.label, ...(k.words || [])].join(' ')).filter(t => t.length > 3 && !/@/.test(t)); return names.some(w => topics.some(t => t.test(w))) || own.some(t => st.has(t)) }).map(k => k.id)
  // stops: "сначала к Саше, потом в студию"
  const low = text.replace(/\s+/g, ' '), stops = [...low.matchAll(/(?:^|[\s,])(?:сначала|потом|затем|оттуда|дальше)\s+(?:еду\s+|поеду\s+|заеду\s+)?(?:в|во|на|к|ко)\s+([^,.;]+?)(?=\s+(?:потом|затем|оттуда|дальше|а|и)\s|[,.;]|$)/gi)].map(x => x[1].trim())
  // a name: the first part that is not only a date
  const clause = low.split(/[,.;]/).map(c => { let r = ' ' + c + ' '; for (const s of said) { const k = r.toLowerCase().replaceAll('ё', 'е').indexOf(s); if (k >= 0) r = r.slice(0, k) + r.slice(k + s.length) } return r.replace(/\s+/g, ' ').trim().replace(/^(я|мы|и|а)\s+/i, '') }).find(c => c.length > 2) || ''
  const title = clause ? (clause[0].toUpperCase() + clause.slice(1)).slice(0, 60) : ''
  return { title, leaveAt, timing, nights, kits: fit, stops: stops.length > 1 ? stops : [], heard: said }
}

// Only the open form tracks selection sources. Shared items survive removal of one kit.
// An explicit item omission overrides all suggested kits until the item is checked again.
export function kitDraft(kits, items, { manual = [], selected = new Set(), suggested = new Set(), skipped = new Set() } = {}) {
  const live = id => items.has(id) && !items.get(id).retired
  const need = new Set([...manual].filter(live)), unavailable = new Set([...manual].filter(id => !live(id))), omitted = new Set()
  const rows = [...kits.values()].map(kit => {
    const ids = [...new Set(kit.items)], available = ids.filter(live), absent = ids.filter(id => !live(id))
    const chosen = selected.has(kit.id) || suggested.has(kit.id)
    if (chosen) {
      for (const id of available) (skipped.has(id) ? omitted : need).add(id)
      for (const id of absent) unavailable.add(id)
    }
    return { kit, chosen: chosen && !!available.length, available, absent }
  })
  return { need, rows, unavailable: [...unavailable], omitted: [...omitted] }
}
