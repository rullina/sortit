'use strict';
const assessTransport=typeof module!=='undefined'?require('./transport.js').evaluateTransport:evaluateTransport;
// Packing coordinates are in cm. W and D lie on the base, y is height above the lining.
const kit=[
 {id:'tee',name:'Cotton T-shirt',g:184,forms:[['Flat fold',23,17,4,0],['Roll',21,8,8,1],['Compact fold',15,13,7,3]],kind:'cloth'},
 {id:'jeans',name:'Denim jeans',g:720,forms:[['Folded',25,18,7,0],['Thirds',20,16,10,1]],kind:'cloth'},
 {id:'sweat',name:'Sweatshirt',g:490,forms:[['Folded',25,20,8,0],['Roll',24,14,14,1]],kind:'cloth'},
 {id:'stripe',name:'Striped T-shirt',g:162,forms:[['Flat fold',22,16,4,0],['Roll',19,8,8,1],['Compact fold',14,13,7,3]],kind:'cloth'},
 {id:'towel',name:'Travel towel',g:302,forms:[['Roll',24,10,10,0],['Folded',22,16,7,1]],kind:'cloth'},
 {id:'cam',name:'Camera',g:1100,forms:[['Padded case',18,15,12,0]],kind:'fragile'},
 {id:'bottle',name:'Water bottle',g:312,forms:[['Empty · capped',23,8,8,0]],kind:'round'},
 {id:'pouch',name:'Wash bag',g:462,forms:[['Zipped',17,11,8,0]],kind:'case'},
 {id:'socks',name:'Crew socks',g:86,forms:[['Paired roll',13,8,7,0]],kind:'cloth'},
 {id:'book',name:'Notebook',g:235,forms:[['Flat',20,14,2,0]],kind:'book'}
];
const catalog=Object.fromEntries(kit.map(o=>[o.id,o]));
const initial={W:54,D:34,H:24,opening:54,mouth:34,limit:6,goal:'low',first:'cam',handling:'unknown',secured:true,wrapped:true,locks:{},active:kit.slice(0,9).map(i=>i.id),loadKg:20,dropCm:60};
const wrapThickness=2;
function canBundle(c){
 return c.handling==='personal'&&c.secured===true&&c.wrapped===true&&c.active.includes('cam')&&c.active.includes('sweat')&&c.locks.sweat==null
}
// Design clearances, not impact ratings. The camera box includes a fitted, closed, padded case.
const protection={side:2,top:3,hard:2};
function cameraGap(a,b){
 return Math.max(a.x-b.x-b.w,b.x-a.x-a.w,a.z-b.z-b.d,b.z-a.z-a.d,a.y-b.y-b.h,b.y-a.y-a.h)
}
function cameraAllowed(o,list,c){
 if(o.id==='cam'){
  if(!(c.bundle||canBundle(c))||c.handling!=='personal'||!c.secured||!c.wrapped||o.wrap!=='sweat'||o.lens!=='inward'||o.base!=='down'||o.y!==0||o.y+o.h>c.H-protection.top||
     Math.min(o.x,o.z,c.W-o.x-o.w,c.D-o.z-o.d)<protection.side)return false;
  if(list.some(p=>p.id!=='cam'&&catalog[p.id].kind!=='cloth'&&cameraGap(p,o)<protection.hard))return false;
 }else if(catalog[o.id].kind!=='cloth'&&list.some(p=>p.id==='cam'&&cameraGap(p,o)<protection.hard))return false;
 return true
}
const cross=(a,b)=>Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)&&Math.min(a.z+a.d,b.z+b.d)>Math.max(a.z,b.z);
function variant(id,fi,turn){
 const item=catalog[id],f=item.forms[fi];
 const pad=id==='cam'?2*wrapThickness:0;
 return {id,fi,turn,w:f[turn?2:1]+pad,d:f[turn?1:2]+pad,h:f[3]+pad,g:item.g+(id==='cam'?catalog.sweat.g:0),label:f[0],fold:f[4],...(id==='cam'?{lens:'inward',base:'down',wrap:'sweat'}:{}),topOnly:id==='cam'||id==='bottle'||id==='socks'||f[0]==='Roll'||id==='pouch'}
}
function optionsFor(c,id){
 let opts=[];
 if(id==='cam'&&(!c.bundle||!c.secured||!c.wrapped||c.handling!=='personal'))return opts;
 for(let i=0;i<catalog[id].forms.length;i++){
   if(c.locks[id]!=null&&c.locks[id]!==i)continue;
   for(let t=0;t<2;t++){
     const u=variant(id,i,t);
     if(u.w<=Math.min(c.W,c.opening)&&u.d<=Math.min(c.D,c.mouth)&&u.h<=c.H-1.5)opts.push(u)
   }
 }
 return opts
}
function stability(list,w,d,h,x,z,y,cand){
 if(y===0)return 1;
 if(cand.id==='jeans'&&y>8)return 0;
 let area=0,center=false,minX=1e4,maxX=0,minZ=1e4,maxZ=0;
 for(const p of list){
   const l=Math.max(x,p.x),r=Math.min(x+w,p.x+p.w),b=Math.max(z,p.z),t=Math.min(z+d,p.z+p.d);
   if(r<=l||t<=b)continue;
   if(p.topOnly)return 0;
   if(p.y+p.h!==y)continue;
   if(cand.g>=700&&p.id!=='jeans'&&p.id!=='sweat'&&p.id!=='book')return 0;
   if(l<=x+w/2&&r>=x+w/2&&b<=z+d/2&&t>=z+d/2)center=true;
   area+=(r-l)*(t-b);
   minX=Math.min(minX,l);maxX=Math.max(maxX,r);minZ=Math.min(minZ,b);maxZ=Math.max(maxZ,t)
 }
 const f=area/(w*d);
 const eps=1e-8;
 if(!center||f+eps<(cand.id==='cam'?.94:cand.g>=400?.81:.71))return 0;
 if(minX-x>w*.255+eps||x+w-maxX>w*.255+eps||minZ-z>d*.255+eps||z+d-maxZ>d*.255+eps)return 0;
 return f
}
function anchors(ps,key,size,max,span){
 const a=[0,max-span];
 for(const p of ps){
   let l=p[key],r=l+p[size];
   if(l>=span)a.push(l-span);if(r+span<=max)a.push(r);
   if(l+span<=max)a.push(l);if(r>=span)a.push(r-span);
 }
 if(ps.length===0||span>=max*.75)a.push(Math.floor((max-span)/2));
 return [...new Set(a)]
}
function signature(ps){
 let sig='';
 for(const p of ps)sig+=p.id+p.fi+p.turn+':'+p.x+','+p.z+','+p.y+';';
 return sig
}
function tryOrder(c,opts,ids,width,count,branch){
 const W=c.W,D=c.D,top=c.H-1.5;
 let beam=[{list:[],miss:[],mass:0,peak:0,vol:0,mx:0,mz:0,my:0,creases:0,under:0,contact:0,offset:0,score:0}];
 const quick=c.goal==='reach',smooth=c.goal==='smooth';
 for(let index=0;index<ids.length;index++){
   let id=ids[index],next=[];
   for(const src of beam){
     let best=[];
     const itemMass=opts[id][0]?.g??catalog[id].g;
     if(src.mass+itemMass<=c.limit*1000+.01){
      for(const o of opts[id]){
       const {w,d,h}=o;
       let xx=anchors(src.list,'x','w',W,w),zz=anchors(src.list,'z','d',D,d);
       if(id==='cam'){
        const safeAnchors=(values,max,span)=>[...new Set([2,max-span-2,Math.floor((max-span)/2),...values])].filter(n=>n>=2&&n+span<=max-2);
        xx=safeAnchors(xx,W,w);zz=safeAnchors(zz,D,d)
       }
       for(let x of xx)for(let z of zz){
         count.checked++;
         let y=0,bad=false,buried=0;
         for(const p of src.list){
           if(x>=p.x+p.w||p.x>=x+w||z>=p.z+p.d||p.z>=z+d)continue;
           if(p.topOnly){bad=true;break}
           if(p.id===c.first)buried++;
           y=Math.max(y,p.y+p.h)
         }
         if(bad||y+h>top)continue;
         if((id==='cam'||catalog[id].kind!=='cloth')&&!cameraAllowed({...o,x,y,z},src.list,c))continue;
         let fraction=stability(src.list,w,d,h,x,z,y,o);
         if(!fraction)continue;
         count.valid++;
         const mass=src.mass+o.g,peak=Math.max(src.peak,y+h),vol=src.vol+w*d*h;
         const dx=x+w/2-W/2,dz=z+d/2-D/2;
         const mx=src.mx+o.g*dx,mz=src.mz+o.g*dz,my=src.my+o.g*(y+h/2);
         const offset=Math.hypot(mx,mz)/mass,creases=src.creases+o.fold;
         const contact=src.contact+(1-fraction)*h,under=src.under+buried;
         let edge=(x===0||x+w===W?1:0)+(z===0||z+d===D?1:0);
         const score=peak*(smooth?.82:quick?1.08:1.95)+offset*.5+(my/mass)*.65+creases*(smooth?3.5:.32)+contact*.65+under*(quick?56:.09)-(id==='cam'?Math.min(6,x,z,W-x-w,D-z-d)*.45:0);
         const packing=score+((index<ids.length-1)?y*(branch===1?.44:.22)-edge*(branch===1?1.4:.64)+o.w*o.d*(o.topOnly?.006:0)-offset*.38:0);
         if(best.length>=width&&best[best.length-1].rank<=packing)continue;
         const u={...o,x,z,y,support:fraction};
         const p={list:src.list.concat(u),miss:src.miss,mass,peak,vol,mx,mz,my,creases,under,offset,contact,score,rank:packing};
         let k=best.length;
         while(k&&best[k-1].rank>packing)k--;
         best.splice(k,0,p);if(best.length>width)best.pop()
       }
      }
     }
     if(best.length){next.push(...best)}
     // A partial plan is retained as a fallback when a complete kit cannot be placed.
     if(!best.length||src.mass+itemMass>c.limit*1000||branch===3){
      next.push({...src,miss:src.miss.concat(id),rank:src.score})
     }
   }
   next.sort((a,b)=>a.miss.length-b.miss.length||a.rank-b.rank);
   const signatures=new Set(),buckets=new Map();beam=[];
   for(const t of next){
     const sig=signature(t.list);
     if(signatures.has(sig))continue;
     const key=t.list.map(p=>p.fi+'-'+p.turn).join('/')+'~'+t.peak;
     const many=buckets.get(key)||0;
     if(many>=Math.max(5,Math.ceil(width/3))&&beam.length>=width*.52)continue;
     signatures.add(sig);buckets.set(key,many+1);beam.push(t);
     if(beam.length>=width)break
   }
 }
 return beam
}
function reportScore(p,c){
 const a=p.list.find(o=>o.id===c.first),blockers=a?p.list.filter(o=>o.y>=a.y+a.h&&cross(a,o)).length:0;
 const reach=a?blockers*38+(c.H-a.y-a.h)*.94+(c.D-a.z-a.d/2)*.41:0;
 const cam=p.list.find(o=>o.id==='cam');
 const margin=cam?Math.min(cam.x,cam.z,c.W-cam.x-cam.w,c.D-cam.z-cam.d,c.H-cam.y-cam.h-1,...p.list.filter(o=>o!==cam&&catalog[o.id].kind!=='cloth').map(o=>cameraGap(cam,o))):0;
 // A qualitative crease proxy. Neither fitted pressure nor wrinkle recovery is measured.
 const folds=p.list.reduce((k,v)=>k+(v.id==='stripe'||v.id==='tee'?[2,1,4][v.fi]:v.fold),0);
 const loading=p.list.reduce((n,o)=>n+(catalog[o.id].kind==='cloth'?p.list.reduce((m,b)=>m+(cross(o,b)&&b.y>=o.y+o.h?b.g/1000:0),0):0),0);
 const s=p.peak*(c.goal==='low'?3:1)+p.offset*.71+p.my/Math.max(1,p.mass)*.72+(folds+loading)*(c.goal==='smooth'?3:.15)+p.contact*1.6+reach*(c.goal==='reach'?1:.018)-Math.min(6,margin)*.62+(c.active.includes('cam')&&!cam&&c.secured?65:0);
 return {...p,rank:s,blockers,margin,protectionRank:Math.min(4,margin),folds,loading}
}
function better(a,b){
 if(!b)return true;
 if(a.miss.length!==b.miss.length)return a.miss.length<b.miss.length;
 if(a.protectionRank!==b.protectionRank)return a.protectionRank>b.protectionRank;
 return a.rank<b.rank
}
// Look across the bottle's rolling axis for a direct path to a fragile item.
// Intervening items must span the entire shared strip to count as a stop.
function rollPath(list){
 const b=list.find(o=>o.id==='bottle'),a=list.find(o=>o.id==='cam');
 if(!a||!b||b.y>=a.y+a.h||a.y>=b.y+b.h)return 0;
 const [u,w,v,d]=b.turn?['z','d','x','w']:['x','w','z','d'];
 const l=Math.max(b[u],a[u]),r=Math.min(b[u]+b[w],a[u]+a[w]);
 if(l>=r)return 0;
 const lower=b[v]<a[v]?b:a,upper=lower===b?a:b;
 const start=lower[v]+lower[d],end=upper[v];
 if(list.some(o=>o!==a&&o!==b&&o[u]<=l&&o[u]+o[w]>=r&&o[v]>=start&&o[v]+o[d]<=end&&o.y<b.y+b.h&&o.y+o.h>b.y))return 0;
 return Math.min(1,(r-l)/6)*Math.max(.15,1-(end-start)/18);
}
function shieldFragile(p,c){
 const risk=rollPath(p.list);
 if(!risk)return {...p,risk:0};
 let best={...p,risk,rank:p.rank+risk*6};
 const b=p.list.find(o=>o.id==='bottle');
 // Try supported exchanges with a soft item at the same elevation.
 for(const a of p.list){
   if(a.y!==b.y||!a.topOnly||catalog[a.id].kind!=='cloth')continue;
   const others=p.list.filter(o=>o!==a&&o!==b);
   const moves=(o,target)=>{
     const out=[];
     for(const x of anchors(others,'x','w',c.W,o.w))for(const z of anchors(others,'z','d',c.D,o.d)){
       const k={...o,x,z};
       if(!cross(k,target)||others.some(e=>cross(e,k)&&e.y+e.h>o.y))continue;
       const area=stability(others,k.w,k.d,k.h,x,z,k.y,k);
       if(area<Math.max(.92,o.support))continue;
       out.push({...k,support:area})
     }
     return out
   };
   const intoA=moves(b,a),intoB=moves(a,b);
   for(const bottle of intoA)for(const cloth of intoB){
     if(cross(bottle,cloth))continue;
     const list=others.concat(bottle,cloth);
     if(rollPath(list)>0||!cameraAllowed(bottle,others,c))continue;
     const mx=p.mx+b.g*(bottle.x-b.x)+a.g*(cloth.x-a.x);
     const mz=p.mz+b.g*(bottle.z-b.z)+a.g*(cloth.z-a.z);
     const offset=Math.hypot(mx,mz)/p.mass;
     const contact=p.contact+b.h*(b.support-bottle.support)+a.h*(a.support-cloth.support);
     const candidate=reportScore({...p,mx,mz,offset,contact,list,risk:0,shield:a.id},c);
     if(best.risk||better(candidate,best))best=candidate
   }
 }
 return best
}
function search(c,width=18,offer){
 const count={checked:0,valid:0,full:0};
 const opts=Object.fromEntries(c.active.map(id=>[id,optionsFor(c,id)]));
 const base=['jeans','sweat','book','cam','towel','stripe','tee','pouch','bottle','socks'];
 const orders=[base,['jeans','cam','sweat','book','towel','pouch','stripe','tee','bottle','socks'],['sweat','jeans','towel','tee','book','stripe','cam','pouch','bottle','socks'],['jeans','sweat','cam','towel','book','pouch','tee','bottle','stripe','socks'],['sweat','cam','jeans','towel','bottle','book','stripe','pouch','tee','socks'],['book','jeans','sweat','stripe','tee','towel','cam','bottle','pouch','socks']];
 if(c.goal==='reach'&&c.active.includes(c.first))orders.push(base.filter(id=>id!==c.first).concat(c.first));
 let best,seen=new Set(),unique=new Set();
 // Additional branches rescue partial layouts when a fixed early item crowds out several later items.
 if(c.bundle)orders.unshift(['cam','jeans','book','stripe','towel','pouch','bottle','tee','socks'],['cam','towel','jeans','tee','stripe','pouch','socks','bottle','book']);
 const primary=orders.length;
 const light=c.active.slice().sort((a,b)=>catalog[a].g-catalog[b].g);
 const flat=['stripe','tee','book','jeans','sweat','cam','bottle','towel','socks','pouch'];
 const small=c.active.slice().sort((a,b)=>Math.min(...opts[a].map(o=>o.w*o.d*o.h))-Math.min(...opts[b].map(o=>o.w*o.d*o.h)));
 orders.push(flat,light,small,base);
 orders.forEach((arr,k)=>{
    if(k>=primary&&best&&!best.miss.length)return;
    const seq=arr.filter(id=>c.active.includes(id));
    const branch=k>=primary?3:k%4,policy=seq.join()+'|'+(branch===3?'skip':'fill');
    if(seen.has(policy))return;seen.add(policy);
    // Keep layouts discovered by the alternate folding priority in the comparison.
    const beam=tryOrder(c,opts,seq,width,count,branch);
    if(c.goal!=='reach'&&k<primary&&seq.some(id=>opts[id].length>2)){
      const other={...c,goal:c.goal==='low'?'smooth':'low'};
      beam.push(...tryOrder(other,opts,seq,width,count,branch))
    }
    for(const state of beam){
       let p=reportScore(state,c);
       if(!p.miss.length&&!rollPath(p.list))unique.add(signature(p.list.slice().sort((a,b)=>a.id.localeCompare(b.id))));
       if(best&&p.miss.length>best.miss.length)continue;
       if(!offer&&best&&p.miss.length===best.miss.length&&p.protectionRank<=best.protectionRank&&p.rank>=best.rank+3&&!rollPath(p.list))continue;
       p=shieldFragile(p,c);
       if(p.risk>0)continue;
       if(offer)offer(p);
       if(p.shield&&!p.miss.length)unique.add(signature(p.list.slice().sort((a,b)=>a.id.localeCompare(b.id))));
       if(better(p,best))best=p;
    }
 });
 count.full=unique.size;
 // A free rolling path to the fragile case invalidates a recommendation.
 if(!best){
   const safe=search({...c,secured:false},width,offer);
   return {...safe,count:{checked:count.checked+safe.count.checked,valid:count.valid+safe.count.valid,full:0}}
 }
 return {...best,count}
}
function checkPlan(p,c){
 if(!c.bundle&&p.list.some(o=>o.id==='cam')){
  if(!canBundle(c)||!p.wrapped||p.list.some(o=>o.id==='sweat'))throw Error('Missing or double-counted wrap');
  c={...c,bundle:true,active:c.active.filter(id=>id!=='sweat')}
 }
 let prior=[],g=0,peak=0,vol=0;
 const dx=Math.max(0,c.W-c.opening)/2,dz=Math.max(0,c.D-c.mouth)/2;
 const all=p.list.map(v=>v.id).concat(p.miss);
 if(new Set(all).size!==all.length||all.length!==c.active.length||!c.active.every(id=>all.includes(id)))throw Error('Incorrect item list');
 for(const v of p.list){
   const o=variant(v.id,v.fi,v.turn);
   if(!cameraAllowed(v,prior,c))throw Error('Camera protection failed');
   if(![0,1].includes(v.turn)||![v.x,v.y,v.z].every(Number.isFinite)||v.topOnly!==o.topOnly||v.label!==o.label||(c.locks[v.id]!=null&&c.locks[v.id]!==v.fi))throw Error('Item shape mismatch');
   if(v.x<dx||v.z<dz||v.x+v.w>c.W-dx||v.z+v.d>c.D-dz)throw Error('Outside centered opening');
   if(!c.active.includes(v.id)||prior.some(e=>e.id===v.id)||v.x<0||v.y<0||v.z<0||v.x+v.w>c.W||v.z+v.d>c.D||v.y+v.h>c.H-1.5||v.w>c.opening||v.d>c.mouth||o.w!==v.w||o.h!==v.h||o.d!==v.d||v.g!==o.g)throw Error('Outside bag or opening');
   if(prior.some(e=>cross(e,v)&&e.y+e.h>v.y))throw Error('Obstructed placement');
   const area=stability(prior,v.w,v.d,v.h,v.x,v.z,v.y,v);
   if(!area||Math.abs(area-v.support)>1e-7||!Number.isFinite(v.support))throw Error('Support check failed');
   prior.push(v);g+=v.g;vol+=v.w*v.h*v.d;peak=Math.max(peak,v.y+v.h)
 }
 if((p.mass!=null&&g!==p.mass)||(p.vol!=null&&vol!==p.vol)||(p.peak!=null&&peak!==p.peak))throw Error('Totals mismatch');
 if(rollPath(p.list)>0)throw Error('Unblocked rolling path');
 if(g>c.limit*1000+.01||p.list.length+p.miss.length!==c.active.length)throw Error('Mass or count mismatch');
 return true
}
function collectPlacements(c,width){
 const full=c;
 c={...c,W:Math.min(c.W,c.opening),D:Math.min(c.D,c.mouth)};
 const main=c.active.includes('tee')?'tee':c.active.includes('stripe')?'stripe':null;
 let plans=[],pool=[];
 const gather=(temp,index)=>{
   const candidates=[];
   const r=search(temp,width,p=>candidates.push(p));
   checkPlan(r,temp);plans.push(r);
   if(main&&c.locks[main]!=null&&c.locks[main]!==index)return;
   const unique=new Set();
   const order=(a,b)=>b.protectionRank-a.protectionRank||a.rank-b.rank;
   const eligible=candidates.filter(p=>p.miss.length===r.miss.length&&p.miss.every(id=>r.miss.includes(id))&&p.list.some(o=>o.id==='cam')===!!c.bundle);
   eligible.sort(order);
   for(const p of eligible){
     const key=signature(p.list.slice().sort((a,b)=>a.id.localeCompare(b.id)));
     if(unique.has(key))continue;
     unique.add(key);
     pool.push({p,index});
     if(unique.size>=24)break;
   }
 };
 if(main){
   for(let i=0;i<catalog[main].forms.length;i++){
     const temp={...c,locks:{...c.locks,[main]:i}};
     gather(temp,i)
   }
 }else gather(c,0);
 let index=0;
 if(main&&c.locks[main]!=null)index=c.locks[main];
 else for(let i=1;i<plans.length;i++){
   const a=plans[i],b=plans[index];
   if(better(a,b))index=i
 }
 // Shift copies only. Beam states share item records across multiple layouts.
 const prepare=p=>{
   const list=p.list.map(o=>({...o,x:o.x+(full.W-c.W)/2,z:o.z+(full.D-c.D)/2}));
   list.sort((a,b)=>a.y-b.y||a.z-b.z||a.x-b.x);
   const ready={...p,list};
   checkPlan(ready,full);
   return ready;
 };
 const candidates=[],seen=new Set();
 for(const candidate of pool){
    if(candidate.p.miss.length!==plans[index].miss.length||
       candidate.p.miss.some(id=>!plans[index].miss.includes(id)))continue;
    const p=prepare(candidate.p),key=signature(p.list);
    if(seen.has(key))continue;
    seen.add(key);
    candidates.push({p,index:candidate.index,mechanics:{}});
 }
 return {main,plans,candidates,index,fallback:candidates.length?null:prepare(plans[index])}
}
// Keep one handoff and one personal-carry sized working set. The pressure and
// drop controls change only the mechanics, never geometry or packing constraints.
const placementCache=new Map();
function solveBag(c,width){
 const {loadKg,dropCm,...shape}=c;
 const key=JSON.stringify([width,shape,catalog,protection,wrapThickness]);
 let cached=placementCache.get(key);
 if(!cached){
   cached=collectPlacements(c,width);
   if(placementCache.size>=2)placementCache.delete(placementCache.keys().next().value)
 }else placementCache.delete(key);
 placementCache.set(key,cached);
 const {main,candidates,fallback}=cached,plans=cached.plans.slice();
 const finalists=candidates.map(({p,index,mechanics})=>({
   p,index,...assessTransport(p.list,c,mechanics)
 }));
 finalists.sort((a,b)=>a.score-b.score||b.p.protectionRank-a.p.protectionRank||a.p.rank-b.p.rank);
 const winner=finalists[0];
 const index=winner?.index??cached.index;
 const result={...(winner?.p??fallback)};
 // Compare distinct stress levels before offering equivalent mirror layouts.
 const representatives=[],ties=[],mirrors=[],profiles=new Set();
 for(const f of finalists){
   const profile=f.tests.map(t=>t.type+t.score.toFixed(5)).sort().join('|');
   if(profiles.has(profile))mirrors.push(f);
   else if(representatives.some(o=>Math.abs(o.score-f.score)<1e-6))ties.push(f);
   else representatives.push(f);
   profiles.add(profile);
   if(representatives.length===3)break;
 }
 const options=representatives.concat(ties,mirrors).slice(0,3).sort((a,b)=>a.score-b.score).map(({p,index,score,tests})=>({
   list:p.list,miss:p.miss,mass:p.mass,peak:p.peak,wrapped:!!c.bundle,index,score,tests,placement:p
 }));
 result.transport={count:finalists.length,selected:0,options};
 for(let i=0;i<plans.length;i++){
   const best=finalists.find(o=>o.index===i);
   if(best)plans[i]={...best.p,count:plans[i].count};
 }
 const counts=plans.reduce((s,r)=>({checked:s.checked+r.count.checked,full:s.full+r.count.full}),{checked:0,full:0});
 return {...result,counts,main,index,trials:plans.map(p=>({peak:p.peak,miss:p.miss,offset:p.offset,vol:p.vol,rank:p.rank,blockers:p.blockers,creases:p.creases,minSupport:Math.min(1,...p.list.map(o=>o.support)),shield:p.shield,risk:p.risk,margin:p.margin,loading:p.loading,folds:p.folds}))}
}
function plan(c,width=21){
 let result;
 if(canBundle(c)){
  const packed=solveBag({...c,active:c.active.filter(id=>id!=='sweat'),first:c.first==='sweat'?'cam':c.first,bundle:true},width);
  if(packed.list.some(o=>o.id==='cam'))result={...packed,wrapped:true};
 }
 if(!result)result={...solveBag({...c,bundle:false},width),wrapped:false};
 checkPlan(result,c);
 // Scene and UI code can update their records without changing cached inputs.
 return structuredClone(result)
}
if(typeof module!=='undefined')module.exports={catalog,kit,initial,plan,checkPlan,search,cross,optionsFor,rollPath};
