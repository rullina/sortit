// Run from the catalog worktree with node scene/lab02/source.test.mjs.
// This checks the host and synthetic inputs. No browser or actual GL is involved.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {build,views,vp,path} from './common.js';
import {recovery} from './recovery.js';
import {denyStorage} from './adapter-loader.js';
import {lab,tree} from './serve.mjs';

const fixture=JSON.parse(readFileSync('contracts/v1/room-trip.json'));
const original=await import(pathToFileURL(resolve(tree('three'),'scene/lab02/common.js')));
test('All six valid states, mesh arrays, projection and full route equal original',()=>{
  for(const {id} of fixture.events){
    const current=build(fixture,id);
    assert.deepEqual(current,original.build(fixture,id));
    assert.throws(()=>current.state.missing.push('changed'),TypeError);
  }
  assert.deepEqual(views,original.views);
  assert.deepEqual(path,original.path);
  for(const pose of Object.values(views))assert.deepEqual(vp(pose),original.vp(pose));
});
test('Contradictory fixture events or checks are never projected',()=>{
  for(const mutate of [
    f=>f.synthetic='false', f=>f.events[1].kind='proposed',
    f=>{f.events[2].leg='back';f.events[2].item='head';f.trip.checks[3].missing=[];},
    f=>f.events.push({...f.events[5]}),f=>f.trip.outboundSnapshot.pop(),
    f=>f.trip.checks[3].focus='s03', f=>f.trip.checks[3].missing=[],
    f=>f.trip.checks.push(f.trip.checks[1]), f=>f.trip.checks.splice(0,1),
    f=>f.events[0].at='cab', f=>delete f.trip.checks, f=>f.events[0].leg='back'
  ]){
    const f=structuredClone(fixture);mutate(f);
    for(const {id} of fixture.events)assert.throws(()=>build(f,id));
  }
});

let n=0;
async function host(search,ok=true,check=()=>{},served=fixture){
  const dom={},element=()=>({children:[],setAttribute(){},remove(){this.removed=true;},
    append(child){this.children.push(child);},focus(){},addEventListener(){}});
  globalThis.document={documentElement:{dataset:{}},querySelector:s=>dom[s]??=element(),
    createElement:element,addEventListener(name,handler){dom[name]=handler;}};
  globalThis.location={search};
  globalThis.window={};
  globalThis.fetch=async url=>{
    assert.equal(url,'/room-trip.json');
    return {ok,json:async()=>structuredClone(served)};
  };
  try{
    await import('./host.js?test='+n++);
    check(window.lab,dom);
    return {dom,api:window.lab};
  }finally{
    for(const k of ['document','fetch','window','location'])delete globalThis[k];
  }
}
test('Fixed inventory accepts reordered records and rejects unsupported facts before projection',()=>{
  const reordered=structuredClone(fixture);
  reordered.items.reverse();
  reordered.places.reverse();
  for(const {id} of fixture.events)assert.deepEqual(build(reordered,id),build(fixture,id));
  for(const mutate of [
    f=>f.items=null, f=>f.places=[], f=>delete f.asset,
    f=>f.items.shift(), f=>f.items[1].id='stand', f=>f.items[1].id=['head'],
    f=>f.items[0].home='bag', f=>f.items[1].home='front', f=>f.items[0].fits='head',
    f=>f.items[1].critical=1, f=>f.items[1].fits='head',
    f=>delete f.places[0].parent, f=>f.places[1].parent='bag',
    f=>f.places[2].id='cab', f=>f.places[3].parent='front', f=>f.places[4].parent='room',
    f=>f.asset.proxy='sphere', f=>f.asset.visualOnly=false, f=>f.asset.sizeMm.push(55),
    ...[null,'55',-1,Infinity,NaN,1e100,56].map(x=>f=>f.asset.sizeMm[0]=x)
  ]){
    const f=structuredClone(fixture);mutate(f);
    for(const {id} of fixture.events)assert.throws(()=>build(f,id),/Invalid synthetic replay catalog/);
  }
});
test('Served catalog faults withhold identity, location, completion, Find and renderer in both modes',async()=>{
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  assert.match(html,/<small id="subject" hidden><\/small>/);
  assert.doesNotMatch(html,/G01/);
  for(const mutate of [
    f=>f.items.pop(), f=>f.items.push({...f.items[1],home:'front',critical:false}),
    f=>f.places.splice(2,1), f=>f.asset.item='stand', f=>f.asset.sizeMm.pop(),
    f=>f.asset.sizeMm.fill(0), f=>f.places[2].parent='s03', f=>f.places[2].parent='bag',
    f=>f.places.push({...f.places[1],parent:'bag'}), f=>f.items[1].fits='missing'
  ]){
    const f=structuredClone(fixture);mutate(f);
    for(const prefix of ['?flat&','?'])for(const {id} of fixture.events){
      const {api,dom}=await host(prefix+'obs='+id,true,undefined,f);
      assert.equal(api.mode,'invalid');
      assert.equal(api.error,'Invalid synthetic replay catalog');
      assert.equal(api.state,null);
      assert.equal(dom['#where'].textContent,'Unknown location');
      assert.equal(dom['#why'].textContent,'Trip status unknown');
      assert.equal(dom['#subject'],undefined);
      assert.equal(dom.form.removed,true);
      assert.equal(dom.form.onsubmit,undefined);
      assert.equal(dom.canvas,undefined);
    }
  }
});
test('Invalid queries and non-OK fixture responses fail before renderer or lookup',async()=>{
  for(const q of ['obs9','obs2%20','obs2+','','obs2&obs=obs5','obs2&obs=obs2','OBS2','obs2%00','obs1%0A','toString','obs5']){
    const {api,dom}=await host('?obs='+q,q!=='obs5');
    assert.equal(api.mode,'invalid');
    assert.equal(api.state,null);
    assert.equal(api.show,undefined);
    assert.equal(dom.form.removed,true);
    assert.equal(dom['#where'].textContent,'Unknown location');
    assert.equal(dom['#why'].textContent,'Trip status unknown');
  }
});
test('Flat replay preserves independent head evidence and leaves checks unchanged',async()=>{
  for(const {id} of fixture.events){
    const {api}=await host('?flat&obs='+id,true,(lab,dom)=>{
      assert.equal(dom['#subject'].hidden,false);
      assert.equal(dom['#subject'].textContent,'Detachable head · G01');
      dom.keydown({key:'Escape',target:{tagName:'INPUT'},preventDefault(){}});
      assert.equal(lab.view,'room');
      dom.keydown({key:'3',target:{tagName:'INPUT'}});
      assert.equal(lab.view,'room');
      dom.input=dom.input??{};
      dom.input.value='  HeAd  ';
      dom.form.onsubmit({preventDefault(){}});
    });
    assert.equal(api.mode,'fallback');
    assert.deepEqual(api.state,build(fixture,id).state);
    assert.equal(api.view,api.state.focus);
    assert.equal((await api.measure()).cancelled,true);
  }
});
test('Pinned UMD removes the unprotected synthetic sentinel, isolated import preserves it',()=>{
  const script=readFileSync(resolve(lab,'evidence/02/vendor/babylon/babylon.js'),'utf8');
  for(const guarded of [false,true]){
    const store=new Map([['test','sentinel']]),calls=[];
    const localStorage={setItem(k,v){calls.push(['set',k]);store.set(k,v);},
      removeItem(k){calls.push(['remove',k]);store.delete(k);},getItem:k=>store.get(k)??null};
    const realm={localStorage};
    realm.self=realm;
    if(guarded)denyStorage(realm);
    runInNewContext(script,realm,{timeout:8000});
    assert.equal(realm.BABYLON.Engine.Version,'7.54.3');
    assert.deepEqual(calls,guarded?[]:[['set','test'],['remove','test']]);
    assert.equal(store.get('test'),guarded?'sentinel':undefined);
  }
});

const turn=()=>new Promise(resolve=>setImmediate(resolve));
const poses=Object.values(views).map(p=>String(vp(p)));
function harness(t){
  const h={draws:0,disposed:0,wrong:false,deny:false,frames:new Map()};
  let id=0;
  globalThis.requestAnimationFrame=fn=>{h.frames.set(++id,fn);return id;};
  globalThis.cancelAnimationFrame=key=>h.frames.delete(key);
  h.step=()=>{const [key,fn]=h.frames.entries().next().value;h.frames.delete(key);fn();};
  function makeCanvas(){
    const c=new EventTarget();
    const gl=c.gl={drawingBufferWidth:960,drawingBufferHeight:540,NO_ERROR:0,
      getExtension:()=>null,getError:()=>0,getContextAttributes:()=>({}),isContextLost:()=>!!gl.lost,
      readPixels(x,y,w,d,f,type,bytes){if(!h.blank)bytes[0]=gl.pose+Number(h.wrong);}};
    c.setAttribute=()=>{};
    c.getContext=()=>h.deny?null:gl;
    c.replaceWith=next=>h.canvas=next;
    c.lose=()=>{gl.lost=true;return !c.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));};
    c.restore=()=>{gl.lost=false;c.dispatchEvent(new Event('webglcontextrestored'));};
    return c;
  }
  globalThis.document={createElement:makeCanvas};
  t.after(()=>{
    h.api.close();
    for(const key of ['requestAnimationFrame','cancelAnimationFrame','document'])delete globalThis[key];
  });
  h.create=c=>({
    draw(matrix){
      if(h.failDraw)throw Error('Draw failed');
      ++h.draws;c.gl.pose=1+poses.indexOf(String(matrix));
    },
    dispose(){++h.disposed;if(h.failDispose)throw Error('Cleanup failed');}
  });
  h.canvas=makeCanvas();
  h.api=recovery({canvas:h.canvas,data:{state:{focus:'front'}},load:async()=>({create:h.create}),initial:'front',notify(){}});
  return h;
}

test('Route replacement, Escape, delayed frame and completed tour keep the desired view',async t=>{
  const h=harness(t),a=h.api;
  await a.start();
  const first=a.measure();h.step();
  const stale=h.frames.values().next().value;
  const second=a.measure();
  a.show('room');
  const draws=h.draws;stale();
  assert.equal(h.draws,draws);
  assert.equal((await first).cancelled,true);assert.equal((await second).cancelled,true);
  const third=a.measure();
  for(let i=0;i<151;i++)h.step();
  assert.equal((await third).cancelled,false);
  assert.equal(a.verification.view,'room');
  assert.equal(h.frames.size,0);
});
test('Loss cancels motion, same canvas restoration verifies last requested pose, bad pixels need retry',async t=>{
  const h=harness(t),a=h.api;
  await a.start();
  const run=a.measure();h.step();
  assert(h.canvas.lose());assert((await run).cancelled);
  assert.equal(a.mode,'lost');
  a.show('room');h.canvas.restore();await turn();
  assert.equal(a.mode,'ready');assert.equal(a.generation,1);assert.equal(a.verification.view,'room');
  h.wrong=true;h.canvas.lose();h.canvas.restore();await turn();
  assert.equal(a.mode,'fallback');assert.equal(a.verification,null);
  h.wrong=false;await a.retry();assert.equal(a.generation,2);assert.equal(a.mode,'ready');
  const retired=h.canvas;retired.lose();await a.retry();retired.restore();await turn();
  assert.equal(a.generation,3);assert.equal(a.restores,2);assert.equal(a.mode,'ready');
});
test('Loss detected by draw before event still permits restoration',async t=>{
  const h=harness(t),a=h.api;
  await a.start();
  const run=a.measure();h.canvas.gl.lost=true;h.step();assert((await run).cancelled);
  assert(h.canvas.lose());h.canvas.restore();await turn();assert.equal(a.mode,'ready');
});
test('Denied creation, empty pixels, rejected setup, draw and cleanup failures stay recoverable',async t=>{
  const h=harness(t),a=h.api,create=h.create;
  h.deny=true;await a.start();assert.equal(a.mode,'fallback');await a.retry();assert.equal(a.mode,'fallback');
  h.deny=false;h.blank=true;await a.retry();assert.equal(a.mode,'fallback');
  h.blank=false;h.create=()=>Promise.reject(null);await a.retry();assert.equal(a.mode,'fallback');
  h.create=create;h.failDraw=true;await a.retry();assert.equal(a.mode,'fallback');
  h.failDraw=false;await a.retry();assert.equal(a.mode,'ready');
  const warn=t.mock.method(console,'warn',()=>{});
  h.failDraw=h.failDispose=true;
  const run=a.measure();h.step();assert((await run).cancelled);assert.equal(warn.mock.callCount(),1);
  assert.equal(a.mode,'fallback');
});
test('A second loss during setup requires a fresh canvas. Late success and rejection cannot publish',async t=>{
  const h=harness(t),a=h.api,create=h.create;
  await a.start();
  for(const reject of [false,true]){
    const pending=Promise.withResolvers(),old=h.canvas;
    h.create=()=>pending.promise;
    old.lose();old.restore();await turn();assert.equal(a.mode,'loading');
    old.lose();old.restore();await turn();assert.equal(a.mode,'fallback');
    h.create=create;await a.retry();
    const before=h.disposed;
    if(reject)pending.reject(Error('Late error'));else pending.resolve(create(old));
    await turn();
    assert.equal(h.disposed,before+Number(!reject));
    assert.equal(a.mode,'ready');assert.equal(a.error,null);
  }
});
