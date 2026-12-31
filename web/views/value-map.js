import {html,useApp,useEffect,useLayoutEffect,useMemo,useRef,useState} from '../ui.js'
import {roomValues} from '../room-values.js'
import {rub} from '../valuation.js'
import {things} from '../format.js'

const amount=g=>g.priced?rub(g.total):g.rows.length?'Без суммы':'Нет вещей'
const ratio=(a,b)=>b?Math.max(0,Math.min(100,100*a/b)):0
const share=(a,b)=>a&&a/b<.01?'<1%':Math.round(ratio(a,b))+'%'
const marker=g=>g.priced?rub(g.total):g.rows.length?'Цена неизвестна':'+'
export function ValueMap({metric,setMetric,close}){
  const app=useApp(),{inv,layout,viewer,sel}=app
  const [room,pick]=useState(''),[missing,filter]=useState(false)
  const root=useRef(null)
  const {groups,summary}=useMemo(()=>roomValues(inv,layout.rooms,metric),[inv,layout,metric])
  const active=groups.find(g=>g.id===room)
  const shown=active||summary
  const open=g=>{
    pick(g?.id||'');filter(false);app.select({})
    viewer?.focus(g?.mapped?{room:g.id}:{all:true})
    root.current?.closest('.scroll')?.scrollTo(0,0)
  }
  useLayoutEffect(()=>{
    const el=root.current.closest('.panel')
    const fit=()=>{
      const b=el.getBoundingClientRect()
      viewer?.setInset(innerWidth<=740?[92,14,Math.ceil(innerHeight-b.top)+14,14]:[80,sel.item?370:30,78,Math.ceil(b.right)+15])
    }
    const resize=new ResizeObserver(fit)
    resize.observe(el);fit()
    window.addEventListener('resize',fit)
    return ()=>{resize.disconnect();window.removeEventListener('resize',fit);viewer?.setInset([70,360,58,612])}
  },[viewer,!!sel.item])
  useEffect(()=>{
    app.onPick(h=>{
      if(!h)return false
      if(h.item){app.select({item:h.item},true);return true}
      const g=groups.find(a=>a.id===(h.place?app.roomOf(h.place):h.room))
      if(g)open(g)
      return !!g
    })
    const tags=groups.filter(g=>g.mapped&&(!active?.mapped||g===active)&&!sel.item).map(g=>{
      const label=g.label+' · '+amount(g)+(g.missing?' · Без суммы '+g.missing:'')
      return {key:'cost-'+g.id,at:v=>v.at.room(g.id),body:html`<button class=${'value-pin'+(!g.rows.length?' empty':'')+(g===active?' active':'')} aria-label=${label} title=${label} onClick=${()=>open(g)}>
        <span>${g.label}</span><b>${marker(g)}${g.priced>0&&g.missing>0?' *':''}</b></button>`}
    })
    app.setTags(tags)
    return ()=>{app.setTags([]);app.onPick(null)}
  },[groups,viewer,active,sel.item])
  useEffect(()=>{
    const back=e=>{if(e.key==='Escape'&&!document.querySelector('.modal')&&!sel.item)open(null)}
    addEventListener('keydown',back)
    return ()=>removeEventListener('keydown',back)
  },[sel.item,viewer])
  const ranking=shown.rows.filter(i=>!missing||i[metric]==null)
  const moneyView=metric==='purchaseKop'
  return html`<div class="value-map" ref=${root}>
    <div class="personal-heading"><button class="link" onClick=${()=>active?open(null):close()}>← ${active?'Все комнаты':'Мои вещи'}</button>
      <span class="vm-kicker">Карта стоимости</span></div>
    <div class="vm-switch">${[['purchaseKop','Покупки'],['valueKop','Оценка сейчас']].map(([key,label])=>html`<button aria-pressed=${metric===key} onClick=${()=>{setMetric(key);filter(false)}}>${label}</button>`)}</div>
    <div class="vm-total">
      <h2>${active?.label||'Все вещи'}</h2>
      ${shown.rows.length?html`<strong>${shown.priced?rub(shown.total):'Нет сумм'}</strong>
        <small>${things(shown.units)} · ${moneyView?'Карточек с ценой':'Карточек с оценкой'} · ${shown.priced} из ${shown.rows.length}</small>
        ${active&&summary.total>0&&shown.priced>0&&html`<small>${share(shown.total,summary.total)} от всей указанной суммы</small>`}`:
        html`<p>${active?'В этой комнате пока нет вещей.':'Выбери комнату на плане или в списке и добавь первую вещь.'}</p>`}
      ${active?.mapped&&html`<button class="vm-add" onClick=${()=>app.editItem(null,{place:active.id})}>＋ Добавить сюда</button>`}
    </div>
    ${!active&&html`<div><div class="vm-label"><b>По комнатам</b><small>По последнему месту</small></div>
      ${groups.filter(g=>g.rows.length).map(g=>html`<button key=${g.id} class="vm-row" onClick=${()=>open(g)}>
        <span>${g.label}<small>${things(g.units)}${g.missing?' · Без суммы '+g.missing:''}</small></span>
        <b>${amount(g)}</b>
        <i><i style=${'width:'+ratio(g.total,groups[0].total)+'%'}></i></i>
      </button>`)}
      ${groups.some(g=>!g.rows.length)&&html`<div class="vm-empty">${groups.filter(g=>!g.rows.length).map(g=>html`<button onClick=${()=>open(g)}>＋ ${g.label}</button>`)}</div>`}
      ${groups.some(g=>g.mapped&&g.missing&&g.priced)&&html`<small>* На плане показана часть суммы. Есть вещи без цены.</small>`}
    </div>`}
    ${shown.rows.length>0&&html`<div>
      <div class="vm-label"><b>${missing?'Заполнить суммы':'Сначала дорогие'}</b>
      ${(shown.missing>0||missing)&&html`<button class="link" aria-pressed=${missing} onClick=${()=>filter(!missing)}>${missing?'Показать все':'Без суммы · '+shown.missing}</button>`}</div>
      ${!ranking.length&&html`<small>Все суммы заполнены</small>`}
      ${ranking.map(i=>html`<button class="vm-item" key=${i.id} aria-pressed=${sel.item===i.id} onClick=${()=>missing?app.editItem(i.id,{priceFocus:metric}):app.select({item:i.id},true)}>
        <span>${i.label}${i.count>1?' × '+i.count:''}<small>${i.uncertain?'Место под вопросом':app.path(i.spot)||'Без места'}</small></span>
        <b>${missing?'Указать':rub(i[metric])}</b></button>`)}
    </div>`}
    ${summary.rows.length>0&&html`<small>Цена набора учитывается один раз. ${moneyView?'Учтены записанные цены покупки.':'Учтены только твои оценки, без подстановки цен покупки.'}</small>`}
  </div>`
}
