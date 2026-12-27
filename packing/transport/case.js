'use strict';
function buildCameraKit(f){
 const T=THREE,V=T.Vector3,kit=new T.Group(),w=f[1],d=f[2],h=f[3],t=wrapThickness;
 function part(name){let p=new T.Group();p.name=name;kit.add(p);return p}
 const shell=part('shell'),lid=part('lid'),cargo=part('camera'),cloth=part('wrap');
 const mat=(color,metal=0)=>new T.MeshStandardMaterial({color,roughness:metal?.48:.85,metalness:metal});
 const plastic=mat(0x244448),rubber=mat(0x132528),trim=mat(0x48696b),foam=mat(0x444b4d),metal=mat(0x94a3a7,.42),amber=mat(0xff7027);
 const cotton=mat(0x73a890),rib=mat(0x578874),thread=mat(0xb4ceba);
 let c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');ctx.fillStyle='#f7f7f7';ctx.fillRect(0,0,128,128);
 for(let i=0;i<128;i+=4){ctx.fillStyle='#cdd4cf';ctx.fillRect(i,0,1,128);ctx.fillStyle='#11111125';ctx.fillRect(0,i,128,1)}
 const tx=new T.CanvasTexture(c);tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(5,4);tx.anisotropy=4;
 for(let m of [cotton,rib]){m.map=m.bumpMap=tx;m.bumpScale=.048}
 function soft(p,m,a,b,e,x,y,z,r=.2,wrinkle=false){
   const geo=new T.BoxGeometry(a,b,e,26,14,22),att=geo.attributes.position,u=new V(),k=new V();
   r=Math.min(r,a*.48,b*.48,e*.48);
   for(let i=0;i<att.count;i++){
    u.fromBufferAttribute(att,i);k.set(T.MathUtils.clamp(u.x,-a/2+r,a/2-r),T.MathUtils.clamp(u.y,-b/2+r,b/2-r),T.MathUtils.clamp(u.z,-e/2+r,e/2-r));
    const rr=wrinkle?r+.054*Math.sin(1.34*u.x+.45*u.z)*Math.sin(1.2*u.y+.97*u.z)+.031*Math.sin(3*u.x-2*u.y+u.z):r;
    u.sub(k).normalize().multiplyScalar(rr).add(k);att.setXYZ(i,u.x,u.y,u.z)
   }
   geo.computeVertexNormals();
   const o=new T.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o
 }
 const top=h/2,base=-top;
 // An opaque lid seats on a perimeter rim. The camera and capped lens are independent.
 soft(shell,plastic,w,1,d,0,base+.5,0,.44);
 const y=base+1+(h-2)/2;
 for(let s of [-1,1]){
    soft(shell,plastic,.68,h-1.4,d-.2,s*(w/2-.34),y-.16,0,.29);
    soft(shell,plastic,w-.32,h-1.4,.68,0,y-.16,s*(d/2-.34),.29);
    soft(shell,foam,w-1.64,h-2.8,.65,0,y-.2,s*(d/2-1.15),.29);
    soft(shell,foam,.6,h-2.8,d-2.45,s*(w/2-1.12),y-.2,0,.24);
    soft(shell,rubber,w-.4,.39,.81,0,top-1.36,s*(d/2-.41),.12)
 }
 soft(shell,foam,w-1.4,1.35,d-1.4,0,base+1.49,0,.5);
 soft(shell,foam,.72,h-3.9,d-2.6,w*.12,0,0,.3);
 soft(lid,plastic,w,1.4,d,0,top-.74,0,.58);
 soft(lid,trim,w-1.8,.18,d-1.8,0,top-.11,0,.08);
 for(let s of [-1,1]){
   soft(lid,rubber,2.55,2.05,.48,s*w*.27,top-1.44,d/2-.23,.18);
   soft(lid,amber,1.8,1.2,.35,s*w*.27,top-1.34,d/2-.12,.15);
   soft(lid,metal,1.5,.19,.38,s*w*.27,top-1,d/2-.13,.065)
 }
 for(let i=-2;i<=2;i++)if(i)soft(lid,plastic,.56,.26,d*.68,i*w*.146,top-.12,0,.12);
 soft(lid,rubber,w*.34,.19,d*.18,0,top-.1,0,.08);
 for(let i=-1;i<=1;i++)soft(lid,amber,.34,.19,1.45,i*.65,top-.04,0,.07).rotation.y=-.34;
 const {body,lens}=cameraParts();
 const place=(o,a,b,e,x,y,z)=>{
   o.scale.set(a/w,b/h,e/d);o.rotation.x=Math.PI/2;o.position.set(x,y,z);cargo.add(o)
 };
 place(body,w*.495,d*.48,h*.56,-w*.162,-h*.03,0);
 place(lens,w*.263,d*.39,w*.263,w*.298,-h*.08,0);
 for(let sign of [-1,1]){
   soft(shell,foam,w*.44,h*.45,d*.14,-w*.16,-h*.073,sign*d*.326,.45);
   soft(shell,foam,w*.26,h*.48,d*.17,w*.295,-h*.045,sign*d*.308,.48)
 }
 // One sweatshirt around all six faces. Seams and crossed ribbed cuffs show the top closure.
 soft(cloth,cotton,w+3.7,t-.16,d+3.7,0,base-.93,0,.84,true);
 for(let s of [-1,1]){
   soft(cloth,cotton,1.82,h+1.65,d+3.64,s*(w/2+.93),-.23,0,.9,true);
   soft(cloth,cotton,w+.75,h+1.32,1.78,0,-.22,s*(d/2+.94),.8,true)
 }
 soft(cloth,cotton,w+3.4,1.22,d+3.4,0,top+.52,0,.58,true);
 for(let side of [-1,1]){
   const sleeve=new T.Group();cloth.add(sleeve);
   sleeve.position.set(-side*w*.19,top+1.18,side*d*.185);sleeve.rotation.y=side*.19;
   soft(sleeve,cotton,w*.70,.99,d*.336,0,0,0,.48,true);
   const cuff=side*w*.294;
   soft(sleeve,rib,w*.139,1.08,d*.32,cuff,0,0,.43,true);
   for(let i=-5;i<=5;i++)soft(sleeve,rib,w*.112,.076,.064,cuff,.549,i*d*.025,.03);
   soft(sleeve,thread,.056,.066,d*.264,cuff-side*w*.064,.529,0,.02)
 }
 soft(cloth,thread,2,.11,1.5,-w*.33,top+1.21,d*.433,.05);
 for(let i=0;i<3;i++)soft(cloth,rib,1.1,.05,.075,-w*.33,top+1.28,d*.42+i*.21,.018);
 kit.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.userData.pick='cam'}});
 return kit
}
