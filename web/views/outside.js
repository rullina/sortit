import { html, useApp, useState, useEffect, useRef, Btn, Icon } from '../ui.js'

import { localClock, sceneClock, flightParams, validTime } from '../scene-clock.js'
import { roomInfo } from '../../scene/district.js'

export function SceneTime() {
  const {now,layout,sceneTime,setSceneTime} = useApp()
  const clock=sceneClock(now,layout.utcOffset,sceneTime)
  return html`<div class="scene-time" role="group" aria-label="Время за окном">
    <div class="scene-line">
      <label title="Выбрать время за окном"><input type="time" aria-label="Время за окном" value=${clock.time}
        onChange=${e=>{const value=e.currentTarget.valueAsNumber/60000; if(validTime(value))setSceneTime(value)}} /></label>
      <button type="button" aria-pressed=${sceneTime==='day'} onClick=${()=>setSceneTime('day')}>День</button>
      <button type="button" aria-pressed=${sceneTime==='now'} title="Местное время Тюмени" onClick=${()=>setSceneTime('now')}>Сейчас</button>
    </div>
    <input type="range" min="0" max="1439" step="1" value=${clock.minutes} aria-label="Время суток" aria-valuetext=${clock.time}
      onInput=${e=>setSceneTime(+e.currentTarget.value)} />
  </div>`
}

export function useSky(viewer, layout, now, weather, sceneTime) {
  const {date,hour,cloud}=flightParams(sceneClock(now,layout.utcOffset,sceneTime),weather,now)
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
  const {lamps,setLamps,fly,layout,now,viewer,sceneTime,weather:conditions,setWeather:load,setDialog} = useApp()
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
  const clock = sceneClock(now, layout.utcOffset,sceneTime)
  const current = conditions?.live && Math.abs(now - conditions.time * 1000) < 3600000
  const report = current ? conditions : {live:0}
  return html`<div class="room-tools">
    ${layout.outside && html`<button type="button" class="flight-button" onClick=${()=>fly(flightParams(clock,conditions,now))}>
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 13 25 3 15 25l-3-9zM12 16 25 3"/></svg>
      <span><b>На улицу</b><small>${current ? 'Сейчас · '+ (report.temp>0?'+':'')+report.temp.toLocaleString('ru-RU')+' °C · '+({snow:'снег',rain:'дождь'}[report.precip] || (report.cloud>80?'пасмурно':report.cloud>30?'облачно':'малооблачно')) : !conditions && layout.weather ? 'уточняю погоду' : 'погода условная'}</small></span>
      <${Icon} n="right"/></button>`}
    ${layout.yard && viewer && layout.views?.some(v=>v.room==='balcony') && html`<button class="window-look" onClick=${()=>setDialog({type:'inside',room:'balcony'})}><span>Вид с лоджии</span><${Icon} n="right" /></button>`}
    <button class="lamps" role="switch" aria-checked=${lamps} onClick=${()=>setLamps(!lamps)}><span>Свет в комнатах</span><i></i></button>
    ${current && html`<small class="forecast-label"><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · модель на ${localClock(report.time*1000,layout.utcOffset).time}</small>`}
    ${layout.yard && html`<small class="forecast-label"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></small>`}
  </div>`
}

export function Outside({params,onClose}) {
  const frame = useRef(), panel = useRef()
  const { viewer,layout,setSceneTime }=useApp()
  const [poses]=useState(()=>viewer && layout.yard ? '#'+encodeURIComponent(JSON.stringify(viewer.exteriorPoses())) : '')
  useEffect(()=>{
    const target = panel.current
    const close = event=>{
      if (event.source !== frame.current?.contentWindow) return
      const {type,value}=event.data || {}
      if (type==='sortit-time' && validTime(value)) setSceneTime(value)
      if (type==='sortit-return') onClose()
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
  const {viewer,layout,now,weather,fly,sceneTime} = useApp(), ref = useRef(), drag = useRef()
  const [index, choose] = useState(initial?.index ?? layout.views.findIndex(v=>v.room===room))
  const [yaw, turn] = useState(initial?.yaw??0), [pitch, tilt] = useState(initial?.pitch??0)
  const launch = () => fly({...flightParams(sceneClock(now,layout.utcOffset,sceneTime),weather,now),view:'yard'},{type:'inside',room,initial:{index,yaw,pitch}})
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
      ${layout.yard && html`<${SceneTime} />`}
      ${layout.outside && html`<button class="btn main" onClick=${launch}>На улицу ↗</button>`}
    </div>
    ${layout.yard && html`<a class="inside-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>`}
  </dialog>`
}
