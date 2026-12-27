// Cards on the right: one thing, one place, one room.
import { html, useApp, useEffect, useRef, useState, Icon, Btn, Section, Empty } from '../ui.js'
import { locate, history, contents, childrenOf, partsOf, attachedTo, atHome, chain } from '../../inventory/index.js'
import { when, things, num, count, lower } from '../format.js'
import { currentLeg, due } from '../../trips/index.js'

export const Panel = ({ side = 'r', wide, label, children, foot }) => html`<aside class=${`panel glass ${side} ${wide ? 'wide' : ''}`} aria-label=${label}><div class="scroll">${children}</div>${foot && html`<div class="foot">${foot}</div>`}</aside>`
const Back = ({ title, sub }) => { const app = useApp(); return html`<header style="display:flex;gap:10px;align-items:flex-start"><span class="grow"><h2>${title}</h2>${sub && html`<small>${sub}</small>`}</span><button class="mini" aria-label="Закрыть карточку" onClick=${() => { app.select({}); app.viewer && app.viewer.focus({ all: true }) }}><${Icon} n="x" /></button></header>` }
export const ItemRow = ({ id, sub, act, on }) => { const app = useApp(), i = app.inv.items.get(id); return html`<div class=${`row act ${on ? 'on' : ''}`} style="padding:0"><button class="row" onClick=${() => app.select({ item: id }, true)}><span class="dot"></span><span><b>${i.label}</b>${sub && html`<small>${sub}</small>`}</span></button>${act}</div>` }

export function ItemCard({ id }) {
  const app = useApp(), { inv, trip, now } = app, i = inv.items.get(id), l = locate(inv, id), host = l?.attached && inv.items.get(l.via), parts = partsOf(inv, id), riders = attachedTo(inv, id).filter(a => a.fits !== id), leg = trip && !trip.home && currentLeg(trip), [all, setAll] = useState(false), loan = loans(inv, now).find(x => x.item === id)
  if (!i || i.retired) return html`<${Panel} label="Вещь"><${Back} title="Этой вещи больше нет в списке" /></${Panel}>`
  const inTrip = trip && leg && due(trip, leg).includes(id), hist = history(inv, id), links = app.gear.links.filter(k => k.id === id || k.from.split('.')[0] === id || k.to.split('.')[0] === id)
  const mounts = []
  let sighting = l
  while (sighting?.attached) {
    // A missing timestamp can inherit the previous event's sort time. Read only this link's own evidence.
    const event = app.store.log.find(e => e.id === sighting.event)
    mounts.push({ label: inv.items.get(sighting.via).label, at: event?.at || event?.received })
    sighting = locate(inv, sighting.via)
  }
  const old = [...mounts, sighting].some(s => s?.at && now - new Date(s.at) > 14 * 864e5)
  const size = i.sizeMm && i.sizeMm.map(v => num(v / 10)).join(' × ') + ' см'
  return html`<${Panel} label=${i.label} foot=${html`<div class="bar"><${Btn} kind="main" class="grow" icon="pin" onClick=${() => app.askPlace(id)}>Записать место</${Btn}>${i.home && !atHome(inv, id) && html`<${Btn} icon="home" onClick=${() => app.report([{ kind: 'seen', item: id, place: i.home, source: 'tap' }])}>На место</${Btn}>`}</div>`}>
    <${Back} title=${i.label} sub=${[i.category, i.count > 1 && !i.supply && `${i.count} шт.`, i.critical && 'нельзя забыть', i.fragile && 'хрупкая'].filter(Boolean).join(' · ')} />
    <${Photo} id=${id} label=${i.label} />
    ${l ? html`<div><p class="path">
      ${host ? `На вещи: ${host.label} · ${when(mounts[0].at, now)}` : app.path(l.place)}
      ${mounts.slice(1).map((m, n) => html`<small>${mounts[n].label} → ${m.label} · ${when(m.at, now)}</small>`)}
      <small>${host && `${mounts.at(-1).label}: `}${host && (sighting ? app.path(sighting.place) + ' · ' : 'место неизвестно')}${sighting && when(sighting.at, now)}${sighting && !sighting.exact ? ' · точная полка не названа' : ''}</small>
    </p>${l.utterance && html`<p class="muted" style="margin-top:6px">«${l.utterance}»</p>`}</div>` : html`<div class="note warm">Место ещё не записано.${i.home ? ` Обычно живёт здесь: ${app.path(i.home)}.` : ''}</div>`}
    ${l?.doubt && html`<div class="note hot"><b>Там не нашли</b> ${when(l.doubt.at, now)}.${l.before ? ` До этого: ${app.path(l.before.place)}.` : ''}</div>`}
    ${old && !l.doubt && html`<div class="note">Запись старая. Если увидите вещь, подтвердите место.</div>`}
    ${l && !host && html`<div class="bar"><${Btn} class="small" icon="check" onClick=${() => app.report([{ kind: 'seen', item: id, place: l.place, source: 'tap' }], `${i.label}: всё ещё там`)}>Всё ещё там</${Btn}><${Btn} class="small" onClick=${() => app.report([{ kind: 'absent', item: id, place: l.place, source: 'tap' }])}>Там нет</${Btn}></div>`}
    ${host && html`<div class="bar"><${Btn} class="small" onClick=${() => app.report([{ kind: 'detached', item: id, source: 'tap' }])}>Сняли</${Btn}></div>`}
    ${(!!parts.length || !!riders.length) && html`<${Section} title="Съёмные части">${[...parts, ...riders].map(p => { const w = locate(inv, p.id), here = w?.attached && w.via === id; return html`<${ItemRow} id=${p.id} sub=${here ? 'на этой вещи' : w ? app.path(w.place) : 'место неизвестно'} act=${!here && html`<${Btn} class="small" kind="ghost" onClick=${() => app.report([{ kind: 'attached', item: p.id, to: id, source: 'tap' }])}>Закрепить</${Btn}>`} />` })}${parts.some(p => { const w = locate(inv, p.id); return w && l && !w.attached && w.place !== l.place }) && html`<div class="note warm">Лежат в разных местах. Проверьте обе, когда собираетесь.</div>`}</${Section}>`}
    ${i.fits && !host && inv.items.get(i.fits) && html`<div class="note">Снимается с вещи: <b>${inv.items.get(i.fits).label}</b>. <button class="link" onClick=${() => app.report([{ kind: 'attached', item: id, to: i.fits, source: 'tap' }])}>Закрепить</button></div>`}
    ${trip && leg && html`<${Btn} icon="bag" aria-pressed=${inTrip} onClick=${() => leg === trip.legs[0].id ? app.send([{ kind: 'trip.need', trip: trip.id, item: id, on: !inTrip }], inTrip ? `${i.label}: больше не в списке` : `${i.label}: в списке поездки`) : app.go('trips')}>${inTrip ? `Едет: ${trip.title}` : `Взять: ${trip.title}`}</${Btn}>`}
    ${loan ? html`<div class=${`note ${loan.late ? 'hot' : 'warm'}`}>${loan.dir === 'out' ? 'Вещь отдана' : 'Чужая вещь'}: <b>${loan.who}</b>${loan.due ? `, вернуть до ${new Date(loan.due).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}` : ''}.<div class="choice"><${Btn} class="small" onClick=${() => loan.dir === 'out' ? backHome(app, id) : giveBack(app, id) && app.select({})}>${loan.dir === 'out' ? 'Снова дома' : 'Вернули владельцу'}</${Btn}></div></div>` : html`<${Btn} icon="right" onClick=${() => askLoan(app, { item: id })}>Отдать на время</${Btn}>`}
    <${Stock} id=${id} />
    ${wearable(i) && html`<${Wearing} item=${i} />`}
    ${!!links.length && html`<${Section} title="Подключение" aside=${html`<button class="link" onClick=${() => { app.go('wires'); app.select({ item: links[0].id }) }}>Показать</button>`}>${links.map(k => html`<p class="muted">${inv.items.get(k.from.split('.')[0])?.label} → ${inv.items.get(k.id)?.label || k.id} → ${inv.items.get(k.to.split('.')[0])?.label}</p>`)}</${Section}>`}
    <${Section} title="Сведения" aside=${html`<button class="link" onClick=${() => app.editItem(id)}>Изменить</button>`}><p class="muted">${[i.ends && `разъёмы: ${i.ends.join(' и ')}`, i.lengthM && `${num(i.lengthM)} м`, i.carries && `передаёт: ${i.carries}`, size, i.massG && (i.massG >= 1000 ? num(i.massG / 1000) + ' кг' : num(i.massG) + ' г'), i.home && `Обычно живёт здесь: ${app.path(i.home)}`, i.aliases?.length && `ещё называют: ${i.aliases.join(', ')}`].filter(Boolean).join(' · ') || 'Размеры и постоянное место не указаны.'}</p>${i.note && html`<p>${i.note}</p>`}</${Section}>
    ${!!hist.length && html`<${Section} title="История" aside=${hist.length > 4 && html`<button class="link" onClick=${() => setAll(!all)}>${all ? 'Короче' : `Все ${hist.length}`}</button>`}><ul class="hist">${hist.slice(0, all ? 99 : 4).map(s => html`<li key=${s.id}><span>${app.path(s.place) || 'место убрано'}<br /><small>${when(s.timed ? s.at : null, now)}${s.kind === 'packed' ? ' · в сумку' : ''}</small></span></li>`)}</ul></${Section}>`}
  </${Panel}>`
}
function Wearing({ item }) { // clean, worn or in the wash; a counted thing says how many
  const app = useApp(), s = app.clothes.get(item.id), all = item.count || 1, clean = cleanCount(app.clothes, item), put = (state, text) => app.send([{ kind: 'cloth.set', item: item.id, state }], `${item.label}: ${text}`), dirty = n => app.send([n > 0 ? { kind: 'cloth.set', item: item.id, state: 'worn', n } : { kind: 'cloth.set', item: item.id, state: 'clean' }], `${item.label}: чистых ${all - n}`)
  return html`<${Section} title="Чистота"><div class="wearing">${[['clean', 'Чистое'], ['worn', 'В стирку'], ['wash', 'Стирается']].map(([k, t]) => html`<button key=${k} aria-pressed=${s?.state === k} onClick=${() => put(k, lower(t))}>${t}</button>`)}</div>
    ${all > 1 && s?.state !== 'wash' && html`<div class="bar" style="align-items:center"><small class="grow">Чистых ${clean} из ${all}</small><${Btn} class="small" aria-label="Надел одну" disabled=${!clean} onClick=${() => dirty(all - clean + 1)}>Минус</${Btn}><${Btn} class="small" aria-label="Одна снова чистая" disabled=${clean === all} onClick=${() => dirty(all - clean - 1)}>Плюс</${Btn}></div>`}
    ${s ? html`<small>${s.state === 'wash' ? `Высохнет примерно ${when(dryAt(s), app.now)}` : `Записано ${when(s.at, app.now)}`}</small>` : html`<small>Пока не отмечали.</small>`}</${Section}>`
}
function Photo({ id, label }) { // pick, drop or paste a picture
  const app = useApp(), file = useRef(), [over, setOver] = useState(false), url = photoOf(id); usePhotos()
  const target = photoTarget(id), latest = useRef(0)
  const active = () => file.current?.isConnected && !document.querySelector('[role="dialog"], dialog[open]') && target && target === photoTarget(id)
  const pick = () => { if (active()) file.current.click() }
  const take = async f => {
    if (!f || !active()) return
    const request = ++latest.current, bad = await keepPhoto(id, f, active)
    if (request === latest.current && active()) app.say(bad || `${label}: фото сохранено в этом браузере`, bad ? 'bad' : 'ok')
  }
  const remove = async () => {
    if (!active()) return
    const request = ++latest.current, bad = await dropPhoto(id, active)
    if (bad && request === latest.current && active()) app.say(bad, 'bad')
  }
  useEffect(() => {
    const paste = e => {
      const focus = document.activeElement
      if (e.defaultPrevented || focus?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(focus?.tagName) || !active()) return
      const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/'))
      if (f) { e.preventDefault(); take(f) }
    }
    addEventListener('paste', paste)
    return () => removeEventListener('paste', paste)
  }, [target, label])
  if (!canKeep()) return ''
  const drop = { onDragOver: e => { e.preventDefault(); setOver(true) }, onDragLeave: () => setOver(false), onDrop: e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) } }
  return html`<div class=${`photo ${over ? 'over' : ''}`} ...${drop}>${url ? html`<img src=${url} alt=${`Фото: ${label}`} /><div class="acts"><button class="mini" aria-label="Заменить фото" title="Заменить фото" onClick=${pick}><${Icon} n="edit" s=${15} /></button><button class="mini" aria-label="Убрать фото" title="Убрать фото" onClick=${remove}><${Icon} n="trash" s=${15} /></button></div>` : html`<button class="add" onClick=${pick}><${Icon} n="camera" s=${16} /><span>Добавить фото<small>Или перетащите сюда. Останется в этом браузере.</small></span></button>`}<input key=${target} type="file" accept="image/*" hidden ref=${file} onChange=${e => { take(e.target.files[0]); e.target.value = '' }} /></div>`
}
export function PlaceCard({ id }) {
  const app = useApp(), { inv, now } = app, p = inv.places.get(id); if (!p) return html`<${Panel} label="Место"><${Back} title="Этого места больше нет" /></${Panel}>`
  const kids = childrenOf(inv, id), here = contents(inv, id), lives = [...inv.items.values()].filter(i => i.home === id && !i.retired && locate(inv, i.id)?.place !== id), room = app.layout.rooms.some(r => r.id === id), up = chain(inv, id)[1]
  const add = () => app.setDialog({ type: 'custom', body: close => html`<${PutHere} place=${id} onClose=${close} />` })
  return html`<${Panel} label=${p.label} foot=${html`<div class="bar"><${Btn} kind="main" class="grow" icon="plus" onClick=${add}>Положить сюда</${Btn}><${Btn} onClick=${() => app.editPlace(null, id)}>Новое место</${Btn}></div>`}>
    <${Back} title=${p.label} sub=${room ? things(contents(inv, id, true).length) : app.path(p.parent)} />
    ${!room && html`<div class="bar">${up?.parent && html`<${Btn} class="small" icon="left" onClick=${() => app.select({ place: up.id }, true)}>${up.label}</${Btn}>`}<${Btn} class="small" icon="edit" onClick=${() => app.editPlace(id)}>Изменить</${Btn}></div>`}
    ${!!kids.length && html`<${Section} title=${room ? 'Места' : 'Внутри'}>${kids.map(k => html`<button class="row" onClick=${() => app.select({ place: k.id }, true)}><${Icon} n=${k.type === 'bag' ? 'bag' : k.type === 'box' ? 'box' : 'pin'} s=${16} /><span><b>${k.label}</b></span><span class="n">${contents(inv, k.id, true).length || ''}</span></button>`)}</${Section}>`}
    ${(!!here.length || !kids.length) && html`<${Section} title=${kids.length ? 'Полка не названа' : 'Лежит здесь'}>${here.length ? here.map(i => { const l = locate(inv, i.id); return html`<${ItemRow} id=${i.id} sub=${l.attached ? `на вещи: ${inv.items.get(l.via).label}` : when(l.at, now)} />` }) : html`<${Empty}>По записям пусто.</${Empty}>`}</${Section}>`}
    ${!!lives.length && html`<${Section} title="Живёт здесь, но сейчас не тут">${lives.map(i => html`<${ItemRow} id=${i.id} sub=${app.path(locate(inv, i.id)?.place) || 'место неизвестно'} act=${html`<${Btn} class="small" kind="ghost" onClick=${() => app.report([{ kind: 'seen', item: i.id, place: id, source: 'tap' }])}>Вернулась</${Btn}>`} />`)}</${Section}>`}
  </${Panel}>`
}
import { Modal, Picker } from '../ui.js'
import { canKeep, dropPhoto, keepPhoto, photoOf, photoTarget, usePhotos } from '../photos.js'
import { Stock } from './supplies.js'
import { cleanCount, dryAt, wearable } from '../../care/clothes.js'
import { askLoan, backHome, giveBack, loans } from './loans.js'
function PutHere({ place, onClose }) {
  const app = useApp(), { inv } = app, options = [...inv.items.values()].filter(i => !i.retired && locate(inv, i.id)?.place !== place).map(i => ({ id: i.id, label: i.label, hint: app.path(locate(inv, i.id)?.place) || 'место неизвестно' }))
  return html`<${Modal} title=${`Что лежит здесь: ${inv.places.get(place).label}?`} onClose=${onClose}><${Picker} options=${options} placeholder="Название вещи" onPick=${o => { onClose(); app.report([{ kind: 'seen', item: o.id, place, source: 'tap' }]) }} /><${Btn} icon="plus" style="margin-top:10px;width:100%" onClick=${() => { onClose(); app.editItem(null, { place }) }}>Этой вещи ещё нет в списке</${Btn}></${Modal}>`
}
