import {fixture} from './fixture.mjs'
import {readTrip,steps,labels,camera,anchor,resolveHit,interpolate,projection} from './model.mjs'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const params=new URLSearchParams(location.search)
const engine=all('nav a').find(a=>a.dataset.id===params.get('engine'))?.dataset.id||'three'
$('nav a[data-id="'+engine+'"]').setAttribute('aria-current','page')
const trip=await fetch('/trip.json').then(r=>r.json())
const n=Number(params.get('step'))
let state=readTrip(trip,Number.isInteger(n)&&n>=1&&n<=6?n:4)
let view=['room','desk','front','rear',state.place].includes(params.get('view'))?params.get('view'):'room'
let lamp=params.get('light')!=='off',offset=params.get('draft')==='1'?.20:0
let width=960,height=600,frame,adapter,canvas,raf=0,epoch=0,mode='loading',picked=null,keys=[]
const notes=[
 'The head was seen on shelf 03. Its usual home and its last sighting agree.',
 'A later report names only the cabinet. The exact shelf is unknown.',
 'The stand is in the backpack. Its detachable head still needs a separate check.',
 'The head was checked separately. Look through the clear panel to find the orange joint.',
 'Only the stand has been checked for the return. The earlier sighting stays visible.',
 'The head was checked again for the return. Both items are accounted for on this leg.'
]
function describe(){
  const {n,leg,place,missing}=state
  $('#step').textContent='REPLAY   /   0'+n+' OF 06'
  $('#headline').textContent=steps[n-1]
  $('#explain').textContent=notes[n-1]
  $('#place').textContent=labels[place]
  $('#detail').textContent=place==='cab'?'Exact shelf unknown':place==='s03'?'Inside cabinet 01':n===5?'Last outbound sighting only':'Inside backpack'
  $('#leg').textContent=leg==='out'?'Outbound':'Return'
  $('#counts').textContent=(2-missing.length)+' / 2 checked'
  for(const id of ['head','stand']){
    const pending=missing.includes(id)
    $('#'+id).classList.toggle('pending',pending)
    $('#'+id+' b').textContent=pending?'Pending':'Checked'
  }
  for(const [i,b] of all('.rail button').entries()){
    b.classList.toggle('past',i+1<n)
    if(i+1===n)b.setAttribute('aria-current','step')
    else b.removeAttribute('aria-current')
  }
  $('#back').disabled=n===1
  $('#next').textContent=n===6?'Replay from start  ↺':'Next observation  →'
  $('#edit').setAttribute('aria-pressed',!!offset)
  $('#edit').textContent=offset?'Cancel move · Esc':'Preview move +20 cm'
  $('#lamp').setAttribute('aria-pressed',lamp)
  for(const b of all('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
  $('#selection').textContent=(offset?'Draft +20 cm   ·   ':'')+(picked?'Selected   /   '+labels[picked]:mode==='ready'?'Click an object to inspect':'Read-only replay')
  $('#flat-title').textContent=labels[place]
  $('#flat-copy').textContent=notes[n-1]+' '+(offset?'Cabinet preview +20 cm.':'')
  for(const a of all('nav a'))a.href='?'+new URLSearchParams({engine:a.dataset.id,step:n,view,light:lamp?'on':'off',draft:offset?'1':'0'})
}
function stop(){cancelAnimationFrame(raf);raf=0}
function fallback(message){
  stop()
  mode='flat'
  $('#backend').textContent='Text view'
  $('#reason').textContent=message
  $('#flat').hidden=false
  $('#viewport').hidden=true
  $('#lamp').hidden=true
  $('#views').hidden=true
  $('#focus').textContent='Review last sighting'
  describe()
}
function draw(f){
  frame=f
  if(mode!=='ready')return
  try{adapter.draw(f)}catch(error){console.error(error);fallback('Rendering interrupted')}
}
function show(next,instant=false){
  stop()
  const start=frame,cut=view==='rear'||next==='rear'
  view=next
  const end={...camera(view,offset,width,height),...state,offset,lamp}
  describe()
  if(!start||instant||cut||mode!=='ready'||matchMedia('(prefers-reduced-motion: reduce)').matches)return draw(end)
  const t0=performance.now()
  function animate(now){
    const t=(now-t0)/560
    raf=t<1?requestAnimationFrame(animate):0
    draw(interpolate(start,end,t))
  }
  animate(t0)
}
function step(n){
  state=readTrip(trip,n)
  picked=null;keys=[]
  show(state.place)
}
for(const [i,title] of steps.entries()){
  const b=document.createElement('button')
  b.textContent=i+1;b.title=title;b.setAttribute('aria-label',(i+1)+'. '+title)
  b.onclick=()=>step(i+1)
  $('.rail').append(b)
}
$('#next').onclick=()=>step(state.n%6+1)
$('#back').onclick=()=>step(Math.max(1,state.n-1))
for(const b of all('[data-view]'))b.onclick=()=>show(b.dataset.view)
$('#focus').onclick=()=>{
  picked=state.place==='cab'?'cab':'head';keys=[]
  show(state.place)
  if(mode==='flat')$('#flat-title').focus()
}
$('#lamp').onclick=()=>{lamp=!lamp;show(view,true)}
$('#edit').onclick=()=>{
  offset=offset?0:.2
  picked='cab';keys=[]
  show(state.place==='s03'?'s03':'cab')
}
addEventListener('keydown',e=>{if(e.key==='Escape'&&offset)$('#edit').click()})
function select(e){
  if(mode!=='ready'||e.currentTarget!==canvas)return
  const r=canvas.getBoundingClientRect()
  keys=adapter.pick((e.clientX-r.left)*width/r.width,(e.clientY-r.top)*height/r.height)
  picked=resolveHit(keys,frame)
  describe()
}
async function boot(){
  const run=++epoch
  stop()
  mode='loading'
  $('#backend').textContent='Preparing scene'
  $('#retry').disabled=true
  try{
    adapter?.dispose();adapter=null
    const probe=document.createElement('canvas').getContext('webgl2')
    if(!probe)return fallback('WebGL 2 unavailable')
    probe.getExtension('WEBGL_lose_context')?.loseContext()
    const c=document.createElement('canvas')
    c.width=width;c.height=height
    canvas=c
    $('#viewport').replaceChildren(c)
    c.addEventListener('click',select)
    c.addEventListener('webglcontextlost',e=>{
      if(run!==epoch)return
      e.preventDefault()
      fallback('Graphics context lost')
    })
    const module=await import('/'+engine+'/adapter.mjs')
    const next=await module.create(c,fixture)
    if(run!==epoch||mode==='flat'){next.dispose();return}
    adapter=next
    $('#flat').hidden=true
    $('#viewport').hidden=false
    $('#views').hidden=false
    $('#lamp').hidden=false
    $('#focus').textContent='Find ball head  ↗'
    $('#backend').textContent='WebGL 2   /   '+adapter.info.version
    $('#notes').textContent=JSON.stringify(adapter.info)
    mode='ready'
    show(view,true)
    // Limited redraws cover asynchronous shader preparation. No idle loop.
    for(const delay of [70,240,650,1200,2200])setTimeout(()=>{
      if(run===epoch&&mode==='ready'&&!raf)draw(frame)
    },delay)
  }catch(e){
    if(run===epoch){console.error(e);fallback('3D unavailable')}
  }finally{if(run===epoch)$('#retry').disabled=false}
}
$('#retry').onclick=boot
$('#flat-title').tabIndex=-1
for(const [text,href] of Object.entries({'Three r160':'/vendor/three/THREE-LICENSE.txt','Three r188':'/vendor/current/LICENSE','Babylon':'/vendor/babylon/license.md','NOTICE':'/vendor/babylon/NOTICE.md','PlayCanvas':'/vendor/playcanvas/LICENSE','Manrope':'/OFL.txt','Hashes':'/manifest.json'})){
  const a=document.createElement('a');a.href=href;a.textContent=text;a.target='_blank';a.rel='noopener';$('#licenses').append(a)
}
addEventListener('pagehide',e=>{if(!e.persisted){epoch++;stop();adapter?.dispose()}})
show(view,true)
// Observation-only harness except an explicit test resize, which refits the same camera.
window.trial={
  snapshot:()=>({engine,mode,view,frame,picked,keys,flying:!!raf,info:adapter?.info,epoch}),
  ray:(p=anchor(frame))=>{
    if(!p||mode!=='ready')return null
    const expected=projection(p,frame).slice(0,2)
    const actual=adapter.project(p)
    const hits=adapter.pick(...expected)
    return {expected,actual,hits,id:resolveHit(hits,frame)}
  },
  resize:(w,h)=>{
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<480||w>1440||h<360||h>900)throw RangeError('Out of bounds')
    width=w;height=h;$('.stage').style.aspectRatio=w+'/'+h;show(view,true)
  }
}
await boot()

