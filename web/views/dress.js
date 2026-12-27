// What to put on: outfits made of the person's own clothes, what of them is clean, and what to do with it in the evening.
import { html, useApp, useEffect, useState, Btn, Icon, Modal, Section } from '../ui.js'
import { Panel } from './cards.js'
import { newId } from '../store.js'
import { hexOf } from '../colors.js'
import { photoOf, usePhotos } from '../photos.js'
import { history, locate } from '../../inventory/index.js'
import { currentLeg, due, stage, trouble } from '../../trips/index.js'
import { cleanCount } from '../../care/clothes.js'
import { afterwards, choice, dressable, fromHead, ME, onMe } from '../../care/outfits.js'
import { count, lower, things, when } from '../format.js'

const SHAPE = {
  hat: 'M14 40c0-14 8-24 18-24s18 10 18 24zM11 40h42v8H11zM32 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', shirt: 'M22 10c2 5 18 5 20 0l14 7-5 14-7-2v26H20V29l-7 2-5-14z', jacket: 'M22 8c2 4 18 4 20 0l12 6 4 34-9 1-4-22v31H33V20h-2v38H19V27l-4 22-9-1 4-34z',
  pants: 'M19 8h26l5 48H37l-5-32-5 32H14z', socks: 'M14 8h14v26l-3 12c-1 5-6 9-12 8-5-1-6-6-3-9l5-6zM38 8h14v26l-3 12c-1 5-6 9-12 8-3-1-4-3-3-6l4-9z', shoes: 'M8 24h12c4 8 12 10 20 12 9 2 14 4 14 10v4H8zM8 52h46v4H8z', clothes: 'M10 18h44v12H10zM12 32h40v12H12zM10 46h44v10H10z'
}
export const Glyph = ({ item, s = 56 }) => photoOf(item.id) ? html`<img src=${photoOf(item.id)} alt="" style=${`width:${s}px;height:${s}px`} />` : html`<svg width=${s} height=${s} viewBox="0 0 64 64" aria-hidden="true"><path d=${SHAPE[item.look] || SHAPE.clothes} fill=${hexOf(item)} stroke="rgba(255,255,255,.75)" stroke-width="1" stroke-linejoin="round" fill-rule="evenodd" /></svg>`
const SAY = { on: 'на вас', ok: 'чистая', worn: 'ждёт стирки', wash: 'в стирке', away: 'не дома', lost: 'не нашли' }
const status = (o, name) => { const bad = o.rows.filter(r => !['ok', 'on'].includes(r.state)); return !o.rows.length ? 'вещей больше нет' : o.rows.every(r => r.state === 'on') ? 'сейчас на вас' : !bad.length ? 'всё чистое и дома' : `${name(bad[0].id)}: ${SAY[bad[0].state]}${bad.length > 1 ? ` и ещё ${bad.length - 1}` : ''}` }

export function Dress({ onDone }) {
  const app = useApp(), { inv, clothes, outfits, viewer, trip, now } = app, others = [...app.trips.values()], away = id => trouble(inv, { id: null }, id, others)?.what === 'away', name = id => inv.items.get(id)?.label || id; usePhotos()
  const list = choice([...outfits.values()], inv, clothes, away), [pick, setPick] = useState(null), [swap, setSwap] = useState({}), o = list.find(x => x.id === pick) || list[0] || null, wear = o ? o.rows.map(r => swap[r.id] || r.id) : [], worn = onMe(inv).sort(fromHead), mine = worn.filter(dressable), packing = trip && stage(trip) === 'pack' ? trip : null
  const where = id => locate(inv, id)?.place, rooms = [...new Set(wear.map(id => app.roomOf(where(id))).filter(Boolean))], key = wear.map(id => id + where(id)).join()
  const choose = id => { setPick(id); setSwap({}) }, edit = x => app.setDialog({ type: 'custom', body: close => html`<${Editor} outfit=${x} onSaved=${choose} onClose=${close} />` })
  useEffect(() => { if (!viewer) return; viewer.setLights(id => rooms.includes(id) ? 1.15 : rooms.length ? 0.16 : 0.7); if (rooms.length === 1) viewer.focus({ room: rooms[0] }); else viewer.focus({ all: true }) }, [viewer, rooms.join()])
  useEffect(() => { app.setTags(wear.filter(id => where(id) && where(id) !== ME).map(id => ({ key: 'd-' + id, at: v => v.at.item(id), body: html`<button onClick=${() => viewer.focus({ item: id })}>${name(id)}</button>` }))) }, [viewer, key])
  useEffect(() => () => { app.setTags([]); viewer && viewer.focus({ all: true }) }, [viewer])
  // of six pairs one is put on: the rest stays on the shelf, and there is one clean pair less
  const soiled = id => ({ kind: 'cloth.set', item: id, state: 'worn', n: inv.items.get(id).count - cleanCount(clothes, inv.items.get(id)) + 1 }), all = wear.length > 0 && wear.every(id => where(id) === ME || inv.items.get(id).count > 1 && o.rows.some(r => where(swap[r.id] || r.id) === ME))
  const put = () => { const leg = packing && currentLeg(packing), mustGo = packing ? due(packing, leg) : [], many = id => inv.items.get(id).count > 1, gone = o.rows.filter(r => !swap[r.id] && !['ok', 'on'].includes(r.state)).length, going = wear.filter(id => where(id) !== ME && !o.rows.some(r => r.id === id && !['ok', 'on'].includes(r.state)))
    app.send([...(inv.places.has(ME) ? [] : [{ kind: 'place.add', place: ME, parent: null, label: 'На себе', type: 'person' }]), ...going.filter(many).map(soiled), ...going.filter(i => !many(i)).map(item => mustGo.includes(item) ? { kind: 'packed', item, place: ME, leg, trip: packing.id, source: 'tap' } : { kind: 'seen', item, place: ME, source: 'tap' }), ...going.filter(i => !many(i) && mustGo.includes(i) && !packing.wear.has(i)).map(item => ({ kind: 'trip.wear', trip: packing.id, item, on: true })), { kind: 'outfit.worn', outfit: o.id, items: wear }], `${o.label}: на вас${gone ? `, кроме ${count(gone, 'вещи', 'вещей', 'вещей')}` : ''}`) }
  const take = () => { const add = wear.filter(id => !packing.need.includes(id)); if (!add.length) return app.say('Всё это уже в списке поездки'); app.send(add.map(item => ({ kind: 'trip.need', trip: packing.id, item })), `${packing.title}: добавлено ${things(add.length)}`) }
  return html`<${Panel} side="l" label="Что надеть" foot=${html`<div class="bar"><${Btn} class="grow" icon="plus" onClick=${() => edit(null)}>Собрать образ</${Btn}><${Btn} onClick=${onDone}>Закрыть</${Btn}></div>`}>
      <header><h2>Что надеть</h2><small>${list.length ? 'Сначала то, что готово и дольше ждёт.' : 'Соберите образы из своей одежды. Сайт скажет, какой из них чистый и где он лежит.'}</small></header>
      ${!!mine.length && html`<${Off} list=${mine} />`}
      ${!!list.length && html`<div class="looks">${list.map(x => html`<button key=${x.id} class=${`look ${x.ready ? '' : 'wait'}`} aria-pressed=${x.id === o.id} onClick=${() => choose(x.id)}><span class="strip">${x.rows.slice(0, 5).map(r => html`<${Glyph} key=${r.id} item=${inv.items.get(r.id)} s=${34} />`)}</span><b>${x.label}</b><small>${status(x, name)}${x.at ? ` · надевали ${when(x.at, now)}` : ''}</small></button>`)}</div>`}
    </${Panel}>
    ${o && html`<${Panel} label=${o.label} foot=${html`<${Btn} kind=${all ? 'soft' : 'main'} class="big" icon="check" disabled=${!wear.length || all} onClick=${put}>${all ? 'Уже на вас' : 'Надеваю'}</${Btn}>${packing && html`<${Btn} icon="bag" onClick=${take}>Взять в поездку: ${packing.title}</${Btn}>`}`}>
      <header style="display:flex;gap:8px"><span class="grow"><h2>${o.label}</h2><small>${o.n ? `надевали ${count(o.n, 'раз', 'раза', 'раз')}, последний ${when(o.at, now)}` : 'ещё не надевали'}</small></span><button class="mini" aria-label="Изменить образ" onClick=${() => edit(o)}><${Icon} n="edit" s=${16} /></button></header>
      <div class="flatlay">${o.rows.map(r => { const id = swap[r.id] || r.id, i = inv.items.get(id), bad = id === r.id && !['ok', 'on'].includes(r.state); return html`<figure key=${r.id} class=${bad ? 'bad' : ''}><button onClick=${() => viewer?.focus({ item: id })} aria-label=${`Показать: ${i.label}`}><${Glyph} item=${i} s=${84} /></button><figcaption><b>${i.label}</b><small>${bad ? SAY[r.state] : where(id) === ME ? 'на вас' : i.count > 1 ? `чистых ${cleanCount(clothes, i)} из ${i.count}` : app.path(where(id), 2) || app.path(where(id)) || 'место неизвестно'}</small>${swap[r.id] ? html`<button class="link" onClick=${() => setSwap({ ...swap, [r.id]: undefined })}>Вернуть: ${lower(name(r.id))}</button>` : bad && r.instead.slice(0, 2).map(x => html`<button class="link" key=${x} onClick=${() => setSwap({ ...swap, [r.id]: x })}>Вместо неё: ${lower(name(x))}</button>`)}</figcaption></figure>` })}</div>
    </${Panel}>`}`
}
function Off({ list }) { // the evening: each thing goes to the wash or back to its place
  const app = useApp(), { inv } = app, [to, setTo] = useState({}), spot = i => i.home || history(inv, i.id).find(s => s.place !== ME && inv.places.has(s.place))?.place || null, dest = i => to[i.id] || (spot(i) ? afterwards(i) : 'wash')
  const off = () => app.send(list.flatMap(i => dest(i) === 'wash' ? [{ kind: 'cloth.set', item: i.id, state: 'worn' }, ...(basket(inv) || spot(i) ? [{ kind: 'seen', item: i.id, place: basket(inv) || spot(i), source: 'tap' }] : [])] : [{ kind: 'seen', item: i.id, place: spot(i), source: 'tap' }]), `Снято: ${things(list.length)}`)
  return html`<${Section} title="Сейчас на вас">${list.map(i => html`<div class="row worn" key=${i.id}><${Glyph} item=${i} s=${30} /><span><b>${i.label}</b></span><span class="seg" role="group" aria-label=${`Куда потом: ${i.label}`}>${[['home', 'На место', !spot(i)], ['wash', 'В стирку']].map(([k, t, no]) => html`<button key=${k} disabled=${no} title=${no ? 'У вещи нет постоянного места' : ''} aria-pressed=${dest(i) === k} onClick=${() => setTo({ ...to, [i.id]: k })}>${t}</button>`)}</span></div>`)}<${Btn} class="big" onClick=${off}>Снял всё это</${Btn}></${Section}>`
}
const basket = inv => [...inv.places.values()].find(p => !p.retired && /корзин.*(бель|стирк)|грязн.*бель/i.test(p.label))?.id // without a basket a worn thing is written down at its own place, marked as worn
function Editor({ outfit, onSaved, onClose }) {
  const app = useApp(), { inv } = app, all = [...inv.items.values()].filter(dressable).sort(fromHead), [label, setLabel] = useState(outfit?.label || ''), [on, setOn] = useState(new Set(outfit?.items || [])), [error, setError] = useState(''); usePhotos()
  const flip = id => { const s = new Set(on); s.has(id) ? s.delete(id) : s.add(id); setOn(s) }
  const save = e => { e.preventDefault(); const items = all.filter(i => on.has(i.id)).map(i => i.id); if (!items.length) return setError('Отметьте хотя бы одну вещь'); if (!label.trim()) return setError('Как назвать этот образ?'); if ([...app.outfits.values()].some(o => o.id !== outfit?.id && o.label.toLowerCase() === label.trim().toLowerCase())) return setError('Образ с таким названием уже есть'); const id = outfit?.id || newId('o'); if (app.send([{ kind: 'outfit.save', outfit: id, label: label.trim(), items }], `Образ «${label.trim()}» сохранён`)) { onSaved(id); onClose() } }
  return html`<${Modal} title=${outfit ? 'Изменить образ' : 'Новый образ'} wide onClose=${onClose}><form class="form" onSubmit=${save}><label>Название<input value=${label} onInput=${e => setLabel(e.target.value)} placeholder="Например, на съёмку или тёплый" /></label>
    ${all.length ? html`<div class="closet">${all.map(i => html`<button type="button" key=${i.id} aria-pressed=${on.has(i.id)} onClick=${() => flip(i.id)}><${Glyph} item=${i} s=${58} /><b>${i.label}</b></button>`)}</div>` : html`<p class="muted">В списке пока нет одежды.</p>`}
    <p class="muted">Нет нужной вещи? <button type="button" class="link" onClick=${() => { onClose(); app.editItem(null, { category: 'Одежда', look: 'shirt', done: () => app.startDress() }) }}>Добавьте её</button> и выберите цвет, чтобы узнавать на картинке.</p>${error && html`<div class="note hot" role="alert">${error}</div>`}
    <div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}>${outfit && html`<span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${() => { onClose(); app.send([{ kind: 'outfit.drop', outfit: outfit.id }], `Образ «${outfit.label}» убран`) }}>Убрать</${Btn}>`}</div></form></${Modal}>`
}
