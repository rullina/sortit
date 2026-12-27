'use strict';
const assert=require('node:assert/strict');
const run=require('./pile.js'),planner=require('../transport/solver.js'),fixtures=require('./fixtures.js');
const {start}=require('./collapse.cjs');
const bind=require('./show.js');
global.THREE=require('../transport/three.min.js');
global.catalog=planner.catalog;
require('../transport/gear.js');
require('../transport/textiles.js');
// Check the rendered non-camera geometry against other bodies' collision
// samples, independently of the clipping plane selection in the renderer.
let vertices=0,frames=0;
function checkSkins(sim){
 const dims=[54,24,34],geometry=bind(THREE,sim.bodies,dims);
 const skins=sim.bodies.map(b=>b.fixed?null:geometry.skin(b));
 const cell=(x,y,z)=>Math.floor(x/4)+16*Math.floor(y/4)+128*Math.floor(z/4);
 const blocks=sim.bodies.filter(b=>b.fixed);
 for(const i of process.argv.includes('--all')?sim.frames.keys():[0,10,36,62,95,165]){
  const f=sim.frames[i],planes=geometry.planesAt(f),hash=[];
  frames++;
  for(const b of sim.bodies)for(let n=b.start;n<b.start+b.count;n++){
   const j=3*n,x=f[j],y=f[j+1],z=f[j+2],r=b.r;
   for(let a=Math.floor((x-r)/4);a<=Math.floor((x+r)/4);a++)
    for(let c=Math.floor((y-r)/4);c<=Math.floor((y+r)/4);c++)
     for(let d=Math.floor((z-r)/4);d<=Math.floor((z+r)/4);d++)
      (hash[a+16*c+128*d]??=[]).push({x,y,z,r,b});
  }
  skins.forEach((obj,k)=>{
   if(!obj)return;
   obj.draw(f,planes);
   for(const mesh of obj.group.children){
    const p=mesh.geometry.attributes.position.array;
    vertices+=p.length/3;
    for(let j=0;j<p.length;j+=3){
     const x=p[j],y=p[j+1],z=p[j+2];
     assert(x>=0&&x<=dims[0]&&y>=0&&y<=dims[1]&&z>=0&&z<=dims[2]);
     for(const b of blocks)assert(b.p.some((v,t)=>Math.abs(v-p[j+t])>=b.size[t]/2));
     for(const q of hash[cell(x,y,z)]||[]){
      if(q.b===sim.bodies[k])continue;
      const a=x-q.x,b=y-q.y,c=z-q.z;
      if(a*a+b*b+c*c<q.r*q.r)assert.fail('Surface penetration from '+sim.bodies[k].id+' to '+q.b.id+' at frame '+i)
     }
    }
   }
  })
 }
}
const dist=(p,i,j)=>Math.hypot(p[3*i]-p[3*j],p[3*i+1]-p[3*j+1],p[3*i+2]-p[3*j+2]);
function examine(label,list,degrees){
 const before=JSON.stringify(list),opts={list,degrees},sim=run(opts);
 const b=sim.bodies.find(x=>x.panels&&['tee','stripe'].includes(x.id));
 assert(b,label);
 const {nx,nz,layers}=b.panels,width=b.n[0];
 assert.equal(b.count,nx*nz*layers);
 assert.equal(width,layers*nx);
 // Distinguish material opening from translation, tipping or compression.
 let peakGap=0,peakHinge=0;
 for(const p of sim.frames){
  let gap=0;
  for(let k=0;k<nz;k++){
   const first=b.start+k*width;
   gap+=dist(p,first,first+2*nx-1);
   for(let row=1;row<layers;row++){
    const edge=first+row*nx;
    peakHinge=Math.max(peakHinge,dist(p,edge,edge-1))
   }
  }
  peakGap=Math.max(peakGap,gap/nz);
 }
 assert(Math.abs(dist(sim.frames[0],b.start,b.start+2*nx-1)-2*b.r)<.001);
 assert(peakGap>2*b.r+1,label+' failed to open');
 assert(peakHinge<4*b.r,label+' torn crease');
 assert.equal(JSON.stringify(list),before);
 assert.deepEqual(run({...opts,finalOnly:true}).frames.at(-1),sim.frames.at(-1));
 checkSkins(sim);
 console.log(label,'layers',layers,'initial gap',+(2*b.r).toFixed(2),'peak mean gap',+peakGap.toFixed(2),'max hinge span',+peakHinge.toFixed(2),'cm');
}
examine('Edge release + turn',fixtures.release,180);
examine('Packed handoff',planner.plan(planner.initial).list,90);
examine('Secured camera',planner.plan({...planner.initial,handling:'personal'}).list,90);
const control=run({list:fixtures.probe});
assert.equal(control.bodies[0].count,start().tee.length);
assert(!control.bodies.some(b=>b.panels));
console.log('Independent probe unchanged');
console.log(vertices,'moving mesh vertex samples across',frames,'saved poses outside other collision proxies');
