// W03 · Dictation. Turns one Russian phrase into proposals. It never writes and never claims that something was saved.
// Statuses: ready (one reading, may be sent to the inventory), pending (needs a choice), new, unknown, future, negated, find.

const ENDINGS = ['иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ах', 'ях', 'ов', 'ев', 'ей', 'ой', 'ый', 'ий', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ым', 'им', 'ом', 'ем', 'ам', 'ям', 'ую', 'юю', 'ою', 'ею', 'ых', 'их', 'ье', 'ьи', 'ья', 'ью', 'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь', 'й']
const ORDINALS = { перв: 1, втор: 2, трет: 3, четверт: 4, пят: 5, шест: 6, седьм: 7, восьм: 8, девят: 9, десят: 10 }

export function stem(word) {
  let w = word.toLowerCase().replaceAll('ё', 'е')
  const code = w.match(/^([a-zа-я]*)-?0*(\d+)([a-zа-я]*)$/)
  if (code) return code[1] + code[2] + code[3]
  if (w.length > 3) for (const e of ENDINGS) if (w.endsWith(e) && w.length - e.length >= 3) { w = w.slice(0, -e.length); break }
  if (w.length > 4) w = w.replace(/([бвгджзклмнпрстфхцчшщ])[ео]к$/, '$1к')
  for (const [k, n] of Object.entries(ORDINALS)) if (w === k || (w.startsWith(k) && w.length <= k.length + 1)) return String(n)
  return w
}
const words = s => (s.toLowerCase().replaceAll('ё', 'е').match(/[a-zа-я0-9-]+/g) || [])
// a number belongs to its noun: "шкаф 01" and "первый шкаф" both give шкаф, 1@шкаф
function bind(raw) {
  const st = raw.map(stem), ord = raw.map((w, k) => /^\d+$/.test(st[k]) ? (/^\d/.test(w) ? 'after' : 'before') : null)
  return st.map((t, k) => {
    if (!ord[k]) return t
    const prev = k && !ord[k - 1] ? st[k - 1] : null, next = k < st.length - 1 && !ord[k + 1] ? st[k + 1] : null
    return t + '@' + ((ord[k] === 'after' ? prev || next : next || prev) || '')
  })
}
export const stems = s => bind(words(s))

const VERBS = [
  ['attach', /^(прикрут|прикреп|привинт|надел|накрут|пристегн|закреп)/], ['detach', /^(снял|открут|отвинт|отстегн|отсоедин)/],
  ['pack', /^(упаков|взял|собрал|захват|прихват)/], ['buy', /^(купил|приобр|заказал)/],
  ['put', /^(полож(ил|ен)|убра(л|н)|постав(ил|лен)|повес(ил|ен)|остав(ил|лен)|кину(л|т)|броси(л)|брошен|спрята(л|н)|перелож(ил|ен)|верну(л|т)|закину(л|т)|засуну(л|т)|перенес|перенёс|переста(вил|влен)|занес|отнес|разложил|лежи(т|ли)|лежат|стоит|стоят|висит|висят|хранится|теперь|нашел|нашла|нашлась|нашелся|нашлось|нашлись)/]
]
const FUTURE = /^(надо|нужно|буду|завтра|потом|позже|собираюсь|хочу|планирую|положу|уберу|возьму|поставлю|отнесу|верну|куплю|переложу|повешу|упакую|соберу|стоит бы)$/
const PLACE_PREP = new Set(['в', 'во', 'на', 'под', 'за', 'у', 'около', 'возле', 'внутрь', 'внутри']), OTHER_PREP = new Set(['от', 'для', 'с', 'со', 'из'])
const NOISE = new Set(['я', 'мы', 'он', 'она', 'оно', 'они', 'это', 'эту', 'этот', 'все', 'всё', 'уже', 'только', 'что', 'сейчас', 'снова', 'опять', 'сегодня', 'вчера', 'мой', 'мою', 'мои', 'моя', 'свой', 'свою', 'там', 'тут', 'ну', 'вот', 'короче', 'же', 'бы', 'ли', 'есть', 'был', 'была', 'были', 'еще', 'пожалуйста', 'кажется', 'вроде', 'обратно'])
const verbOf = w => (VERBS.find(([, re]) => re.test(w)) || [])[0]

// ---- matching words to known things
const forms = e => [e.label, e.code, ...(e.aliases || [])].filter(Boolean).map(stems)
const isNumber = t => /^\d+@/.test(t), noun = t => t.split('@')[1]
function score(entity, tokens, weights) { // how many of the spoken words this entity explains
  let best = 0
  for (const f of forms(entity)) {
    let s = 0, wordHit = false
    for (const t of new Set(f)) {
      const k = tokens.indexOf(t); if (k < 0) continue
      s += isNumber(t) ? 0.9 : weights ? weights[k] : 1
      if (!isNumber(t)) wordHit = true
    }
    if (!wordHit) continue
    if (tokens.includes(f.find(t => !isNumber(t)))) s += 0.3 // the first word names the thing, later words describe it
    const clash = f.filter(isNumber).some(n => !tokens.includes(n) && tokens.some(t => isNumber(t) && noun(t) === noun(n)))
    if (clash) s -= 0.9
    best = Math.max(best, s)
  }
  return best
}
function top(list) { // [entity, score][] -> the ones sharing the best score
  const max = Math.max(0, ...list.map(x => x[1]))
  return max <= 0 ? [] : list.filter(x => x[1] > max - 0.05).map(x => x[0])
}

function placeCandidates(tokens, places) {
  const byId = new Map(places.map(p => [p.id, p])), depth = p => p && p.parent ? 1 + depth(byId.get(p.parent)) : 0
  const up = p => { const out = []; for (let q = byId.get(p.parent), n = 0; q && n < 20; q = byId.get(q.parent), n++) out.push(q); return out }
  const direct = new Map(places.map(p => [p.id, score(p, tokens)]))
  const scored = places.map(p => {
    const own = direct.get(p.id); if (!own) return [p, 0]
    return [p, own + up(p).reduce((a, q) => a + Math.max(0, direct.get(q.id)), 0)]
  })
  let best = top(scored)
  if (best.length > 1) { // a cabinet and its own shelf with the same words: the outer one, never a guess at the shelf
    const inner = best.filter(p => up(p).some(q => best.includes(q))); if (inner.length) best = best.filter(p => !inner.includes(p))
  }
  return best.sort((a, b) => depth(a) - depth(b))
}

// ---- one phrase
function segments(text) {
  const out = []
  let verb = null
  for (const sentence of text.split(/[.;!\n]+/)) {
    for (const raw of sentence.split(/,|\s+и\s+|\s+а\s+|\s+затем\s+/)) {
      const ws = words(raw); if (!ws.length) continue
      const seg = { verb: null, item: [], weights: [], place: [], host: [], all: false, home: false, future: false, negated: false, text: raw.trim(), start: out.length === 0 || !verb }
      let mode = 'item', weight = 1
      ws.forEach((w, k) => {
        const v = verbOf(w)
        if (FUTURE.test(w)) { seg.future = true; return }
        if (w === 'не') { if (ws[k + 1] && (verbOf(ws[k + 1]) || /^(наш|могу)/.test(ws[k + 1]))) seg.negated = true; return }
        if (/^(потерял|потеряла|пропал|пропала)$/.test(w)) { seg.negated = true; return }
        if (v) { seg.verb = v; mode = 'item'; weight = 1; return }
        if (w === 'все') { seg.all = true; return }
        if (w === 'домой' || (w === 'место' && seg.place.length === 0 && ws.slice(0, k).includes('на'))) { seg.home = true; return }
        if (PLACE_PREP.has(w)) { mode = 'place'; return }
        if (w === 'к' || w === 'ко') { mode = 'host'; return }
        if (OTHER_PREP.has(w)) { mode = mode === 'place' ? 'place' : 'item'; weight = 0.5; return }
        if (NOISE.has(w)) return
        const t = w
        if (mode === 'host') seg.host.push(t); else if (mode === 'place') seg.place.push(t); else { seg.item.push(t); seg.weights.push(weight) }
      })
      if (seg.verb) verb = seg.verb; else seg.verb = verb
      for (const k of ['item', 'place', 'host']) seg[k] = bind(seg[k])
      out.push(seg)
    }
    verb = null
  }
  return out
}

export function parse(text, ctx) {
  const { items = [], places = [] } = ctx, clean = text.trim()
  if (!clean) return []
  const ask = /\?\s*$/.test(clean) || /^(где|куда|что|есть ли|покажи|найди|чей|сколько)\b/i.test(clean.replace(/^(\S+).*/s, '$1') + ' ') || /^(где|куда|что|покажи|найди|сколько)(\s|$)/i.test(clean)
  if (ask) {
    const ws = words(clean.replace(/^(где|куда|что|есть ли|есть|покажи|найди|сколько)\s+/i, '')).filter(w => !NOISE.has(w) && !PLACE_PREP.has(w) && !verbOf(w))
    const cut = ws.findIndex(w => OTHER_PREP.has(w)), kept = ws.filter(w => !OTHER_PREP.has(w)), t = bind(kept)
    const found = top(items.map(i => [i, score(i, t, t.map((_, k) => cut >= 0 && k >= cut ? 0.5 : 1))])), where = placeCandidates(t, places)
    return [{ status: 'find', items: found, places: found.length ? [] : where, text: clean }]
  }
  let segs = segments(clean)
  // words after "в" that name a thing and not a place belong to the thing
  for (const s of segs) if (s.place.length && !s.item.length) {
    const placed = placeCandidates(s.place, places)
    const known = new Set(placed.flatMap(p => [p, ...places]).flatMap(p => forms(p).flat()))
    const rest = s.place.filter(t => !known.has(t))
    if (rest.length && top(items.map(i => [i, score(i, rest)])).length) { s.item = rest; s.weights = rest.map(() => 1); s.place = s.place.filter(t => known.has(t)) }
  }
  // "в шкаф, на третью полку": a segment with only a place refines the one before it
  segs = segs.reduce((out, s) => {
    const prev = out.at(-1)
    if (prev && !s.item.length && s.place.length && prev.place.length && prev.item.length) { prev.place.push(...s.place); return out }
    if (s.item.length || s.place.length || s.home || s.host.length) out.push(s)
    return out
  }, [])
  // a list shares the place named after it, otherwise the one named before it
  for (let k = segs.length - 2; k >= 0; k--) if (!segs[k].place.length && !segs[k].home && !segs[k].host.length) { segs[k].place = segs[k + 1].place; segs[k].home = segs[k + 1].home; segs[k].host = segs[k + 1].host; segs[k].verb ||= segs[k + 1].verb; segs[k].future ||= segs[k + 1].future; segs[k].negated ||= segs[k + 1].negated }
  for (let k = 1; k < segs.length; k++) { segs[k].future ||= segs[k - 1].future; if (!segs[k].place.length && !segs[k].home && !segs[k].host.length) { segs[k].place = segs[k - 1].place; segs[k].home = segs[k - 1].home } }

  return segs.filter(s => s.item.length || s.verb).flatMap(s => {
    const found = top(items.map(i => [i, score(i, s.item, s.weights)]))
    return s.all && found.length > 1 ? found.map(i => propose(s, [i])) : propose(s, found)
  })
  function propose(s, found) {
    const base = { text: s.text, verb: s.verb }
    if (s.future) return { ...base, status: 'future', items: found }
    if (s.negated) return { ...base, status: 'negated', items: found }
    if (!s.item.length) return { ...base, status: 'unknown', items: [], name: '' }
    const where = s.place.length ? placeCandidates(s.place, places) : []
    if (s.verb === 'buy' || !found.length) return { ...base, status: s.verb === 'buy' ? 'new' : 'unknown', name: s.item.length ? spoken(s) : '', items: [], places: where }
    if (s.verb === 'attach') {
      const hosts = top(items.filter(i => !found.includes(i)).map(i => [i, score(i, s.host.length ? s.host : s.place)]))
      const ok = found.length === 1 && hosts.length === 1
      return { ...base, status: ok ? 'ready' : 'pending', ask: found.length > 1 ? 'item' : 'host', items: found, hosts, event: ok ? { kind: 'attached', item: found[0].id, to: hosts[0].id } : null }
    }
    if (s.verb === 'detach' && !where.length && !s.home) return { ...base, status: found.length === 1 ? 'ready' : 'pending', ask: 'item', items: found, places: [], event: found.length === 1 ? { kind: 'detached', item: found[0].id } : null }
    const spots = s.home ? (found.length === 1 && found[0].home ? places.filter(p => p.id === found[0].home) : []) : where
    const ok = found.length === 1 && spots.length === 1
    return { ...base, status: ok ? 'ready' : 'pending', ask: found.length > 1 ? 'item' : 'place', items: found, places: spots, missing: s.place.length && !where.length ? spokenPlace(s) : '', event: ok ? { kind: 'seen', item: found[0].id, place: spots[0].id } : null }
  }
}
function spokenPlace(s) { // the place as it was said, when nothing in the flat has such a name
  const out = []; let on = false
  for (const w of words(s.text)) { if (PLACE_PREP.has(w)) on = true; else if (verbOf(w) || OTHER_PREP.has(w)) on = false; else if (on && !NOISE.has(w)) out.push(w) }
  return out.join(' ')
}
function spoken(s) { // the name as it was said, for a thing we do not know yet
  const keep = []; let skip = false
  for (const w of words(s.text)) {
    if (verbOf(w) || NOISE.has(w)) { skip = false; continue }
    if (PLACE_PREP.has(w)) { skip = true; continue }
    if (!skip) keep.push(w)
  }
  return keep.join(' ')
}

// a tidy name for a new thing: known connectors in capitals, and after a number the plain plural, "2 аккумулятора" are Аккумуляторы
export const neat = s => s.replace(/(^|[^a-zа-яё0-9])(usb|hdmi|xlr|ssd|hdd|sd|nd|led|aa|aaa)(?![a-zа-яё])/gi, (_, a, b) => a + b.toUpperCase()).replace(/(USB)-(a|c)(?![a-z])/g, (_, a, b) => a + '-' + b.toUpperCase()).replace(/^./, c => c.toUpperCase())
export function plural(name, n) {
  const [w, ...rest] = name.split(' '); if (n < 2 || w.length < 4) return name; const few = n % 10 > 1 && n % 10 < 5 && (n < 11 || n > 14), end = c => /[гкхжшщч]/.test(c) ? 'и' : 'ы'
  const many = few ? w.replace(/([бвгджзклмнпрстфхцчшщ])а$/, (_, c) => c + end(c)).replace(/я$/, 'и') : w.replace(/([бвгджзклмнпрстфхцчшщ])ов$/, (_, c) => c + end(c)).replace(/ей$/, 'и').replace(/ек$/, 'ки')
  return [many, ...rest].join(' ')
}
// ---- many things at once, one per line: "Зонт, прихожая", "Кабель USB-C 3 шт в коробке 08", "Кладовка, полка 02:" and things under it
export function parseList(text, { items = [], places = [] }) {
  const byId = new Map(places.map(p => [p.id, p])), norm = s => s.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim(), known = new Map(), taken = new Map(), ambiguous = new Set()
  for (const i of items) {
    const key = norm(i.label)
    if (known.has(key)) ambiguous.add(key)
    known.set(key,i)
  }
  const find = said => { // a place counts only when it explains every word
    const t = bind(words(said).filter(w => !PLACE_PREP.has(w) && !NOISE.has(w))); if (!t.length) return []
    return placeCandidates(t, places).filter(p => { const own = new Set(); for (let q = p, n = 0; q && n < 20; q = byId.get(q.parent), n++) forms(q).flat().forEach(f => own.add(f)); return t.every(x => own.has(x)) })
  }
  const split = line => {
    const explicit = line.match(/^(.+?)\s*(?:\t|;|\s[-–—]\s|:\s)\s*(.+)$/); if (explicit) return { name: explicit[1], said: explicit[2], spots: find(explicit[2]) }
    for (let k = line.indexOf(','); k > 0; k = line.indexOf(',', k + 1)) { const said = line.slice(k + 1).trim(), spots = find(said); if (spots.length) return { name: line.slice(0, k), said, spots } }
    for (const m of line.matchAll(/\s(?=(?:в|во|на|под|за|у|около|возле|внутри)\s)/gi)) { const said = line.slice(m.index + 1), spots = find(said); if (spots.length) return { name: line.slice(0, m.index), said, spots } }
    // A comma after a known item may name a place we have not registered yet.
    const comma=line.indexOf(',')
    if(comma>0&&known.has(norm(line.slice(0,comma)))&&!known.has(norm(line))&&!/^\s*\d+\s*шт\.?$/i.test(line.slice(comma+1)))
      return {name:line.slice(0,comma),said:line.slice(comma+1).trim(),spots:[]}
    return { name: line, said: '', spots: [] }
  }
  let head = null; const rows = []
  for (const raw of text.split('\n')) {
    let line = raw.replace(/^\s*(?:[-–—•*]|\d+[.)]|\[.?\])\s+/, '').trim(); if (!line) continue
    if (/:$/.test(line)) { const said = line.slice(0, -1).trim(); head = { said, spots: find(said) }; continue }
    line = line.replace(/[.,;]+$/, ''); const at = split(line); let name = at.name, count = 1, led = false
    name = name.replace(/[\s,]*(?:[xх×]\s?(\d+)|(\d+)\s?шт\.?)\s*$/i, (_, a, b) => { count = +(a || b); return '' }).replace(/^(\d{1,3})\s+(?:шт\.?\s+)?(?=[а-яё]{3})/i, (_, a) => { count = +a; led = true; return '' }).replace(/[\s,.;:]+$/, '').trim(); if (!name) continue // "4 батарейки"
    const place = at.said ? at : head || at, label = neat(led ? plural(name, count) : name), twin = known.get(norm(label)), first = taken.get(norm(label))
    const row = { label, count: Math.max(1, count), said: place.said, place: place.spots.length === 1 ? place.spots[0].id : null, options: place.spots.length > 1 ? place.spots.map(p => p.id) : [], known: twin && !ambiguous.has(norm(label)) ? twin.id : null, ...(ambiguous.has(norm(label)) && {ambiguous:true}) }
    if(first){
      if(first.place!==row.place||(!first.place&&norm(first.said)!==norm(row.said))||first.count!==row.count){
        Object.assign(first,{conflict:true,ambiguous:true,known:null,place:null})
      }else first.repeat=true
    }else { taken.set(norm(label), row); rows.push(row) }
  }
  return rows
}
