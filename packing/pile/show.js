'use strict';
function pileGeometry(T,bodies,dims){
 const V=T.Vector3,clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 // At each saved pose, constrain skin samples to the local contact planes
 // between neighboring particle clouds. Leave a small seam at each contact.
 function planesAt(frame){
  const planes=Array.from({length:frame.length/3},()=>[]);
  const moving=bodies.filter(b=>!b.fixed);
  for(const [bi,b] of moving.entries()){
   const first=b.start,last=first+b.count;
   for(let ai=b.panels?bi:bi+1;ai<moving.length;ai++){
    const a=moving[ai],end=a.start+a.count,dist=b.r+a.r+2;
    for(let i=first;i<last;i++)for(let j=a===b?i+1:a.start;j<end;j++){
     const x=frame[j*3]-frame[i*3],y=frame[j*3+1]-frame[i*3+1],z=frame[j*3+2]-frame[i*3+2];
     const sq=x*x+y*y+z*z;
     if(sq>dist*dist||sq<1e-7)continue;
     if(a===b&&Math.abs((i-first)%b.n[0]-(j-first)%b.n[0])<=2)continue;
     const h=Math.sqrt(sq),d=.5*(h+b.r-a.r);
     planes[i].push(x/h,y/h,z/h,d-.04);
     planes[j].push(-x/h,-y/h,-z/h,h-d-.04)
    }
   }
   for(const box of bodies.filter(o=>o.fixed)){
    for(let i=first;i<last;i++){
     let sep=0,axis=0,sign=1;
     for(let j=0;j<3;j++){
      const d=box.p[j]-frame[i*3+j],gap=Math.abs(d)-box.size[j]/2;
      if(gap>sep){axis=j;sep=gap;sign=Math.sign(d)}
     }
     if(sep<b.r+3)planes[i].push(axis===0?sign:0,axis===1?sign:0,axis===2?sign:0,sep-.05)
    }
   }
  }
  return planes
 }
 function clip(out,t,n,frame,planes){
  const limits=planes[n];
  if(!limits.length)return;
  const x=out[t]-frame[3*n],y=out[t+1]-frame[3*n+1],z=out[t+2]-frame[3*n+2];
  let s=1;
  for(let q=0;q<limits.length;q+=4){
   const u=x*limits[q]+y*limits[q+1]+z*limits[q+2];
   if(u>1e-6)s=Math.min(s,Math.max(0,limits[q+3])/u);
  }
  if(s<1){
   out[t]-=x*(1-s);out[t+1]-=y*(1-s);out[t+2]-=z*(1-s)
  }
 }
 // Bind the whole model, including seams and labels, to the same material grid.
 function skin(b){
  const group=new T.Group(),parts=[];
  const model=b.fixed?buildCameraKit(catalog.cam.forms[0]):b.rigid?gearModel(b.id):textileModel(b.id,b.fi);
  if(b.fixed){
   if(!b.wrap)model.remove(model.getObjectByName('wrap'));
   else model.getObjectByName('wrap').traverse(m=>{if(m.isMesh){m.material.transparent=true;m.material.opacity=.23;m.material.depthWrite=false}});
   model.getObjectByName('lid').traverse(m=>{if(m.isMesh){m.material.transparent=true;m.material.opacity=.25;m.material.depthWrite=false}});
  }
  if(b.turn)model.rotation.y=-Math.PI/2;
  model.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(model,true),mid=box.getCenter(new V()),range=box.getSize(new V()).toArray();
  if(b.fixed){
   model.position.sub(mid);group.scale.set(...b.size.map((d,k)=>d/range[k]));
   group.position.set(...b.p);group.add(model);return {group,draw(){}}
  }
  const [nx,ny,nz]=b.n,plane=nx*ny,sheet=b.sheet||!!b.panels;
  let meshIndex=0;
  model.traverse(m=>{
   if(!m.isMesh)return;
   const geo=m.geometry.clone();geo.applyMatrix4(m.matrixWorld);
   const mesh=new T.Mesh(geo,m.material);group.add(mesh);
   mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
   // The textile builder emits three meshes per panel: two faces and a rim.
   // Collar and trim follow the final panel. Creases reverse material direction.
   const layer=b.panels?Math.min(Math.floor(meshIndex++/3),b.panels.layers-1):0;
   const attr=geo.attributes.position,idx=new Uint16Array(attr.count),nearest=new Uint16Array(attr.count),params=new Float32Array(attr.count*3);
   for(let i=0;i<attr.count;i++){
    const point=new V().fromBufferAttribute(attr,i).sub(mid).toArray();
    let base=0,anchor=b.start;
    for(let a=0;a<3;a++){
     const size=b.size[a],n=b.panels&&a===0?b.panels.nx:b.n[a],offset=point[a]/range[a]*size*.96;
     if(n===1){
      params[i*3+a]=b.panels?(layer%2?-1:1)*clamp(offset+size/2-(2*layer+1)*b.r,-.87*b.r,.87*b.r):offset;
      continue
     }
     const stride=[1,nx,plane][a];
     let q=(offset/(size-2*b.r)+.5)*(n-1);
     const row=b.panels&&a===0?layer*n:0;
     if(row&&layer%2)q=n-1-q;
     if(b.panels)q=clamp(q,-.22,n-1+.22);
     const cell=clamp(Math.floor(q),0,n-2);
     anchor+=(row+clamp(Math.round(q),0,n-1))*stride;
     base+=(row+cell)*stride;params[i*3+a]=q-cell
    }
    idx[i]=3*base;nearest[i]=anchor
   }
   parts.push({geo,attr,idx,params,nearest})
  });
  // Connect the two moving panel rims along each crease. The end points
  // follow the actual sewn edge particles even while the free hems separate.
  const bridges=[];
  if(b.panels){
   const mat=model.children[0].material.clone();mat.side=T.DoubleSide;mat.vertexColors=false;
   for(let seam=1;seam<b.panels.layers;seam++){
    const geo=new T.BufferGeometry(),ix=[],uv=[];
    for(let k=0;k<nz;k++)for(let t=0;t<=4;t++){
     uv.push(k*2,t*.55);
     const j=k*5+t;
     if(k&&t)ix.push(j-6,j-5,j,j-6,j,j-1)
    }
    const attr=new T.BufferAttribute(new Float32Array(nz*5*3),3);
    geo.setAttribute('position',attr);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);
    const crease=new T.Mesh(geo,mat);crease.frustumCulled=false;crease.castShadow=crease.receiveShadow=true;group.add(crease);
    bridges.push({attr,geo,edge:seam*b.panels.nx})
   }
  }
  // Add surface normals as a second virtual row for single-layer garments.
  const buf=new Float32Array(3*b.count*(sheet?2:1));
  function draw(frame,planes){
   buf.set(frame.subarray(b.start*3,(b.start+b.count)*3));
   if(sheet){
    const u=new V(),v=new V(),w=new V();
    for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
     const j=i+k*nx;
     const width=b.panels?b.panels.nx:nx,local=i%width;
     u.fromArray(buf,3*(j+(local<width-1?1:0))).sub(w.fromArray(buf,3*(j-(local?1:0))));
     v.fromArray(buf,3*(j+(k<nz-1?nx:0))).sub(w.fromArray(buf,3*(j-(k?nx:0))));
     v.cross(u).normalize().toArray(buf,3*(j+b.count))
    }
   }
   for(const {geo,attr,edge} of bridges){
    const out=attr.array;
    for(let k=0;k<nz;k++){
     const j=k*nx+edge;
     for(let t=0;t<=4;t++){
      const f=t*.25,l=(k*5+t)*3;
      for(let a=0;a<3;a++){
       const q=3*j+a;
       const p=buf[q-3]*(1-f)+buf[q]*f;
       const bow=(buf[q-3]-buf[q-6])*(1-f)+(buf[q]-buf[q+3])*f;
       out[l+a]=clamp(p+bow*(.08+.23*Math.sin(f*Math.PI)),.01,dims[a]-.01);
      }
      clip(out,l,b.start+j-(f<.5?1:0),frame,planes)
     }
    }
    attr.needsUpdate=true;geo.computeVertexNormals()
   }
   for(const {geo,attr,idx,params,nearest} of parts){
    const out=attr.array;
    for(let i=0,t=0;i<idx.length;i++,t+=3){
     const u=params[t],v=params[t+1],w=params[t+2],a=(1-u)*(1-w),c=u*(1-w),d=(1-u)*w,e=u*w;
     for(let j=0;j<3;j++){
      const l=idx[i]+j,h=l+3*(sheet?b.count:nx),z=3*plane;
      const low=a*buf[l]+c*buf[l+3]+d*buf[l+z]+e*buf[l+z+3];
      const high=a*buf[h]+c*buf[h+3]+d*buf[h+z]+e*buf[h+z+3];
      out[t+j]=clamp(sheet?low+v*high:low+v*(high-low),.01,dims[j]-.01)
     }
     clip(out,t,nearest[i],frame,planes)
    }
    attr.needsUpdate=true;geo.computeVertexNormals()
   }
  }
  return {group,draw}
 }
 return {skin,planesAt}
}
if(typeof module!=='undefined'&&module.exports)module.exports=pileGeometry;
else (()=>{
 const T=THREE,V=T.Vector3,$=id=>document.getElementById(id),canvas=$('scene');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-40,40,30,-30,.1,500);
 const root=new T.Group(),inside=new T.Group(),standard=[54,24,34];
 let shell,dims=standard;
 const shells=new Map();
 scene.add(root);root.add(inside);
 scene.add(new T.HemisphereLight(0xfffafa,0xc7d4ff,1.8));
 const key=new T.DirectionalLight(0xffecd4,2.35);
 key.position.set(-31,69,40);key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-46,right:46,bottom:-46,top:46,near:1,far:160});
 key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00042;key.shadow.normalBias=.065;
 scene.add(key);
 const rim=new T.DirectionalLight(0xbdd8ff,1.35);rim.position.set(23,22,-38);scene.add(rim);
 const shadow=new T.Mesh(new T.PlaneGeometry(130,130),new T.ShadowMaterial({opacity:.36}));
 shadow.receiveShadow=true;shadow.rotation.x=-Math.PI/2;scene.add(shadow);
 const clamp=(a,l,h)=>Math.max(l,Math.min(a,h));
 let yaw=.37,pitch=.38,zoom=1,kit='release',degrees=90,seconds=1.2,grip=.55;
 let motion,geometry,frame=0,playing=false,slow=true,last=0,skins=[],heights=[],job=0;
 let shaking=location.hash==='#shake',kind='car',power=1,seed=21,tiltTool=false,live=null,tracked;
 let speedChosen=false;
 const descriptions={
  carry:'A walking rhythm with a gentle swing and uneven footsteps.',
  car:'Road vibration, sideways sway and four irregular bumps.',
  throw:'Rough airport handling with two tosses and abrupt landings.'
 };
 const limit=()=>motion?motion.frames.length-1:165;
 function parsePlan(){
  if(!location.hash.startsWith('#plan='))return null;
  try{
   const spec=JSON.parse(decodeURIComponent(location.hash.slice(6)));
   const {dims:d=standard,list}=spec;
   if(!Array.isArray(d)||d.length!==3||!d.every((x,i)=>Number.isFinite(x)&&x>=[15,6,10][i]&&x<=[95,58,60][i]))return null;
   if(!Array.isArray(list)||!list.length||list.length>10||new Set(list.map(o=>o.id)).size!==list.length)return null;
   let cost=0;
   const items=list.map(({id,x,y,z,w,h,d:depth,g,fi=0,turn=0,wrap})=>{
    if(!Object.hasOwn(catalog,id)||!Number.isInteger(fi)||!catalog[id].forms[fi]||![x,y,z,w,h,depth,g].every(Number.isFinite)||g<=0)throw Error('Invalid item');
    if(![w,h,depth].every((v,i)=>v>=1&&[x,y,z][i]>=-1e-6&&v+[x,y,z][i]<=d[i]+1e-6))throw Error('Outside bag');
    cost+=Math.max(180,[w,h,depth].reduce((n,v)=>n*Math.max(2,Math.round(v/3.3)),1));
    return {id,x,y,z,w,h,d:depth,g,fi,turn:!!turn,wrap:wrap==='sweat'?'sweat':undefined}
   });
   if(cost>3800||!items.some(o=>o.id!=='cam'))return null;
   for(const [i,a] of items.entries())for(const b of items.slice(i+1)){
    if([['x','w'],['y','h'],['z','d']].every(([k,v])=>a[k]+a[v]>b[k]+1e-6&&b[k]+b[v]>a[k]+1e-6))return null;
   }
   return {dims:d,list:items,degrees:[0,90,-90,180,-180].includes(spec.degrees)?spec.degrees:90}
  }catch{return null}
 }
 const custom=parsePlan();
 if(custom){
  pileFixtures.plan=custom.list;kit='plan';degrees=custom.degrees;
  const entry=document.createElement('button');
  entry.dataset.kit='plan';entry.textContent='Recommended layout';
  $('kits').prepend(entry)
 }
 function setupBag(d){
  if(shell&&dims===d)return;
  dims=d;const [W,H,D]=d,visible=!shell||shell.visible;
  if(shell)root.remove(shell);
  if(!shells.has(d))shells.set(d,makeBag({W,H,D}));
  shell=shells.get(d);shell.position.y=-H/2;shell.userData.setOpacity(.145);shell.visible=visible;
  root.add(shell);inside.position.set(-W/2,-H/2,-D/2);spheres.position.copy(inside.position)
 }
 function camera(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const tall=degrees!==0||shaking||motion?.manual;
  const scaleFactor=Math.hypot(...dims)/Math.hypot(...standard);
  const room=shaking&&kind==='throw'?Math.max(86,68*scaleFactor+36*power):0;
  const width=Math.max((tall?79:72)*scaleFactor,room),height=Math.max((tall?79:52)*scaleFactor,room);
  const scale=Math.min(w/width,h/height)*zoom;
  Object.assign(cam,{left:-w/scale/2,right:w/scale/2,top:h/scale/2,bottom:-h/scale/2});
  cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(150);
  cam.lookAt(0,0,0);cam.updateProjectionMatrix();renderer.render(scene,cam)
 }
 new ResizeObserver(()=>{renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera()}).observe(canvas);
 let drag;
 const rot=new T.Matrix4();
 function transform(q){
  const m=rot.makeRotationFromQuaternion(q).elements;
  return [m[0],m[4],m[8],m[1],m[5],m[9],m[2],m[6],m[10],0,0,0]
 }
 function setPose(m){
  rot.set(...m.slice(0,3),0,...m.slice(3,6),0,...m.slice(6,9),0,0,0,0,1);
  root.quaternion.setFromRotationMatrix(rot);
  root.position.set(m[9],m[10],m[11]);
  shadow.position.y=m[10]-extent(m)-.85
 }
 function extent(m){
  return (Math.abs(m[3])*dims[0]+Math.abs(m[4])*dims[1]+Math.abs(m[5])*dims[2])/2
 }
 function heightAt(f,m){
  let h=0;
  for(let k=tracked.start;k<tracked.start+tracked.count;k++){
   for(let j=0;j<3;j++)h+=(f[3*k+j]-dims[j]/2)*m[3+j]
  }
  return h/tracked.count+extent(m)
 }
 function beginTilt(){
  play(false);
  if(live){live.hold=true;return}
  const q=root.quaternion.clone(),m=transform(q),initial=motion.frames[Math.round(frame)];
  live={q,target:q.clone(),hold:true,time:performance.now(),rest:0,
   step:pileRun({list:pileFixtures[kit],degrees:0,grip,dims,initial,live:m})};
  motion={...motion,manual:true,angles:[0],frames:[initial],poses:[m]};
  heights=[heightAt(initial,m)];frame=0;
  $('first').hidden=true;$('middle').textContent='Midpoint';
  $('again').disabled=true;
  for(const el of document.querySelectorAll('footer button,#time'))el.disabled=true
 }
 function tiltTick(t){
  const l=live;
  if(t-l.time<20)return;
  const steps=Math.min(3,Math.floor((t-l.time)/20));
  l.time=Math.max(l.time+20*steps,t-19);
  for(let k=0;k<steps;k++){
   // Cap angular speed so a large pointer jump cannot teleport a wall.
   l.q.rotateTowards(l.target,.051);l.step(transform(l.q));
   l.q.rotateTowards(l.target,.051);
   const m=transform(l.q),f=l.step(m);
   motion.frames.push(f);motion.poses.push(m);heights.push(heightAt(f,m));
   if(limit()>165){motion.frames.shift();motion.poses.shift();heights.shift()}
   l.rest=!l.hold&&l.q.angleTo(l.target)<.0001?l.rest+1:0
  }
  $('time').max=limit();
  plot();seek(limit());
  if(l.rest>=65){
   live=null;
   $('again').disabled=false;
   for(const el of document.querySelectorAll('footer button,#time'))el.disabled=false;
   play(false);seek(limit())
  }
 }
 $('dragBag').onclick=()=>{
  tiltTool=!tiltTool;$('dragBag').setAttribute('aria-pressed',tiltTool);
  $('how').textContent=tiltTool?'Drag to tilt · Tap Tilt bag again to orbit':'Left drag · Orbit   Middle drag · Tilt bag   Wheel · Zoom'
 };
 canvas.onpointerdown=e=>{
  if(drag||e.button>1)return;
  e.preventDefault();
  const bag=e.button===1||e.shiftKey||tiltTool;
  if(bag&&!motion)return;
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,bag}
 };
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.bag){
   yaw=drag.yaw-dx*.009;pitch=clamp(drag.pitch+dy*.009,-1.52,1.52);camera();return
  }
  if(!dx&&!dy)return;
  if(!drag.began){beginTilt();drag.began=true}
  drag.x=e.clientX;drag.y=e.clientY;
  const axis=new V(dy,0,-dx).normalize().applyQuaternion(cam.quaternion);
  live.target.premultiply(new T.Quaternion().setFromAxisAngle(axis,Math.hypot(dx,dy)*.011)).normalize()
 };
 function release(e){
  if(drag?.id!==e.pointerId)return;
  if(live&&drag.began)live.hold=false;
  drag=null
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
 canvas.onauxclick=e=>e.preventDefault();
 canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-.001*e.deltaY),.6,2.6);camera()};
 $('reset').onclick=()=>{yaw=.37;pitch=.38;zoom=1;camera()};
 $('shell').onclick=()=>{shell.visible=!shell.visible;$('shell').textContent=shell.visible?'Hide bag':'Show bag';camera()};
 const objects=new Map();
 const spheres=new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({roughness:.68}),3800);
 const pose=new T.Matrix4(),colors={tee:0xff8427,jeans:0x5686c1,socks:0xfff4ec,stripe:0xe8e2cd,towel:0x9fb9fd,sweat:0x83ad97,bottle:0x3699bd,pouch:0xd87646};
 spheres.position.copy(inside.position);spheres.visible=false;spheres.frustumCulled=false;root.add(spheres);
 $('particles').onclick=()=>{
  spheres.visible=!spheres.visible;$('particles').setAttribute('aria-pressed',spheres.visible);
  if(motion)seek(frame)
 };
 const point=(v,i)=>[(i/Math.max(1,limit())*288+6).toFixed(2),(65-58*v/Math.hypot(...dims)).toFixed(2)];
 function plot(){
  $('curve').setAttribute('d','M'+heights.map(point).join('L'));
  $('reading').textContent='Start '+heights[0].toFixed(1)+' cm   →   '+(live?.hold?'Now ':'End ')+heights.at(-1).toFixed(1)+' cm'
 }
 function ready(r){
  motion=r;inside.clear();geometry=pileGeometry(T,r.bodies,dims);
  spheres.count=r.frames[0].length/3;
  for(const b of r.bodies)for(let i=b.start;i<b.start+b.count;i++)spheres.setColorAt(i,new T.Color(colors[b.id]));
  spheres.instanceColor.needsUpdate=true;
  skins=r.bodies.map(b=>{
   const label=kit+'/'+b.id;
   if(!objects.has(label))objects.set(label,geometry.skin(b));
   const obj=objects.get(label);inside.add(obj.group);return obj
  });
  const tee=r.bodies.find(b=>b.id==='tee')||r.bodies.find(b=>!b.fixed);
  $('height').previousElementSibling.querySelector('b').textContent=tee.id==='tee'?'Orange shirt':catalog[tee.id].name;
  tracked=tee;
  heights=r.frames.map((f,i)=>{
   if(r.poses)return heightAt(f,r.poses[i]);
   const a=r.angles[i],c=Math.cos(a),s=Math.sin(a);
   let total=0;
   for(let k=tee.start;k<tee.start+tee.count;k++)total+=(f[3*k]-dims[0]/2)*s+(f[3*k+1]-dims[1]/2)*c;
   return total/tee.count+dims[0]/2*Math.abs(s)+dims[1]/2*Math.abs(c)
  });
  plot();$('time').max=limit();$('again').disabled=false;
  $('message').hidden=true;seek(0);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play(true)
 }
 function seek(x){
  if(!motion)return;
  frame=clamp(x,0,limit());const i=Math.round(frame),theta=motion.angles[i];
  if(motion.poses)setPose(motion.poses[i]);
  else{
   root.position.set(0,0,0);root.rotation.set(0,0,theta);
   shadow.position.y=-dims[0]/2*Math.abs(Math.sin(theta))-dims[1]/2*Math.abs(Math.cos(theta))-.85
  }
  const positions=motion.frames[i],planes=spheres.visible?null:geometry.planesAt(positions);
  for(const [k,obj] of skins.entries()){
   const b=motion.bodies[k];
   obj.group.visible=b.fixed||!spheres.visible;
   if(obj.group.visible)obj.draw(positions,planes);
   else for(let n=b.start;n<b.start+b.count;n++){
    pose.makeScale(b.r,b.r,b.r).setPosition(positions[n*3],positions[n*3+1],positions[n*3+2]);
    spheres.setMatrixAt(n,pose)
   }
  }
  if(spheres.visible)spheres.instanceMatrix.needsUpdate=true;
  const h=heights[i],pt=point(h,i);
  $('height').textContent=h.toFixed(1)+' cm';
  $('point').setAttribute('cx',pt[0]);$('point').setAttribute('cy',pt[1]);
  $('time').value=i;$('clock').textContent=(i/50).toFixed(2)+'s';
  const label=motion.manual?'Free tilt':shaking?$('shakeTypes').querySelector('[aria-pressed=true]').lastChild.textContent:degrees?Math.abs(Math.round(theta*180/Math.PI))+'°':'Release';
  const state=live?(live.hold?'Live':'Settling'):i===0?'Starting position':i===limit()?'End of run':motion.manual?'Replay':shaking&&i<133?'Shaking':!shaking&&degrees&&i>12&&i<12+seconds*50?'Turning':'Settling';
  $('mode').textContent=label+'  ·  '+state;
  if(!playing)$('play').textContent=frame>=limit()?'↻ Replay':'▶ Play';
  camera()
 }
 function play(on){
  playing=on;last=performance.now();
  $('play').textContent=on?'Ⅱ Pause':frame>=limit()?'↻ Replay':'▶ Play'
 }
 function tick(t){
  requestAnimationFrame(tick);
  if(live){tiltTick(t);return}
  if(!playing||!motion)return;
  seek(frame+Math.max(0,Math.min(80,t-last))*(slow?.017:.05));last=t;
  if(frame>=limit())play(false)
 }
 requestAnimationFrame(tick);
 $('play').onclick=()=>{if(!motion)return;if(frame>=limit())seek(0);play(!playing)};
 $('time').oninput=e=>{play(false);seek(+e.target.value)};
 $('first').onclick=()=>{play(false);seek(10)};
 $('slow').onclick=()=>{speedChosen=true;slow=!slow;$('slow').setAttribute('aria-pressed',slow)};
 for(const [id,v] of [['start',0],['middle',1],['end',2]])$(id).onclick=()=>{play(false);seek(v===1?(motion?.manual||shaking?limit()/2:degrees?12+seconds*25:10):v?limit():0)};
 const copy={
  plan:['Recommended layout','This replay starts from the selected packing plan. Change grip or direction to explore a different turnover.'],
  release:['Let the shirt fall','A folded shirt starts on its edge with a slight lean. Watch it buckle under gravity before the turn even starts.'],
  handoff:['Eight loose items','The handoff layout starts exactly as packed. Nothing inside is strapped down.'],
  personal:['Around the case','The wrapped camera case is restrained. The loose clothes can slide and pile around it.'],
  probe:['One loose shirt','Change the turn speed and grip to see when a single shirt buckles or lies flat. The smaller test case stays fixed.']
 };
 const cache=new Map();
 const url=URL.createObjectURL(new Blob([pileFolds.toString(),'\n',pileRun.toString(),'\nonmessage=e=>{const r=pileRun(e.data);postMessage(r,r.frames.map(f=>f.buffer))}'],{type:'text/javascript'}));
 let worker;
 $('turnMode').onclick=()=>{shaking=false;load()};
 $('shakeMode').onclick=()=>{
  shaking=true;
  if(motion?.manual&&!live)load(motion.frames.at(-1),motion.poses.at(-1));
  else load()
 };
 $('again').onclick=()=>{if(!motion||live)return;seed++;load(motion.frames.at(-1),motion.poses.at(-1))};
 function load(initial,base){
  live=null;drag=null;
  if(!speedChosen){slow=!shaking;$('slow').setAttribute('aria-pressed',slow)}
  for(const el of document.querySelectorAll('footer button,#time'))el.disabled=false;
  $('again').disabled=true;
  play(false);motion=null;const token=++job;
  worker?.terminate();
  setupBag(kit==='plan'?custom.dims:standard);
  [$('title').textContent,$('intro').textContent]=copy[kit];
  $('turnBox').hidden=shaking;$('shakeBox').hidden=!shaking;
  $('turnMode').setAttribute('aria-pressed',!shaking);$('shakeMode').setAttribute('aria-pressed',shaking);
  $('shakeNote').textContent=descriptions[kind]+' Illustrative motion.';
  if(shaking){
   $('title').textContent=$('kits').querySelector('[data-kit="'+kit+'"]').textContent;
   $('intro').textContent=initial?'Continuing from the previous pile. Pick a preset to start from the packed layout.':'Each preset starts from the packed layout. Tilt the bag at any time with a middle drag.'
  }
  $('first').hidden=shaking||kit!=='release'||!degrees;
  $('middle').textContent=shaking?'Mid-shake':degrees?'Mid-turn':'0.2 s';
  for(const [key,val] of Object.entries({kit,angle:degrees,sec:seconds,grip,kind,power})){
   for(const el of document.querySelectorAll('[data-'+key+']')){
    el.setAttribute('aria-pressed',el.dataset[key]==val);
    if(key==='sec')el.disabled=!degrees;
    el.onclick=()=>{
     if(key==='kit'){kit=el.dataset.kit;degrees=kit==='plan'?custom.degrees:kit==='personal'?180:90}
     else if(key==='angle')degrees=+el.dataset.angle;
     else if(key==='sec')seconds=+el.dataset.sec;
     else if(key==='kind')kind=el.dataset.kind;
     else if(key==='power')power=+el.dataset.power;
     else grip=+el.dataset.grip;
     load()
    }
   }
  }
  const spec={list:pileFixtures[kit],degrees:shaking?0:degrees,seconds,grip,dims};
  const key=JSON.stringify([spec,shaking?{kind,power,seed}:null]);
  if(!initial&&cache.has(key)){ready(cache.get(key));return}
  if(shaking){spec.path=shakePath(kind,seed,power,base);spec.initial=initial}
  $('message').hidden=false;
  function done(r){
   if(job!==token)return;
   if(!initial){
    if(cache.size>=5)cache.delete(cache.keys().next().value);
    cache.set(key,r)
   }
   ready(r)
  }
  try{
   worker=new Worker(url);worker.onmessage=e=>done(e.data);
   worker.onerror=()=>{if(token===job)done(pileRun(spec))};worker.postMessage(spec)
  }catch{done(pileRun(spec))}
 }
 load()
})();
