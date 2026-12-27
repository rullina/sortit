// Dictated on the way, pasted at home. The text is on top, below it every understood line, each can be changed or left out.
import { html, useApp, useMemo, useState, useRef, Icon, Btn, Modal } from '../ui.js'
import { newId } from '../store.js'
import { readNotes } from '../../capture/notes.js'
import { locate } from '../../inventory/index.js'
import { STATES, wearable } from '../../care/clothes.js'
import { placeOptions } from './dialogs.js'
import { guess, lookOf } from '../guess.js'
import { lendEvents, peopleOf } from './loans.js'
import { plan } from './trips.js'
import { count, when } from '../format.js'

export const askNotes = (app, text = '') => app.setDialog({ type: 'custom', body: close => html`<${Notes} start=${text} onClose=${close} />` })
const WHY = { question: 'Это вопрос, спросите его в строке сверху.', plan: 'Это план, записывать пока нечего.', unclear: 'Не понял, про какую это вещь.' }
function Notes({ start, onClose }) {
  const app = useApp(), { inv } = app, [text, setText] = useState(start), [review, setReview] = useState({}), activeRows = useRef(), [edit, setEdit] = useState({}), [stamp] = useState(Date.now())
  const live = [...inv.items.values()].filter(i => !i.retired), spots = placeOptions(app), name = id => inv.items.get(id)?.label
  const read = useMemo(() => readNotes(text, { items: live, places: [...inv.places.values()].filter(p => p.parent), people: peopleOf(inv).map(p => p.label), wearable, now: stamp }), [text, inv, app.trip])
  // The same sentence can refer to a different item, place or leg after a reparse.
  // Keep declined proposals off for the rest of this dialog, including duplicates,
  // until checked again. Never carry an approval across reviews.
  const held = useRef(new Set()).current
  const target = (r, item, place) => JSON.stringify([r.kind, item, place || r.event?.to || null])
  const keys = r => [r.text, ...(r.items || []).map(item => target(r, item, r.event?.place || (r.places?.length === 1 && r.places[0])))]
  const fix = review.read === read || (review.inv === inv && review.trip === app.trip) ? review.fix : {}
  const replaceText = value => {
    activeRows.current = null
    // Preserve corrections to unchanged rows on append, without their approval.
    const draft = {}
    if (value.length > text.length && value.startsWith(text)) {
      for (const [k, f] of Object.entries(fix)) {
        if ('item' in f || 'place' in f || 'label' in f) draft[k] = { ...f, on: false }
      }
    }
    setReview({ inv, trip: app.trip, fix: draft })
    setEdit({})
    setText(value)
  }
  const rows = read.map(r => { // what the person changed wins over what was understood
    const k = JSON.stringify(r), f = fix[k] || {}, item = f.item ?? (r.items?.length === 1 ? r.items[0] : ''), place = f.place ?? (r.event ? r.event.place : r.places?.length === 1 ? r.places[0] : ''), move = r.event && r.event.kind !== 'seen', label = f.label ?? r.name
    // Match Command's uncertainty cues on the original sentence. Confirm a tentative row only after choosing its item and place.
    // Negation alone is expected for a clear failed search.
    const hedged = r.text.includes('?') || /(?:^|[^\p{L}\p{N}])(?:вроде|кажется|наверное?|возможно|может|похоже|вероятно|сомневаюсь|бы|ли)(?![\p{L}\p{N}])/iu.test(r.text)
    const tentative = r.kind === 'lost' ? hedged : r.kind === 'move' && (hedged || /(?:^|[^\p{L}\p{N}])не(?![\p{L}\p{N}])/iu.test(r.text))
    const full = r.kind === 'move' ? move || !!(item && place) : r.kind === 'new' ? !!label?.trim() : !!r.ready; return { ...r, name: label, k, item, place, move, full, tentative, on: full && (f.on ?? (!tentative && !keys(r).some(key => held.has(key)) && (r.kind !== 'new' || !!place))) }
  })
  activeRows.current = rows
  const set = (k, o) => {
    if (activeRows.current !== rows) return
    activeRows.current = null
    const row = rows.find(r => r.k === k)
    const targets = keys(row)
    if (row.item) targets.push(target(row, row.item, row.place))
    const editing = 'item' in o || 'place' in o || 'label' in o
    if (editing) {
      const next = target(row, o.item ?? row.item, o.place ?? row.place)
      if (targets.some(key => held.has(key)) || held.has(next)) o = { ...o, on: false }
    }
    if (editing || o.on === false) targets.forEach(key => held.add(key))
    setReview({ read, fix: { ...fix, [k]: { ...fix[k], ...o } } })
  }
  const chosen = rows.filter(r => r.on), trip = chosen.find(r => r.kind === 'trip'), writes = chosen.filter(r => r.kind !== 'trip')
  const save = () => {
    if (!chosen.length || activeRows.current !== rows) return
    if (app.store.sync() === false || app.store.view.inv !== inv) return
    const people = new Map(), names = new Map(), events = writes.flatMap(r => {
      const at = r.at == null ? {} : { at: new Date(r.at).toISOString() }, said = { utterance: r.text, source: 'text' }
      if (r.kind === 'move') return [r.move ? { ...r.event, ...said, ...at } : { kind: 'seen', item: r.item, place: r.place, ...said, ...at }]
      if (r.kind === 'new') { const key = r.name.trim().toLowerCase(), old = names.get(key), item = old || newId('i'); names.set(key, item); return [...(old ? [] : [{ kind: 'item.add', item, label: r.name.trim(), ...guess(r.name.trim()), ...(r.place ? { home: r.place } : {}), ...at }]), ...(r.place ? [{ kind: 'seen', item, place: r.place, ...said, ...at }] : [])] }
      if (r.kind === 'cloth') return r.items.map(item => ({ kind: 'cloth.set', item, state: r.state, utterance: r.text, ...at }))
      if (r.kind === 'lost') { const l = locate(inv, r.items[0]); return l?.place ? [{ kind: 'absent', item: r.items[0], place: l.place, ...said, ...at }] : [] }
      if (r.loan.dir === 'out') return lendEvents(inv, { ...r.loan, utterance: r.text, at: at.at }, people)
      return [{ kind: 'item.add', item: newId('i'), label: r.loan.name, category: 'Чужое', look: lookOf(r.loan.name), owner: r.loan.who, due: r.loan.due, ...at }]
    })
    if (events.length && !app.report(events, `Из текста записано: ${count(writes.length, 'строка', 'строки', 'строк')}`)) return
    onClose(); if (trip) { app.go('trips'); plan(app, null, null, trip.phrase) }
  }
  const day = t => t ? `, до ${new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}` : ''
  const line = r => r.kind === 'loan' ? html`<b>${r.loan.item ? name(r.loan.item) : r.loan.name}</b> ${r.loan.dir === 'out' ? `отдано: ${r.loan.who}` : `взято: ${r.loan.who}`}${day(r.loan.due)}`
    : r.kind === 'cloth' ? html`<b>${r.items.map(name).join(', ')}</b> ${STATES[r.state] === 'чистая' ? 'снова чистое' : STATES[r.state]}` : r.kind === 'trip' ? html`<b>Поездка</b> откроется форма, вы её проверите` : r.kind === 'lost' ? html`<b>${name(r.items[0])}</b> там не нашли`
    : r.kind === 'skip' ? html`<span class="muted">${WHY[r.why]}</span>` : r.kind === 'new' ? html`<b>${r.name}</b> новая вещь${r.place ? `, ${app.path(r.place)}` : ''}` : r.move ? html`<b>${name(r.event.item)}</b> ${r.event.kind === 'attached' ? `на вещи: ${name(r.event.to)}` : 'снято'}` : r.full ? html`<b>${name(r.item)}</b> ${app.path(r.place)}` : html`<b>${r.item ? name(r.item) : 'Какая вещь?'}</b> ${r.place ? app.path(r.place) : r.missing ? `места «${r.missing}» нет` : 'выберите место'}`
  const first = (list, ids) => ids?.length > 1 ? [...list].sort((a, b) => ids.includes(b.id) - ids.includes(a.id)) : list, open = r => (r.kind === 'move' && !r.move || r.kind === 'new') && (edit[r.k] ?? !(r.kind === 'move' ? r.ready || r.full : r.place))
  return html`<${Modal} title="Надиктованное" wide onClose=${onClose}><div class="form"><p class="muted">Вставьте текст как есть. Каждая фраза станет строкой, ничего не запишется, пока вы не нажмёте кнопку.</p>
    <textarea rows=${rows.length ? 5 : 8} aria-label="Надиктованный текст" value=${text} onInput=${e => replaceText(e.target.value)} placeholder="Вчера вечером камеру положил на рабочий стол, ключи в прихожей. Отдал Саше штатив до пятницы. Белую футболку в стирку."></textarea>
    ${!!rows.length && html`<div class="heard">${rows.map(r => html`<div key=${r.k} class=${`one ${r.on ? 'on' : ''}`}><label class="tick"><input type="checkbox" checked=${r.on} disabled=${!r.full} aria-label=${`Записать: ${r.part || r.text}`} onChange=${e => set(r.k, { on: e.target.checked })} /></label>
      <div class="grow"><p>${line(r)}</p><small>«${r.part || r.text}»${r.at && r.kind !== 'skip' && r.kind !== 'trip' ? ` · ${when(r.at, stamp)}` : ''}</small>
        ${open(r) && html`<div class="two">${r.kind === 'move' ? html`<select aria-label="Вещь" value=${r.item} onChange=${e => set(r.k, { item: e.target.value, on: !r.tentative })}><option value="">Какая вещь?</option>${first(live, r.items).map(i => html`<option value=${i.id}>${i.label}</option>`)}</select>` : html`<input aria-label="Название" value=${r.name} onInput=${e => set(r.k, { label: e.target.value })} />`}<select aria-label="Место" value=${r.place} onChange=${e => set(r.k, { place: e.target.value, on: !r.tentative })}><option value="">${r.kind === 'new' ? 'Место потом' : 'Где?'}</option>${first(spots, r.places).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></div>`}</div>
      ${(r.kind === 'move' && !r.move || r.kind === 'new') && html`<button class="mini" aria-label="Поправить" aria-expanded=${open(r)} onClick=${() => setEdit({ ...edit, [r.k]: !open(r) })}><${Icon} n="edit" s=${15} /></button>`}</div>`)}</div>`}
    <div class="bar"><${Btn} kind="main" disabled=${!chosen.length} onClick=${save}>${writes.length ? `Записать: ${count(writes.length, 'строка', 'строки', 'строк')}` : trip ? 'Открыть поездку' : 'Записать'}</${Btn}><${Btn} onClick=${onClose}>Отмена</${Btn}>${trip && !!writes.length && html`<small style="align-self:center">Потом откроется форма поездки.</small>`}</div></div></${Modal}>`
}
