'use strict';

// Local Y is the long axis of the suitcase. The finished model rests on world Y = 0.
function buildLuggage(mode){
 const T=THREE,pi=Math.PI,wheel=mode==='wheel';
 const root=new T.Group(),body=new T.Group(),casters=new T.Group();
 root.name='suitcase';body.name='body';casters.name='casters';
 root.add(body,casters);root.userData.body=body;
 const paint=(color,roughness=.49,metalness=.04)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const orange=paint(0xf96332,.34),rib=paint(0xff703e,.34),edge=paint(0xb83a1c,.55);
 const seal=paint(0x19262d),tread=paint(0x1a2024,.82),trim=paint(0x34434a,.37,.17);
 const steel=paint(0xadb6b9,.29,.46),alloy=paint(0x63717a,.34,.51);
 const X=wheel?11.5:11.48,Y=wheel?7:17.5,Z=wheel?7:6;
 const axis=new T.Vector3(0,1,0);
 function mesh(parent,geo,m,x,y,z){
   const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj
 }
 // Preserve broad planar faces and spend segments only on the rounded edges.
 function box(p,m,w,h,d,x,y,z,r=.15,n=2){
   r=Math.min(r,w*.5,h*.5,d*.5);
   const dims=[w,h,d],k=n*2+1,geo=new T.BoxGeometry(w,h,d,k,k,k);
   const {position:a,normal:b}=geo.attributes,v=new T.Vector3(),o=new T.Vector3();
   for(let i=0;i<a.count;i++){
     v.fromBufferAttribute(a,i);
     for(let j=0;j<3;j++){
       const half=dims[j]/2,u=v.getComponent(j),s=u>=0?1:-1;
       const t=Math.round((half-Math.abs(u))*k/dims[j]);
       v.setComponent(j,s*(half-r*t/n));o.setComponent(j,s*(half-r))
     }
     v.sub(o).normalize();b.setXYZ(i,v.x,v.y,v.z);
     v.multiplyScalar(r).add(o);a.setXYZ(i,v.x,v.y,v.z)
   }
   return mesh(p,geo,m,x,y,z)
 }
 function cylinder(p,m,r,h,x,y,z,horizontal=false){
   const g=new T.CylinderGeometry(r,r,h,32);
   if(horizontal)g.rotateZ(-pi/2);
   return mesh(p,g,m,x,y,z)
 }
 function band(p,m,w,h,d,x,y,z,corner){
   // The zipper follows the outline of the shell through the corners.
   const shape=new T.Shape(),r=corner,a=w/2-r,b=h/2-r;
   shape.moveTo(a,-b-r);
   for(let j=0;j<4;j++)shape.absarc(j<2?a:-a,(j===1||j===2)?b:-b,r,(j-1)*pi/2,j*pi/2,false);
   shape.closePath();
   const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:5});
   return mesh(p,geo,m,x,y,z-d/2)
 }
 const base=wheel?-Y:-Y+2.13,top=Y,mid=(base+top)*.5,len=top-base;
 const front=Z-.36;
 for(const side of [-1,1]){
   const z=side===1?front:Z;
   // Each half has a broad rounded outer lip and a straighter return at the zipper.
   box(body,orange,2*X,len,z-.22,0,mid,side*(z+.22)/2,2.15,5);
   band(body,orange,2*X-.016,len-.016,2.29,0,mid,side*1.48,2.17);
   band(body,edge,2*X+.018,len+.018,.105,0,mid,side*.57,2.15);
   band(body,trim,2*X+.06,len+.06,.17,0,mid,side*.43,2.18);
 }
 band(body,seal,2*X-.08,len-.08,.78,0,mid,0,2.14);
 band(body,alloy,2*X-.045,len-.045,.095,0,mid,0,2.14);
 for(let i=-3;i<=3;i++){
   const span=len-4.45-.24*i*i,x=i*2.72;
   box(body,rib,1.72,span,.7,x,mid,front+.01,.35,4);
   if(wheel)box(body,rib,1.72,span,.68,x,mid,-Z-.01,.34,3);
 }
 // Recessed carry handle and two separate over-center latches on the long side.
 const grip=wheel?4.8:9.4;
 box(body,seal,.36,grip+2.4,3.32,X-.15,mid,0,.18);
 box(body,trim,.22,grip+1.5,2.67,X+.034,mid,0,.11);
 box(body,seal,.23,grip,2.22,X+.057,mid,0,.11);
 box(body,trim,.55,grip+.56,1.18,X+.235,mid,0,.275,3);
 for(const s of [-1,1]){
   const y=mid+s*(grip/2+.24);
   box(body,alloy,.44,1.04,1.82,X+.16,y,0,.19);
   box(body,seal,.45,.67,1.58,X+.223,y,0,.19);
   const t=mid+s*(len*.31);
   const sign=wheel?-1:1;
   box(body,seal,.46,2.52,3.55,sign*(X+.012),t,0,.21);
   box(body,alloy,.3,1.98,2.74,sign*(X+.19),t,0,.13);
   box(body,trim,.28,1.67,2.39,sign*(X+.29),t,.12,.13);
   box(body,steel,.19,1.39,.32,sign*(X+.41),t,-.61,.09);
   box(body,edge,.18,.78,.36,sign*(X+.41),t,.75,.08);
 }
 box(body,seal,9,.35,3.22,0,top-.1,-.5,.17);
 box(body,trim,7.2,.56,1.09,0,top+.2,-.53,.28,3);
 for(const s of [-1,1]){
   box(body,alloy,1.05,.51,1.65,s*3.65,top+.15,-.53,.24);
   box(body,seal,.72,.51,1.21,s*3.65,top+.23,-.53,.24);
 }
 function twin(p){
   // Crown and sidewall profile around the axle. A short flat section meets the floor.
   const profile=[[1.66,-.72],[2.16,-.72],[2.37,-.64],[2.5,-.44],[2.5,.44],[2.37,.64],[2.16,.72],[1.66,.72],[1.66,-.72]];
   for(const side of [-1,1]){
     const cx=side*1.58;
     const tire=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48);
     tire.rotateZ(-pi/2);
     mesh(p,tire,tread,cx,2.42,0);
     cylinder(p,trim,1.78,1.47,cx,2.42,0,true);
     cylinder(p,alloy,1.52,.11,cx+side*.756,2.42,0,true);
     cylinder(p,seal,1.28,.13,cx+side*.793,2.42,0,true);
     cylinder(p,trim,.92,.14,cx+side*.848,2.42,0,true);
     cylinder(p,steel,.37,.16,cx+side*.875,2.42,0,true);
     const pos=tire.attributes.position;
     for(let i=0;i<pos.count;i++)pos.setY(i,Math.max(-2.42,pos.getY(i)));
   }
   box(p,trim,1.52,4.32,2.68,0,4.03,-.36,.68,3).rotation.x=-.23;
   cylinder(p,trim,1.62,1.46,0,2.42,0,true);
   cylinder(p,seal,2.1,.54,0,6,-.78);
   cylinder(p,alloy,1.9,.35,0,6.41,-.78);
   cylinder(p,trim,1.52,2.58,0,7.83,-.78);
   cylinder(p,seal,2.14,.7,0,9.17,-.78);
   box(p,trim,5,1.17,5.32,0,9.83,-.78,.57,3)
 }
 if(wheel){
   // A single caster supports the cropped upright corner in the point-load scenario.
   twin(casters);body.position.set(X-3.55,10.04+Y,Z-4.04)
 }else{
   for(const s of [-1,1])for(const z of [-1,1]){
     const p=new T.Group();casters.add(p);twin(p);
     p.position.set(s*(X-2.95),-18,z*3.31);p.scale.set(.34,.34,.34);
     p.rotation.y=s*pi*.23
   }
   for(const p of [body,casters]){
     p.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0,0,1),new T.Vector3(1,0,0),axis));
     p.position.y=Z
   }
 }
 // Keep the opaque caster independent of the shell for transparent inspection.
 function batch(p){
   const groups=new Map();
   p.updateMatrixWorld(true);
   const inv=p.matrixWorld.clone().invert();
   p.traverse(obj=>{
     if(!obj.isMesh)return;
     const g=obj.geometry;g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,obj.matrixWorld));
     const m=obj.material;
     if(!groups.has(m))groups.set(m,{vertices:[],normals:[],indices:[]});
     const {vertices,normals,indices}=groups.get(m),offset=vertices.length/3;
     vertices.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);
     if(g.index)for(const i of g.index.array)indices.push(offset+i);
     else for(let i=0;i<g.attributes.position.count;i++)indices.push(offset+i);
     g.dispose()
   });
   p.clear();
   for(const [m,{vertices,normals,indices}] of groups){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
     g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setIndex(indices);
     const obj=mesh(p,g,m.clone(),0,0,0);obj.castShadow=obj.receiveShadow=true
   }
 }
 batch(body);batch(casters);return root
}
