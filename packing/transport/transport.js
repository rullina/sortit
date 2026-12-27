'use strict';
// Comparative screens on axis-aligned packing envelopes. No calibrated damage limits.
const settleTransport=typeof module!=='undefined'?require('./tumble.js').settlePacking:settlePacking;
function evaluateTransport(list,c,cache={}){
  const loadN=Math.max(0,c.loadKg??20)*9.81,fallM=Math.max(0,c.dropCm??60)/100;
  const dims=[c.W,c.H,c.D],faces=[['left','right'],['bottom','top'],['back','front']];
  const geometryKey=JSON.stringify([dims,c.settle!==false,c.crumple!==false,list.map(o=>[o.id,o.x,o.y,o.z,o.w,o.h,o.d,o.g,o.wrap,o.turn,o.fi,o.restrained])]);
  if(cache.key!==geometryKey){cache.key=geometryKey;cache.poses={}}
  const project=list=>list.map(o=>({
    id:o.id,kg:o.g*.001,pos:[o.x,o.y,o.z],size:[o.w,o.h,o.d],
    soft:['tee','stripe','jeans','socks','sweat','towel'].includes(o.id),
    wrap:o.id==='cam'&&o.wrap==='sweat'?2:0
  }));
  const cam=list.find(o=>o.id==='cam'),rigid=list.filter(o=>!['tee','stripe','jeans','socks','sweat','towel'].includes(o.id));
  const targets=cam?[cam]:rigid.length?rigid:list;
  const tests=[];
  function emit(face,type,rows,motion){
    let target=null,score=0;
    for(const t of targets){
      const r=rows[t.id];
      if(!target||r.score>score){target=t.id;score=r.score}
    }
    const empty={padCm:0,gapCm:0,forceN:0,pressureKPa:0,energyJ:0,hardId:null};
    tests.push({face,type,...(rows[target]||empty),target,score,items:rows,motion});
  }
  function buildProjection(a,face){
    const motion=settleTransport(list,c,face),items=project(motion.final);
    const u=(a+1)%3,v=(a+2)%3;
    const cuts=k=>[...new Set(items.flatMap(o=>[o.pos[k],o.pos[k]+o.size[k]]))].sort((l,r)=>l-r);
    const U=cuts(u),V=cuts(v),cells=[];
    const line=items.slice().sort((l,r)=>l.pos[a]-r.pos[a]);
    let stop=Infinity,start=Infinity;
    // Split at every projected edge. Each cell has a unique stack of objects.
    for(let i=1;i<U.length;i++){
      const x=(U[i-1]+U[i])*.5;
      const row=line.filter(o=>o.pos[u]<x&&x<o.pos[u]+o.size[u]);
      for(let j=1;j<V.length;j++){
        const z=(V[j-1]+V[j])*.5,stack=[];
        let gap=dims[a],soft=.3; // Assumed yielding lining already included in the envelope.
        for(const o of row){
          if(o.pos[v]>=z||z>=o.pos[v]+o.size[v])continue;
          stack.push(o);gap-=o.size[a];
          soft+=o.soft?o.size[a]:2*o.wrap;
        }
        if(!stack.length)continue;
        gap=Math.max(0,gap);
        const area=(U[i]-U[i-1])*(V[j]-V[j-1]);
        const limit=gap+.78*soft;
        cells.push({stack,gap,area,limit,force:0});
        stop=Math.min(stop,limit);start=Math.min(start,gap);
      }
    }
    return {motion,items,cells,start,stop};
  }
  for(let a=0;a<3;a++)for(let landing=0;landing<2;landing++){
    const face=faces[a][landing],u=(a+1)%3,v=(a+2)%3;
    const {motion,items,cells,start,stop}=cache.poses[face]??=buildProjection(a,face);
    // Closure against an opposing platen. Air carries no force. Invert the
    // textile strain law, solve the common stroke, then normalize roundoff.
    if(loadN&&cells.length){
      let lo=start,hi=stop,total=0;
      for(let n=0;n<36;n++){
        const mid=(lo+hi)/2;
        total=0;
        for(const b of cells){
          b.force=mid>b.gap?.36*b.area*(mid-b.gap)/(b.limit-mid):0;
          total+=b.force;
        }
        if(total<loadN)lo=mid;else hi=mid;
      }
      for(const b of cells)b.force*=loadN/total;
    }else for(const b of cells)b.force=0;
    for(let side=0;side<2;side++){
      const records={},rows={};
      for(const o of items)rows[o.id]={pad:0,gap:0,inv:0,force:0,contact:0,hardId:null,nearest:Infinity};
      for(const b of cells){
        let hard=null,edge=side?dims[a]:0,cloth=0;
        for(let n=0;n<b.stack.length;n++){
          const o=b.stack[side?b.stack.length-1-n:n],r=rows[o.id];
          const dist=Math.abs(edge-o.pos[a]-(side?o.size[a]:0));
          const pad=o.wrap+cloth+(hard?hard.wrap:0),gap=Math.max(0,dist-cloth);
          const fraction=b.area/(o.size[u]*o.size[v]);
          r.pad+=fraction*pad;r.gap+=fraction*gap;r.force+=b.force;
          // Uniform energy per projected area. Short local strokes matter
          // more than the same extra padding in already thick regions.
          r.inv+=fraction/(.3+.45*(pad+(o.soft?o.size[a]*.5:0)));
          if(hard){
            r.contact+=fraction/(1+pad);
            if(dist<r.nearest){r.hardId=hard.id;r.nearest=dist}
          }
          if(o.soft)cloth+=o.size[a];
          else{hard=o;edge=o.pos[a]+(side?0:o.size[a]);cloth=0}
        }
      }
      for(const o of items){
        const r=rows[o.id],area=o.size[u]*o.size[v],energy=o.kg*9.81*fallM;
        const record=(forceN,energyJ)=>{
          const pressureKPa=forceN*10/area;
          return {padCm:r.pad,gapCm:r.gap,forceN,pressureKPa,energyJ,hardId:r.hardId,
            score:pressureKPa*(1+r.contact)};
        };
        records[o.id]=side===landing?record(energy*100*r.inv,energy):record(r.force,0);
      }
      // A drop lands on the tested face. A press bears down from the opposite face.
      emit(faces[a][side],side===landing?'drop':'press',records,motion);
    }
  }
  return {score:Math.max(...tests.map(t=>t.score)),tests};
}
if(typeof module!=='undefined')module.exports={evaluateTransport};
