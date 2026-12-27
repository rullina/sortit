'use strict';
const assert=require('node:assert/strict'),run=require('./pile'),path=require('./shake');
const {release}=require('./fixtures');
const {initial,plan}=require('../transport/solver');
let total=0,peak=0;
for(const [kit,list] of Object.entries({release,personal:plan({...initial,handling:'personal'}).list,handoff:plan({...initial,handling:'unknown'}).list})){
 const travel=[];
 for(const kind of ['carry','car','throw']){
  const track=path(kind,21,1.5);
  assert.deepEqual(track,path(kind,21,1.5));
  assert.notDeepEqual(track,path(kind,22,1.5));
  const spec={list,degrees:0,path:track};
  const result=run(spec);
  peak=Math.max(peak,result.contactError);
  assert(result.contactError<.001,kind+' '+result.contactError);
  assert.equal(result.frames.length,166);
  assert.equal(result.poses.length,166);
  const step=run({list,live:track[0],degrees:0});
  let distance=0;
  for(let s=1;s<=330;s++){
   const frame=step(track[s]);
   if(s%2)continue;
   total++;
   const prev=result.frames[s/2-1];
   assert(frame.every((x,i)=>Number.isFinite(x)&&x===result.frames[s/2][i]));
   for(let i=0;i<frame.length;i+=3)distance+=Math.hypot(frame[i]-prev[i],frame[i+1]-prev[i+1],frame[i+2]-prev[i+2])/(frame.length/3)
  }
  travel.push(distance.toFixed(1));
  const again=run({...spec,initial:result.frames.at(-1)});
  assert(again.contactError<.001);
  assert(again.frames[0].every((v,i)=>Math.abs(v-result.frames.at(-1)[i])<.001))
 }
 console.log(kit,travel);
 assert.equal(new Set(travel).size,3)
}
console.log('Matched live and replay frames',total,'peak overlap',peak)
const side=[0,-1,0,1,0,0,0,0,1,0,0,0];
const rotated=path('car',14,.6,side);
for(const i of [0,330])assert(rotated[i].every((v,k)=>v===side[k]));
assert(run({list:release,path:rotated,degrees:0}).contactError<.001);
assert.throws(()=>path('invalid'));
