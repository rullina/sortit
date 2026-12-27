import {build,views} from './common.js';
import {recovery} from './recovery.js';
import {loadAdapter} from './adapter-loader.js';

const $=s=>document.querySelector(s);
const params=new URLSearchParams(location.search);
const engine=params.get('engine')??'three', obs=params.get('obs')??'obs4';
const labels={room:'Overview',cab:'Cabinet 01',s03:'Shelf 03',bag:'Bag',front:'Front pocket'};
let data;
try {
  if(params.getAll('obs').length>1)throw Error('Ambiguous replay observation');
  if(!['three','babylon','playcanvas','ogl'].includes(engine))throw Error('Unknown engine');
  const response=await fetch('/room-trip.json',{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Fixture unavailable');
  const fixture=await response.json();
  data=build(fixture,obs);
} catch(e) {
  document.documentElement.dataset.mode='invalid';
  $('#status').textContent='Text view · Replay unavailable';
  $('#where').textContent='Unknown location';
  $('#why').textContent='Trip status unknown';
  $('#notice').textContent='Replay unavailable';
  $('#message').textContent='Check the fixture and observation. No location or check can be inferred.';
  $('form').remove();
  window.lab=Object.freeze({mode:'invalid',state:null,error:e?.message||'Replay unavailable'});
}

for(let i=1;i<=6;i++){
  const a=document.createElement('a');
  a.textContent=String(i);
  const url=new URLSearchParams({engine,obs:'obs'+i});
  if(params.has('flat'))url.set('flat','');
  a.href='?'+url;
  a.title='Replay obs'+i;
  if(data && obs==='obs'+i)a.setAttribute('aria-current','step');
  $('#controls').append(a);
}
if(data)await start();

async function start(){
  const {focus,missing}=data.state;
  const keys=Object.keys(views);
  $('#subject').textContent='Detachable head · G01';
  $('#subject').hidden=false;
  $('#where').textContent=labels[focus];
  $('#why').textContent=(['obs5','obs6'].includes(obs)?'Return':'Departure')+' · '+
    (missing.length?'Check '+missing.join(' + '):'Both checked');
  function notify({mode,view,error,running}){
    document.documentElement.dataset.mode=mode;
    $('#status').textContent=mode==='ready'?engine+' • 960 × 540 • Synthetic':
      mode==='loading'?'Opening 3D':'Text view · '+error;
    $('#notice').textContent=mode==='loading'?'Opening 3D':'Last known · '+labels[focus];
    $('#message').textContent=mode==='loading'?'Checking the requested view.':
      $('#why').textContent+'. You can still find an ID or replay an observation.';
    $('#result').textContent=running?'Playing route · Esc for overview':'View · '+labels[view];
    for(const b of $('#views').children)b.setAttribute('aria-pressed',String(!running && b.value===view));
    if(mode==='loading'&&document.activeElement===$('#retry'))$('input').focus();
    $('#retry').hidden=!['lost','fallback'].includes(mode);
    $('#tour').disabled=mode!=='ready';
    $('#tour').textContent=running?'Stop route':'Play route';
  }
  const lab=recovery({canvas:$('canvas'),data,initial:params.has('obs')?focus:'room',notify,
    load:()=>loadAdapter(engine)});
  function show(key){
    if(key==='head')key=focus;
    if(key==='stand')key=['obs1','obs2'].includes(obs)?'room':'bag';
    lab.show(key);
    if(!Object.hasOwn(views,key))$('#result').textContent='Unknown ID';
  }
  $('form').hidden=false;
  $('form').onsubmit=e=>{e.preventDefault();show($('input').value.trim().toLowerCase());};
  $('#retry').onclick=()=>{$('input').focus();lab.retry();};
  $('#tour').hidden=false;
  $('#tour').onclick=()=>lab.running?show(lab.view):lab.measure();
  for(const [i,key] of keys.entries()){
    const b=document.createElement('button');
    b.textContent=(i+1)+' · '+labels[key];b.value=key;b.onclick=()=>show(key);
    $('#views').append(b);
  }
  document.addEventListener('keydown',e=>{
    if(e.isComposing || e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.key==='Escape'){e.preventDefault();show('room');return;}
    if(e.target.tagName!=='INPUT' && /^[1-5]$/.test(e.key))show(keys[Number(e.key)-1]);
  });
  window.lab=Object.freeze({
    show,measure:lab.measure,close:lab.close,state:lab.state,
    get info(){return lab.info && {...lab.info,engine};},
    get error(){return lab.error;},get mode(){return lab.mode;},get view(){return lab.view;},
    get running(){return lab.running;},get generation(){return lab.generation;},
    get restores(){return lab.restores;},get verification(){return lab.verification;}
  });
  await lab.start(params.has('flat'));
}
