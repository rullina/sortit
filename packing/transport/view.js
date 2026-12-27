'use strict';
function createStudio(canvas,events){
 const T=THREE,V=T.Vector3,clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),pi=Math.PI;
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,precision:'highp',preserveDrawingBuffer:true});
 renderer.setClearColor(0xffffff,0);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-36,36,30,-30,.1,900),world=new T.Group();
 function applyCover(model,state){
   model.getObjectByName('wrap').visible=state==='wrapped';
   model.getObjectByName('lid').visible=state!=='inside';
   model.getObjectByName('shell').visible=true
 }
 function cover(state){
   const obj=view==='solo'?solo:registry.get('cam')?.m;
   if(obj?.getObjectByName('wrap')){
     applyCover(obj,state);
     yaw=state==='inside'?.15:.56;
     pitch=state==='inside'?1.34:view==='solo'?.64:.755;
     zoom=1
   }
   update(true)
 }
 const kitGroup=new T.Group(),soloGroup=new T.Group(),ray=new T.Raycaster();
 const cache=new Map(),thumbs=new Map(),registry=new Map(),clock=()=>performance.now();
 scene.add(world);world.add(kitGroup,soloGroup);
 function lights(sc,shadow){
   sc.add(new T.HemisphereLight(0xfffcf6,0xbac7d4,1.86));
   const key=new T.DirectionalLight(0xfff8ee,2.06);
   key.position.set(-37,76,39);sc.add(key);
   const rim=new T.DirectionalLight(0xe9f3ff,1.4);rim.position.set(35,42,-48);sc.add(rim);
   if(shadow){
     key.castShadow=true;
     Object.assign(key.shadow.camera,{left:-55,right:55,bottom:-55,top:55,near:.1,far:200});
     key.shadow.camera.updateProjectionMatrix();
     key.shadow.mapSize.set(1536,1536);key.shadow.bias=-.00034;key.shadow.normalBias=.065;key.shadow.radius=3;
   }
   return key
 }
 const key=lights(scene,true);
 const tiny=new T.Scene(),tinyCam=cam.clone();lights(tiny,false);
 function gradient(rect=false){
  const b=document.createElement('canvas');b.width=b.height=256;
  const ctx=b.getContext('2d'),a=ctx.createImageData(256,256),p=rect?4:2;
  for(let i=0;i<256*256;i++){
    let x=(i%256-128)/128,z=((i>>8)-128)/128,d=Math.pow(Math.abs(x)**p+Math.abs(z)**p,1/p);
    a.data[4*i+3]=Math.round(255*Math.max(0,1-d*d)**(rect?1.35:2.25))
  }
  ctx.putImageData(a,0,0);return new T.CanvasTexture(b)
 }
 const soft=gradient(),foot=gradient(true);
 function shadow(parent,y,w,d,amount,tex=soft){
  let m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:tex,color:0x000000,opacity:amount});
  let s=new T.Mesh(new T.PlaneGeometry(1,1),m);
  s.rotation.x=-pi/2;s.scale.set(w,d,1);s.position.y=y;s.renderOrder=-10;s.userData.shadow=true;parent.add(s);return s
 }
 let shade=shadow(world,-1.1,88,56,.25),narrow=shadow(world,-1.08,62,42,.52,foot),ground=shadow(soloGroup,-1,26,18,.22);
 const render=new T.WebGLRenderTarget(148,116,{samples:4});render.texture.colorSpace=T.SRGBColorSpace;
 const tile=document.createElement('canvas');tile.width=148;tile.height=116;
 function getModel(id,fi){
   let k=id+fi+catalog[id].forms[fi].join();
   if(id==='cam'){
     if(!cache.has(k))cache.set(k,buildCameraKit(catalog.cam.forms[0]));
     return cache.get(k).clone(true)
   }
   if(!cache.has(k)){
     let model=catalog[id].kind==='cloth'?textileModel(id,fi):gearModel(id);
     const f=catalog[id].forms[fi];
     let g=new T.Group();g.add(model);
     const b=new T.Box3().setFromObject(model,true),c=b.getCenter(new V()),s=b.getSize(new V());
     model.position.sub(c);
     g.scale.set(f[1]*.98/s.x,f[3]*.994/s.y,f[2]*.98/s.z);
     let root=new T.Group();root.add(g);
     root.traverse(o=>{if(o.isMesh){o.receiveShadow=o.castShadow=true;o.userData.pick=id}});
     root.updateMatrixWorld(true);cache.set(k,root)
   }
   return cache.get(k).clone(true)
 }
 function thumbnail(id,fi){
   const k=id+fi+catalog[id].forms[fi].join();
   if(thumbs.has(k))return thumbs.get(k);
   const model=getModel(id,fi),f=catalog[id].forms[fi],angle=id==='cam'?.17:.47,pitch=id==='cam'?.98:.64;
   const h=(id==='cam'?1.28:1)*Math.max(f[1]*Math.cos(angle)+f[2]*Math.sin(angle),(f[1]*Math.sin(angle)+f[2]*Math.cos(angle))*Math.sin(pitch)*1.275+f[3]*Math.cos(pitch)*1.275)*.52;
   tiny.add(model);
   const vR=116/148;
   Object.assign(tinyCam,{left:-h,right:h,top:h*vR,bottom:-h*vR});
   tinyCam.position.set(Math.cos(pitch)*Math.sin(angle),Math.sin(pitch),Math.cos(pitch)*Math.cos(angle)).multiplyScalar(100);
   tinyCam.lookAt(0,0,0);tinyCam.updateProjectionMatrix();
   renderer.setRenderTarget(render);renderer.render(tiny,tinyCam);
   const px=new Uint8Array(148*116*4);renderer.readRenderTargetPixels(render,0,0,148,116,px);
   renderer.setRenderTarget(null);tiny.remove(model);
   const ctx=tile.getContext('2d'),data=ctx.createImageData(148,116);
   for(let i=0;i<116;i++)data.data.set(px.subarray(148*4*i,148*4*(i+1)),(115-i)*148*4);
   ctx.putImageData(data,0,0);
   const url=tile.toDataURL('image/png');thumbs.set(k,url);return url
 }
 function disposeObject(g){
   const mats=new Set(),tex=new Set(),geos=new Set();
   g.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const m of [o.material].flat()){mats.add(m);for(const p of Object.values(m))if(p&&p.isTexture&&p!==foot&&p!==soft)tex.add(p)}});
   for(let a of [...geos,...mats,...tex])a.dispose()
 }
 let bag,config,result,layered=false,view='bag',yaw=.56,pitch=.755,zoom=1,opacity=.2,step=0,hoverId,solo,guide,glow,highlight=[],tween=null,boxDims,clip;
 let w=0,h=0,tick=0,anim=null,oldMark=null;
 let diagnostic=null,returnPose=null;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function update(shadow=false){if(shadow)renderer.shadowMap.needsUpdate=true;if(!tick)tick=requestAnimationFrame(draw)}
 function setBag(c,p){
   endStress();
   mark(null);tween=anim=null;view='bag';config=c;result=p;
   if(bag){world.remove(bag);disposeObject(bag)}
   for(let o of kitGroup.children)if(o.userData.shadow)disposeObject(o);
   kitGroup.clear();registry.clear();
   bag=makeBag(c);world.add(bag);bag.userData.setOpacity(opacity);
   shade.scale.set(c.W*1.88,c.D*2.34,1);shade.position.set(2,-1.12,-1.2);
   narrow.scale.set(c.W*1.37+6,c.D*1.48+5,1);
   for(let u of p.list){
     const m=getModel(u.id,u.fi);
     m.rotation.y=u.turn?-pi/2:0;
     if(u.id==='cam'&&(u.turn?u.x+u.w/2<c.W/2:u.z+u.d/2>c.D/2))m.rotation.y+=pi;
     const pos=new V(u.x+u.w/2-c.W/2,u.y+u.h/2,u.z+u.d/2-c.D/2);
     m.position.copy(pos);
     const s=shadow(kitGroup,u.y+.022,u.w*1.31,u.d*1.35,.37,foot);s.position.x=pos.x;s.position.z=pos.z;
     const level=u.y===0?0:1+Math.max(0,...Array.from(registry.values()).filter(v=>cross(u,v.u)&&u.y===v.u.y+v.u.h).map(v=>v.level));
     kitGroup.add(m);registry.set(u.id,{m,s,pos,u,level})
   }
   step=p.list.length;
   showBag();update(true)
 }
 function setOpacity(n){opacity=n;if(bag)bag.userData.setOpacity(view==='bag'?opacity:0);update()}

 function position(n,drop=false){
   endStress();
   mark(null);anim=null;step=n;let i=0;
   for(const {m,s,u,pos,level} of registry.values()){
     ++i;m.position.copy(pos);m.visible=i<=n;
     s.visible=m.visible&&(!layered||u.y===0);
     if(layered&&u.y>0)m.position.y+=config.H*.78*level;
     if(i===n&&drop&&!reduce){
       const end=m.position.y;
       anim={m,start:clock(),end,dy:Math.max(config.H-end+u.h/2+2,4)};
       m.position.y+=anim.dy
     }
   }
   update(true)
 }
 function showBag(){
   endStress();
   if(view!=='bag'){yaw=.56;pitch=layered?.46:.755;zoom=1}
   view='bag';mark(null);if(registry.has('cam'))applyCover(registry.get('cam').m,'wrapped');
   if(guide){soloGroup.remove(guide.group);disposeObject(guide.group);guide=null}
   if(solo){soloGroup.remove(solo);solo=null}
   soloGroup.visible=false;kitGroup.visible=shade.visible=narrow.visible=true;
   setOpacity(opacity);position(step)
 }
 function showItem(id,fi,part=-1){
   endStress();
   mark(null);
   const change=(view==='bag'||(part<0&&view==='guide')||(part>=0&&view==='solo'));
   view=part<0?'solo':'guide';tween=anim=null;
   if(change){pitch=part<0?.65:1.04;yaw=part<0?.56:.13;zoom=1}
   const f=catalog[id].forms[fi];
   if(solo)soloGroup.remove(solo);
   if(guide){soloGroup.remove(guide.group);disposeObject(guide.group);guide=null}
   bag.visible=shade.visible=narrow.visible=kitGroup.visible=false;soloGroup.visible=true;
   solo=getModel(id,fi);solo.visible=part===-1||part===4;
   if(id==='cam')applyCover(solo,coverMode);
   soloGroup.add(solo);
   if(part>=0&&part<4){
     guide=makeFoldGuide(id,fi);
     soloGroup.add(guide.group);
     guide.to(part,reduce);tween=clock();
     ground.position.y=-1;ground.scale.set(79,98,1);
     boxDims=part===0?[71,6,66,1]:part===1?[66,7,66,2]:[49,9,65,2]
   }else{
     ground.scale.set(f[1]*1.62,f[2]*1.87,1);ground.position.y=-.5*f[3]-.2;
     boxDims=id==='cam'?[f[1]+4,f[3]+4,f[2]+4,0]:[f[1],f[3],f[2],0];
     if(id==='cam'){ground.position.y=-f[3]/2-(coverMode==='wrapped'?2.1:.1);pitch=coverMode==='inside'?1.34:.64;if(coverMode==='inside')yaw=.15}
   }
   update(true)
 }
 function mark(id){
   if(diagnostic)return;
   if(id===hoverId)return;
   for(const [m,c] of highlight){m.emissive.copy(c)}
   highlight=[];hoverId=id;
   const o=registry.get(id);
   if(o&&view==='bag'&&o.m.visible){
     const mats=new Set();
     o.m.traverse(a=>{if(a.isMesh)for(let m of [a.material].flat())mats.add(m)});
     for(let m of mats)if(m.emissive){highlight.push([m,m.emissive.clone()]);m.emissive.add(id==='cam'?new T.Color(.008,.04,.025):new T.Color(.14,.053,.015))}
   }
   update()
 }
 function endStress(){
   if(!diagnostic)return;
   world.remove(diagnostic.group);diagnostic.dispose();diagnostic=null;
   ({yaw,pitch,zoom}=returnPose);
   for(const [o,visible] of returnPose.visibility)o.visible=visible;
   returnPose=null;update(true)
 }
 function stress(test,progress=1,focus=null){
   if(!test){endStress();return}
   if(!bag||!config)return;
   if(diagnostic&&diagnostic.test!==test)endStress();
   if(!diagnostic){
     mark(null);anim=tween=null;
     const visibility=[bag,kitGroup,shade,narrow,soloGroup].map(o=>[o,o.visible]);
     returnPose={yaw,pitch,zoom,visibility};
     diagnostic=createStressView(config,registry,bag,test);
     for(const [o] of visibility)o.visible=false;
     world.add(diagnostic.group);
     yaw=diagnostic.yaw;pitch=diagnostic.pitch;zoom=1
   }
   diagnostic.frame(test,clamp(progress,0,1),focus);update()
 }
 function fit(){
   const alt=view!=='bag',small=w<610;
   let [X,Y,Z,mid]=diagnostic?diagnostic.bounds:alt?boxDims:[config.W+3.4,config.H+1,config.D+3.4,config.H*.48];
   if(!diagnostic&&!alt&&layered){Y=Math.max(Y,...Array.from(registry.values()).map(v=>v.u.y+v.u.h+config.H*.78*v.level));mid=Y*.5}
   let A=Math.abs(Math.sin(yaw)),B=Math.abs(Math.cos(yaw));
   let horizontal=X*B+Z*A,vertical=Y*Math.cos(pitch)+(X*A+Z*B)*Math.sin(pitch);
   // Leave the legend above the simulation, its summary and timeline below.
   const maxHeight=diagnostic?Math.max(h*.43,h-(small?222:248)):alt?Math.max(h*.58,h-239):Math.max(h*.55,h-(small?157:214))*(1-.14*Math.max(0,(pitch-1.11)/.46));
   let scale=Math.min(w*(diagnostic?(small?.86:.92):alt?.76:small?.89:.865)/horizontal,maxHeight/vertical)*zoom;
   if(!diagnostic&&!alt)scale=Math.min(scale,zoom*w/(Math.max(config.W,config.D)*1.13));
   const center=diagnostic?h*.5-(small?51:45):alt?h*.485:h*.46;
   const leftCenter=w*(diagnostic?(small?.47:.5):small?.5:.483);
   Object.assign(cam,{left:-leftCenter/scale,right:(w-leftCenter)/scale,top:center/scale,bottom:-(h-center)/scale});
   cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(260);
   cam.position.y+=mid;cam.lookAt(0,mid,0);cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 }
 function draw(){
   tick=0;if(!config||!w||!h)return;
   const t=clock();
   if(anim){
     const a=clamp((t-anim.start)/660,0,1);
     anim.m.position.y=anim.end+anim.dy*(1-(a*a*(3-2*a)));
     renderer.shadowMap.needsUpdate=true;
     if(a<1)update();else anim=null
   }
   if(guide&&tween!=null){
     if(guide.run(t)){update(true)}else tween=null
   }
   fit();renderer.render(scene,cam)
 }
 function resize(){
   w=canvas.clientWidth;h=canvas.clientHeight;
   renderer.setPixelRatio(Math.min(1.65,window.devicePixelRatio||1));renderer.setSize(w,h,false);
   update()
 }
 new ResizeObserver(resize).observe(canvas);resize();
 function point(ev){
   const b=canvas.getBoundingClientRect();return [ev.clientX-b.left,ev.clientY-b.top]
 }
 function pick(ev){
   if(diagnostic||view!=='bag'||!result)return null;
   let [x,y]=point(ev);
   ray.setFromCamera(new T.Vector2(x*2/w-1,1-y*2/h),cam);
   const hits=ray.intersectObjects(Array.from(registry.values()).filter(o=>o.m.visible).map(o=>o.m),true);
   return hits.length?hits[0].object.userData.pick:null
 }
 let drag=null,lastDist=0,pointers=new Map();
 function distance(){let [[x,y],[a,b]]=Array.from(pointers.values());return Math.hypot(x-a,y-b)}
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));
   drag={x:e.clientX,y:e.clientY,a:yaw,p:pitch,moved:pointers.size>1};
   if(pointers.size===2)lastDist=distance();
   canvas.style.cursor='grabbing';events.hover(null)
 });
 canvas.addEventListener('pointermove',e=>{
   if(drag&&pointers.has(e.pointerId)){
     pointers.set(e.pointerId,point(e));
     if(pointers.size>=2){let d=distance();zoom=clamp(zoom*d/Math.max(1,lastDist),.54,3.8);lastDist=d;update();return}
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(Math.hypot(dx,dy)>3)drag.moved=true;
     if(drag.moved){yaw=drag.a-dx*.009;pitch=clamp(drag.p+dy*.008,.028,1.5699);update()}
   }else if(!drag&&e.pointerType!=='touch'){
     const id=pick(e);canvas.style.cursor=id?'pointer':'grab';events.hover(id,...point(e))
   }
 });
 function up(e){
   if(!pointers.has(e.pointerId))return;
   if(drag&&!drag.moved&&e.type==='pointerup'){
     const id=pick(e);if(id)events.select(id)
   }
   pointers.delete(e.pointerId);drag=null;
   if(pointers.size>0){
     const [x,y]=pointers.values().next().value,b=canvas.getBoundingClientRect();
     drag={x:x+b.left,y:y+b.top,a:yaw,p:pitch,moved:true}
   }
   canvas.style.cursor='grab'
 }
 for(let name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,up);
 canvas.addEventListener('pointerleave',()=>events.hover(null));
 canvas.addEventListener('wheel',e=>{e.preventDefault();events.hover(null);zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.54,3.8);update()},{passive:false});
 function control(cmd){
   if(cmd==='in'||cmd==='out')zoom=clamp(zoom*(cmd==='in'?1.17:1/1.17),.54,3.8);
   if(cmd==='home'){yaw=diagnostic?diagnostic.yaw:view==='guide'?.13:.56;pitch=diagnostic?diagnostic.pitch:view==='guide'?1.04:view==='solo'?.65:layered?.46:.755;zoom=1}
   if(cmd==='top'){yaw=0;pitch=1.5705;zoom=1}
   if(cmd==='ArrowLeft'||cmd==='ArrowRight')yaw+=cmd==='ArrowLeft'?.18:-.18;
   if(cmd==='ArrowUp'||cmd==='ArrowDown')pitch=clamp(pitch+(cmd==='ArrowUp'?.15:-.15),.028,1.5699);
   update()
 }
 canvas.addEventListener('keydown',e=>{
   if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','+','=','-'].includes(e.key)){
     e.preventDefault();control(({'+':'in','=':'in','-':'out','Home':'home'})[e.key]||e.key)
   }
 });
 return {cover,setBag,showBag,showItem,setOpacity,mark,thumbnail,control,position,stress,
   setMode(v){layered=v==='layers';control('home');position(step)},
   dispose:()=>{endStress();renderer.dispose()},
   info:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...renderer.info.memory})
 }
}
