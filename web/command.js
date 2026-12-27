// One line for asking and telling. It shows what it understood before anything is written.
import { focusSearchCard } from './keyboard.js'
import { html, useEffect, useLayoutEffect, useRef, useState, useApp, Icon, Btn } from './ui.js'
import { parse, stems } from '../capture/index.js'
import { locate } from '../inventory/index.js'
import { called, whenSaid } from '../capture/notes.js'
import { isTrip } from '../capture/plan.js'
import { parseLoan } from '../capture/loan.js'
import { findOne, hearSupply } from '../care/supplies.js'
import { askBuy, setLeft, wantEvents } from './views/supplies.js'
import { heard, wearable } from '../care/clothes.js'
import { plan } from './views/trips.js'
import { askLoan, peopleOf } from './views/loans.js'
import { when } from './format.js'
import { newId } from './store.js'
import { guess } from './guess.js'
import { askNotes } from './views/notes.js'

const norm = s => s.toLowerCase().replaceAll('ё', 'е')
// The parser drops some qualifiers. Hold the whole report before a choice
// on one clause can commit another, or a denied move can suggest a loss.
const doubt = /(?:^|[^\p{L}\p{N}])(?:вроде|кажется|наверное?|возможно|может|похоже|вероятно|сомневаюсь|бы|ли|не)(?![\p{L}\p{N}])/iu
// Creation writes a single item. A quantity in a new name would disappear.
const quantity = /^(?:(?!0*1\s)\d+|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)\s|(?:^|\s)\d+\s*шт(?:ук[аи]?)?(?:\s|$)/i
function holdReport(text, proposals, inv) {
  const report = proposals.some(p => !['find', 'future'].includes(p.status) && (p.places?.length || p.verb === 'attach' || p.verb === 'detach' ||
    p.status === 'negated' && /(?:^|\s)(?:в|во|на|под|за|у|около|возле|внутрь|внутри|домой)(?:\s|$)/i.test(text)))
  if (!report) return false
  if (text.includes('?') || doubt.test(text)) return true
  if (proposals.some(p => p.status === 'unknown' && quantity.test(p.name))) return true

  // The parser ranks near matches. Require each numbered place in the
  // command to agree with the proposed locations or their ancestors.
  const numbered = stems(text).filter(t => t.includes('@'))
  if (!numbered.length) return false
  const terms = new Set(), visited = new Set()
  for (const p of proposals) for (let place of p.places || []) {
    while (place && !visited.has(place.id)) {
      visited.add(place.id)
      for (const name of [place.label, place.code, ...(place.aliases || [])]) {
        if (name) for (const token of stems(name)) terms.add(token)
      }
      place = inv.places.get(place.parent)
    }
  }
  return numbered.some(token => terms.has(token.split('@')[1]) && !terms.has(token))
}

export function Command() {
  const app = useApp(), { inv } = app, [text, setText] = useState(''), [open, setOpen] = useState(false), input = useRef(), box = useRef()
  const items = [...inv.items.values()].filter(i => !i.retired), places = [...inv.places.values()].filter(p => p.parent)
  useEffect(() => { const k = e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); input.current.focus() } }; const out = e => { if (!box.current.contains(e.target)) setOpen(false) }; addEventListener('keydown', k); addEventListener('pointerdown', out); return () => { removeEventListener('keydown', k); removeEventListener('pointerdown', out) } }, [])
  useEffect(() => { if (app.ask) { setText(app.ask.text); setOpen(true); input.current.focus() } }, [app.ask])
  const said = whenSaid(text), told = said.at == null ? {} : { at: new Date(said.at).toISOString() }, read = text.trim() ? parse(said.at == null ? text : said.rest, { items, places }) : [], bare = read.length === 1 && !read[0].verb && !read[0].places?.length && !['find', 'future', 'negated'].includes(read[0].status) || read.length === 0
  const held = holdReport(text, read, inv)
  const q = norm(text.trim()), named = bare && q.length > 1 ? { items: items.filter(i => norm([i.label, i.category, ...(i.aliases || [])].join(' ')).includes(q)).slice(0, 7), places: places.filter(p => norm(p.label).includes(q)).slice(0, 5) } : null
  const listing = named && (named.items.length || named.places.length) ? named : bare && read[0]?.items?.length ? { items: read[0].items, places: [] } : null
  const close = () => { setText(''); setOpen(false); input.current.blur() }
  const requested = useRef()
  useLayoutEffect(() => {
    const target = requested.current
    requested.current = null
    if (target) focusSearchCard(target, app.sel, document)
  }, [app.sel])
  const show = (s, event) => {
    requested.current = s.item && !event?.detail ? s : null
    close()
    app.select(s, true)
  }
  const write = (ps, extra) => { const events = ps.map(p => ({ ...(extra ? { ...p, ...extra } : p), utterance: text.trim(), source: 'text', ...told })); if (app.report(events)) close() }
  const ready = read.length && read.every(p => p.status === 'ready')
  // a thing nobody has written down yet. With one clear place it is one press, otherwise the place is asked first
  const fresh = p => ['new', 'unknown'].includes(p.status) && !!p.name, settled = p => p.status === 'ready' || fresh(p) && p.places?.length === 1, adding = read.some(fresh) && read.every(settled), mixed = !adding && read.length > 1 && read.some(fresh), lines = () => { const t = text.trim(); close(); askNotes(app, t) } // several things, not all clear: line by line
  const create = list => {
    const events = list.flatMap(p => { if (!fresh(p)) return [p.event]; const item = newId('i'), label = called(p.name, text), place = p.places[0].id; return [{ kind: 'item.add', item, label, ...guess(label), home: place }, { kind: 'seen', item, place }] }).map(e => ({ ...e, utterance: text.trim(), source: 'text', ...told }))
    const made = events.filter(e => e.kind === 'item.add'); if (app.report(events, `${made.length > 1 ? 'Новые вещи' : 'Новая вещь'}: ${made.map(e => e.label).join(', ')}`)) { close(); app.select({ item: made[0].item }, true) }
  }
  const describe = p => { const label = called(p.name, text); close(); app.editItem(null, { label, ...guess(label), place: p.places?.length === 1 ? p.places[0].id : null }) }
  const loan = parseLoan(text, { items: items.filter(i => !i.owner), people: peopleOf(inv).map(p => p.label) }), lend = () => { const utterance = text.trim(); close(); askLoan(app, { ...loan, utterance }) }
  const cloth = heard(text), worn = cloth && !loan ? [...new Set(read.flatMap(p => p.items || []))].filter(wearable) : [], SAY = { clean: 'чистое', worn: 'ждёт стирки', wash: 'стирается' }, wash = () => { const utterance = text.trim(); if (app.send(worn.map(i => ({ kind: 'cloth.set', item: i.id, state: cloth, utterance, ...told })), `${worn.map(i => i.label).join(', ')}: ${SAY[cloth]}`)) close() }
  const going = /^\s*(я\s+)?(уже\s+)?(выхожу|ухожу|пош[её]л|пошла)([\s.!,]|$)/i.test(text), out = () => { close(); app.quick() }
  const stock = !loan && !ready && hearSupply(text, items), store = () => { const utterance = text.trim(); if (stock.kind === 'want') { const ev = wantEvents(app, stock.names); close(); if (!ev.length) return app.say('Это уже в списке'); app.send(ev.map(e => ({ ...e, utterance })), `Купить: ${ev.map(e => e.label).join(', ')}`) } else if (stock.kind === 'left') { close(); setLeft(app, stock.item.id, stock.n, { utterance, ...told }) } else if (stock.item) { close(); if (stock.n) { const was = stock.item.count ?? 1; setLeft(app, stock.item.id, was + stock.n, { utterance }) } else askBuy(app, stock.item.id) } else { const done = app.supplies.wants.find(w => findOne(stock.name, [{ id: w.id, label: w.label }])); close(); done ? app.send([{ kind: 'buy.done', buy: done.id, utterance }], `${done.label}: куплено`) : app.editItem(null, { label: stock.name[0].toUpperCase() + stock.name.slice(1), count: stock.n || 1 }) } }
  const attire = /^\s*(что|чего)\s+(бы\s+)?(мне\s+)?(сегодня\s+|завтра\s+)?(бы\s+)?(надеть|одеть|носить)/i.test(text), clad = () => { close(); app.startDress() }
  const travel = !ready && !loan && isTrip(text), pack = () => { const t = text.trim(); close(); app.go('trips'); plan(app, null, null, t) }
  const submit = e => { e.preventDefault(); if (held) return; if (going) out(); else if (attire) clad(); else if (stock) store(); else if (loan) lend(); else if (worn.length) wash(); else if (travel) pack(); else if (listing) { const one = listing.items[0], pl = listing.places[0]; show(one ? { item: one.id } : { place: pl.id }) } else if (ready) write(read.map(p => p.event)); else if (adding) create(read); else if (mixed) lines(); else if (read.length === 1 && fresh(read[0]) && !read[0].places?.length) describe(read[0]); else if (read[0]?.status === 'find') { const f = read[0]; if (f.items.length) show({ item: f.items[0].id }); else if (f.places.length) show({ place: f.places[0].id }) } }
  const Thing = i => { const l = locate(inv, i.id); return html`<button type="button" class="row" onClick=${e => show({ item: i.id }, e)}><span class="dot lit"></span><span><b>${i.label}</b><small>${l ? app.path(l.place) : 'место не указано'}${l?.at ? ` · ${when(l.at)}` : ''}</small></span></button>` }
  const Place = p => html`<button type="button" class="row" onClick=${() => show({ place: p.id })}><${Icon} n="pin" /><span><b>${p.label}</b><small>${app.path(p.parent) || 'место в квартире'}</small></span></button>`
  const rest = (p, fix) => { const others = read.filter(x => x !== p && x.status === 'ready').map(x => x.event); write([...others, fix]) }
  const Answer = (p, k) => {
    const name = p.items?.[0]?.label
    if (p.status === 'find') return p.items.length || p.places.length ? html`${p.items.slice(0, 8).map(Thing)}${p.places.map(Place)}` : html`<div class="say"><p><b>Такого в списке нет.</b></p><p class="muted">Попробуйте другое слово или добавьте вещь.</p></div>`
    if (p.status === 'ready') return html`<div class="say" key=${k}><p><b>${name}</b>${told.at ? ` ${when(told.at)},` : ''} ${p.event.kind === 'attached' ? `крепится к: ${inv.items.get(p.event.to).label}` : p.event.kind === 'detached' ? `теперь отдельно от: ${inv.items.get(inv.hosts.get(p.event.item)?.to)?.label || 'основы'}` : `→ ${app.path(p.event.place)}`}</p></div>`
    if (p.status === 'pending' && p.ask === 'item') return html`<div class="say" key=${k}><p><b>Какая именно вещь?</b></p><div class="choice">${p.items.map(i => html`<${Btn} class="small" onClick=${() => p.places?.length === 1 ? rest(p, { kind: 'seen', item: i.id, place: p.places[0].id }) : app.askPlace(i.id, text.trim(), close)}>${i.label}</${Btn}>`)}${p.places?.length === 1 && html`<${Btn} class="small" kind="main" onClick=${() => write([...read.filter(x => x !== p && x.status === 'ready').map(x => x.event), ...p.items.map(i => ({ kind: 'seen', item: i.id, place: p.places[0].id }))])}>Все сразу</${Btn}>`}</div></div>`
    if (p.status === 'pending' && p.ask === 'host') return html`<div class="say" key=${k}><p><b>К чему прикрепить: ${name}?</b></p><div class="choice">${(p.hosts.length ? p.hosts : items.filter(i => i.id === p.items[0].fits)).map(i => html`<${Btn} class="small" onClick=${() => rest(p, { kind: 'attached', item: p.items[0].id, to: i.id })}>${i.label}</${Btn}>`)}</div></div>`
    if (p.status === 'pending') return html`<div class="say" key=${k}><p><b>${name}: куда?</b></p>${p.missing && html`<p class="muted">Места «${p.missing}» в квартире нет. Выберите другое или добавьте его в разделе «Квартира».</p>`}<div class="choice">${p.places.map(s => html`<${Btn} class="small" onClick=${() => rest(p, { kind: 'seen', item: p.items[0].id, place: s.id })}>${app.path(s.id)}</${Btn}>`)}<${Btn} class="small" onClick=${() => app.askPlace(p.items[0].id, text.trim(), close)}>Выбрать место…</${Btn}></div></div>`
    if (p.status === 'new' || p.status === 'unknown') return p.name ? html`<div class="say" key=${k}><p><b>${p.places?.length ? 'Новая вещь' : 'Такой вещи в списке нет'}: ${called(p.name, text)}</b>${p.places?.length === 1 ? ` → ${app.path(p.places[0].id)}` : p.places?.length ? '. Где именно?' : ''}</p><div class="choice">${p.places?.length > 1 && p.places.map(s => html`<${Btn} class="small" onClick=${() => create([...read.filter(x => x !== p && settled(x)), { ...p, places: [s] }])}>${app.path(s.id)}</${Btn}>`)}<${Btn} class="small" kind=${p.places?.length ? 'ghost' : 'main'} icon=${p.places?.length ? null : 'plus'} onClick=${() => describe(p)}>${p.places?.length ? 'Описать подробнее' : 'Добавить'}</${Btn}></div></div>` : html`<div class="say muted" key=${k}>Не понял. Назовите вещь и место.</div>`
    if (p.status === 'future') return html`<div class="say" key=${k}><p><b>Похоже на план.</b> Запишу, когда ${name ? `«${name}» окажется` : 'вещь окажется'} на месте.</p></div>`
    return html`<div class="say" key=${k}><p><b>Место не меняю.</b> ${name ? `Последнее известное: ${app.path(locate(inv, p.items[0].id)?.place) || 'не указано'}.` : ''}</p>${name && html`<div class="choice"><${Btn} class="small" onClick=${() => { const l = locate(inv, p.items[0].id); if (l) write([{ kind: 'absent', item: p.items[0].id, place: l.place }]) }}>Там нет</${Btn}><${Btn} class="small" onClick=${e => show({ item: p.items[0].id }, e)}>Показать</${Btn}></div>`}</div>`
  }
  const examples = ['Где головка от стойки?', 'Камеру положил на рабочий стол', 'Есть запасной USB-C?', 'Что в рюкзаке?', 'Что мне надеть?', 'Завтра в 9 снимаю интервью, ночую две ночи'].filter(t => { if (isTrip(t) || /надеть/.test(t)) return true; const [p] = parse(t, { items, places }); return p && (p.items?.length || p.places?.length) })
  return html`<div class="command" ref=${box}><form class="glass" onSubmit=${submit} role="search"><${Icon} n="search" /><input ref=${input} id="command" autocomplete="off" value=${text} placeholder="Спросите или скажите: «головку убрал в шкаф»" aria-label="Спросить, где вещь, или записать, куда положили" onFocus=${() => setOpen(true)} onInput=${e => { setText(e.target.value); setOpen(true) }} onPaste=${e => { const t = e.clipboardData?.getData('text') || ''; if (t.trim().includes('\n') || t.length > 160) { e.preventDefault(); close(); askNotes(app, t) } }} onKeyDown=${e => e.key === 'Escape' && close()} />${text ? html`<button type="button" class="mini" aria-label="Очистить" onClick=${() => { setText(''); input.current.focus() }}><${Icon} n="x" s=${15} /></button>` : html`<kbd>/</kbd>`}</form>
    ${open && html`<div class="answers glass" role="status">${!text.trim() ? examples.map(t => html`<button type="button" class="row" onClick=${() => { setText(t); input.current.focus() }}><${Icon} n=${/\?$/.test(t) ? 'search' : 'edit'} s=${16} /><span>${t}</span></button>`).concat(html`<button type="button" class="row" key="notes" onClick=${() => { close(); askNotes(app) }}><${Icon} n="list" s=${16} /><span><b>Вставить надиктованное</b><small>Длинный текст из заметок или чата, сайт разберёт его по фразам</small></span></button>`) : held ? Answer({ status: 'negated', items: [] }, 0) : going ? html`<div class="say"><p><b>Выходите?</b></p><p class="muted">Проверим то, что вы берёте каждый день.</p><div class="choice"><${Btn} class="small" kind="main" icon="right" onClick=${out}>Собираться</${Btn}></div></div>` : attire ? html`<div class="say"><p><b>Посмотрим, что чистое.</b></p><div class="choice"><${Btn} class="small" kind="main" icon="shirt" onClick=${clad}>Что надеть</${Btn}></div></div>` : stock ? html`<div class="say"><p>${stock.kind === 'want' ? html`<b>В список покупок:</b> ${stock.names.join(', ')}` : stock.kind === 'left' ? html`<b>${stock.item.label}:</b> ${stock.n ? `осталось ${stock.n}` : 'кончилось'}` : html`<b>Куплено:</b> ${stock.item?.label || stock.name}${stock.n ? `, ${stock.n} шт.` : ''}`}</p></div>` : loan ? html`<div class="say"><p><b>${loan.dir === 'out' ? 'Отдано' : 'Взято'}: ${inv.items.get(loan.item)?.label || loan.name || 'вещь'}.</b> ${loan.who}${loan.due ? `, вернуть до ${new Date(loan.due).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}` : ''}</p><div class="choice"><${Btn} class="small" kind="main" icon="check" onClick=${lend}>Проверить и записать</${Btn}></div></div>` : worn.length ? html`<div class="say"><p><b>${worn.map(i => i.label).join(', ')}:</b> ${SAY[cloth]}.</p><p class="muted">Место не меняю.</p><div class="choice"><${Btn} class="small" kind="main" icon="check" onClick=${wash}>Записать</${Btn}></div></div>` : travel ? html`<div class="say"><p><b>Похоже на поездку.</b></p><p class="muted">Дату, ночи и наборы заполню из фразы, вы проверите.</p><div class="choice"><${Btn} class="small" kind="main" icon="bag" onClick=${pack}>Собрать поездку</${Btn}></div></div>` : listing ? html`${listing.items.map(Thing)}${listing.places.map(Place)}` : html`${read.map(Answer)}${ready ? html`<div style="padding:4px 12px 8px"><${Btn} kind="main" class="small" onClick=${() => write(read.map(p => p.event))}>Записать</${Btn}> <small style="margin-left:8px">или Enter</small></div>` : adding ? html`<div style="padding:4px 12px 8px"><${Btn} kind="main" class="small" icon="plus" onClick=${() => create(read)}>Записать</${Btn}> <small style="margin-left:8px">или Enter</small></div>` : mixed ? html`<div style="padding:4px 12px 8px"><${Btn} kind="main" class="small" icon="list" onClick=${lines}>Разобрать по строкам</${Btn}> <small style="margin-left:8px">или Enter</small></div>` : ''}`}</div>`}</div>`
}
