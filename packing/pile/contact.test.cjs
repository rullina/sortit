'use strict';
// Independent sweep on the exported Float32 snapshots. Test every cross-body
// pair and every non-neighbor within a garment, including folded panels.
const assert=require('node:assert/strict');
const run=require('./pile.js'),fixtures=require('./fixtures.js');
const planner=require('../transport/solver.js');
const eps=.001,base=[54,24,34];
const kits={...fixtures};
for(const key of ['handoff','personal']){
 const c={...planner.initial,handling:key==='personal'?key:'unknown'};
 kits[key]=planner.plan(c).list;
}
let count=0,frames=0,cross=0,self=0,obstacle=0,wall=0,peak=0;
function validate(opts,compare=false){
 const result=run(opts),D=opts.dims||base,proxies=[],fixed=result.bodies.filter(b=>b.fixed);
 const before=[cross,self,obstacle,wall];
 count++;
 if(compare){
  const compact=run({...opts,finalOnly:true});
  assert.equal(compact.frames.length,1);
  assert.deepEqual(compact.frames[0],result.frames.at(-1));
  assert.equal(compact.angles[0],result.angles.at(-1));
  assert.equal(compact.contactError,result.contactError);
 }
 for(const b of result.bodies){
  const [nx,ny]=b.n;
  for(let k=0;k<b.count;k++){
   proxies.push({b,r:b.r,i:(b.start+k)*3,u:k%nx,v:Math.floor(k/nx)%ny,w:Math.floor(k/(nx*ny)),x:0});
  }
 }
 const largest=Math.max(...proxies.map(o=>o.r),0);
 for(const p of result.frames){
  frames++;
  for(const a of proxies){
   const i=a.i;a.x=p[i];
   for(let j=0;j<3;j++)wall=Math.max(wall,a.r-p[i+j],p[i+j]+a.r-D[j]);
   for(const b of fixed){
    let inside=Infinity;
    for(let j=0;j<3;j++)inside=Math.min(inside,b.size[j]*.5+a.r-Math.abs(p[i+j]-b.p[j]));
    obstacle=Math.max(obstacle,inside)
   }
  }
  proxies.sort((a,b)=>a.x-b.x);
  for(let i=0;i<proxies.length;i++){
   const a=proxies[i];
   for(let j=i+1;j<proxies.length;j++){
    const b=proxies[j],dx=b.x-a.x;
    if(dx>a.r+largest)break;
    const dy=p[a.i+1]-p[b.i+1],dz=p[a.i+2]-p[b.i+2],d=dx*dx+dy*dy+dz*dz;
    if(d>=(a.r+b.r)**2)continue;
    const over=a.r+b.r-Math.sqrt(d);
    if(a.b!==b.b)cross=Math.max(cross,over);
    else if(!a.b.rigid&&Math.max(Math.abs(a.u-b.u),Math.abs(a.v-b.v),Math.abs(a.w-b.w))>1)self=Math.max(self,over)
   }
  }
 }
 peak=Math.max(peak,result.contactError);
 const bad=[cross,self,obstacle,wall].some((d,i)=>d>before[i]&&d>=eps);
 if(bad||!(result.contactError<eps))console.error('Contact violation',opts.label,opts.degrees,opts.seconds,opts.grip,{cross,self,obstacle,wall,error:result.contactError});
}
for(const [label,list] of Object.entries(kits)){
 for(const degrees of [0,-90,90,180])for(const seconds of (degrees?[.6,1.2,1.8]:[1.2]))for(const grip of [.18,.55,.78]){
  validate({label,list,degrees,seconds,grip},seconds===1.2&&grip===.55&&degrees===90);
 }
}
for(const dims of [[25,8,18],[95,58,60],[44,21,31]]){
 const list=[{id:'book',x:0,y:0,z:0,w:20,h:2,d:14,g:235,fi:0}];
 validate({label:'thin-book',list,dims,degrees:180},true);
}
console.log({count,frames,cross,self,obstacle,wall,peak});
assert(Math.max(cross,self,obstacle,wall,peak)<eps,'Residual contact above 0.001 cm');
assert(Math.abs(peak-Math.max(cross,self,obstacle,wall))<1e-9,'Reported and measured peak differ');
// Deliberately infeasible input must produce a visible error for the planner.
const blocked=run({list:[
 {id:'cam',x:0,y:0,z:0,w:18,h:15,d:12,g:1100},
 {id:'socks',x:0,y:0,z:0,w:13,h:7,d:8,g:86}
],dims:[18,15,12],degrees:0,finalOnly:true});
assert(blocked.contactError>eps,'Impossible fixed-case occupancy was accepted');
