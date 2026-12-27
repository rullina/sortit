import {build,views,path,vp} from './common.js';
const $=s=>document.querySelector(s), canvas=$('canvas');
const params=new URLSearchParams(location.search);
const engine=params.get('engine')||'three', obs=params.get('obs')||'obs4';
if(!['three','babylon','playcanvas','ogl'].includes(engine))throw Error('Unknown engine');
const fixture=await (await fetch('/room-trip.json')).json();
const data=build(fixture,obs), {focus,missing}=data.state;
const labels={room:'Overview',cab:'Cabinet 01',s03:'Shelf 03',bag:'Bag',front:'Front pocket'};
$('#where').textContent=labels[focus];
$('#why').textContent=(['obs5','obs6'].includes(obs)?'Return':'Departure')+' · '+(missing.length?'Check '+missing.join(' + '):'Both checked');
for(const {id} of fixture.events){
  const a=document.createElement('a');
  a.textContent=id.slice(3); a.href='?engine='+engine+'&obs='+id;
  a.title='Replay '+id;
  if(obs===id)a.setAttribute('aria-current','step');
  $('#controls').append(a);
}
const tick=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now())));
let renderer;
function show(key){
  if(key==='head') key=focus;
  if(key==='stand') key=['obs1','obs2'].includes(obs)?'room':'bag';
  if(!Object.hasOwn(views,key)){ $('#result').textContent='Unknown ID';return; }
  $('#result').textContent='View · '+labels[key];
  for(const b of $('#views').children)b.setAttribute('aria-pressed',String(b.value===key));
  renderer?.draw(vp(views[key]));
}
$('form').onsubmit=e=>{e.preventDefault();show($('input').value.trim().toLowerCase());};
for(const [i,key] of Object.keys(views).entries()){
  const b=document.createElement('button');
  b.textContent=(i+1)+' · '+labels[key];b.value=key;b.onclick=()=>show(key);
  $('#views').append(b);
}
document.addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return;
  if(e.key==='Escape')show('room');
  if(/^[1-5]$/.test(e.key))show(Object.keys(views)[Number(e.key)-1]);
});
function fallback(message) {
  $('#status').textContent='Text view · '+message;
  window.lab={error:message,show,state:data.state};
  renderer=null;
}
async function hash(parts) {
  const buf=new Uint8Array(parts.reduce((n,v)=>n+v.byteLength,0));
  let i=0;
  for(const part of parts){buf.set(new Uint8Array(part.buffer,part.byteOffset,part.byteLength),i);i+=part.byteLength;}
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),v=>v.toString(16).padStart(2,'0')).join('');
}
try {
  if(params.has('flat'))throw Error('Forced flat');
  const adapter=await import('/'+engine+'/adapter.js');
  renderer=await adapter.create(canvas,data);
  canvas.addEventListener('webglcontextlost',()=>fallback('WebGL2 context lost'));
  const gl=canvas.getContext('webgl2');
  if(!gl) throw Error('WebGL2 unavailable');
  $('#status').textContent=engine+' • 960 × 540 • Synthetic';
  show(params.has('obs')?focus:'room');
  await tick(); await tick();
  const usable=performance.now();
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const info={engine,usable,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unknown',
    attrs:gl.getContextAttributes(),dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],
    size:[gl.drawingBufferWidth,gl.drawingBufferHeight],state:data.state,
    triangles:data.batches.map(b=>b.position.length/9),
    geometry:await hash([new Float32Array(data.clear),...data.batches.flatMap(b=>[b.position,b.color])]),
    matrices:await hash(path)};
  window.lab={info,show,async measure(){
    for(let i=0;i<30;i++){await tick();renderer.draw(path[i]);}
    const frames=[],submit=[];
    let time=await tick();
    for(const m of path){
      const start=performance.now();
      renderer.draw(m);
      submit.push(performance.now()-start);
      const now=await tick();
      frames.push(now-time);
      time=now;
    }
    if(gl.isContextLost())throw Error('Context lost');
    return {frames,submit,glError:gl.getError(),heap:performance.memory?.usedJSHeapSize??null};
  },close(){renderer?.dispose();}};
} catch(error){fallback(String(error));}
