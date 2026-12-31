import {PartCard} from './parts.js'
import {FitEntry,PlaceDimensions} from './where-fit.js'
import {BoxDock} from './box-review.js'
// Cards on the right: one thing, one place, one room.
import { html, useApp, useEffect, useRef, useState, Icon, Btn, Section, Empty } from '../ui.js'
import {PortionButton} from './portion.js'
import {FitCard} from './fit.js'
import {isClothing} from '../wardrobe.js'
import { PriceCard } from './personal.js'
import { locate, history, contents, childrenOf, partsOf, attachedTo, atHome, chain } from '../../inventory/index.js'
import { when, things, num, count, lower } from '../format.js'
import { currentLeg, due } from '../../trips/index.js'

export const Panel = ({ side = 'r', wide, label, children, foot }) => html`<aside class=${`panel glass ${side} ${wide ? 'wide' : ''}`} aria-label=${label}><div class="scroll">${children}</div>${foot && html`<div class="foot">${foot}</div>`}</aside>`
const Back = ({ title, sub }) => { const app = useApp(); return html`<header style="display:flex;gap:10px;align-items:flex-start"><span class="grow"><h2>${title}</h2>${sub && html`<small>${sub}</small>`}</span><button class="mini" aria-label="Закрыть карточку" onClick=${() => { app.select({}); app.viewer && app.viewer.focus({ all: true }) }}><${Icon} n="x" /></button></header>` }
export const ItemRow = ({ id, sub, act, on }) => { const app = useApp(), i = app.inv.items.get(id); return html`<div class=${`row act ${on ? 'on' : ''}`} style="padding:0"><button class="row" onClick=${() => app.select({ item: id }, true)}><span class="dot"></span><span><b>${i.label}</b>${sub && html`<small>${sub}</small>`}</span></button>${act}</div>` }

export function ItemCard({ id }) {
  const app = useApp(), { inv, trip, now } = app, i = inv.items.get(id), l = locate(inv, id), host = l?.attached && inv.items.get(l.via), parts = partsOf(inv, id), riders = attachedTo(inv, id).filter(a => a.fits !== id), leg = trip && !trip.home && currentLeg(trip), [all, setAll] = useState(false), loan = loans(inv, now).find(x => x.item === id)
  if (!i || i.retired) return html`<${Panel} label="Вещь"><${Back} title="Этой вещи больше нет в списке" /></${Panel}>`
  const inTrip = trip && leg && due(trip, leg).includes(id), hist = history(inv, id), links = app.gear.links.filter(k => k.id === id || k.from.split('.')[0] === id || k.to.split('.')[0] === id), old = l?.at && now - new Date(l.at) > 14 * 864e5
  const size = i.sizeMm && (app.home.personal ? [i.sizeMm[0],i.sizeMm[2],i.sizeMm[1]] : i.sizeMm).map(v => num(v / 10)).join(' × ') + ' см'
  return html`<${Panel} label=${i.label} foot=${html`<div class="bar"><${Btn} kind="main" class="grow" icon="pin" onClick=${() => app.askPlace(id)}>Записать место</${Btn}>${i.home && !atHome(inv, id) && html`<${Btn} icon="home" onClick=${() => app.report([{ kind: 'seen', item: id, place: i.home, source: 'tap' }])}>На место</${Btn}>`}</div>`}>
    <${Back} title=${i.label} sub=${[i.category, i.count > 1 && !i.supply && `${i.count} шт.`, i.critical && 'нельзя забыть', i.fragile && 'хрупкая'].filter(Boolean).join(' · ')} />
    ${app.home.personal && html`<${PriceCard} item=${i} /><${PortionButton} item=${i}/>`}
    ${app.home.personal&&isClothing(i)&&html`<${FitCard} item=${i}/>`}
    <${Photo} id=${id} label=${i.label} /><${Extras} id=${id}/>
    ${app.home.personal&&html`<${PartCard} key=${id} item=${i}/>`}
    ${l ? html`<div><p class="path">${host ? `На вещи: ${host.label}` : app.path(l.place)}<small>${host ? app.path(l.place) + ' · ' : ''}${l.at ? when(l.at, now) : 'время неизвестно'}${!l.exact && !host ? ' · точная полка не названа' : ''}</small></p>${l.utterance && html`<p class="muted" style="margin-top:6px">«${l.utterance}»</p>`}</div>` : html`<div class="note warm">Место ещё не записано.${i.home ? ` Обычно живёт здесь: ${app.path(i.home)}.` : ''}</div>`}
    ${app.home.personal&&(i.count??1)>0&&html`<${FitEntry} item=${i}/>`}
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
    <${Section} title="Сведения" aside=${html`<button class="link" onClick=${() => app.home.personal ? app.setDialog({type:"details",id}) : app.editItem(id)}>${app.home.personal ? "Для сборов и 3D" : "Изменить"}</button>`}><p class="muted">${[i.ends && `разъёмы: ${i.ends.join(' и ')}`, i.lengthM && `${num(i.lengthM)} м`, i.carries && `передаёт: ${i.carries}`, size, i.massG && (i.massG >= 1000 ? num(i.massG / 1000) + ' кг' : num(i.massG) + ' г'), i.home && `место: ${app.path(i.home)}`, i.aliases?.length && `ещё называют: ${i.aliases.join(', ')}`].filter(Boolean).join(' · ') || 'Размеры и постоянное место не указаны.'}</p>${i.note && html`<p>${i.note}</p>`}</${Section}>
    ${!!hist.length && html`<${Section} title="История" aside=${hist.length > 4 && html`<button class="link" onClick=${() => setAll(!all)}>${all ? 'Короче' : `Все ${hist.length}`}</button>`}><ul class="hist">${hist.slice(0, all ? 99 : 4).map(s => html`<li key=${s.id}><span>${app.path(s.place) || 'место убрано'}<br /><small>${when(s.timed ? s.at : null, now)}${s.kind === 'packed' ? ' · в сумку' : ''}</small></span></li>`)}</ul></${Section}>`}
  </${Panel}>`
}
function Wearing({ item }) { // clean, worn or in the wash; a counted thing says how many
  const app = useApp(), s = app.clothes.get(item.id), all = item.count || 1, clean = cleanCount(app.clothes, item), put = (state, text) => app.send([{ kind: 'cloth.set', item: item.id, state }], `${item.label}: ${text}`), dirty = n => app.send([n > 0 ? { kind: 'cloth.set', item: item.id, state: 'worn', n } : { kind: 'cloth.set', item: item.id, state: 'clean' }], `${item.label}: чистых ${all - n}`)
  return html`<${Section} title="Чистота"><div class="wearing">${[['clean', 'Чистое'], ['worn', 'В стирку'], ['wash', 'Стирается']].map(([k, t]) => html`<button key=${k} aria-pressed=${s?.state === k} onClick=${() => put(k, lower(t))}>${t}</button>`)}</div>
    ${all > 1 && s?.state !== 'wash' && html`<div class="bar" style="align-items:center"><small class="grow">Чистых ${clean} из ${all}</small><${Btn} class="small" aria-label="Надел одну" disabled=${!clean} onClick=${() => dirty(all - clean + 1)}>Минус</${Btn}><${Btn} class="small" aria-label="Одна снова чистая" disabled=${clean === all} onClick=${() => dirty(all - clean - 1)}>Плюс</${Btn}></div>`}
    ${s ? html`<small>${s.state === 'wash' ? `Высохнет примерно ${when(dryAt(s), app.now)}` : `Записано ${when(s.at, app.now)}`}</small>` : html`<small>Пока не отмечали.</small>`}</${Section}>`
}
import {photoKeys} from '../photos.js'
function Extras({id}){
 usePhotos()
 const app=useApp(),keys=photoKeys(id).filter(x=>x!==id)
 if(!keys.length)return null
 return html`<details class="more"><summary>Ещё фото · ${keys.length}</summary><div class="twin-gallery">${keys.map(k=>html`<div key=${k}><a href=${photoOf(k)} target="_blank" rel="noopener"><img src=${photoOf(k)} alt="Дополнительное фото"/></a><button class="btn ghost" onClick=${()=>{if(confirm('Убрать это фото?'))dropPhoto(k).catch(()=>app.say('Не удалось удалить фото.','bad'))}}>Убрать</button></div>`)}</div></details>`
}
function Photo({ id, label }) { // pick, drop or paste a picture
  const app = useApp(), file = useRef(), [over, setOver] = useState(false), url = photoOf(id); usePhotos()
  const take = async f => { if (!f) return; const bad = await keepPhoto(id, f); app.say(bad || (app.home.personal?'Фотография сохранена в базе Sortit':'Фото сохранено в этом браузере'), bad ? 'bad' : 'ok') }
  useEffect(() => { const p = e => { if (document.querySelector(".modal") || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); take(f) } }; addEventListener('paste', p); return () => removeEventListener('paste', p) }, [id])
  if (!canKeep()) return ''
  const drop = { onDragOver: e => { e.preventDefault(); setOver(true) }, onDragLeave: () => setOver(false), onDrop: e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) } }
  return html`<div class=${`photo ${over ? 'over' : ''}`} ...${drop}>${url ? html`<img src=${url} alt=${`Фото: ${label}`} /><div class="acts"><button class="mini" aria-label="Заменить фото" title="Заменить фото" onClick=${() => file.current.click()}><${Icon} n="edit" s=${15} /></button><button class="mini" aria-label="Убрать фото" title="Убрать фото" onClick=${() => dropPhoto(id).catch(()=>app.say('Не удалось удалить фото из базы.','bad'))}><${Icon} n="trash" s=${15} /></button></div>` : html`<button class="add" onClick=${() => file.current.click()}><${Icon} n="camera" s=${16} /><span>Добавить фото<small>Или перетащите сюда. ${app.home.personal?'Сохранится в базе Sortit.':'Останется в этом браузере.'}</small></span></button>`}<input type="file" accept="image/*" hidden ref=${file} onChange=${e => { take(e.target.files[0]); e.target.value = '' }} /></div>`
}
export function PlaceCard({ id }) {
  const app = useApp(), { inv, now } = app, p = inv.places.get(id); if (!p) return html`<${Panel} label="Место"><${Back} title="Этого места больше нет" /></${Panel}>`
  const kids = childrenOf(inv, id), here = contents(inv, id), lives = [...inv.items.values()].filter(i => i.home === id && !i.retired && locate(inv, i.id)?.place !== id), room = app.layout.rooms.some(r => r.id === id), up = chain(inv, id)[1]
  const add = () => app.setDialog({ type: 'custom', body: close => html`<${PutHere} place=${id} onClose=${close} />` })
  return html`<${Panel} label=${p.label} foot=${html`<div class="bar"><${Btn} kind="main" class="grow" icon="plus" onClick=${add}>Положить сюда</${Btn}><${Btn} onClick=${() => app.editPlace(null, id)}>Новое место</${Btn}></div>`}>
    <${Back} title=${p.label} sub=${room ? things(contents(inv, id, true).length) : app.path(p.parent)} />
    ${room && app.viewer && app.layout.views?.some(v=>v.room===id) && html`<${Btn} icon="camera" onClick=${()=>app.setDialog({type:'inside',room:id})}>Посмотреть изнутри</${Btn}>`}
    ${!room && html`<div class="bar">${up?.parent && html`<${Btn} class="small" icon="left" onClick=${() => app.select({ place: up.id }, true)}>${up.label}</${Btn}>`}<${Btn} class="small" icon="edit" onClick=${() => app.editPlace(id)}>Изменить</${Btn}></div>`}
    ${app.home.personal&&html`<${PlaceDimensions} place=${p}/>`}
    ${p.type==='box' && html`<${BoxDock} place=${id}/>`}
    ${!!kids.length && html`<${Section} title=${room ? 'Места' : 'Внутри'}>${kids.map(k => html`<button class="row" onClick=${() => app.select({ place: k.id }, true)}><${Icon} n=${k.type === 'bag' ? 'bag' : k.type === 'box' ? 'box' : 'pin'} s=${16} /><span><b>${k.label}</b></span><span class="n">${contents(inv, k.id, true).length || ''}</span></button>`)}</${Section}>`}
    ${(!!here.length || !kids.length) && html`<${Section} title=${kids.length ? 'Полка не названа' : 'Лежит здесь'}>${here.length ? here.map(i => { const l = locate(inv, i.id); return html`<${ItemRow} id=${i.id} sub=${l.attached ? `на вещи: ${inv.items.get(l.via).label}` : when(l.at, now)} />` }) : html`<${Empty}>${p.type==='box'?'В самой коробке карточек пока нет.':'По записям пусто.'}</${Empty}>`}</${Section}>`}
    ${!!lives.length && html`<${Section} title="Живёт здесь, но сейчас не тут">${lives.map(i => html`<${ItemRow} id=${i.id} sub=${app.path(locate(inv, i.id)?.place) || 'место неизвестно'} act=${html`<${Btn} class="small" kind="ghost" onClick=${() => app.report([{ kind: 'seen', item: i.id, place: id, source: 'tap' }])}>Вернулась</${Btn}>`} />`)}</${Section}>`}
  </${Panel}>`
}
import { Modal, Picker } from '../ui.js'
import { canKeep, dropPhoto, keepPhoto, photoOf, usePhotos } from '../photos.js'
import { Stock } from './supplies.js'
import { cleanCount, dryAt, wearable } from '../../care/clothes.js'
import { askLoan, backHome, giveBack, loans } from './loans.js'
function PutHere({ place, onClose }) {
  const app = useApp(), { inv } = app, options = [...inv.items.values()].filter(i => !i.retired && locate(inv, i.id)?.place !== place).map(i => ({ id: i.id, label: i.label, hint: app.path(locate(inv, i.id)?.place) || 'место неизвестно' }))
  return html`<${Modal} title=${`Что лежит здесь: ${inv.places.get(place).label}?`} onClose=${onClose}><${Picker} options=${options} placeholder="Название вещи" onPick=${o => { onClose(); app.report([{ kind: 'seen', item: o.id, place, source: 'tap' }]) }} /><${Btn} icon="plus" style="margin-top:10px;width:100%" onClick=${() => { onClose(); app.editItem(null, { place }) }}>Этой вещи ещё нет в списке</${Btn}></${Modal}>`
}
