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
 const dims=v=>{v.applyQuaternion(q);return v.set(abs(v.x),abs(v.y),abs(v.z))};
 const {x:width,y:height,z:depth}=dims(new V(W,H,D));
 const unit=max(2.4,min(5.5,(width+depth+height)/25)),lift=unit*(drop?2.8:1.4);
 const unif=value=>({value}),amount=unif(0),rise=unif(0),sense=unif(drop?-1:1);
 const levels=[];
 group.add(frameRoot);frameRoot.add(oriented);oriented.position.y=-H/2;
 frameRoot.quaternion.copy(q);frameRoot.position.y=height/2;
 // The diagnostic mesh shares the original buffers. Only its shader receives
 // deformation uniforms. Normal packing, previews and picking remain untouched.
 const vertexShader=`
 uniform vec3 center,span;
 uniform float amount,rise,offset,squeeze,softness,sense,closing;
 varying vec3 N;
 varying float value;
 void main(){
   vec3 p=(modelMatrix*vec4(position,1.)).xyz;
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
   value=clamp(.16+.46*side+.43*local+.035*creases,0.,1.);
   N=normalize(normalMatrix*normal);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
 const fragmentShader=`
 uniform float amount,intensity,alpha,tone,kind;
 varying vec3 N;
 varying float value;
 void main(){
   vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
   float lambert=.26+.52*max(0.,dot(n,normalize(vec3(-.56,.76,.76))))+.14*n.y;
   float edge=pow(1.-abs(n.z),2.3);
   float light=clamp(tone*lambert+.17*edge,.04,.94);
   vec3 base=mix(vec3(.009,.021,.057),vec3(.42,.58,.74),light);
   float a=alpha;
   if(kind>.5&&kind<1.5){
     base=mix(vec3(.12,.22,.31),vec3(.76,.9,1.),light+.3*edge);
     a*=.55+edge*.82;
   }
   float k=intensity*amount*(kind>1.5?.31:1.);
   float strength=k*value;
   float hatch=1.-smoothstep(.13,.215,abs(fract((gl_FragCoord.x-gl_FragCoord.y)*.073)-.5));
   float field=1.-smoothstep(.022,.065,abs(fract(value*4.)-.5));
   float amber=smoothstep(.11,.76,strength);
   vec3 heat=mix(vec3(.39,.156,.009),vec3(1.,.57,.028),amber);
   heat+=vec3(1.,.91,.59)*max(.87*field,hatch*(.44+.37*amber));
   base=mix(base,heat,smoothstep(.09,.53,strength)*.93);
   gl_FragColor=vec4(base,a);
   #include <colorspace_fragment>
 }`;
 function surface(record,kind,tone,alpha){
   const transparent=alpha<1;
   return keep(new T.ShaderMaterial({vertexShader,fragmentShader,
     uniforms:{...record.uniforms,amount,rise,sense,tone:unif(tone),alpha:unif(alpha),kind:unif(kind)},
     transparent,depthWrite:!transparent,side:transparent?T.FrontSide:T.DoubleSide,forceSinglePass:true}))
 }
 function block(center,span,softness){
   return {center,span,lo:center.y-span.y/2,hi:center.y+span.y/2,
     uniforms:{center:unif(center),span:unif(span),softness:unif(softness),
       intensity:unif(0),offset:unif(0),squeeze:unif(0),closing:unif(0)}}
 }
 function copy(src,record,isBag=false){
   const clone=src.clone(true),materials=new Map();
   clone.visible=true;oriented.add(clone);
   clone.traverse(o=>{
     if(!o.isMesh)return;
     const orig=o.material;
     let kind=0,alpha=1,tone=.26+.76*Math.sqrt(orig.color?.getHSL({}).l||.23);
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
       else{kind=1;alpha=parent.name==='wrap'?.17:parent.name==='lid'?.084:.132;o.renderOrder=15}
     }
     const key=kind+':'+alpha+':'+tone.toFixed(1);
     if(!materials.has(key))materials.set(key,surface(state,kind,tone,alpha));
     o.material=materials.get(key);o.castShadow=o.receiveShadow=false;o.frustumCulled=false
   });
   return clone
 }
 const shell=block(new V(0,height/2,0),new V(width,height,depth),.14);
 copy(bag,shell,true);
 for(const [id,{m,u,pos}] of registry){
   const c=pos.clone();c.y-=H/2;c.applyQuaternion(q);c.y+=height/2;
   const cloth=catalog[id].kind==='cloth';
   const item=block(c,dims(new V(u.w,u.h,u.d)),cloth?1:0);
   item.id=id;item.cloth=cloth;
   if(id==='cam'){
     item.rigid=block(c,item.span,0);
     item.rigid.uniforms.intensity=item.uniforms.intensity
   }
   copy(m,item).position.copy(pos);levels.push(item)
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
     r.uniforms.offset.value=floor-r.lo;
     const pressure=item(r).pressureKPa||0;
     const strain=drop?.38*pressure/(pressure+6):.78*pressure/(pressure+3.6);
     r.uniforms.squeeze.value=strain*(r.cloth?r.span.y:r.rigid?4:0);
     if(r.rigid)r.rigid.uniforms.offset.value=r.uniforms.offset.value-r.uniforms.squeeze.value*.5;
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
 function frame(t,p){
   const top=settle(t);
   if(drop){
     rise.value=lift*(1-min(1,p/.62)**2);
     amount.value=ease((p-.62)/.11)-.29*ease((p-.73)/.14)+.13*ease((p-.87)/.13);
     pointers.position.y=rise.value+height*.48;
     shell.uniforms.squeeze.value=min(height-top,height*.105)
   }else{
     rise.value=0;
     const arrival=ease(p/.32),free=ease((p-.32)/.25);
     amount.value=ease((p-.57)/.43);
     const headroom=(height-sceneTop)*free;
     shell.uniforms.squeeze.value=sceneTop-top;
     shell.uniforms.closing.value=headroom;
     press.position.y=height+lift*(1-arrival)-headroom-(sceneTop-top)*amount.value+.51;
     pointers.position.y=press.position.y+.3;
   }
   const selected=levels.find(r=>r.id===t.target)||levels.slice().sort((a,b)=>b.weight-a.weight)[0];
   const secondary=levels.find(r=>r.id===t.hardId&&r!==selected);
   for(const [i,r] of [selected,secondary].entries()){
     const pin=markers[i];pin.visible=!!r;
     if(!r)continue;
     pin.position.copy(r.center);
     pin.position.y+=rise.value+amount.value*(r.uniforms.offset.value-r.uniforms.squeeze.value*.5);
     pin.scale.setScalar(unit*(i?.68:1.05)*(1+amount.value*.16));
     pin.material.opacity=i?.72:.98
   }
 }
 const maxY=height+lift+(drop?0:unit*1.7);
 return {face,type:test.type,group,frame,yaw:width<depth?1.04:.49,pitch:drop?.44:.52,
   bounds:[width+7,maxY-2,depth+7,maxY*.5-2.5],
   dispose(){for(const obj of owned)obj.dispose();owned.clear()}
 }
}
