// The whole list, for looking things over and editing.
import { html, useApp, useEffect, useState, Btn, Icon, Empty } from '../ui.js'
import { PersonalList } from './personal.js'
import { Panel, ItemCard, PlaceCard } from './cards.js'
import { locate, atHome } from '../../inventory/index.js'
import { when, things } from '../format.js'
import { photoOf, usePhotos } from '../photos.js'

export function ThingsView() {
  const app = useApp(), { inv, sel, viewer, clothes } = app, [q, setQ] = useState(''), [cat, setCat] = useState(app.filter), norm = s => s.toLowerCase().replaceAll('ё', 'е'), room = app.roomOf(sel.place || (sel.item && locate(inv, sel.item)?.place))
  usePhotos(); useEffect(() => { viewer && viewer.setLights(id => !room ? 0.8 : id === room ? 1.15 : 0.16) }, [viewer, room])
  if (app.home.personal) return html`<${Panel} side="l" wide label="Мои вещи"><${PersonalList} q=${q} setQ=${setQ} /></${Panel}>
    ${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : (sel.place || sel.room) && html`<${PlaceCard} id=${sel.place||sel.room} />`}`
  const live = [...inv.items.values()].filter(i => !i.retired), cats = [...new Set(live.map(i => i.category || 'Разное'))].sort((a, b) => a.localeCompare(b, 'ru'))
  const FILTERS = { away: ['Не на месте', i => i.home && locate(inv, i.id) && !atHome(inv, i.id)], old: ['Давно не видели', i => { const l = locate(inv, i.id); return !l || !l.at || app.now - new Date(l.at) > 14 * 864e5 }], critical: ['Нельзя забыть', i => i.critical], ...(clothes.size ? { wash: ['Ждёт стирки', i => clothes.get(i.id)?.state === 'worn'] } : {}) }
  const list = live.filter(i => (!cat || (FILTERS[cat] ? FILTERS[cat][1](i) : (i.category || 'Разное') === cat)) && norm([i.label, i.category, i.note, app.path(locate(inv, i.id)?.place), ...(i.aliases || [])].join(' ')).includes(norm(q.trim()))).sort((a, b) => (a.category || 'Я').localeCompare(b.category || 'Я', 'ru') || a.label.localeCompare(b.label, 'ru', { numeric: true }))
  const chip = (id, label) => html`<button aria-pressed=${cat === id} onClick=${() => setCat(cat === id ? null : id)}>${label}</button>`
  return html`<${Panel} side="l" wide label="Все вещи">
    <div class="bar"><input type="search" class="grow" style="width:auto" value=${q} placeholder="Название, место, заметка" aria-label="Отобрать вещи" onInput=${e => setQ(e.target.value)} /><${Btn} kind="main" icon="plus" style="height:42px" onClick=${() => app.editItem(null)}>Добавить</${Btn}><${Btn} style="height:42px" onClick=${() => app.setDialog({ type: 'list' })}>Списком</${Btn}></div>
    <div class="chips">${Object.entries(FILTERS).map(([id, f]) => chip(id, f[0]))}${cats.map(c => chip(c, c))}</div>
    <div class="table"><div class="line head"><span>${things(list.length)}</span><span>Где</span><span>Когда видели</span></div>${list.map(i => { const l = locate(inv, i.id), home = atHome(inv, i.id); return html`<button key=${i.id} class=${`line ${sel.item === i.id ? 'on' : ''}`} onClick=${() => app.select({ item: i.id }, true)}><span class="named">${photoOf(i.id) && html`<img src=${photoOf(i.id)} alt="" />`}<b>${i.label}</b>${i.count > 1 && !/шт/.test(i.label) ? html` <small>${i.count} шт.</small>` : ''}</span><span class=${l && i.home && !home ? 'away' : ''}>${l ? (l.attached ? `на вещи: ${inv.items.get(l.via).label}` : app.path(l.place)) : 'неизвестно'}</span><small>${l ? when(l.at, app.now) : ''}</small></button>` })}</div>
    ${!list.length && html`<${Empty}>${live.length ? 'Под этот отбор ничего не подходит.' : 'Пока нет ни одной вещи.'}</${Empty}>`}</${Panel}>
    ${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : (sel.place || sel.room) && html`<${PlaceCard} id=${sel.place || sel.room} />`}`
}
