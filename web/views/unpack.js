import {html,useApp,useMemo,useState,useEffect,useRef,Btn,Icon} from '../ui.js'
import {BoxDock} from './box-review.js'
import {MoveProgress} from './move-progress.js'
import {remainingIds} from '../move-progress.js'
import {Placement} from './placement.js'
import {PhotoIntake} from './photo-intake.js'
import {Panel} from './cards.js'
import {Glyph} from './dress.js'
import {photoOf,usePhotos} from '../photos.js'
import {atFloor,places,planMove,planBox,reason,tripBags,fixedPlace} from '../unpack.js'
import {locate,chain} from '../../inventory/index.js'
import {fold} from '../valuation.js'
import {newId} from '../store.js'
import {things,count} from '../format.js'
const pictogram={camera:'camera',cable:'wire',charger:'bolt',battery:'bolt',light:'lamp',book:'book',suitcase:'bag',backpack:'bag',box:'box',stand:'camera'}
const objectIcon=i=>!photoOf(i.id)&&i.category!=='Одежда'?html`<${Icon} n=${pictogram[i.look]||'box'} s=${23}/>`:html`<${Glyph} item=${i} s=${34}/>`
const cards=n=>count(n,'карточка','карточки','карточек')
export function Unpack(){
 const app=useApp(),{inv,viewer,layout,trips}=app
 usePhotos()
 const [ids,choose]=useState([]),[dest,go]=useState(''),[q,search]=useState(''),[mode,filter]=useState('all')
 const [permanent,keep]=useState(false),[create,boxMode]=useState(false),[box,name]=useState(''),[err,fail]=useState('')
 const [whole,moveWhole]=useState(false)
 const [version,start]=useState(null),root=useRef(),lock=useRef(false)
 const bags=useMemo(()=>tripBags(trips),[trips])
 const targets=useMemo(()=>places(inv,bags),[inv,bags])
 const data=useMemo(()=>{
   const parts=new Map()
   for(const [id,h] of inv.hosts){
     if(inv.items.get(id)?.retired)continue
     let owner=h.to
     while(inv.hosts.has(owner))owner=inv.hosts.get(owner).to
     const names=parts.get(owner)||[]
     names.push(inv.items.get(id)?.label)
     parts.set(owner,names)
   }
   return [...inv.items.values()].reverse().filter(i=>!i.retired).map(i=>{
     const l=locate(inv,i.id),path=app.path(l?.place),why=reason(inv,i,bags)
     const containers=chain(inv,l?.place).filter(p=>p.type==='box').map(p=>p.id)
     return {...i,why,path,containers,parts:parts.get(i.id),floor:atFloor(inv,l?.place),
      hay:fold([i.label,i.category,i.model,i.wardrobe?.brand,path,...(i.aliases||[])].join(' '))}
   })
 },[inv,bags])
 const remaining=useMemo(()=>remainingIds(inv,bags),[inv,bags])
 const query=fold(q)
 const source=targets.find(p=>p.id===mode&&p.type==='box')
 useEffect(()=>{
   if(!['all','unknown','floor','loose','remaining','picked'].includes(mode)&&!source){filter('all');moveWhole(false)}
   if(dest&&!targets.some(t=>t.id===dest))go('')
 },[mode,source,dest,targets])
 const entire=whole&&!!source
 const selected=new Set(ids),picked=data.filter(i=>entire?i.containers.includes(mode):selected.has(i.id))
 const shown=data.filter(i=>(mode==='all'||(mode==='floor'&&i.floor)||(mode==='unknown'&&!i.path)||(mode==='loose'&&!i.home)||(mode==='remaining'&&remaining.has(i.id))||(mode==='picked'&&selected.has(i.id))||i.containers.includes(mode))&&i.hay.includes(query))
 const visible=shown.filter(i=>!i.why),hidden=ids.length-shown.filter(i=>selected.has(i.id)).length
 const target=targets.find(p=>p.id===dest),fixed=fixedPlace(inv,dest)&&!create
 const stale=(ids.length||entire)&&version!==inv
 const update=next=>{if(!ids.length||!next.length)start(inv);choose(next);fail('');if(!next.length&&mode==='picked')filter('all')}
 const change=id=>{go(id);keep(false);fail('')}
 const cancelBox=()=>{moveWhole(false);update([]);change('');boxMode(false)}
 const openPhoto=()=>app.setDialog({type:'custom',body:onClose=>html`<${PhotoIntake} onClose=${onClose}/>`})
 const openList=()=>app.setDialog({type:'list'})
 const room=app.roomOf(dest)
 useEffect(()=>{
   app.onPick(hit=>{
     const id=hit?.place||hit?.room
     if(targets.some(p=>p.id===id))change(id)
     return true
   })
   const tags=layout.rooms.filter(r=>targets.some(p=>p.id===r.id)).map(r=>({
     key:'unpack-'+r.id,at:v=>v.at.room(r.id),
     body:html`<button class=${'value-pin up-pin'+(room===r.id?' active':'')} title="Выбрать комнату" aria-pressed=${room===r.id} onClick=${()=>change(r.id)}>${r.label}</button>`
   }))
   app.setTags(tags)
   viewer?.setLights(id=>!room?0.92:id===room?1.18:0.48)
   return ()=>{app.onPick(null);app.setTags([]);viewer?.setLights(()=>1)}
 },[viewer,targets,room])
 const plan=()=>{
   if(stale)return {error:'Список изменился. Сними выбор и проверь вещи заново.'}
   if((!ids.length&&!entire)||!dest)return {}
   try{return entire?planBox(inv,mode,dest,bags):planMove(inv,{ids,dest,bags,permanent:fixed&&permanent,box,create,newId:'@preview'})}
   catch(e){return {error:e.message}}
 }
 const preview=plan(),total=picked.reduce((n,i)=>n+(i.count??1),0)
 function save(){
   if(!preview.events||lock.current)return
   lock.current=true
   try{
     const action=entire?planBox(inv,mode,dest,bags):planMove(inv,{ids,dest,bags,permanent:fixed&&permanent,box,create,newId:newId('p')})
     const title=create?box.trim():target.name
     if(!app.send(action.events,(entire?'Коробка перенесена':action.moved?'Перемещено · '+cards(action.moved):'Место сохранено')+' → '+title,{guardUndo:true}))
       return fail('Сохранение не подтверждено. Проверь данные в других окнах и обнови страницу.')
     cancelBox();name('');search('')
     root.current?.closest('.scroll')?.scrollTo(0,0)
   }catch(e){fail(e.message)}finally{lock.current=false}
 }
 const entry=i=>html`<label key=${i.id} class=${'up-row'+(selected.has(i.id)?' chosen':'')+(i.why?' locked':'')}>
  <input type="checkbox" checked=${selected.has(i.id)} disabled=${entire||!!i.why&&!selected.has(i.id)} onChange=${e=>update(e.target.checked?[...ids,i.id]:ids.filter(id=>id!==i.id))}/>
  <span class="up-pic">${objectIcon(i)}</span>
  <span><b>${i.label}${i.count>1?' × '+i.count:''}</b><small>${i.why||i.path||'Без места'}</small>
  ${i.parts&&html`<small>Вместе с вещью · ${i.parts.join(', ')}</small>`}</span>
 </label>`
 const filterNames=[['all','Все вещи'],['unknown','Без места'],['floor','На полу'],['loose','Без постоянного места'],['remaining','Осталось разобрать'],...(ids.length?[['picked','Выбранные']]:[]),...targets.filter(p=>p.type==='box').map(p=>[p.id,p.name])]
 const allChecked=visible.length>0&&visible.every(i=>selected.has(i.id))
 const selectAll=()=>{const toToggle=new Set(visible.map(i=>i.id));update(allChecked?ids.filter(id=>!toToggle.has(id)):[...new Set([...ids,...toToggle])])}
 return html`<${Panel} side="l" label="Разобрать вещи" wide>
  <div class="up-main" ref=${root}>
   <div class="personal-heading"><button class="link" onClick=${()=>app.go('things')}>← Мои вещи</button>${!!data.length&&html`<button class="link" onClick=${openList}>＋ Добавить списком</button>`}</div>
   <div class="personal-heading"><h2>Разобрать вещи</h2>${!!data.length&&html`<button class="from-photo" onClick=${openPhoto}><${Icon} n="camera" s=${16}/>С фото</button>`}</div>
   ${!!data.length&&!entire&&html`<${MoveProgress} mode=${mode} onFilter=${m=>{filter(m);search('')}}/>`}
   ${!entire&&!ids.length&&!source&&html`<${BoxDock} showCreate/>`}
   ${data.length?html`<div class="up-tools">
     <input type="search" aria-label="Найти вещи" disabled=${entire} placeholder="Вещь или место" value=${q} onInput=${e=>search(e.target.value)}/>
     <select disabled=${entire} aria-label="Откуда" value=${mode} onChange=${e=>filter(e.target.value)}>${filterNames.map(([k,v])=>html`<option key=${k} value=${k}>${v}</option>`)}</select>
    </div>
    ${source&&html`<div class="up-box"><b>${source.name}</b>${!ids.length&&html`<button class="link" onClick=${()=>{cancelBox();search('');moveWhole(!entire)}}>${entire?'Выбрать отдельно':'Перенести коробку целиком'}</button>`}</div>`}
    ${source&&!entire&&!ids.length&&html`<${BoxDock} place=${source.id}/>`}
    <div class="personal-heading"><small>${cards(shown.length)}</small>
    ${!entire&&!!visible.length&&html`<button class="link" onClick=${selectAll}>${allChecked?'Снять видимые':'Выбрать видимые'} · ${visible.length}</button>`}</div>
    <div class="up-list">${shown.map(entry)}</div>
    ${!shown.length&&html`<p class="muted">${q?'Совпадений нет.':'Здесь пока нет вещей.'} <button class="link" onClick=${()=>{filter('all');search('')}}>Показать все</button></p>`}`:
   html`<section class="up-empty"><${Icon} n="box" s=${44}/><h3>Начни с одной коробки</h3>
     <p>Запиши содержимое по одной вещи на строку. Можно сначала оставить всё без места.</p>
     <${Btn} kind="main" icon="camera" onClick=${openPhoto}>Разобрать фото</${Btn}>
     <button class="link" onClick=${openList}>Добавить списком</button></section>`}
  </div>
 </${Panel}>
 <${Panel} label="Новое место" foot=${html`<div class="up-submit">
   ${(err||preview.error)&&html`<small role="alert">${err||preview.error}</small>`}
   <${Btn} kind="main" disabled=${!preview.events} onClick=${save}>${preview.events?(entire?'Перенести коробку':preview.moved?'Переместить '+count(preview.moved,'карточку','карточки','карточек'):'Сохранить место'):!ids.length&&!entire?'Выбери вещи':!dest?'Выбери место':'Переместить'}</${Btn}>
 </div>`}>
 <div class="up-review">
  <div class="personal-heading"><h2>Куда положить</h2>${!!ids.length&&html`<button class="link" onClick=${()=>update([])}>Сбросить</button>`}</div>
  <div class="up-summary" aria-live="polite">
    <strong>${entire?'Коробка целиком':ids.length?cards(ids.length):'Выбери вещи слева'}</strong>
    <small>${entire?things(total)+' · включая всё внутри':ids.length?things(total)+' · карточки целиком':'Можно сразу несколько'}</small>
    ${picked.slice(0,4).map(i=>html`<div class="up-choice" key=${i.id}><span>${i.label}${i.count>1?' × '+i.count:''}</span><button hidden=${entire} aria-label=${'Снять выбор · '+i.label} onClick=${()=>update(ids.filter(id=>id!==i.id))}><${Icon} n="x" s=${14}/></button></div>`)}
    ${(hidden>0||ids.length>4)&&html`<button class="link" onClick=${()=>{search('');filter('picked')}}>${hidden?'За фильтром · '+hidden+' · показать все':'Показать выбранные · '+ids.length}</button>`}
  </div>
  ${!!picked.length&&!entire&&!create&&!dest&&!stale&&html`<${Placement} items=${picked} onChoose=${change} bags=${bags}/>`}
  <label class="up-dest">${create?'Где стоит коробка':'Новое место'}
    <select aria-label="Новое место" value=${dest} onChange=${e=>change(e.target.value)}><option value="">Выбрать место</option>
    ${targets.map(p=>html`<option value=${p.id} key=${p.id}>${p.label}</option>`)}</select>
  </label>
  ${target?create&&box?html`<p class="up-path"><${Icon} n="pin" s=${16}/>${target.label} · ${box}</p>`:target.label.length>33?html`<small>${target.label}</small>`:null:html`<small>Можешь нажать на комнату на карте.</small>`}
  ${!entire&&(ids.length>0||create)&&html`<button class="link" aria-expanded=${create} onClick=${()=>{boxMode(!create);keep(false);fail('')}}>${create?'Без новой коробки':'＋ Новая коробка'}</button>`}
  ${create&&html`<label class="up-dest">Подпись на коробке<input maxlength="80" placeholder="Например, Коробка 3 · Техника" value=${box} onInput=${e=>name(e.target.value)}/></label>`}
  ${fixed&&!entire&&html`<label class="up-fixed"><input type="checkbox" checked=${permanent} onChange=${e=>keep(e.target.checked)}/> Запомнить как постоянное место</label>`}
  <small>${entire?'Каждая вещь останется в той же коробке.':fixed&&permanent?'Заменим прежнее место хранения у выбранных вещей.':'Постоянное место останется прежним.'}</small>
 </div>
 </${Panel}>`
}
