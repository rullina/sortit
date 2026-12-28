import { html, useApp, useState, useEffect, useRef, Btn, Icon } from '../ui.js'

export function localClock(now, offset) {
  const date = new Date(now + offset * 3600000).toISOString()
  return {date:date.slice(0,10), time:date.slice(11,16), hour:+date.slice(11,13) + +date.slice(14,16)/60}
}

import { roomInfo } from '../../scene/district.js'

export function useSky(viewer, layout, now, weather, noon) {
  const {date,hour:actualHour}=localClock(now,layout.utcOffset??0)
  const hour=noon?12:actualHour
  const cloud=!noon && weather?.live && Math.abs(now-weather.time*1000)<3600000 ? weather.cloud : 35
  useEffect(()=>{
    if (!viewer || !layout.yard || !layout.daylight) return
    let live=true
    import('/sun.mjs').then(({compute})=>{
      if (!live) return
      const {sun}=compute({date,clock:Math.round(hour*60)})
      viewer.setWeather({alt:sun.alt,cloud:cloud??35,month:+date.slice(5,7)})
    }).catch(()=>{})
    return ()=>{live=false}
  },[viewer,layout,date,hour,cloud])
}
export function RoomControls() {
  const {lamps,setLamps,fly,layout,now,viewer,weather:conditions,setWeather:load,setDialog} = useApp()
  useEffect(()=>{
    if (!layout.weather || !layout.outside) return
    let alive = true
    const refresh = async () => {
      try {
        const data = await (await fetch('/weather')).json()
        if (alive) load(data)
      } catch { if (alive) load({live:0}) }
    }
    refresh()
    const timer = setInterval(refresh, 600000)
    return ()=>{clearInterval(timer);alive=false}
  },[layout.weather,layout.outside])
  const clock = localClock(now, layout.utcOffset)
  const current = conditions?.live && Math.abs(now - conditions.time * 1000) < 3600000
  const report = current ? conditions : {live:0}
  return html`<div class="room-tools">
    ${layout.outside && html`<button type="button" class="flight-button" onClick=${()=>fly({...report,date:clock.date,hour:clock.hour})}>
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 13 25 3 15 25l-3-9zM12 16 25 3"/></svg>
      <span><b>На улицу</b><small>${clock.time} · ${current ? (report.temp>0?'+':'')+report.temp.toLocaleString('ru-RU')+' °C · '+({snow:'снег',rain:'дождь'}[report.precip] || (report.cloud>80?'пасмурно':report.cloud>30?'облачно':'малооблачно')) : !conditions && layout.weather ? 'уточняю погоду' : 'погода условная'}</small></span>
      <${Icon} n="right"/></button>`}
    ${layout.yard && viewer && layout.views?.some(v=>v.room==='balcony') && html`<button class="window-look" onClick=${()=>setDialog({type:'inside',room:'balcony'})}><span>Вид с лоджии</span><${Icon} n="right" /></button>`}
    <button class="lamps" role="switch" aria-checked=${lamps} onClick=${()=>setLamps(!lamps)}><span>Свет в комнатах</span><i></i></button>
    ${current && html`<small class="forecast-label"><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · модель на ${localClock(report.time*1000,layout.utcOffset).time}</small>`}
    ${layout.yard && html`<small class="forecast-label"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></small>`}
  </div>`
}

export function Outside({params,onClose}) {
  const frame = useRef(), panel = useRef()
  const { viewer,layout }=useApp()
  const [poses]=useState(()=>viewer && layout.yard ? '#'+encodeURIComponent(JSON.stringify(viewer.exteriorPoses())) : '')
  useEffect(()=>{
    const target = panel.current
    const close = event=>{
      if (event.source === frame.current?.contentWindow && event.data?.type === 'sortit-return') onClose()
    }
    window.addEventListener('message',close)
    target.showModal()
    frame.current?.focus()
    return ()=>{window.removeEventListener('message',close); target.close()}
  },[])
  return html`<dialog ref=${panel} class="fly-mode" aria-label="На улице" onCancel=${onClose}>
    <iframe sandbox="allow-scripts" allowfullscreen title="Полёт над двором" ref=${frame} src=${'/outside?'+new URLSearchParams(params)+poses} />
    <button class="fly-close" aria-label="Закрыть вид улицы" title="Вернуться в квартиру" onClick=${onClose}><${Icon} n="x" /></button>
  </dialog>`
}

export function Inside({room, initial, onClose}) {
  const {viewer,layout,now,weather,fly,noon,setNoon} = useApp(), ref = useRef(), drag = useRef()
  const [index, choose] = useState(initial?.index ?? layout.views.findIndex(v=>v.room===room))
  const [yaw, turn] = useState(initial?.yaw??0), [pitch, tilt] = useState(initial?.pitch??0)
  useEffect(()=>{setNoon(initial?.noon??false);return ()=>setNoon(false)},[])
  const {date,time,hour} = localClock(now,layout.utcOffset)
  const current = weather?.live && Math.abs(now-weather.time*1000)<3600000
  const report = !noon && current ? weather : {live:0,cloud:35}
  const launch = () => fly({...report,date,hour:noon?12:hour,view:'yard'},{type:'inside',room,initial:{index,yaw,pitch,noon}})
  const preset = layout.views[index]
  const info=roomInfo(layout.rooms.find(r=>r.id===preset.room))
  const metres=n=>n.toFixed(2).replace('.',',')
  const select = i => {choose(i);turn(0);tilt(0)}
  useEffect(()=>{
    const panel = ref.current
    panel.showModal()
    return ()=>{viewer.inspect(null);panel.close()}
  },[viewer])
  useEffect(()=>{viewer.inspect({...preset,yaw,pitch})},[viewer,index,yaw,pitch])
  const down = e=>{
    if (e.target!==ref.current) return
    drag.current = {x:e.clientX,y:e.clientY,yaw,pitch}
    ref.current.setPointerCapture(e.pointerId)
  }
  const move = e=>{
    const d=drag.current
    if(!d) return
    turn(d.yaw+(e.clientX-d.x)*0.004)
    tilt(Math.max(-1.2,Math.min(1.2,d.pitch+(e.clientY-d.y)*0.004)))
  }
  return html`<dialog class="inside" ref=${ref} aria-label="Вид из комнаты" onCancel=${onClose}
    onPointerDown=${down} onPointerMove=${move} onLostPointerCapture=${()=>{drag.current=null}}>
    <div class="inside-nav glass">
      <${Btn} kind="ghost" icon="left" onClick=${onClose}>К плану</${Btn}>
      <select aria-label="Ракурс" value=${index} onChange=${e=>select(+e.target.value)}>
        ${layout.views.map((v,i)=>html`<option value=${i}>${v.name}</option>`)}
      </select>
      <${Btn} kind="ghost" onClick=${()=>select(index)}>Сбросить</${Btn}>
    </div>
    <div class="inside-hud glass">
      <div><b>${info.width ? metres(info.width)+' × '+metres(info.depth)+' м · ':''}${info.area.toFixed(1).replace('.',',')} м²</b>
        <small>По модели · потяните для обзора</small></div>
      ${layout.yard && html`<button class="btn soft" onClick=${()=>setNoon(!noon)}>${noon?'12:00 · Вернуть текущее время':time+(current?' · '+weather.temp.toLocaleString('ru-RU')+' °C':'')+' · Показать день'}</button>`}
      ${layout.outside && html`<button class="btn main" onClick=${launch}>На улицу ↗</button>`}
    </div>
    ${layout.yard && html`<a class="inside-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>`}
  </dialog>`
}
