'use strict';
// A deforming shirt surface. Coordinates follow a 62 cm example shirt, in centimeters.
function makeFoldGuide(id,fi){
 const T=THREE,group=new T.Group(),PI=Math.PI;
 const f=catalog[id].forms[fi],half=f[1]/2,rolled=fi===1,cream=id==='stripe';
 const clamp=(a,b=0,c=1)=>Math.max(b,Math.min(c,a)),smooth=a=>a*a*(3-2*a);
 const tex=document.createElement('canvas');tex.width=tex.height=512;
 const ctx=tex.getContext('2d');ctx.fillStyle=cream?'#fff5dc':'#ff821b';ctx.fillRect(0,0,512,512);
 if(cream){ctx.fillStyle='#153352';for(let j=0;j<512;j+=32)ctx.fillRect(0,j,512,8)}
 let seed=127;
 for(let y=0;y<512;y++){
   ctx.fillStyle=y%2?'#ffffff0d':'#34150010';ctx.fillRect(0,y,512,1);
   for(let x=0;x<512;x+=2){
    seed=seed*16807%2147483647;
    ctx.fillStyle=seed%2?'#2714000b':'#ffffff09';ctx.fillRect(x,y,1,1)
   }
 }
 const map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const fabric=new T.MeshStandardMaterial({map,roughness:.92,side:T.DoubleSide});
 const rib=new T.MeshStandardMaterial({color:cream?0x18365b:0xd05612,roughness:1,side:T.DoubleSide});
 const light=new T.MeshStandardMaterial({color:cream?0xeedfbf:0xffbb60,side:T.DoubleSide});
 const meshes=[];
 const sample=(u,v)=>{
   const arm=1-smooth(clamp((v-.282)/.028));
   const span=19.8+arm*(13+2*Math.sin(PI*clamp(v/.28)));
   let x=(2*u-1)*span,ax=Math.abs(x);
   let neck=5.1*Math.sqrt(Math.max(0,1-(x/7.8)**2));
   let slant=clamp((ax-7)/26)*7.3;
   let z=62*v-31+(slant+neck)*Math.pow(1-v,4);
   z+=2*Math.max(0,(ax-19)/16)*Math.sin(v*PI*3);
   return [x,z,.075*Math.cos(x*1.1+z*.18)+.05*Math.cos(z*.6-x*.3)]
 };
 function panel(nx,ny,m,coords,dy=0){
   const geom=new T.BufferGeometry(),pts=[],uv=[],ix=[];
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
     let [x,z,y]=coords(i/nx,j/ny);pts.push(x,y+dy,z);uv.push(x/75+.5,z/66+.5);
     if(i&&j){const a=j*(nx+1)+i;ix.push(a-nx-2,a-1,a,a-nx-2,a,a-nx-1)}
   }
   geom.setIndex(ix);geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   const surface=new T.Mesh(geom,m);surface.castShadow=surface.receiveShadow=true;surface.frustumCulled=false;
   group.add(surface);meshes.push({geom,pts})
 }
 panel(104,124,fabric,sample);
 // Collar, cuffs and hem use the same deformation as the body.
 panel(72,3,rib,(u,v)=>sample(.5+(u-.5)*.242,v*.024),.08);
 panel(80,2,rib,(u,v)=>sample(u,.981+v*.019),.06);
 panel(80,1,light,(u,v)=>sample(u,.972+v*.003),.07);
 for(const side of [-1,1]){
   panel(4,40,rib,(u,v)=>sample(side<0?u*.018:1-u*.018,v*.284),.07);
   panel(4,40,light,(u,v)=>sample(side<0?.02+u*.002:.98-u*.002,v*.284),.08)
 }
 const lines=new T.Group();group.add(lines);
 function line(x1,z1,x2,z2){
   let g=new T.BufferGeometry().setFromPoints([new T.Vector3(x1,1.52,z1),new T.Vector3(x2,1.52,z2)]);
   const l=new T.Line(g,new T.LineDashedMaterial({color:0x502719,dashSize:1.55,gapSize:.87,depthTest:false,transparent:true,opacity:.8}));
   l.computeLineDistances();l.renderOrder=12;lines.add(l)
 }
 let part=0,from=0,start=0,reduced=false;
 function to(stage,instant,old){
   part=stage;from=old==null?Math.max(0,part-1):old;
   reduced=instant;start=performance.now();
   if(part<2)for(let s of [-1,1])line(s*(part?half:19.8),part?-27:-26,s*(part?half:19.8),part?30:-12);
   else if(part===2){
     if(rolled)line(-half,26,half,26);
     else for(let z=f[2]-31;z<30;z+=f[2])line(-half,z,half,z)
   }
 }
 function update(stage){
   const arm=clamp(stage),sides=clamp(stage-1),body=clamp(stage-2);
   lines.visible=Math.abs(stage-part)<.02;
   for(const {geom,pts} of meshes){
     const attr=geom.attributes.position,arr=attr.array;
     for(let i=0;i<pts.length;i+=3){
       let x=pts[i],y=pts[i+1],z=pts[i+2];
       function wing(at,t){
         if(t<=0||Math.abs(x)<=at)return;
         let a=PI*t,dx=Math.abs(x)-at,sign=x<0?-1:1;
         let shift=sign===1?.37:.25;
         const newX=at+dx*Math.cos(a)-(y-shift)*Math.sin(a);
         y=shift+dx*Math.sin(a)+(y-shift)*Math.cos(a);
         x=sign*newX
       }
       wing(19.8,arm);
       wing(half,clamp(sides*1.28-(x>0?.28:0)));
       if(body>0&&rolled){
         const front=31-62*body,offset=z-front;
         if(offset>0){
           const k=(f[3]**2/4-.64)/62,r0=Math.sqrt(.64+k*62*body),r=Math.sqrt(Math.max(.64,r0*r0-k*offset));
           let a=2*(r0-r)/k,rr=r-.19*y;
           y=r0-rr*Math.cos(a);z=front+rr*Math.sin(a)
         }else y*=1-.8*body
       }else if(body>0){
         let stride=f[2],count=Math.ceil(62/stride),idx=Math.floor((z+31)/stride);
         let base=-31,height=0,angle=0;
         for(let j=0;j<=idx;j++){
           const prog=j===0?0:clamp(body*(count-1)-(j-1));
           const depth=j===idx?z+31-stride*idx:stride;
           const prev=angle;
           angle=j===0?0:prev+(j%2?1:-1)*PI*prog;
           base+=depth*Math.cos(angle);height+=depth*Math.sin(angle)+f[3]/count*prog
         }
         z=base;y=height+(y-.45)*.34
       }
       arr[i]=x;arr[i+1]=y;arr[i+2]=z
     }
     attr.needsUpdate=true;geom.computeVertexNormals()
   }
 }
 return {group,to,run(time){
   let t=reduced?1:clamp((time-start)/(part===3?2450:1650));
   let stage=from+(part-from)*smooth(t);
   update(stage);
   if(part===3){group.position.z=(rolled?27:31-f[2]*.5)*clamp(stage-2)}
   return t<1
 }}
}
