'use strict';
// Run independently with Node.js 24. Compare identical inputs, including
// mechanical motion records, with a fresh instance of the planning module.
const assert=require('node:assert/strict');
const transport=require('./transport.js');
const model=transport.evaluateTransport;
const seen=new WeakSet();
let generated=0,reused=0;
// Count placement identity, independent of CPU speed or other concurrent jobs.
transport.evaluateTransport=(list,c,cache)=>{
  assert(cache&&typeof cache==='object');
  if(seen.has(cache))reused++;else{seen.add(cache);generated++}
  return model(list,c,cache)
};
const s=require('./solver.js');
transport.evaluateTransport=model;
const fresh=()=>{
  delete require.cache[require.resolve('./solver.js')];
  return require('./solver.js')
};
const run=(c,hit,width=21)=>{
  generated=reused=0;
  const start=performance.now(),p=s.plan(c,width),ms=performance.now()-start;
  assert.equal(generated,hit?0:p.transport.count);
  assert.equal(reused,hit?p.transport.count:0);
  s.checkPlan(p,c);
  return {p,ms}
};
const cold=[],warm=[];
for(const handling of ['unknown','personal']){
  const config={...structuredClone(s.initial),handling};
  const first=run(config,false).p;
  const expected=structuredClone(first);
  first.list[0].x=1e5;
  first.trials[0].miss.push('not-packed');
  const probe=first.transport.options[0].tests[0];
  probe.items[first.list[0].id].forceN=-1;
  if(probe.motion)probe.motion.moves.length=0;
  assert.deepEqual(run(config,true).p,expected);
  for(const [loadKg,dropCm] of [[35,5],[3,150],[27,49],[0,0]]){
    const params={...config,loadKg,dropCm};
    const hit=run(params,true);
    const clean=fresh(),start=performance.now(),baseline=clean.plan(params);
    cold.push(performance.now()-start);warm.push(hit.ms);
    assert.deepEqual(hit.p,baseline);
  }
}
// The two most recent uses coexist. A third geometry evicts the oldest.
run({...s.initial,handling:'unknown'},true);
const pair={...s.initial,active:['tee','socks'],locks:{tee:0}};
run(pair,false);
run({...s.initial,handling:'personal'},false);
run(pair,true);
run({...s.initial,handling:'unknown'},false);
run(pair,true);
const original=structuredClone(s.catalog.tee);
try{
  s.catalog.tee.forms[0][1]++;
  const wider=run(pair,false).p.list.find(o=>o.id==='tee');
  assert([wider.w,wider.d].includes(24));
  s.catalog.tee.g+=10;
  const heavier=run(pair,false).p;
  assert.equal(heavier.mass,s.catalog.tee.g+s.catalog.socks.g);
  run({...pair,loadKg:12},true);
}finally{Object.assign(s.catalog.tee,original)}
run(pair,false);
run({...pair,locks:{tee:1}},false);
run({...pair,mouth:24},false);
run(pair,false,8);
run({...pair,active:['tee']},false,8);
run({...pair,first:'socks',goal:'reach'},false,8);
run({...pair,limit:.2},false,8);
const guarded={...s.initial,handling:'personal',active:['cam','sweat']};
assert(run(guarded,false).p.wrapped);
assert(!run({...guarded,secured:false},false).p.wrapped);
assert(!run({...guarded,wrapped:false},false).p.wrapped);
const median=a=>{a.sort((x,y)=>x-y);return (a[3]+a[4])/2};
console.log('Passed geometry reuse, isolation, invalidation, restraint and eviction checks');
console.log('Median of 8 changed load/height pairs in Node '+process.version+
  ' (excluding rendering): '+median(cold).toFixed(1)+' ms cold, '+median(warm).toFixed(1)+' ms reused');
