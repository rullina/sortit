import {fixture,anchors} from './fixture.mjs'
const byKey=new Map(fixture.parts.map(p=>[p.key,p]))
export const labels={room:'Studio',cab:'Cabinet 01',s03:'Shelf 03',bag:'Backpack',
  front:'Front pocket',head:'Ball head G01',stand:'Stand S01',desk:'Workbench'}
export const steps=['Shelf sighting','Cabinet only','Stand packed','Head packed','Return started','Head rechecked']
export function readTrip(trip,n){
  if(!Number.isInteger(n)||n<1||n>6||trip.version!==1||trip.synthetic!==true)throw Error('Invalid fixture or step')
  const events=trip.events.slice(0,n)
  const place=events.findLast(e=>e.item==='head').at
  const leg=events.at(-1).leg||'out'
  const missing=trip.trip.required.filter(id=>!events.some(e=>e.kind==='packed'&&e.item===id&&e.leg===leg))
  return {n,place,leg,missing,packed:events.some(e=>e.item==='stand'&&e.kind==='packed')}
}
export function visible(p,f){
  return (!p.only||p.only===f.place)&&!(p.id==='stand'&&f.packed)
}
export function resolveHit(keys,f){
  const hits=keys.map(k=>byKey.get(k)).filter(p=>p&&visible(p,f))
  let hit=hits[0]
  if(hit?.key==='window'){
    const solid=hits.find(p=>p.alpha===1)
    if(solid?.id==='head')hit=solid
  }
  return hit?.id??null
}
export function camera(view,offset=0,width=960,height=600){
  const poses={
    room:[[1.58,2.15,3.72],[0,.90,.04]],
    cab:[[-.25+offset,1.31,3.26],[-.78+offset,.895,-.12]],
    s03:[[-.47+offset,1.19,.99],[-.78+offset,1.063,-.05]],
    front:[[.491,.972,.722],[.44,.905,.235]],
    rear:[[.44,.906,-.433],[.44,.906,.032]],
    desk:[[1.26,1.51,1.84],[.64,1.01,.012]]
  }
  const [eye,target]=poses[view]
  const scale=Math.max(1,1.6*height/width)
  return {eye:eye.map((v,i)=>target[i]+(v-target[i])*(view==='rear'?1:scale)),target,
    fov:34,near:.01,far:30,width,height}
}
export function anchor(f){
  if(f.place==='cab')return null
  const [x,y,z]=anchors[f.place]
  return [x+(f.place==='s03'?f.offset:0),y,z]
}
// Start every interruption at the last submitted frame. Never finish an abandoned flight.
export function interpolate(start,end,t){
  const u=Math.max(0,Math.min(1,t))
  const k=u*u*(3-2*u)
  const mix=field=>start[field].map((a,i)=>a+(end[field][i]-a)*k)
  return u===1?end:{...end,eye:mix('eye'),target:mix('target')}
}
export function projection(point,f){
  const sub=(a,b)=>a.map((v,i)=>v-b[i])
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
  const unit=v=>v.map(n=>n/Math.hypot(...v))
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
  const fw=unit(sub(f.target,f.eye)),right=unit(cross(fw,[0,1,0])),up=cross(right,fw)
  const d=sub(point,f.eye),depth=dot(d,fw)
  const k=f.height/(2*Math.tan(f.fov*Math.PI/360)*depth)
  return [f.width/2+dot(d,right)*k,f.height/2-dot(d,up)*k,depth]
}

