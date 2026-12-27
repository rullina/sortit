'use strict';
function buildLabCloth(){
 const T=THREE,root=new T.Group(),batches=[],{sin,cos,abs,min,max,PI}=Math;
 root.name='Lab garments';
 // One knitted swatch shared across the pile. Grain and seams stay on material coordinates.
 const n=128,texels=new Uint8Array(n*n*4);
 let seed=357;
 function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5}
 for(let j=0;j<n;j++){
   const row=6*noise();
   for(let i=0;i<n;i++){
     const l=min(255,229+row+noise()*26+14*cos((i+j)*PI/2)+7*sin(i*PI/4)*cos(j*PI/2));
     texels.set([l,l,l,255],4*(j*n+i))
   }
 }
 const map=new T.DataTexture(texels,n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.anisotropy=2;map.needsUpdate=true;
 const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.025,vertexColors:true,roughness:.97,side:T.DoubleSide});
 // Knit the neck, tag and stripes into the same surface, so a deep indentation
 // cannot make a second, independently tessellated collar cut through the shirt.
 function print(shirt){
   const size=512,pixels=new Uint8Array(size*size*4);
   const base=new T.Color(shirt?0xffb648:0xfff8e6),rib=new T.Color(shirt?0xce7623:0x294767);
   const liner=new T.Color(shirt?0xd7872d:0xb0b5af),tag=new T.Color(0xfff8e6);
   const center=shirt?.28:.167,rz=shirt?.214:.119;
   for(let j=0;j<size;j++)for(let i=0;i<size;i++){
     const x=(i+.5)/size-.5,y=(j+.5)/size,v=y-center;
     const a=x/.289,b=v/rz,r=Math.hypot(a,b),angle=Math.atan2(b,a);
     let color=base,s=1;
     if(!shirt&&y>.295&&y<.949&&(y-.295)%.078<.021)color=rib;
     if(abs(x)>.26&&abs(v+.05+.33*(abs(x)-.274))<.0025)s=.7;
     if(y>.923&&y<.928||y>.934&&y<.937)s=.65;
     if(r<.79){color=liner;s=1-.52*r*r}
     else if(r<1){
       color=rib;
       s=.73+.34*sin((r-.79)*PI/.21)+.074*sin(146*angle);
       if(r<.812||r>.973)s*=.7
     }else if(r<1.042)s=.82+4.2*(r-1);
     if(v>-.704*rz&&v<-.40*rz&&abs(x)<.045){
       color=tag;s=abs(x)<.029&&abs(v/rz+.54)<.026?.52:1
     }
     const grain=texels[4*((j%n)*n+(i%n))]*s,k=4*(j*size+i);
     pixels[k]=min(255,grain*color.r);pixels[k+1]=min(255,grain*color.g);pixels[k+2]=min(255,grain*color.b);pixels[k+3]=255
   }
   const tex=new T.DataTexture(pixels,size,size);
   tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
   tex.anisotropy=4;tex.needsUpdate=true;
   const m=mat.clone();m.map=tex;return m
 }
 const materials=[mat,print(true),print(false)];
 let pos=[],indices=[],colors=[],uv=[],wrinkles=[],panels=[];
 function batch(name,adjustable=false){
   const geo=new T.BufferGeometry();
   const attr=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);
   geo.setAttribute('position',attr);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geo.setIndex(indices);geo.computeVertexNormals();
   if(panels.length){
     let from=0;
     for(const [start,count,key] of panels){
       if(start>from)geo.addGroup(from,start-from,0);
       geo.addGroup(start,count,key);from=start+count
     }
     if(indices.length>from)geo.addGroup(from,indices.length-from,0)
   }
   const m=new T.Mesh(geo,panels.length?materials:mat);
   m.name=name;m.receiveShadow=true;m.castShadow=true;m.frustumCulled=false;
   root.add(m);
   batches.push({m,attr,rest:attr.array.slice(),wr:new Float32Array(wrinkles),adjustable});
   pos=[];indices=[];colors=[];uv=[];wrinkles=[];panels=[];
   return m
 }
 function vertex(p,c){
   let [x,y,z,light=1,dx=0,dz=0,u=x,v=z]=p;
   pos.push(x,y,z);uv.push(u/4.8,v/4.8);wrinkles.push(dx,dz);
   colors.push(light*c.r,light*c.g,light*c.b);
   return pos.length/3-1
 }
 const stitch=(a,b,c,d)=>indices.push(a,c,b,b,c,d);
 function grid(nx,nz,shade,fn){
   const color=new T.Color(shade);
   for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
     const d=vertex(fn(i/nx,j/nz),color);
     if(i&&j)stitch(d-nx-2,d-nx-1,d-1,d)
   }
 }
 // Two cloth faces and a continuous rounded return fold, with sewn hems and edge puckering.
 function fold(cx,cz,width,depth,lo,hi,shade,k,detail=''){
   const h=hi-lo,w=width*.5,d=depth*.5;
   const nx=Math.ceil(width*(hi===19?1.32:.76)),nz=Math.ceil(depth*(hi===19?1.32:.76));
   const col=new T.Color(shade),seam=col.clone().multiplyScalar(.63);
   const folded=min(.57,.24*h),puff=min(.32,h*.087);
   function shape(u,v,level,bulge=0,lift=0){
     const a=u*2-1,b=v*2-1,U=a**8,V=b**8,edge=U+V-U*V;
     const dx=sin(6*b+k+a)*.12+.05*cos(27*b+2*k),dz=.1*cos(7*a+k)+.054*sin(21*a+b+k);
     const x=cx+a*(w-.2-folded+bulge*U-.47*V)+dx*(.3+.7*U);
     const z=cz+b*(d-.2-folded+bulge*V-.53*U)+dz*(.4+.6*V);
     const crimp=sin(7*a+4*b+k)+.56*cos(13*b-2*a+k)+.62*sin(22*a+19*b+k)*edge;
     const y=(hi+lo)/2+level*h*(.5-.21*edge)+.076*crimp+lift;
     const lateral=.24*sin(k+29*a+7*b)+.2*cos(3*k+32*b-5*a)+.21*sin(9*a+15*b+2*level);
     return [x,min(hi,max(lo,y)),z,1-.19*edge,a*U*(puff+lateral),b*V*(puff+lateral),x,z]
   }
   const top=(u,v,lift=0)=>shape(u,v,1,0,lift);
   // A slight tuck of the outer face leaves room for the embroidered details.
   function face(u,v,lift=0){
     const p=top(u,v);
     if(detail==='denim')p[1]=min(hi,p[1]-.18+lift);
     return p
   }
   const start=pos.length/3;
   if(detail==='tee'||detail==='sailor'){
     panels.push([indices.length,6*nx*nz,detail==='tee'?1:2]);
     grid(nx,nz,0xffffff,(u,v)=>{
       const p=face(u,v);
       p[6]=4.8*u;p[7]=4.8*v;
       const x=(u-.5)/.289,z=(v-(detail==='tee'?.28:.167))/(detail==='tee'?.214:.119);
       p[1]-=.19*max(0,1-x*x-z*z);return p
     })
   }else grid(nx,nz,col,face);
   const bottom=pos.length/3;
   for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
     const p=shape(i/nx,j/nz,-1);
     p[3]*=.67;
     const q=vertex(p,col);
     if(i&&j)stitch(q-nx-2,q-1,q-nx-1,q)
   }
   const boundary=[];
   for(let i=0;i<nx;i++)boundary.push([i,0]);
   for(let j=0;j<nz;j++)boundary.push([nx,j]);
   for(let i=nx;i>0;i--)boundary.push([i,nz]);
   for(let j=nz;j>0;j--)boundary.push([0,j]);
   const N=boundary.length,perimeter=base=>boundary.map(([i,j])=>base+j*(nx+1)+i);
   let row=perimeter(start);
   for(let t=1;t<=8;t++){
     const theta=t*PI/8;
     const next=t===8?perimeter(bottom):boundary.map(([i,j],idx)=>{
       const wave=.096*cos(k+idx*.47)+.07*sin(k+idx*1.8);
       const p=shape(i/nx,j/nz,cos(theta),sin(theta)*(folded+wave));
       p[3]*=.59+.54*sin(theta);
       p[6]=idx*(width+depth)*2/N;p[7]=h*t/8;
       return vertex(p,col)
     });
     for(let i=0;i<N;i++){
       const j=(i+1)%N;stitch(row[i],next[i],row[j],next[j])
     }
     row=next
   }
   // Inset decorative details share the deformation coordinates of the garment below.
   function patch(x,z,w,d,shade,lift=.062){
     grid(max(2,Math.round(w*nx)),max(2,Math.round(d*nz)),shade,(a,b)=>face(x+a*w,z+b*d,lift))
   }
   function line(x,z,w,d,c,r,l=.114){
     const len=Math.hypot(w*width,d*depth),tx=-d*depth/len*r/width,tz=w*width/len*r/depth;
     grid(max(2,Math.ceil(len*1.7)),1,c,(s,t)=>face(x+w*s+tx*(t-.5),z+d*s+tz*(t-.5),l))
   }
   if(detail==='denim'){
     const yarn=0xe5b17d;
     patch(.04,.046,.92,.14,0x304e76);
     for(const v of [.064,.155,.17])line(.05,v,.9,0,yarn,.05);
     for(const u of [.165,.5,.81])patch(u,.036,.06,.17,0x526f97,.14);
     patch(.56,.06,.192,.113,0xb47348,.143);
     grid(12,13,0x496a91,(u,v)=>face(.19+.606*u+.036*v*(1-2*u),.31+.26*v+.078*v*(1-abs(2*u-1)),.088));
     for(const r of [0,.014]){
       line(.2,.32+r,.58,0,yarn,.055);
       for(const s of [1,-1]){
         const u=.493-s*(.292-r);
         line(u,.32,s*.036,.244-r,yarn,.052);
         line(u+s*.036,.564-r,s*(.256-r),.076,yarn,.052)
       }
     }
   }
   // Double hem running over the front fold.
   const hem=detail==='denim'?0xe4ab70:seam;
   for(const f of [.309,.36]){
     grid(nx,1,hem,(s,t)=>{
       const theta=(f+.022*t)*PI;
       const p=shape(.06+.88*s,1,cos(theta),sin(theta)*(folded+.055));
       p[2]+=.047;return p
     })
   }
 }
 function pile(cx,cz,w,d,start,layers){
   let y=start;
   for(const [h,color,detail] of layers){
     fold(cx,cz,w,d,y,y+h,color,y*2.3+cx*.3+cz*.11,detail);
     y+=h
   }
 }
 pile(-17.5,0,13,30,0,[[3.5,0x536477],[3,0x62788d],[2.5,0xd8d6c7],[2.5,0xebe6cf],[2.5,0x375475],[2.5,0x3f608c],[2.5,0x426794,'denim']]);
 pile(17.5,0,13,30,0,[[3,0xb27555],[3,0xd3956f],[2.5,0x93b7ca],[3.5,0x8bacbf],[2,0x2e4a69],[2.5,0xece6d2],[2.5,0xfff8e6,'sailor']]);
 pile(0,-12.25,22,5.5,0,[[4,0x4d6c87],[4,0x415b76],[4,0x6d829a],[3.5,0x9ebacc],[3.5,0x95b7ce]]);
 batch('Side and back stacks');
 pile(0,12.25,22,5.5,0,[[3,0x436089],[3,0x54769a],[3,0x879caf],[2,0xf6eed3],[2,0xf7f3e4],[3,0xbcd2de],[3,0xabc5d6]]);
 const front=batch('Front stack');
 pile(0,0,22,19,16,[[1.5,0xf1a034],[1.5,0xffb648,'tee']]);
 batch('Cotton shirt');
 pile(0,0,22,19,10,[[3,0x6c92ae],[3,0x84a6c1]]);
 batch('Extra layer',true).visible=false;
 root.userData.cutaway=on=>{front.visible=!on};
 root.userData.deform=(result,protection='wrapped',section=false)=>{
   for(const {m,attr,rest,wr,adjustable} of batches){
     if(adjustable){
       m.visible=protection!=='wrapped';
       if(!m.visible)continue
     }
     const slice=section&&(adjustable||m.name==='Cotton shirt');
     const a=attr.array,scale=adjustable&&protection==='case'?2/3:1;
     for(let i=0,j=0;i<a.length;i+=3,j+=2){
       const x=rest[i],y=16+(rest[i+1]-16)*scale,z=slice?(rest[i+2]-9.5)*.5:rest[i+2];
       const displaced=result.at(x,z,y);
       const sag=min(1,max(0,(y-displaced)*.32));
       a[i]=x+sag*wr[j];a[i+1]=displaced;a[i+2]=z+sag*wr[j+1]
     }
     attr.needsUpdate=true;
     m.geometry.computeVertexNormals()
   }
 };
 return root
}
