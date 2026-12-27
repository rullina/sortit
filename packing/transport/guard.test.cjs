'use strict';
const assert=require('node:assert/strict'),s=require('./solver.js');
let passed=0;
const run=(c={},width=21)=>{
 const conf={...structuredClone(s.initial),...c};
 const p=s.plan(conf,width);
 s.checkPlan(p,conf);
 assert.deepEqual(p.list.map(o=>o.id).concat(p.miss,p.wrapped?["sweat"]:[]).sort(),conf.active.slice().sort());
 const cam=p.list.find(o=>o.id==='cam');
 for(let [i,a] of p.list.entries()){
   const dx=Math.max(0,(conf.W-conf.opening)/2),dz=Math.max(0,(conf.D-conf.mouth)/2);
   assert(a.x>=dx&&a.z>=dz&&a.x+a.w<=conf.W-dx&&a.z+a.d<=conf.D-dz&&a.y+a.h<=conf.H-1.5);
   for(let b of p.list.slice(0,i))if(s.cross(a,b))assert(a.y>=b.y+b.h&&!b.topOnly)
 }
 assert(p.mass<=conf.limit*1000+.01);
 assert.equal(p.mass,conf.active.filter(id=>!p.miss.includes(id)).reduce((n,id)=>n+s.catalog[id].g,0));
 assert.equal(p.wrapped,!!cam);
 if(cam){
   assert(conf.secured&&conf.wrapped&&conf.handling==='personal'&&conf.active.includes('sweat')&&cam.wrap==='sweat'&&cam.lens==='inward'&&cam.base==='down'&&cam.topOnly);
   assert(Math.min(cam.x,cam.z,conf.W-cam.x-cam.w,conf.D-cam.z-cam.d)>=2);
   assert(cam.y===0&&cam.y+cam.h<=conf.H-3);
   assert.equal(cam.g,s.catalog.cam.g+s.catalog.sweat.g);
   assert.deepEqual([cam.w,cam.d,cam.h],cam.turn?[19,22,16]:[22,19,16]);
   assert.equal(cam.support,1);assert.equal(s.rollPath(p.list),0);
   for(let o of p.list.filter(o=>['book','pouch','bottle'].includes(o.id))){
    assert(Math.max(o.x-cam.x-cam.w,cam.x-o.x-o.w,o.z-cam.z-cam.d,cam.z-o.z-o.d,o.y-cam.y-cam.h,cam.y-o.y-o.h)>=2)
   }
 }
 passed++;return p
};
const personal={handling:'personal'};
const handoff=run();assert.equal(handoff.list.length,8);assert.equal(handoff.mass,2718);assert.equal(handoff.peak,15);assert.deepEqual(handoff.miss,['cam']);assert.deepEqual(handoff,run());
let p=run(personal);assert.equal(p.list.length,8);assert.equal(p.mass,3818);assert.equal(p.peak,16);assert(p.wrapped);
assert.deepEqual(p,run(personal));
for(let conf of [{secured:false},{wrapped:false},{locks:{sweat:0}},{handling:'unknown'},{H:18},{opening:19,mouth:20},{active:['cam']},{active:['cam','bottle','socks']},{limit:.99},{limit:1.58}])assert(run({...personal,...conf}).miss.includes('cam'));
for(let f of [0,1,2])for(let goal of ['reach','low','smooth']){
 let r=run({goal,locks:{tee:f}});assert.equal(r.index,f)
}
for(let mutate of [
 c=>c.lens='up',c=>c.wrap=null,c=>c.lens='down',c=>c.base='up',c=>c.topOnly=false,c=>c.x=0,c=>c.y=1,c=>c.z=0,c=>c.y=10,c=>c.support=.72,c=>c.turn=3]){
 let copy=structuredClone(p);mutate(copy.list.find(o=>o.id==='cam'));assert.throws(()=>s.checkPlan(copy,{...s.initial,...personal}));passed++
}
assert.throws(()=>s.checkPlan(p,{...s.initial,...personal,secured:false}));passed++;
const cam=p.list.find(o=>o.id==='cam'),b=p.list.find(o=>o.id==='bottle');
assert(s.rollPath([cam,{...b,x:cam.x,z:cam.z+cam.d+3,y:cam.y,turn:0}])>0);passed++;
let seed=20261227;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(let i=0;i<75;i++){
 const W=34+Math.floor(28*rand()),D=23+Math.floor(16*rand());
 run({W,D,H:16+Math.floor(17*rand()),opening:W-Math.floor(7*rand()),mouth:D-Math.floor(6*rand()),active:s.kit.map(o=>o.id).filter(id=>id==='cam'||rand()<.72),goal:['smooth','low','reach'][i%3],limit:1+Math.round(rand()*5),secured:i%6!==0,handling:i%3?'personal':'unknown',wrapped:i%5!==0},10);
}
console.log('Passed',passed,'checks');
