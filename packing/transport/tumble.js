'use strict';
// cm. Gravity points at the nominated bag wall. Original packing poses are immutable.
function settlePacking(list,c,face){
  const dims=[c.W,c.H,c.D],eps=1e-7;
  const sides={left:[0,-1],right:[0,1],bottom:[1,-1],top:[1,1],back:[2,-1],front:[2,1]};
  const boxes=list.map(o=>({id:o.id,pos:[o.x,o.y,o.z],size:[o.w,o.h,o.d],locked:o.id==='cam'||o.restrained===true}));
  const center=o=>o.pos.map((p,i)=>p+o.size[i]*.5);
  const moves=[],moved=new Set(),tipped=new Set(),travel=new Map();
  let elapsed=0;
  function record(o,from,pivot=null,axis=[0,1,0]){
    const to=center(o),angle=pivot?Math.PI*.5:0;
    const length=Math.hypot(to[0]-from[0],to[1]-from[1],to[2]-from[2])*(pivot?Math.PI/Math.sqrt(8):1);
    const t0=elapsed;
    elapsed+=Math.sqrt(length);
    moves.push({id:o.id,from,to,angle,axis,pivot,t0,t1:elapsed});
    moved.add(o.id);if(pivot)tipped.add(o.id);
    travel.set(o.id,(travel.get(o.id)||0)+length);
  }
  function clear(o,p,d){
    for(let j=0;j<3;j++)if(p[j]<-eps||p[j]+d[j]>dims[j]+eps)return false;
    outer:for(const b of boxes){
      if(o===b)continue;
      for(let j=0;j<3;j++)if(p[j]+d[j]<=b.pos[j]+eps||p[j]>=b.pos[j]+b.size[j]-eps)continue outer;
      return false;
    }
    return true;
  }
  function stage(name){
    const [a,sign]=sides[name],u=(a+1)%3,v=(a+2)%3;
    const floor=o=>sign===1?dims[a]-o.pos[a]-o.size[a]:o.pos[a];
    const overlap=(o,b,k)=>o.pos[k]+o.size[k]>b.pos[k]+eps&&b.pos[k]+b.size[k]>o.pos[k]+eps;
    function room(o){
      let gap=floor(o);
      if(gap<=eps)return 0;
      for(const b of boxes){
        if(b===o||!overlap(o,b,u)||!overlap(o,b,v))continue;
        const g=sign>0?b.pos[a]-o.pos[a]-o.size[a]:o.pos[a]-b.pos[a]-b.size[a];
        if(g>=-eps&&g<gap)gap=g;
      }
      return gap;
    }
    // A small lateral slip can let an overhanging item descend past its support.
    // Only choose paths whose entire swept rectangle is clear and which lose height.
    function slide(o){
      if(floor(o)<eps)return false;
      const touching=boxes.filter(b=>o!==b&&Math.abs(floor(o)-floor(b)-b.size[a])<eps&&
        overlap(o,b,u)&&overlap(o,b,v));
      if(!touching.length)return false;
      let best=null;
      for(const j of [u,v])for(const s of [-1,1]){
        let dist=0;
        for(const b of touching)dist=Math.max(dist,s>0?b.pos[j]+b.size[j]-o.pos[j]:o.pos[j]+o.size[j]-b.pos[j]);
        if(dist<=eps||dist>o.size[j]*.5+eps)continue;
        const p=o.pos.slice(),d=o.size.slice();
        if(s<0)p[j]-=dist;
        d[j]+=dist;
        if(!clear(o,p,d))continue;
        const old=o.pos[j];o.pos[j]+=s*dist;
        const gain=room(o);o.pos[j]=old;
        if(gain>.1&&(!best||gain>best.gain))best={j,delta:s*dist,gain};
      }
      if(!best)return false;
      const from=center(o);o.pos[best.j]+=best.delta;record(o,from);
      return true;
    }
    // Quarter turns pivot about a bottom edge. Require clearance over the
    // entire swept arc, including the raised far corner, not only at the end.
    function tip(o){
      const h=o.size[a];
      let choice=null;
      for(const j of [u,v]){
        const w=o.size[j];
        if(h<=1.15*w||choice&&choice.w<=w)continue;
        const diagonal=Math.hypot(h,w);
        for(const s of [-1,1]){
          const p=o.pos.slice(),d=o.size.slice();
          d[a]=diagonal;
          if(sign>0)p[a]-=diagonal-h;
          d[j]=w+h;
          if(s<0)p[j]-=h;
          if(clear(o,p,d)){choice={j,s,w};break}
        }
      }
      if(!choice)return false;
      const {j,s,w}=choice,from=center(o),pivot=from.slice(),axis=[0,0,0];
      pivot[a]+=sign*h/2;pivot[j]+=s*w/2;
      // Cross product of the local up vector and direction of fall.
      axis[3-a-j]=(j===u?-1:1)*sign*s;
      if(sign>0)o.pos[a]+=h-w;
      o.pos[j]+=s>0?w:-h;
      o.size[a]=w;o.size[j]=h;
      record(o,from,pivot,axis);
      return true;
    }
    const order=boxes.filter(o=>!o.locked),turned=new Set();
    for(let pass=0;pass<=boxes.length;pass++){
      order.sort((l,r)=>floor(l)-floor(r));
      let changed=false;
      for(const o of order){
        const gap=room(o);
        if(gap>eps){
          const from=center(o);o.pos[a]+=sign*gap;record(o,from);changed=true;
        }
        if(name==='bottom')continue;
        if(slide(o)){
          const from=center(o);o.pos[a]+=sign*room(o);record(o,from);changed=true;
        }
        if(!turned.has(o)&&tip(o)){turned.add(o);changed=true}
      }
      if(!changed)break;
    }
  }
  let halfway=null;
  if(c.settle!==false){
    // Fix one reproducible roll path for a 180° inversion.
    if(face==='top'){stage('right');halfway=elapsed}
    stage(face);
  }
  for(const m of moves){m.t0/=elapsed;m.t1/=elapsed}
  const final=boxes.map(({pos:[x,y,z],size:[w,h,d]},i)=>({...list[i],x,y,z,w,h,d}));
  const midpoint=halfway!=null&&elapsed>0?halfway/elapsed:null;
  return {moves,moved:moved.size,tipped:tipped.size,midpoint,maxTravelCm:Math.max(0,...travel.values()),final};
}
if(typeof module!=='undefined')module.exports={settlePacking};
