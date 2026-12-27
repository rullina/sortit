'use strict';
// Diagnostic illustration of an existing layout. Scores drive an exaggerated
// visual response, never a material model, fracture prediction or impact clock.
function createStressView(config,registry,bag,test){
 const T=THREE,V=T.Vector3,{min,max,abs,PI}=Math;
 const {W,H,D}=config,drop=test.type==='drop',face=test.face;
 const group=new T.Group(),frameRoot=new T.Group(),oriented=new T.Group();
 const owned=new Set(),keep=o=>{owned.add(o);return o};
 const vectors={top:[0,1,0],bottom:[0,-1,0],left:[-1,0,0],right:[1,0,0],front:[0,0,1],back:[0,0,-1]};
 const q=new T.Quaternion().setFromUnitVectors(new V(...vectors[face]),new V(0,drop?-1:1,0));
 const flip=drop?face==='top':face==='bottom';
 // The simulation rolls the bag onto its right side first, then onto its lid.
 if(flip)q.set(0,0,-1,0);
 const dims=v=>{v.applyQuaternion(q);return v.set(abs(v.x),abs(v.y),abs(v.z))};
 const {x:width,y:height,z:depth}=dims(new V(W,H,D));
 const unit=max(2.4,min(5.5,(width+depth+height)/25)),lift=unit*(drop?2.8:1.4);
 const unif=value=>({value}),amount=unif(0),rise=unif(0),sense=unif(drop?-1:1);
 const levels=[],rest=new T.Quaternion();
 const motion=test.motion,finals=new Map((motion?.final||[]).map(v=>[v.id,v]));
 const tracks=new Map();
 for(const m of motion?.moves||[]){
   if(!tracks.has(m.id))tracks.set(m.id,[]);
   const event={...m};
   event.from=new V(...m.from);
   event.to=new V(...m.to);
   event.axis=new V(...m.axis);
   event.pivot=m.pivot?new V(...m.pivot):null;
   tracks.get(m.id).push(event)
 }
 group.add(frameRoot);frameRoot.add(oriented);oriented.position.y=-H/2;
 frameRoot.quaternion.copy(q);frameRoot.position.y=height/2;
 // The diagnostic mesh shares the original buffers. Only its shader receives
 // deformation uniforms. Normal packing, previews and picking remain untouched.
 const vertexShader=`
 uniform vec3 center,span,foldOrigin,foldHalf,wrinkle;
 uniform mat3 foldBasis;
 varying vec3 viewPos;
 varying float wrinkled;
 uniform float amount,rise,offset,squeeze,softness,sense,closing;
 varying vec3 N;
 varying float value;
 varying vec2 tex;
 varying vec3 tint;
 void main(){
   tex=uv;
   #ifdef USE_COLOR
    tint=color.rgb;
   #else
    tint=vec3(1.);
   #endif
   vec3 p=(modelMatrix*vec4(position,1.)).xyz;
   wrinkled=min(1.,length(wrinkle)*5.);
   if(wrinkled>0.){
     // Fold the knit, seams and collar in the same garment frame.
     // Keep this surface detail inside the solver's changing envelope.
     vec3 q=((p-foldOrigin)*foldBasis)/foldHalf;
     vec3 wave=sin(10.*q+2.1*q.yzx+.6*cos(5.*q.zxy));
     vec3 pinch=wrinkle.yzx*(.55+.45*wave.yzx)+wrinkle.zxy*(.55+.45*wave.zxy);
     q*=1.-.82*pinch;
     q+=.36*wrinkle*wave*max(vec3(0.),1.-abs(q));
     p=foldOrigin+foldBasis*(clamp(q,-1.,1.)*foldHalf);
   }
   vec3 v=2.*(p-center)/span;
   float d=length(v.xz);
   float side=clamp(.5+.5*sense*v.y,0.,1.);
   float local=exp(-1.28*d*d);
   float edge=pow(clamp(abs(v.y),0.,1.),1.8);
   float creases=sin(p.x*1.8+p.z*1.3+p.y)*cos(p.z*2.-p.y*1.6);
   float fold=softness*amount;
   float sinking=clamp(.5+v.y*.5,0.,1.);
   p.y+=rise+amount*(offset-squeeze*sinking)-closing*sinking;
   p.y-=sense*fold*(.09*span.y*local*side+.11*creases)*(1.-edge);
   p.xz+=fold*v.xz*(1.-edge)*(.21+.21*creases);
   value=clamp(.74*side+.22*local+.016*creases,0.,1.);
   N=normalize(normalMatrix*normal);
   viewPos=(viewMatrix*vec4(p,1.)).xyz;
   gl_Position=projectionMatrix*vec4(viewPos,1.);
 }`;
 const fragmentShader=`
 uniform float amount,intensity,alpha,kind;
 uniform vec3 baseColor;
 uniform sampler2D fabric;
 uniform vec2 repeatUV;
 varying vec3 N,tint;
 varying vec3 viewPos;
 varying float wrinkled;
 varying vec2 tex;
 varying float value;
 void main(){
   vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
   vec3 facet=cross(dFdx(viewPos),dFdy(viewPos));
   if(wrinkled>0.&&dot(facet,facet)>1.e-12)n=normalize(mix(n,normalize(facet),.72*wrinkled));
   float sun=max(0.,dot(n,normalize(vec3(-.55,.79,.53))));
   float rim=max(0.,dot(n,normalize(vec3(.86,.51,-.52))));
   float edge=pow(clamp(1.-abs(n.z),0.,1.),3.);
   float light=.48+.72*sun+.22*rim+.18*n.y;
   vec3 dye=baseColor*tint;
   #ifdef TEXTURED
    dye*=texture2D(fabric,tex*repeatUV).rgb;
   #endif
   vec3 base=dye*light+.04*edge*vec3(.58,.77,1.);
   float a=alpha;
   if(kind>.5&&kind<1.5){
     base=mix(vec3(.12,.22,.31),vec3(.76,.9,1.),light*.63+.28*edge);
     a*=.51+edge*.79;
   }
   // Separate diagonal bars and a dark keyline leave most dye and weave visible.
   float strength=intensity*amount*(kind>1.5?.25:1.);
   float pattern=abs(fract((gl_FragCoord.x-gl_FragCoord.y)*.064)-.5);
   float band=smoothstep(.59,.72,value)*smoothstep(.13,.76,strength);
   float hatch=1.-smoothstep(.09,.15,pattern);
   float shadow=1.-smoothstep(.14,.21,pattern);
   float stroke=(1.-smoothstep(.003,.016,abs(value-.65)))*smoothstep(.51,.92,strength);
   vec3 ink=mix(vec3(1.,.45,.014),vec3(1.,.97,.72),hatch);
   base=mix(base,vec3(.023,.033,.051),.68*band*shadow);
   base=mix(base,ink,max(band*hatch,stroke));
   gl_FragColor=vec4(base,a);
   #include <colorspace_fragment>
 }`;
 function surface(record,kind,orig,alpha){
   const transparent=alpha<1,map=orig.map;
   return keep(new T.ShaderMaterial({vertexShader,fragmentShader,vertexColors:!!orig.vertexColors,
     defines:map?{TEXTURED:1}:{},
     uniforms:{...record.uniforms,amount,rise,sense,baseColor:unif(orig.color||new T.Color(0xffffff)),
       fabric:unif(map||null),repeatUV:unif(map?.repeat||new T.Vector2(1,1)),alpha:unif(alpha),kind:unif(kind)},
     transparent,depthWrite:!transparent,side:transparent?T.FrontSide:T.DoubleSide,forceSinglePass:true}))
 }
 function block(center,span,softness){
   return {center,span,lo:center.y-span.y/2,hi:center.y+span.y/2,
     uniforms:{center:unif(center),span:unif(span),softness:unif(softness),
       foldBasis:unif(new T.Matrix3()),foldOrigin:unif(new V()),foldHalf:unif(new V(1,1,1)),wrinkle:unif(new V()),
       intensity:unif(0),offset:unif(0),squeeze:unif(0),closing:unif(0)}}
 }
 function copy(src,record,isBag=false){
   const clone=src.clone(true),materials=new Map();
   clone.visible=true;oriented.add(clone);
   clone.traverse(o=>{
     if(!o.isMesh)return;
     const orig=o.material;
     let kind=0,alpha=1;
     let state=record;
     if(isBag){
       kind=1;const layer=orig.userData.layer;
       alpha=layer===1?.102:layer===0?.083:layer===4?.74:layer===3?.44:layer===6?.55:.33;
       o.renderOrder=40+layer
     }else if(record.id==='cam'){
       let parent=o;
       while(parent.parent&&parent.parent!==clone)parent=parent.parent;
       if(parent.name!=='wrap')state=record.rigid;
       if(parent.name==='camera')kind=2;
       else{alpha=parent.name==='wrap'?.42:parent.name==='lid'?.17:.21;o.renderOrder=15}
     }
     const key=kind+':'+alpha+':'+orig.id;
     if(!materials.has(key))materials.set(key,surface(state,kind,orig,alpha));
     o.material=materials.get(key);o.castShadow=o.receiveShadow=false;o.frustumCulled=false
   });
   return clone
 }
 const shell=block(new V(0,height/2,0),new V(width,height,depth),.14);
 const bagModel=copy(bag,shell,true);
 for(const [id,{m,u,pos}] of registry){
   const last=finals.get(id)||u;
   const c=new V(last.x+last.w*.5-W*.5,last.y+last.h*.5-H*.5,last.z+last.d*.5-D*.5);
   c.applyQuaternion(q);c.y+=height/2;
   const cloth=catalog[id].kind==='cloth';
   const item=block(c,dims(new V(last.w,last.h,last.d)),cloth?1:0);
   item.id=id;item.cloth=cloth;
   if(id==='cam'){
     item.rigid=block(c,item.span,0);
     item.rigid.uniforms.intensity=item.uniforms.intensity
   }
   item.model=copy(m,item);
   item.initial=pos;item.orientation=m.quaternion.clone();
   item.model.position.copy(pos);item.track=tracks.get(id)||[];
   // Completed turns are cardinal. Convert each strain to mesh coordinates
   // once, so that a later tip rotates existing creases with the garment.
   const rot=item.orientation.clone();
   function localSize(size){
     const s=new V(...size).applyQuaternion(rot.clone().invert());
     return s.set(abs(s.x),abs(s.y),abs(s.z))
   }
   item.original=localSize([u.w,u.h,u.d]);
   item.folds=[];
   for(const e of item.track){
     if(e.angle)rot.premultiply(new T.Quaternion().setFromAxisAngle(e.axis,e.angle));
     if(!e.fold)continue;
     e.factor=localSize(e.fold.after).divide(localSize(e.fold.before));
     item.folds.push(e);
   }
   levels.push(item)
 }
 levels.sort((a,b)=>a.lo-b.lo);
 const intersect=(a,b)=>['x','z'].every(k=>2*abs(a.center[k]-b.center[k])<a.span[k]+b.span[k]-.001);
 const sceneTop=max(0,...levels.map(r=>r.hi));
 // Project each item onto its nearest supports along the selected direction.
 // Rigid items translate only. Cloth has a compressible visual envelope.
 function settle(t){
   const item=i=>t.items?.[i.id]||{};
   const score=i=>max(0,+(item(i).score??0));
   const load=i=>max(0,+(item(i)[drop?'energyJ':'pressureKPa']??0));
   const maxScore=max(.001,...levels.map(score)),maxLoad=max(.001,...levels.map(load));
   let top=0;
   for(const [j,r] of levels.entries()){
     const target=r.id===t.target,neighbor=r.id===t.hardId;
     const k=min(1,.62*Math.sqrt(score(r)/maxScore)+.38*Math.sqrt(load(r)/maxLoad));
     const active=score(r)>0||load(r)>0;
     r.weight=active?max(.16+.84*k,target?.79:neighbor?.55:0):0;
     r.uniforms.intensity.value=r.weight;
     let floor=0;
     for(let i=0;i<j;i++)if(intersect(r,levels[i]))floor=max(floor,levels[i].end);
     if(r.rigid||config.settle===false)floor=r.lo;
     r.uniforms.offset.value=floor-r.lo;
     const pressure=item(r).pressureKPa||0;
     const strain=drop?.38*pressure/(pressure+6):.78*pressure/(pressure+3.6);
     r.uniforms.squeeze.value=strain*(r.cloth?r.span.y:r.rigid?2:0);
     if(r.rigid)r.rigid.uniforms.offset.value=0;
     r.end=floor+r.span.y-r.uniforms.squeeze.value;
     top=max(top,r.end)
   }
   return min(height,max(1,top))
 }
 // XZ drafting grids and perimeter ticks stay legible through the bag.
 function plate(upper){
   const size=new T.Vector2(width+(upper?4:9),depth+(upper?4:9));
   const material=keep(new T.ShaderMaterial({
     uniforms:{size:unif(size),amount,upper:unif(upper?1:0),impact:unif(drop?1:0)},
     side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
     vertexShader:`varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 q;uniform vec2 size;uniform float amount,upper,impact;
       void main(){
         vec2 p=q*size,a=abs(p)-.5*size+1.35;
         float f=length(max(a,0.))+min(0.,max(a.x,a.y))-1.35;
         if(f>0.)discard;
         vec2 cell=abs(fract(p/3.)-.5);
         float grid=1.-smoothstep(.004,.025,min(cell.x,cell.y));
         float tick=1.-smoothstep(.025,.08,abs(fract(p.x+p.y)-.5));
         float edge=smoothstep(-.33,-.06,f);
         float heat=max(upper,impact)*(.38+.62*amount);
         vec3 ink=mix(vec3(.12,.33,.45),vec3(1.,.47,.056),heat);
         float opacity=mix(.18,.047,upper)+grid*mix(.18,.14,upper);
         opacity+=max(edge*.94,tick*.7*smoothstep(-.95,-.56,f));
         opacity+=smoothstep(-.95,-.55,f)*upper*.48;
         gl_FragColor=vec4(ink,min(opacity,1.));
         #include <colorspace_fragment>
       }`
   }));
   const plane=new T.Mesh(keep(new T.PlaneGeometry(size.x,size.y)),material);
   plane.rotation.x=-PI/2;plane.renderOrder=upper?60:-100;group.add(plane);return plane
 }
 const floor=plate(false),press=drop?null:plate(true);
 floor.position.y=-.85;
 const gold=keep(new T.MeshBasicMaterial({color:0xffc65c}));
 const amber=keep(new T.MeshBasicMaterial({color:0xff9f16}));
 function rod(parent,geo,m,y){
   const x=new T.Mesh(keep(geo),m);parent.add(x);x.position.y=y
 }
 const pointers=new T.Group();group.add(pointers);
 for(const dx of (drop?[-.5,.5]:[-.29,0,.29])){
   const arrow=new T.Group();pointers.add(arrow);
   arrow.position.x=width*dx+(drop?Math.sign(dx)*3.2:0);
   if(drop)arrow.position.z=-depth*dx;
   rod(arrow,new T.CylinderGeometry(unit*.036,unit*.036,unit,12),gold,unit*.86);
   rod(arrow,new T.ConeGeometry(unit*.163,unit*.43,16).rotateX(PI),amber,unit*.215);
   rod(arrow,new T.CylinderGeometry(unit*.036,unit*.036,unit*.14,12),gold,unit*1.55)
 }
 const pinMap=document.createElement('canvas');pinMap.width=pinMap.height=128;
 const ctx=pinMap.getContext('2d');
 function circle(r,shade,stroke=0){
   ctx.beginPath();ctx.arc(64,64,r,0,PI*2);
   if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle=shade;ctx.stroke()}
   else{ctx.fillStyle=shade;ctx.fill()}
 }
 circle(35,'#0a1a2ae3');circle(34,'#ffffff',5);circle(14,'#ffb51c');
 ctx.setLineDash([19,8]);circle(51,'#ffbc35',6);
 const targetMap=keep(new T.CanvasTexture(pinMap));targetMap.colorSpace=T.SRGBColorSpace;
 const markers=[];
 for(let i=0;i<2;i++){
   const pin=new T.Sprite(keep(new T.SpriteMaterial({map:targetMap,depthTest:false,depthWrite:false,transparent:true})));
   pin.renderOrder=110-i;group.add(pin);markers.push(pin)
 }
 const ease=v=>{v=min(1,max(0,v));return v*v*(3-2*v)};
 // Replay ordered event segments in bag axes before rotating into the impact frame.
 const delta=new T.Quaternion(),half=new V(W*.5,0,D*.5);
 const foldRotation=new T.Quaternion(),foldMatrix=new T.Matrix4();
 function pose(r,time,isolated=false){
   const obj=r.model;
   obj.position.copy(r.initial);obj.quaternion.copy(r.orientation);
   obj.scale.setScalar(1);
   const uniforms=r.uniforms,crease=uniforms.wrinkle.value;
   crease.setScalar(0);
   for(const m of r.track){
     if(time<=m.t0)break;
     const s=ease((time-m.t0)/max(.000001,m.t1-m.t0));
     if(m.angle&&m.pivot){
       delta.setFromAxisAngle(m.axis,m.angle*s);
       obj.quaternion.premultiply(delta);
       obj.position.copy(m.from).sub(m.pivot).applyQuaternion(delta).add(m.pivot)
     }else obj.position.lerpVectors(m.from,m.to,s);
     if(s===1)obj.position.copy(m.to);
     if(m.factor)for(const k of ['x','y','z']){
       obj.scale[k]*=1+(m.factor[k]-1)*s;
       crease[k]+=max(0,1-m.factor[k])*s;
     }
     obj.position.sub(half);
     if(time<m.t1)break
   }
   if(isolated){
     obj.position.set(0,H/2,0);
     obj.quaternion.copy(r.orientation);
   }
   if(r.folds.length){
     uniforms.foldHalf.value.copy(r.original).multiply(obj.scale).multiplyScalar(.5);
     foldRotation.multiplyQuaternions(frameRoot.quaternion,obj.quaternion);
     uniforms.foldBasis.value.setFromMatrix4(foldMatrix.makeRotationFromQuaternion(foldRotation));
     uniforms.foldOrigin.value.copy(obj.position).add(oriented.position).applyQuaternion(frameRoot.quaternion).add(frameRoot.position);
   }
 }
 // A visible path follows the centre of a shifting part, including its pivot arc.
 const paths=new T.Group(),segments=20;
 oriented.add(paths);
 for(const events of tracks.values())for(const e of events){
   const points=[];
   for(let j=0;j<=segments;j++){
     const v=e.from.clone(),t=j/segments;
     if(e.pivot)v.sub(e.pivot).applyAxisAngle(e.axis,e.angle*t).add(e.pivot);
     else v.lerp(e.to,t);
     points.push(v.sub(half))
   }
   const geo=keep(new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,unit*.031,6,false));
   const ink=keep(new T.MeshBasicMaterial({transparent:true,color:0x75fff0,depthTest:false,depthWrite:false}));
   const line=new T.Mesh(geo,ink);line.renderOrder=90;
   paths.add(line);e.line=line
 }
 const ext=new V(),box=new T.Matrix4(),bounds=[width+7,height+lift,depth+7,height*.5];
 const top=settle(test);
 function frame(t,p,focus){
   const solo=focus&&levels.find(r=>r.id===focus&&r.folds.length);
   floor.visible=paths.visible=bagModel.visible=!solo;
   for(const r of levels)r.model.visible=!solo||r===solo;
   if(solo){
     pointers.visible=false;
     for(const pin of markers)pin.visible=false;
     if(press)press.visible=false;
     amount.value=rise.value=0;
     frameRoot.quaternion.identity();frameRoot.position.y=0;
     const cursor=p*solo.folds.length,i=min(Math.floor(cursor),solo.folds.length-1),e=solo.folds[i];
     pose(solo,e.t0+(cursor-i)*(e.t1-e.t0),true);
     const radius=max(...solo.original.toArray())*1.25;
     bounds[0]=bounds[2]=radius;bounds[1]=radius*.63;bounds[3]=0;
     return;
   }
   const mid=motion?.midpoint??.5;
   const ramp=(start,duration)=>min(1,max(0,(p-start)/duration));
   const turning=flip?.5*(ease(p/.14)+ease((p-.30)/.10)):ease(p/.20);
   const relax=flip?mid*ramp(.14,.16)+(1-mid)*ramp(.40,.14):ramp(.20,.34);
   frameRoot.quaternion.slerpQuaternions(rest,q,turning);
   // Keep the lowest corner above the contact plane throughout the turn.
   const a=box.makeRotationFromQuaternion(frameRoot.quaternion).elements;
   ext.set(...[0,1,2].map(i=>abs(a[i])*W+abs(a[i+4])*H+abs(a[i+8])*D));
   frameRoot.position.y=ext.y/2;
   for(const r of levels)pose(r,relax);
   rise.value=drop?lift*(1-ramp(.54,.22)**2):0;
   paths.position.set(0,rise.value,0).applyQuaternion(delta.copy(frameRoot.quaternion).invert());
   for(const events of tracks.values())for(const e of events){
     const line=e.line,alpha=(1-ease((relax-e.t1)/.27))*(1-ease((p-.54)/.05));
     line.visible=relax>e.t0&&alpha>.008;
     if(!line.visible)continue;
     const count=Math.round(segments*ease((relax-e.t0)/(e.t1-e.t0)));
     line.geometry.setDrawRange(0,count*36);
     line.material.opacity=.92*alpha
   }
   const free=ease((p-.54)/.22);
   if(drop){
     amount.value=ease((p-.76)/.08)-.27*ease((p-.84)/.1)+.12*ease((p-.94)/.06);
     pointers.position.y=rise.value+height*.50;
     shell.uniforms.squeeze.value=min(height-top,height*.105)
   }else{
     amount.value=ease((p-.76)/.24);
     const headroom=(height-sceneTop)*free;
     shell.uniforms.squeeze.value=sceneTop-top;
     shell.uniforms.closing.value=headroom;
     press.visible=p>.48;
     press.position.y=height+lift*(1-free)-headroom-(sceneTop-top)*amount.value+.51;
     pointers.position.y=press.position.y+.3;
   }
   pointers.visible=p>.48;
   const selected=levels.find(r=>r.id===t.target)||levels[0];
   const secondary=levels.find(r=>r.id===t.hardId&&r!==selected);
   for(const [i,r] of [selected,secondary].entries()){
     const pin=markers[i];pin.visible=!!r&&(i===0||p>=.76);
     if(!r)continue;
     pin.position.copy(r.model.position);
     pin.position.y-=H*.5;pin.position.applyQuaternion(frameRoot.quaternion);
     pin.position.y+=ext.y*.5+rise.value+amount.value*(r.uniforms.offset.value-r.uniforms.squeeze.value*.5);
     pin.scale.setScalar(unit*(i?.66:1.03)*(1+amount.value*.14));
     pin.material.opacity=i?.72:.98
   }
   const stageH=ext.y+lift+(drop?0:unit*1.7);
   bounds[0]=max(ext.x+5,width+5);bounds[1]=stageH-2;
   bounds[2]=max(ext.z+5,depth+5);bounds[3]=stageH*.5-1;
 }
 return {test,group,frame,yaw:width<depth?1.04:.49,pitch:drop?.44:.52,bounds,
   dispose(){for(const obj of owned)obj.dispose();owned.clear()}
 }
}
