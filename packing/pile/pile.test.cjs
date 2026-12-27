'use strict';
const assert=require('node:assert/strict'),run=require('./pile'),probe=require('./probe.cjs');
const planner=require('../transport/solver'),fixtures=require('./fixtures');
const {abs,min,max}=Math;
for(const id of ['personal','handoff'])fixtures[id]=planner.plan({...planner.initial,handling:id==='personal'?id:'unknown'}).list;

const control=probe();
assert.deepEqual(control.failures,[]);
console.log('Independent probe',control);
const mean=(f,b,a)=>{
 let x=0;
 for(let i=b.start;i<b.start+b.count;i++)x+=f[3*i+a];
 return x/b.count
};
let runs=0,frames=0,bad=0,overlap=0,finalOverlap=0;
for(const [name,list] of Object.entries(fixtures)){
 const before=JSON.stringify(list);
 for(const degrees of [0,-90,90,180])for(const seconds of (degrees?[.6,1.2,1.8]:[1.2]))for(const grip of [.18,.55,.78]){
  const opts={list,degrees,seconds,grip};
  const result=run(opts),tee=result.bodies.find(b=>b.id==='tee'),block=result.bodies.find(b=>b.fixed);
  runs++;
  if(block){
   const original=list.find(v=>v.id==='cam');
   assert.deepEqual(block.p,[original.x+original.w/2,original.y+original.h/2,original.z+original.d/2]);
   assert.equal(block.count,0)
  }
  for(const f of result.frames){
   frames++;
   for(const b of result.bodies)for(let i=b.start;i<b.start+b.count;i++){
    const x=f[3*i],y=f[3*i+1],z=f[3*i+2];
    if(!(x>=b.r-1e-5&&x<=54-b.r+1e-5&&y>=b.r-1e-5&&y<=24-b.r+1e-5&&z>=b.r-1e-5&&z<=34-b.r+1e-5))bad++;
    if(block)overlap=max(overlap,min(block.size[0]/2+b.r-abs(x-block.p[0]),block.size[1]/2+b.r-abs(y-block.p[1]),block.size[2]/2+b.r-abs(z-block.p[2])))
   }
  }
  if(seconds!==1.2||grip!==.55)continue;
  const final=result.frames.at(-1);
  if(name==='release'&&degrees===0){
   const axis=(f,i)=>[0,1,2].map(a=>f[3*i+a]-f[3*(i+8)+a]);
   const up=f=>abs(axis(f,0)[1])/Math.hypot(...axis(f,0));
   assert(up(result.frames[0])>.9&&up(final)<.6);
   const start=mean(result.frames[0],tee,1),end=mean(final,tee,1);
   assert(start-end>6);console.log('Free release',start,end,up(final));
   assert.deepEqual(run(opts).frames,result.frames)
  }
  if(name==='handoff'&&degrees===90){
   const opposite=run({...opts,degrees:-90}).frames.at(-1);
   assert(mean(final,tee,0)-mean(opposite,tee,0)>10);
   const stopped=result.frames[Math.ceil((seconds+.24)*result.rate)];
   assert(stopped.some((v,i)=>abs(v-final[i])>.5))
  }
  // Residual inter-item particle overlap after the last projection.
  const bodies=result.bodies;
  for(const [k,b] of bodies.entries())for(const c of bodies.slice(k+1)){
   for(let i=b.start;i<b.start+b.count;i++)for(let j=c.start;j<c.start+c.count;j++){
    const delta=b.r+c.r-Math.hypot(final[3*i]-final[3*j],final[3*i+1]-final[3*j+1],final[3*i+2]-final[3*j+2]);
    finalOverlap=max(finalOverlap,delta)
   }
  }
 }
 assert.equal(JSON.stringify(list),before)
}
console.log({runs,frames,bad,overlap,finalOverlap});
assert.equal(bad,0);assert(overlap<.01);assert(finalOverlap<1);
