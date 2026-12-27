(() => {
 'use strict';
 const T=THREE, pi=Math.PI, tau=2*pi, {sin,cos,abs,pow}=Math;
 const colors={tee:0xf18422, stripe:0xfff9e9, sweat:0x83ad97, towel:0x7299c3, socks:0xfff8db, jeans:0x476995};
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 function mesh(g,geo,mat) {
   const o=new T.Mesh(geo,mat);
   o.castShadow=o.receiveShadow=true;
   g.add(o);
   return o;
 }
 function thread(g,mat,points,r=.035,closed=false) {
   const path=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed);
   const geo=new T.TubeGeometry(path,Math.max(8,points.length*2),r,5,closed);
   geo.setAttribute('color',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3));
   mesh(g,geo,mat);
 }
 function line(g,m,f,r,n=28,loop=false) {
   thread(g,m,Array.from({length:n+Number(!loop)},(_,i)=>f(i/n)),r,loop);
 }
 function surface(g,mat,n,m,fn,flip=false) {
   const pos=[],uv=[],col=[],idx=[],geo=new T.BufferGeometry();
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     let s=i/n,t=j/m;
     const [x,y,z,u=x,v=z,l=1]=fn(s,t);
     pos.push(x,y,z);uv.push(u/6,v/6);col.push(l,l,l);
     if(i&&j){
       const d=j*(n+1)+i,c=d-1,b=d-n-1,a=b-1;
       if(flip)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);
     }
   }
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geo.setIndex(idx);geo.computeVertexNormals();
   return mesh(g,geo,mat);
 }
 const samples=new Map();
 function weave(type){
   if(samples.has(type))return samples.get(type);
   if(typeof document==='undefined')return null;
   const c=document.createElement('canvas'),n=256;
   c.width=c.height=n;
   const ctx=c.getContext('2d'),data=ctx.createImageData(n,n);
   let seed=4852;
   const noise=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296-.5);
   for(let y=0;y<n;y++){
     let row=noise()*8;
     for(let x=0;x<n;x++){
       let i=(y*n+x)*4;
       let f=235+row+noise()*28+7*cos(x*pi/2+y*pi/2)+5*sin(y*pi);
       if(type==='rib')f+=17*sin(x*pi/4);
       if(type==='jeans')f+=28*sin((x-y)*pi/4)+noise()*24;
       if(type==='towel')f+=noise()*80+14*cos(x*pi/4)*sin(y*pi/4);
       const stripe=type==='stripe'&&y%64<20;
       data.data[i]=stripe?f*.145:f;
       data.data[i+1]=stripe?f*.226:f;
       data.data[i+2]=stripe?f*.34:f;
       data.data[i+3]=255;
     }
   }
   ctx.putImageData(data,0,0);
   let map=new T.CanvasTexture(c);
   map.wrapS=map.wrapT=T.RepeatWrapping;
   map.colorSpace=T.SRGBColorSpace;
   map.anisotropy=4;
   samples.set(type,map);return map;
 }
 function fabric(color,kind=''){
   let map=kind&&weave(kind);
   const props={color,roughness:.92,side:T.DoubleSide,vertexColors:true};
   if(map)Object.assign(props,{map,bumpMap:kind==='stripe'?weave('cotton'):map,bumpScale:kind==='towel'?.065:.028});
   return new T.MeshStandardMaterial(props);
 }
 function roll(g,id,w,d,h,mat,trim){
   const turns=id==='towel'?4:id==='socks'?3:5;
   const step=1/turns;
   function point(u,v,extra=0,rad=1-step+step*v){
     const edge=pow(abs(2*u-1),7);
     const a=v*tau+.92+.063*sin(9*u)+.034*cos(21*u);
     const k=rad*(1+.021*sin(3*a+7*u)+.012*cos(5*a+17*u)+.019*cos(u*17+a)+.009*cos(u*47+3*a)*edge-.047*edge);
     const x=(u-.5)*(w-.54+edge*(.23*sin(a*2)+.15*cos(a*3+1)));
     const y=.096*sin(7*u)+(.5*h*k+extra)*cos(a);
     const z=.13*sin(9*u)+(.5*d*k+extra)*sin(a);
     return [x,y,z,x,v*tau*d/2,1-.21*edge-.24*pow(1-v,17)];
   }
   surface(g,mat,40,54,(u,v)=>point(u,v),true);
   surface(g,trim,36,4,(u,v)=>{
     const q=point(u,1,0,1-step+step*v);
     q[4]=v;q[5]=.43+.55*v;return q;
   },true);
   for(const end of [0,1]){
     const sign=end*2-1;
     surface(g,mat,7,turns*34,(u,t)=>{
       const v=1-turns+turns*t;
       const r=Math.max(0,t+step*(u-1));
       const q=point(end,v,0,r);
       const puff=sin(pi*u);
       q[0]=q[0]*Math.min(1,r*14)+sign*(w-.54)/2*Math.max(0,1-r*14);
       q[0]+=sign*(.28*puff+.058*cos(v*11)*puff-.6*pow(1-r,5));
       q[3]=q[1];q[4]=q[2];
       q[5]=(.32+.68*puff)*(.4+.6*Math.min(1,r*2));
       return q;
     },!end);
     const seam=end?.974:.026;
     line(g,trim,t=>point(seam,t,.025),.055,40);
     line(g,trim,t=>point(seam+(.5-end)*.027,t,.025),.025,40);
   }
   line(g,trim,t=>point(t,1,.017),.079);
   line(g,trim,t=>point(t,.985,.025),.029);
   line(g,trim,t=>point(t,.976,.026),.023);
   function band(a,b,m,e=.045){
     surface(g,m,8,47,(s,t)=>{
       const p=point(a+(b-a)*s,t,e+.024*sin(pi*s));
       p[3]=t*22;p[4]=s*5;return p;
     },true);
   }
   if(id==='socks'){
      band(.613,.996,fabric(0xfff9e5,'rib'));
      const red=fabric(0xbc382c,'rib');
      band(.735,.774,red,.097);
      band(.81,.849,red,.097);
      line(g,trim,t=>point(.613,t,.086),.092,40);
   }else if(id==='towel'){
      const edge=fabric(0xb5cde8,'rib');
      band(.794,.864,edge);
      band(.885,.903,edge);
      band(.945,.957,edge);
   }else{
      const ivory=fabric(0xf2ead3,'cotton'),dark=fabric(0x394257);
      const patch=(a,b,c,d,m,e)=>surface(g,m,6,5,(s,t)=>{
         const p=point(a+(b-a)*s,c+(d-c)*t,e+.06*sin(pi*s));
         p[4]=t;return p;
      },true);
      patch(.742,.838,.935,1,ivory,.06);
      for(let n=0;n<3;n++)patch(.757,.821-.011*n,.955+.009*n,.959+.009*n,dark,.084);
   }
 }
 // A continuous rounded garment panel with slightly bowed seams.
 function panel(g,mat,w,d,h,y,j,ox,oz){
   const x0=w*.5,z0=d*.5;
   function face(u,v,up=1){
     let a=2*u-1,b=2*v-1;
     let A=a**8,B=b**8;
     let edge=A+B-A*B;
     let x=ox+x0*a*(1-.052*B-.023*A)+.103*sin(5*b+j)+.063*cos(10*b+3*j)*A;
     let z=oz+z0*b*(1-.056*A-.035*B)+.151*cos(4*a+j)+.036*sin(19*a+j)*B;
     const ripple=.072*sin(a*6+b*4+j)+.038*cos(b*14-4*a+j)+.071*edge*cos(23*a+19*b+j);
     return [x,y+h*.5*up*(1-.44*edge)+ripple,z,x,z,1-.13*edge];
   }
   surface(g,mat,30,24,(u,v)=>face(u,v),true);
   surface(g,mat,20,18,(u,v)=>face(u,v,-1));
   const rim=(s,t)=>{
     const i=Math.min(3,Math.floor(s*4)),k=s*4-i;
     const u=[k,1,1-k,0][i],v=[0,k,1,1-k][i];
     const p=face(u,v,cos(pi*t));
     let bulge=Math.min(.54,h*.23)*sin(pi*t);
     p[0]+=bulge*(2*u-1)**7;p[2]+=bulge*(2*v-1)**7;
     p[3]=(i%2===1?p[2]:p[0]);p[4]=t*h;
     p[5]=.48+.46*sin(pi*t)+.08*cos(pi*t);return p;
   };
   surface(g,mat,112,8,rim);
   return (u,v,raise=.04)=>{
     const q=face(u,v);q[1]+=raise;return q;
   };
 }
 function stack(g,id,fi,w,d,h,mat,trim) {
   const n=(id==='jeans'||id==='towel'||fi===2)?3:2;
   let top;
   for(let i=0;i<n;i++){
     const y=h*((i+.5)/n-.5);
     top=panel(g,mat,w*(i===0?.985:1),d*(i===n-1?.975:1),h/n*1.04,y,2.7*i,.18*sin(i*4),.18*cos(i*5));
   }
   finish(g,id,top,trim);
 }
 function finish(g,id,top,trim){
   const patch=(m,x,z,w,d,h=0.12,lift=.02)=>surface(g,m,24,10,(s,t)=>{
     const p=top(x+w*s,z+d*t,h+lift*sin(pi*s)*sin(pi*t));return p;
   },true);
   if(id==='jeans'){
     const gold=fabric(0xe3ac6d), denim=fabric(0x405e87,'jeans'),dark=fabric(0x2e4c76,'jeans');
     patch(dark,.028,.04,.944,.178);
     for(const v of [.052,.191,.207])line(g,gold,t=>top(.04+t*.92,v,.158),.037);
     for(const u of [.09,.42,.82]){
       patch(denim,u,.024,.055,.22,.185,.174);
       for(const f of [.007,.048])line(g,gold,t=>top(u+f,.03+t*.2,.225+.07*sin(pi*t)),.027,14);
     }
     patch(fabric(0xb87847,'cotton'),.552,.047,.229,.161,.19,.015);
     for(const v of [.062,.194])line(g,gold,t=>top(.562+.206*t,v,.222),.03,10);
     const pocket=(s,t,dy=0)=>{
       let u=.194+.49*s+.035*t*(1-2*s);
       let v=.365+.033*s+t*(.385+.127*(1-abs(2*s-1)));
       return top(u,v,.107+.141*sin(pi*s)*sin(pi*t)+dy);
     };
     surface(g,denim,24,19,(s,t)=>pocket(s,t),true);
     for(const b of [.02,.048]){
       line(g,gold,t=>pocket(t,b,.026),.032);
       line(g,gold,t=>pocket(t,1-b,.026),.032);
       for(const u of [b,1-b])line(g,gold,t=>pocket(u,t,.026),.032);
     }
   }
   if(id==='towel'){
     const border=fabric(0xb4cedf,'rib');
     patch(border,.009,.758,.98,.069);
     patch(border,.009,.852,.98,.021);
     patch(border,.009,.898,.98,.022);
   }
   if(id==='tee'||id==='stripe'||id==='sweat'){
     const color=id==='stripe'?0x253859:colors[id];
     const rib=fabric(new T.Color(color).multiplyScalar(.77),'rib');
     const lining=fabric(new T.Color(colors[id]).multiplyScalar(.62),'cotton');
     const collar=(s,t,dy=0)=>{
       const a=tau*s,r=1-.19*t;
       const p=top(.5+.294*cos(a)*r,.238+.207*sin(a)*r,.113+.154*sin(t*pi)+dy);
       p[3]=s*32;p[4]=t;return p;
     };
     surface(g,lining,62,8,(s,t)=>{
       const a=tau*s;
       const p=top(.5+.255*cos(a)*t,.238+.18*sin(a)*t,.072);
       p[5]=1-.47*t;return p;
     });
     surface(g,rib,62,9,(s,t)=>collar(s,t));
     line(g,trim,t=>collar(t,1,.018),.068,56,true);
     line(g,rib,t=>collar(t,.027),.04,60,true);
     const white=fabric(0xf5f2df);
     patch(white,.444,.077,.112,.075,.14,.035);
     for(const v of [.099,.121])line(g,rib,t=>top(.46+.074*t,v,.199),.034,9);
     for(const s of [-1,1]){
       line(g,rib,t=>top(.5+s*(.255+.234*t),.14-.095*t),.048);
       line(g,trim,t=>top(.5+s*(.255+.234*t),.167-.095*t),.022);
     }
     if(id==='sweat'){
       patch(rib,.01,.854,.98,.129,.063,.06);
       for(const s of [-1,1])line(g,trim,t=>top(.5+s*.081*t,.541-.103*t),.052);
     }
   }
   line(g,trim,t=>top(t,.968),.048);
 }
 globalThis.textileModel=function(id,fi=0){
   const [name,w,d,h]=catalog[id].forms[fi];
   const color=colors[id],kind=id==='socks'?'rib':id;
   const g=new T.Group();
   const mat=fabric(color,kind),trim=fabric(new T.Color(color).multiplyScalar(.74));
   if(name.includes('Roll')||id==='socks')roll(g,id,w,d,h,mat,trim);
   else stack(g,id,fi,w,d,h,mat,trim);
   const box=new T.Box3().setFromObject(g),size=box.getSize(V()),center=box.getCenter(V());
   for(const item of g.children)item.position.sub(center);
   g.scale.set(w/size.x,h/size.y,d/size.z);
   return g;
 };
})();
