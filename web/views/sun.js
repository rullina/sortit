import { html, useState, useEffect, useMemo, useApp } from '../ui.js'

const time = m => String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0')
const intervals = spans => spans.map(([a,b]) => time(a)+'–'+time(b)).join(', ') || 'нет'
export function SunStudy() {
  const {viewer,layout,fly} = useApp()
  const [open,toggle] = useState(false), [mod,load] = useState(null), [clock,setClock] = useState(720)
  const [date,setDate] = useState('2025-06-21'), [face,setFace] = useState(136), [neighbor,setNeighbor] = useState(true), [balcony,setBalcony] = useState(true)
  const valid = /^\d{4}-\d\d-\d\d$/.test(date) && +date.slice(0,4) >= 2000 && +date.slice(0,4) <= 2099
  useEffect(()=>{ if (open && !mod) import('/sun.mjs').then(load,()=>load({failed:true})) },[open])
  const settings = {date,face,neighbor,balcony}
  const hours = useMemo(()=>open && mod?.spans && valid && mod.spans(settings),[open,mod,date,face,neighbor,balcony])
  const result = hours && mod.compute({...settings,clock})
  useEffect(()=>{
    if (!viewer?.showPatches) return
    viewer.showPatches(result?.rooms || [])
    return ()=>viewer.showPatches([])
  },[viewer,open,mod,date,clock,face,neighbor,balcony])
  return html`<details class="more solar" onToggle=${e=>toggle(e.currentTarget.open)}>
    <summary>☀  Солнце · ясный день</summary>
    <div class="form">
      <div class="two"><label>Дата<input type="date" value=${date} min="2000-01-01" max="2099-12-31" onInput=${e=>setDate(e.target.value)} /></label>
        <label>Окна<select value=${face} onChange=${e=>setFace(+e.target.value)}><option value="136">ЮВ · 136°</option><option value="90">В · 90°</option></select></label></div>
      <label>${layout.city || "Местное время"} · ${time(clock)}<input type="range" min="0" max="1435" step="5" value=${clock} onInput=${e=>setClock(+e.target.value)} /></label>
      <div class="bar"><label class="tick"><input type="checkbox" checked=${neighbor} onChange=${e=>setNeighbor(e.target.checked)} />Соседние дома</label>
        <label class="tick"><input type="checkbox" checked=${balcony} onChange=${e=>setBalcony(e.target.checked)} />Лоджия</label></div>
      ${result ? html`<small>Высота солнца ${Math.round(result.sun.alt)}° · азимут ${Math.round(result.sun.az)}°. ${viewer?.showPatches?'Золотым отмечен прямой свет на полу.':'Площади рассчитаны без подсветки плана.'}</small>
        ${result.rooms.map((r,i)=>html`<div><div class="personal-heading"><b>${layout.rooms.find(x=>x.id===r.id)?.label}</b><b>${r.area.toFixed(2).replace('.',',')} м²</b></div>
          <small>Стекло · ${intervals(hours[i][0])}<br/>Пол · ${intervals(hours[i][1])}</small></div>`)}` :
        html`<small>${!valid?'Выберите дату с 2000 по 2099 год.':mod?.failed?'Расчёт недоступен.':'Считаю…'}</small>`}
      ${layout.outside && valid && html`<button class="btn soft" onClick=${()=>fly({date,hour:clock/60,facing:face,cloud:0})}>На улицу в это время</button>`}
      <small>Для расчёта приняты пустые комнаты без штор. Направление окон, высота пола 18,5 м и высоты зданий требуют проверки. Шаг 5 мин, порог 0,02 м².</small>
      <small>Карта · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL</a></small>
    </div>
  </details>`
}
