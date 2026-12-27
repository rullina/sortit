(() => {
 'use strict';
 const T=THREE,V=T.Vector3;
 const {abs,sin,cos,min,max,PI}=Math, clamp=(n,l=0,h=1)=>min(h,max(l,n));
 function weave(strap=false) {
   const size=128,texels=new Uint8Array(4*size*size);
   let seed=119;
   for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++){
     seed=(seed*16807)%2147483647;
     const a=abs(x-63.5);
     let v=strap?215+11*cos(y*PI)+7*cos(x*PI/2):229+7*sin(PI*(x+y)/2)+5*cos(PI*(x-y)/4);
     v+=seed/2147483647*21-10;
     if(strap){
       if(a>58)v-=33;
       if(a>51&&a<55)v=(y%16<10)?255:150;
       if(a>47&&a<49)v-=31;
     }
     v=clamp(v,0,255);texels.set([v,v,v,255],i);i+=4;
   }
   const map=new T.DataTexture(texels,size,size);
   map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
   map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
   map.needsUpdate=true;return map;
 }
 globalThis.makeBag=function makeBag(c) {
   const {W,D,H}=c,ow=min(W,c.opening??W),od=min(D,c.mouth??D);
   const g=new T.Group(),styles=[],batches=new Map();
   g.name='Weekend bag';
   const twill=weave(),strap=weave(true);
   function material(color,alpha,order,props={}){
     const m=new T.MeshStandardMaterial({color,roughness:.84,side:T.DoubleSide,transparent:true,depthWrite:false,...props});
     m.userData.layer=order;styles.push([m,alpha]);return m;
   }
   const skin=material(0x659191,.165,1,{map:twill,roughness:.61}),
     foot=material(0x365356,.58,2,{map:twill}),
     pad=material(0x385159,.83,0,{map:twill}),
     trim=material(0x20383d,.77,3,{map:twill}),
     piping=material(0x20363a,.87,4),
     silver=material(0xbcc7be,.95,6,{roughness:.3,metalness:.38}),
     thread=material(0xc1c4ae,.57,5),
     topStitch=material(0xdacfb3,.68,10),
     grip=material(0x26373e,.92,8,{map:strap}),
     belt=material(0x334b4d,.52,5,{map:strap}),
     loop=material(0x25393d,.78,7,{map:strap}),
     orange=material(0xff510b,1,9,{roughness:.57});
   function batch(m) {
     if(!batches.has(m))batches.set(m,{p:[],u:[],f:[]});
     return batches.get(m);
   }
   function sheet(m,n,r,fn,u=1,v=1,flip=false){
     const b=batch(m),base=b.p.length/3;
     for(let j=0;j<=r;j++)for(let i=0;i<=n;i++){
       const p=fn(i/n,j/r);
       b.p.push(p.x,p.y,p.z);b.u.push(i/n*u,j/r*v);
       if(i&&j){
         const d=base+j*(n+1)+i,a=d-n-2;
         if(flip)b.f.push(a,a+1,d,d,d-1,a);else b.f.push(a,d-1,d,d,a+1,a);
       }
     }
   }
   function tube(m,pts,r,count=24,close=false,sides=6){
     if(pts.length===2&&count===1){
       const d=pts[1].clone().sub(pts[0]).normalize();
       const x=d.clone().cross(abs(d.z)<.94?new V(0,0,1):new V(0,1,0)).normalize().multiplyScalar(r);
       const y=d.clone().cross(x);
       sheet(m,sides,1,(u,v)=>pts[v].clone().addScaledVector(x,cos(2*PI*u)).addScaledVector(y,sin(2*PI*u)),1,1,true);
       return;
     }
     const curve=new T.CatmullRomCurve3(pts,close);
     curve.arcLengthDivisions=max(18,2*count);
     const geom=new T.TubeGeometry(curve,count,r,sides,close);
     const b=batch(m),base=b.p.length/3;
     for(const n of geom.attributes.position.array)b.p.push(n);
     for(const n of geom.attributes.uv.array)b.u.push(n);
     for(const n of geom.index.array)b.f.push(base+n);
     geom.dispose();
   }
   const L=32,K=10,N=4*(L+K),seg=L+K,per=2*(W+D);
   const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
   function frame(t){
     const f=smooth((t-.6)/.4);
     const a=1.52+.36*sin(t*PI)+.18*t;
     const x=(W+(ow-W)*f)*.5+a,z=(D+(od-D)*f)*.5+a;
     return {x,z,r:min(4.33,.47*min(x,z))};
   }
   // The padded edge rounds outside the usable packing envelope.
   function at(k,t,out=0,dy=0) {
     k=(k+N)%N;
     const j=Math.floor(k/seg),s=k-j*seg,p=min(1,s/L),b=max(0,(s-L)/K)*PI*.5;
     const {x,z,r}=frame(t),A=x-r,B=z-r;
     const nx=-sin(j*PI*.5+b),nz=cos(j*PI*.5+b);
     const ax=[A*(1-2*p),-A,A*(2*p-1),A][j],az=[B,B*(1-2*p),-B,B*(2*p-1)][j];
     const u=2*p-1,v=sin(PI*t),angle=2*PI*k/N;
     const eased=cos(2*PI*p)*.5+.5;
     const pinch=sin(15*angle+5*t)*.14+sin(37*angle-12*t)*.06;
     const ripple=v*(.18*sin(7*angle+t*6)+.09*cos(13*angle+t*16)+(eased+.16)*pinch);
     const fold=.21*sin(3*angle+.2)+.16*sin(6*angle+t*2)-.3*(j%2===0?(1-u*u):0);
     const rad=r+out+ripple+.09*cos(13*angle)*t;
     return new V(ax+nx*rad,H*t+fold*t*t+dy,az+nz*rad);
   }
   function band(m,a,b,out,samples=2){
     sheet(m,N,samples,(u,v)=>at(N*u,a+(b-a)*v,out),per/5,(b-a)*H/5);
   }
   function welt(m,t,out,dy,r){
     tube(m,Array.from({length:N},(_,i)=>at(i,t,out,dy)),r,N,true);
   }
   const seam=min(.16,1.9/H),rim=min(.13,.87/H);
   band(skin,seam,1-rim,0,26);
   band(foot,0,seam,.015,4);
   band(trim,1-rim,1,.02,3);
   welt(piping,1,.05,0,.18);
   welt(piping,1-rim,.04,0,.083);
   welt(thread,1-rim*.7,.07,0,.038);
   welt(piping,0,0,0,.19);
   welt(piping,seam,.04,0,.085);
   welt(thread,seam*.8,.08,0,.033);
   sheet(foot,N,5,(u,v)=>at(N*u,0,-.79*(1-cos(v*PI/2)),-.74*sin(v*PI/2)),per/6,.15);
   for(const down of [0,-.74]){
     const b=batch(pad),start=b.p.length/3;
     b.p.push(0,down,0);b.u.push(.5,.5);
     for(let i=0;i<=N;i++){
       const pt=at(i,0,down?-.79:0,down);
       b.p.push(pt.x,pt.y,pt.z);b.u.push(pt.x/5,pt.z/5);
       if(i)b.f.push(start,start+i+(down?0:1),start+i+(down?1:0));
     }
   }
   for(let j=0;j<4;j++){
     const k=j*seg+L+K*(j%2===0?.7:.3);
     tube(trim,Array.from({length:25},(_,i)=>at(k,seam+(1-rim-seam)*i/24,.035)),.074,27);
   }
   // Arc-length sampling keeps the zipper teeth evenly spaced around the opening.
   const track=new T.CatmullRomCurve3(Array.from({length:N},(_,i)=>at(i,1,-.12,.11)),true);
   track.arcLengthDivisions=N*4;
   const teeth=Math.floor(track.getLength()/.415);
   function block(m,p,x,y,z) {
     const b=batch(m),base=b.p.length/3;
     for(let i=0;i<8;i++){
       const q=p.clone().addScaledVector(x,i&1?.5:-.5).addScaledVector(y,i&2?.5:-.5).addScaledVector(z,i&4?.5:-.5);
       b.p.push(q.x,q.y,q.z);b.u.push(i&1,(i&2)/2);
     }
     for(const i of [0,2,1,2,3,1,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,6,7,3,0,4,2,4,6,2,1,3,5,3,7,5])b.f.push(base+i);
   }
   const up=new V(0,1,0);
   for(let i=0;i<teeth;i++){
     const u=i/teeth,v=track.getTangentAt(u);
     block(silver,track.getPointAt(u),v.clone().multiplyScalar(.23),new V(0,.19,0),new V().crossVectors(v,up).multiplyScalar(.36));
   }
   function stitches(fn,n,rad=.029,m=topStitch){
     for(let i=0;i<n;i++)tube(m,[fn(i/n),fn((i+.58)/n)],rad,1,false,4);
   }
   const width=min(2.42,W*.088,H*.16);
   for(const face of [-1,1]){
     const middle=(face===1?0:2)*seg+L/2;
     const anchor=L*.24;
     const attach=.735-.095*clamp((D-od)/10);
     function point(side,h,dx,dz) {
       const b=frame(h);
       return at(middle-face*(anchor*side+L*.5*dx/max(.5,b.x-b.r)),h,dz);
     }
     for(const side of [-1,1]){
       const on=(u,v,d=.14)=>point(side,.015+v*(attach-.015),width*(u-.5),d+.045*sin(u*PI));
       sheet(belt,7,30,on,1,H*.72/3,face>0);
       for(const edge of [0,1]){
         tube(trim,Array.from({length:25},(_,i)=>on(edge,i/24,.15)),.064,24);
         stitches(v=>on(edge?.92:.08,v,.19),max(6,Math.round(H*1.6)),.027,thread);
         stitches(v=>on(edge?.9-.8*v:.1+.8*v,.81+.15*v,.21),8,.031,thread);
       }
       tube(trim,[on(0,1,.17),on(.5,1,.17),on(1,1,.17)],.145,8);
     }
     const left=point(-1,attach,0,.24),right=point(1,attach,0,.24),base=D*.5;
     const path=new T.CatmullRomCurve3([
       left,new V(left.x+.1,left.y+.33,face*(base+2.55)),
       new V(left.x*.965,H*.6,face*(base+2.86)),
       new V(left.x*.77,H*.34,face*(base+2.98)),
       new V(left.x*.42,H*.225,face*(base+3.1)),
       new V(0,H*.188,face*(base+3.29)),
       new V(right.x*.44,H*.22,face*(base+3.12)),
       new V(right.x*.78,H*.35,face*(base+2.96)),
       new V(right.x*.96,H*.62,face*(base+2.9)),
       new V(right.x-.1,right.y+.33,face*(base+2.53)),right]);
     function tape(u,v,z=0){
       const p=path.getPointAt(v),d=path.getTangentAt(v),n=new V(-d.y,d.x,0).normalize();
       const f=clamp(min(v,1-v)*10),t=sin(v*PI);
       n.lerp(new V(v<.5?1:-1,0,0),1-f).normalize();
       p.addScaledVector(n,width*(u-.5)*(1-.19*t));
       p.z+=face*(.175*sin(PI*u)+.4*sin(v*2*PI)*(u-.5)+z);return p;
     }
     sheet(loop,8,90,tape,1,path.getLength()/3,face<0);
     for(const edge of [0,1]){
       tube(piping,Array.from({length:87},(_,i)=>tape(edge,i/86)),.11,90);
       stitches(v=>tape(edge?.9:.1,v,.063),Math.round(path.getLength()/.49),.034);
     }
     function sleeve(u,v,d=0){
       const p=tape(u,.365+.27*v,.11+.155*sin(u*PI)+d);
       p.y+=(u-.5)*.51;p.z-=face*.1;
       return p;
     }
     sheet(grip,10,26,sleeve,1,3,face<0);
     for(const end of [0,1]){
       tube(grip,Array.from({length:12},(_,i)=>sleeve(i/11,end,.04)),.099,12);
       tube(grip,Array.from({length:28},(_,i)=>sleeve(end,i/27,.008)),.106,28);
       stitches(v=>sleeve(end?.91:.09,v,.06),Math.round(path.getLength()*.27/.49),.034);
     }
   }
   if(typeof document!=='undefined'){
     const art=document.createElement('canvas');
     art.width=512;art.height=212;
     const a=art.getContext('2d');
     a.fillStyle='#eee4c9';a.fillRect(0,0,512,212);
     a.strokeStyle='#837c69';a.lineWidth=4;a.setLineDash([12,9]);a.strokeRect(14,14,484,184);
     a.font='900 134px Arial,sans-serif';a.textAlign='center';a.fillStyle='#142e31';a.fillText('sortit',241,149);
     a.fillStyle='#f55b1d';a.beginPath();a.arc(419,137,13,0,2*PI);a.fill();
     const map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
     const badge=material(0xffffff,.965,6,{map});
     const h=min(2.62,H*.128,W*.065),w=h*2.415;
     const mark=(u,v,o=.185)=>{
       const t=.493+(v-.5)*h/H,b=frame(t);
       return at(L/2-(u-.5)*L*.5*w/(b.x-b.r),t,o);
     };
     sheet(badge,16,6,mark,1,1,true);
     for(const i of [0,1]){
       tube(trim,Array.from({length:13},(_,j)=>mark(j/12,i,.16)),.058,13);
       tube(trim,Array.from({length:7},(_,j)=>mark(i,j/6,.16)),.058,7);
     }
   }
   for(const side of [-1,1]){
     const k=(side>0?3:1)*seg+L*.5,tab=at(k,1,.08,.28),z=tab.z;
     block(silver,tab,new V(.94,0,0),new V(0,.39,0),new V(0,0,1.56));
     tube(piping,[-.42,0,.42].map(q=>new V(tab.x+side*(.43-.72*abs(q)),tab.y+.3,z+q)),.165,12);
     const cord=[],run=new T.CatmullRomCurve3(Array.from({length:23},(_,i)=>at(k,1-.42*i/22,.83,.44)));
     const span=run.getLength(),reach=min(3.26,span*.7);
     function along(s,bias=0){
       const p=run.getPointAt(clamp(s/span));
       p.z+=bias+.22*s;
       return p;
     }
     for(const a of [-1,1]){
       const f=[new V(tab.x+side*.4,tab.y+.32,z+a*.14),
         along(.06*reach,a*.31),along(.5*reach,a*.35),along(reach,a*.27)];
       cord.push(...(a<0?f:f.reverse()));
     }
     tube(orange,cord,.13,38,false,8);
     const end=along(reach+.36),v=along(reach+1.01).sub(along(reach-.29)).normalize();
     const n=new V(0,0,side).cross(v).normalize(),u=n.clone().cross(v).normalize();
     block(orange,end,n.clone().multiplyScalar(.31),v.clone().multiplyScalar(1.37),u);
     block(trim,end.clone().addScaledVector(n,.17).addScaledVector(v,-.2),
       n.clone().multiplyScalar(.048),v.clone().multiplyScalar(.21),u.clone().multiplyScalar(.77));
     const t=.66-.07*clamp((W-ow)/13),ring=at(k,t,.42);
     const q=(dy,dz,o=.18)=>new V(ring.x+side*o,ring.y+dy,ring.z+dz);
     tube(silver,[q(-1,-1.22),q(.5,-1.22),q(1.24,0),q(.5,1.22),q(-1,1.22),q(-1.1,0)],.18,30,true,8);
     sheet(loop,8,10,(u,v)=>at(k+L*(u-.5)*.88/max(1,frame(.57).z-frame(.57).r),t-.22+(.22-1/H)*v,.24+v*v*.62),1,1,side<0);
   }
   for(const [m,b] of batches){
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
     geo.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));
     geo.setIndex(b.f);geo.computeVertexNormals();
     const part=new T.Mesh(geo,m);part.renderOrder=m.userData.layer+10;g.add(part);
   }
   g.userData.setOpacity=function(value){
     const a=clamp(value);g.visible=a>0;
     for(const [m,k] of styles){
       m.opacity=a<.2?5*k*a:k+(1-k)*(a-.2)/.8;
       if(m.transparent!==(a<1)){
         m.transparent=a<1;m.depthWrite=!m.transparent;m.needsUpdate=true;
       }
     }
   };
   g.userData.setOpacity(.2);
   return g;
 };
})();
