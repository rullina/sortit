'use strict';
// Rank the viable shortlist with the same gravity trajectories used for replay.
// Quantities here are comparison features, never measured damage probabilities.
function pileMeasure(spec,simulate){
 const {list,dims}=spec;
 return [90,-90,180,-180].map(degrees=>{
  const run=simulate({...spec,degrees,seconds:1.2,grip:.55,finalOnly:true});
  const p=run.frames.at(-1),bodies=run.bodies;
  if(!p||!p.every(Number.isFinite)||!Number.isFinite(run.contactError)||run.contactError>.001)
   throw Error('Unresolved pile contacts');
  const axis=Math.abs(degrees)===180?1:0,side=degrees===-90?-1:1;
  const x=(axis+1)%3,y=(axis+2)%3;
  const fixed=bodies.find(b=>b.id==='cam');
  const targets=fixed?[fixed]:bodies.filter(b=>b.rigid);
  const diagonal=Math.hypot(...dims);
  let drift=0,weight=0;
  for(const b of bodies){
   if(!b.count)continue;
   const mean=[0,0,0];
   for(let j=b.start;j<b.start+b.count;j++)for(let i=0;i<3;i++)mean[i]+=p[3*j+i]/b.count;
   drift+=b.g*Math.hypot(...mean.map((v,i)=>v-b.p[i]));
   weight+=b.g;
  }
  drift/=Math.max(1,weight);
  // Sample the lower face of each hard target. At each patch, find the
  // first supporting particle below it. Unoccupied air contributes no padding.
  let bare=0,hard=0,patches=0;
  for(const target of targets){
   const surface=new Map();
   const key=(u,v)=>Math.floor(u)*128+Math.floor(v);
   if(target.fixed){
    for(let u=.5;u<target.size[x];u++)for(let v=.5;v<target.size[y];v++){
     const a=target.p[x]-target.size[x]/2+u,b=target.p[y]-target.size[y]/2+v;
     surface.set(key(a,b),[a,b,side*target.p[axis]+target.size[axis]/2])
    }
   }else for(let j=target.start;j<target.start+target.count;j++){
    const a=p[j*3+x],b=p[j*3+y],d=side*p[j*3+axis]+target.r,k=key(a,b);
    if(!surface.has(k)||surface.get(k)[2]<d)surface.set(k,[a,b,d])
   }
   for(const [a,b,d] of surface.values()){
    let distance=Infinity,firm=false;
    for(const s of bodies){
     if(s===target)continue;
     for(let j=s.start;j<s.start+s.count;j++){
      const dz=side*p[3*j+axis]-d;
      if(dz<0)continue;
      const r2=s.r*s.r-(p[3*j+x]-a)**2-(p[3*j+y]-b)**2;
      if(r2<0)continue;
      const gap=dz-Math.sqrt(r2);
      if(gap<distance){distance=gap;firm=s.rigid}
     }
    }
    patches++;
    if(distance===Infinity||firm)bare++;
    if(firm&&distance<.5)hard++;
   }
  }
  bare/=Math.max(1,patches);hard/=Math.max(1,patches);
  const penalty=.40*bare+.35*hard+.25*drift/diagonal;
  return {degrees,drift,bare,hard,patches,penalty,contactError:run.contactError}
 })
}
function pileInput(o,c){
 return {dims:[c.W,c.H,c.D],list:o.list.map(({id,fi,turn,g,x,y,z,w,h,d,wrap,restrained})=>({id,fi,turn,g,x,y,z,w,h,d,wrap,restrained}))}
}
function applyPiles(base,c,measures,validate){
 const tr=base.transport;
 if(measures.length!==tr.options.length)throw Error('Incomplete shortlist');
 const ranked=tr.options.map((o,i)=>{
  const turns=measures[i];
  if(turns.length!==4||turns.some((t,j)=>t.degrees!==[90,-90,180,-180][j]||!Number.isFinite(t.penalty)))throw Error('Missing roll');
  const worst=turns.reduce((a,b)=>a.penalty>=b.penalty?a:b);
  const avg=turns.reduce((v,t)=>v+t.penalty,0)/4;
  const multiplier=1+.35*worst.penalty+.15*avg;
  return {...o,baseScore:o.score,score:o.score*multiplier,pile:{turns,worst,multiplier,original:i}}
 }).sort((a,b)=>a.score-b.score||a.pile.original-b.pile.original);
 const winner=ranked[0];
 const out={...base,...winner.placement,index:winner.index,wrapped:winner.wrapped,
  transport:{...tr,options:ranked,pileCount:ranked.length*4,changed:winner.pile.original!==0}};
 validate(out,c);
 return out
}
function canSimulate(base){
 return base.list.some(v=>v.id!=='cam'&&!v.restrained)&&base.transport.options.length>0
}
if(typeof module!=='undefined'){
 const s=require('./solver.js'),sim=require('../pile/pile.js');
 function planWithPile(c,width=21){
  const base=s.plan(c,width);
  if(!canSimulate(base))return base;
  return applyPiles(base,c,base.transport.options.map(o=>pileMeasure(pileInput(o,c),sim)),s.checkPlan)
 }
 module.exports={pileInput,pileMeasure,applyPiles,planWithPile,canSimulate}
}
