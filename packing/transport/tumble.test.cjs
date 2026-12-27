'use strict';
const assert=require('node:assert/strict');
const {settlePacking}=require('./tumble.js');
const {evaluateTransport}=require('./transport.js');
const {initial,plan,checkPlan}=require('./solver.js');
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const dims=o=>[o.w,o.h,o.d],center=o=>[o.x+o.w/2,o.y+o.h/2,o.z+o.d/2];
const sides=['left','right','bottom','top','back','front'];
let checked=0,rotations=0,samples=0;
// Independently replay path centres and projected widths at 13 points per arc.
// An enclosing AABB clear of neighbors is sufficient to rule out intersections.
function replay(list,c,motion){
 const items=new Map(list.map(o=>[o.id,{p:center(o),d:dims(o)}]));
 const extent=[c.W,c.H,c.D];
 let prev=0;
 for(const m of motion.moves){
   const o=items.get(m.id);
   assert.notEqual(m.id,'cam');assert(!list.find(v=>v.id===m.id).restrained);
   close(m.t0,prev);assert(m.t1>m.t0&&m.t1<=1);prev=m.t1;
   m.from.forEach((v,i)=>close(v,o.p[i]));
   let d,p;
   if(m.angle){close(m.angle,Math.PI/2);rotations++}
   const steps=m.angle?12:4;
   for(let step=0;step<=steps;step++){
     const t=step/steps;
     d=o.d.slice();
     if(m.fold){
       m.fold.before.forEach((v,i)=>close(v,o.d[i]));
       d=m.fold.after.map((v,i)=>o.d[i]+t*(v-o.d[i]));
     }
     p=m.from.map((v,i)=>v+t*(m.to[i]-v));
     if(m.angle){
       const axis=m.axis.findIndex(v=>v!==0),x=(axis+1)%3,y=(axis+2)%3;
       const co=Math.cos(m.angle*t),si=m.axis[axis]*Math.sin(m.angle*t);
       const a=m.from[x]-m.pivot[x],b=m.from[y]-m.pivot[y];
       p[x]=m.pivot[x]+co*a-si*b;p[y]=m.pivot[y]+si*a+co*b;
       d[x]=co*o.d[x]+Math.abs(si)*o.d[y];d[y]=co*o.d[y]+Math.abs(si)*o.d[x];
     }
     assert(p.every((v,i)=>v-d[i]/2>=-1e-6&&v+d[i]/2<=extent[i]+1e-6));
     for(const b of items.values())if(b!==o){
       assert(p.some((v,i)=>Math.abs(v-b.p[i])>=(d[i]+b.d[i])/2-1e-6),'swept volume collided');
     }
     samples++;
   }
   m.to.forEach((v,i)=>close(v,p[i]));o.p=p;o.d=d;
 }
 if(motion.moves.length)close(prev,1);
 assert.equal(motion.moved,new Set(motion.moves.map(m=>m.id)).size);
 assert.equal(motion.tipped,new Set(motion.moves.filter(m=>m.angle).map(m=>m.id)).size);
 for(const final of motion.final){
   const o=items.get(final.id);
   center(final).forEach((v,i)=>close(v,o.p[i]));dims(final).forEach((v,i)=>close(v,o.d[i]));
 }
 checked++;
}
const c={W:30,H:25,D:20,loadKg:20,dropCm:60};
const tower={id:'book',x:3,y:0,z:3,w:4,h:18,d:6,g:200};
const tip=settlePacking([tower],c,'front');
assert.equal(tip.tipped,1);replay([tower],c,tip);
// Restrict the free depth to the exact original depth. No rotation path is possible.
const boxed={...tower,z:0},tight={...c,D:6};
assert.equal(settlePacking([boxed],tight,'front').tipped,0);
const fixed={...tower,restrained:true};
assert.deepEqual(settlePacking([fixed],c,'top').final,[fixed]);
const support={id:'pouch',x:0,y:0,z:10,w:5,h:12,d:10,g:320,restrained:true};
const exposed={id:'tee',x:3,y:0,z:0,w:10,h:10,d:5,g:120};
const slip=settlePacking([support,exposed],c,'front');
assert(slip.moves.some(m=>m.id==='tee'&&!m.angle&&m.to[0]!==m.from[0]));
replay([support,exposed],c,slip);
const staticTest=evaluateTransport([tower],{...c,settle:false});
const dynamic=evaluateTransport([tower],c);
assert.notEqual(dynamic.tests.find(t=>t.type==='drop'&&t.face==='front').score,
 staticTest.tests.find(t=>t.type==='drop'&&t.face==='front').score);
const cache={};
for(const loadKg of [0,20,35,0]){
 const x={...c,loadKg};
 assert.deepEqual(evaluateTransport([tower],x,cache),evaluateTransport([tower],x));
}
for(const changes of [{},{handling:'personal'},{handling:'personal',H:21},{W:44,D:29},{W:58,H:26,D:37},
    {active:['cam','sweat','book','pouch','tee'],handling:'personal'}, {opening:46.5,mouth:25.5},{active:[]}]){
 const cfg={...structuredClone(initial),...changes},p=plan(cfg);
 checkPlan(p,cfg);
 for(const option of p.transport.options){
   const before=structuredClone(option.list);
   for(const test of option.tests){
     const idx=sides.indexOf(test.face),gravity=sides[idx^(test.type==='press'?1:0)];
     const motion=settlePacking(option.list,cfg,gravity);
     assert.deepEqual(test.motion,motion);replay(option.list,cfg,motion);
     // Recompute from the settled pose with motion disabled: forces must agree.
     const old=evaluateTransport(motion.final,{...cfg,settle:false}).tests.find(t=>t.type===test.type&&t.face===test.face);
     assert.deepEqual(test.items,old.items);close(test.score,old.score);
   }
   assert.deepEqual(option.list,before);
 }
}
assert(rotations>1);
console.log('Passed',checked,'settled scenarios,',rotations,'quarter turns and',samples,'collision samples');
