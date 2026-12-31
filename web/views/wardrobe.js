import {html,useApp,useMemo,useState,useEffect,Btn,Icon} from '../ui.js'
import {ItemCard,Panel} from './cards.js'
import {saidColor} from '../colors.js'
import {Glyph} from './dress.js'
import {usePhotos} from '../photos.js'
import {locate} from '../../inventory/index.js'
import {fold} from '../valuation.js'
import {notesByItem,profileOf,isClothing} from '../wardrobe.js'
import {things,count} from '../format.js'

const matches=(i,p,notes,query)=>!query||fold([i.label,i.model,p.size,p.brand,...notes.map(n=>n.text)].filter(Boolean).join(' ')).includes(fold(query))
export function Wardrobe(){
  const app=useApp(),{inv,viewer,sel}=app
  const [q,search]=useState(''),[only,filter]=useState(false)
  usePhotos()
  const log=useMemo(()=>notesByItem(app.store.log),[app.store.log])
  const items=[...inv.items.values()].reverse().filter(i=>isClothing(i)&&!i.retired)
  const refs=items.filter(i=>i.wardrobe?.reference)
  const rows=(only?refs:items).filter(i=>matches(i,profileOf(i),log.get(i.id)||[],q))
  const selected=items.find(i=>i.id===sel.item)
  const other=inv.items.get(sel.item)
  useEffect(()=>{
    if(other&&!other.retired&&!isClothing(other))app.go('things')
  },[other?.id,other?.category,other?.retired])
  const open=i=>app.select({item:i.id},true)
  const add=()=>app.editItem(null,{category:'Одежда',fitOpen:true})
  useEffect(()=>{
    if(!viewer)return
    const room=selected&&app.roomOf(locate(inv,selected.id)?.place)
    viewer.setLights(id=>!room?0.9:id===room?1.15:0.2)
  },[viewer,inv,selected?.id])
  useEffect(()=>{
    app.onPick(hit=>{
      if(hit?.item&&items.some(i=>i.id===hit.item))open(inv.items.get(hit.item))
      return true
    })
    return ()=>app.onPick(null)
  },[viewer,inv])
  useEffect(()=>{
    if(selected&&!rows.includes(selected)){
      if(!matches(selected,profileOf(selected),log.get(selected.id)||[],q))search('')
      if(only&&!selected.wardrobe?.reference)filter(false)
    }
  },[selected?.id])
  const row=i=>{
    const p=profileOf(i),notes=log.get(i.id)||[],place=app.path(locate(inv,i.id)?.place)
    const title=[p.brand,i.model,p.size].filter(Boolean).join(' · ')
    return html`<button key=${i.id} class="wd-row" aria-pressed=${sel.item===i.id} onClick=${()=>open(i)}>
      <span class="wd-picture"><${Glyph} item=${i.color?i:{...i,color:saidColor(i.label)}} s=${40}/></span>
      <span class="wd-entry"><b>${i.label}${(i.count??1)>1?' × '+i.count:''}</b>
       ${title&&html`<span>${title}</span>`}
       ${(notes[0]||place)&&html`<small>${notes[0]?.text||place}</small>`}</span>
      ${p.reference?html`<span class="wd-badge" aria-label="Эталон посадки">★</span>`:html`<${Icon} n="right" s=${15}/>`}
    </button>`
  }
  return html`<${Panel} side="l" label="Гардероб" wide>
   <div class="wd-list">
    <button class="link" onClick=${()=>app.go('things')}>← Мои вещи</button>
    <div class="personal-heading"><h2>Гардероб</h2>${items.length>0&&html`<small>${things(items.reduce((n,i)=>n+(i.count??1),0))}</small>`}</div>
    ${items.length?html`<div class="wd-tools">
      <div class="wd-switch"><button aria-pressed=${!only} onClick=${()=>filter(false)}>Все</button><button aria-pressed=${only} onClick=${()=>filter(true)}>★ Эталоны · ${refs.length}</button></div>
      <input type="search" placeholder="Название, бренд, размер или заметка" aria-label="Поиск по гардеробу" value=${q} onInput=${e=>search(e.target.value)} />
    </div>
    <div class="wd-rows">${rows.map(row)}</div>
    ${!rows.length&&html`<p class="muted">${only&&!refs.length?'Открой удобную вещь и нажми «В эталоны».':'Совпадений нет.'}</p>
    <button class="link" onClick=${()=>{search('');filter(false)}}>Показать всю одежду</button>`}`:
    html`<div class="wd-empty">
     <span class="wd-hanger"><svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M32 14a8 8 0 1 1 12 7q-4 2-4 7M40 28 7 47Q0 54 10 54H70Q80 54 73 47Z"/><path d="M24 38h32" opacity=".5"/></svg></span>
     <h3>Начни с удобной вещи</h3>
     <p>Достаточно названия. Размер с бирки, замеры и впечатления можно добавить позже.</p>
     <${Btn} kind="main" icon="plus" onClick=${add}>Добавить одежду</${Btn}>
    </div>
    <small>Здесь появятся вещи из категории «Одежда». Если вещь уже учтена, укажи эту категорию в её карточке.</small>`}
   </div>
  </${Panel}>
  ${selected&&html`<${ItemCard} key=${selected.id} id=${selected.id}/>`}`
}
