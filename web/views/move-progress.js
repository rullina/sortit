import {html,Icon,useApp,useMemo,useState} from '../ui.js'
import {count} from '../format.js'
import {moveProgress} from '../move-progress.js'
import {tripBags} from '../unpack.js'

export function MoveProgress({onFilter,mode}){
  const {inv,trips}=useApp()
  const [open,expand]=useState(false)
  const {total,placed,remaining,rooms}=useMemo(()=>moveProgress(inv,tripBags(trips)),[inv,trips])
  const active=mode==='remaining',left=remaining.size
  if(!total&&!active)return null

  const filter=left||active?html`
    <button type="button" class="mp-filter" aria-pressed=${active}
      title=${active?'Показать все вещи':'Показать только оставшиеся вещи'}
      onClick=${()=>onFilter(active?'all':'remaining')}>
      ${left?'Осталось '+left:'Все вещи'}<${Icon} n=${active?'x':'right'} s=${15}/>
    </button>`:html`<span class="mp-done"><${Icon} n="check" s=${16}/>Готово</span>`
  if(!total)return html`<div class="move-progress"><div class="mp-line">Нет карточек для разбора${filter}</div></div>`

  const outOf='из '+count(total,'карточки','карточек','карточек')
  return html`<section class="move-progress" aria-label="Разбор вещей">
    <div class="mp-line" aria-live="polite" aria-atomic="true">
      <b>На местах</b><span><strong>${placed}</strong> ${outOf}</span>
    </div>
    <progress max=${total} value=${placed} aria-label="На постоянных местах"
      aria-valuetext=${placed+' '+outOf}></progress>
    <div class="mp-line">
      <button type="button" class="mp-toggle" aria-expanded=${open} onClick=${()=>expand(!open)}>
        <${Icon} n="down" s=${16}/>По комнатам
      </button>
      ${filter}
    </div>
    ${open&&html`<div class="mp-rooms">
      <ul aria-label="На местах по комнатам">${rooms.map(r=>html`
        <li key=${r.id}>
          <span>${r.label}</span>
          <progress max=${r.total} value=${r.placed} aria-hidden="true"></progress>
          <span>${r.placed} из ${r.total}</span>
        </li>`)}</ul>
      <small>По последней отметке. Пол, коробки и сумки — временные места.</small>
    </div>`}
  </section>`
}
