'use strict';
(()=>{
 const T=THREE,V=T.Vector3,$=id=>document.getElementById(id),canvas=$('scene');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-40,40,30,-30,.1,500);
 const root=new T.Group(),inside=new T.Group(),shell=makeBag({W:54,H:24,D:34});
 shell.position.y=-12;shell.userData.setOpacity(.145);
 scene.add(root);root.add(shell,inside);inside.position.set(-27,-12,-17);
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
 let motion,frame=0,playing=false,slow=true,last=0,skins=[],heights=[],job=0;
 function camera(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const tall=degrees!==0;
  const width=tall?79:72,height=tall?79:52;
  const scale=Math.min(w/width,h/height)*zoom;
  Object.assign(cam,{left:-w/scale/2,right:w/scale/2,top:h/scale/2,bottom:-h/scale/2});
  cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(150);
  cam.lookAt(0,0,0);cam.updateProjectionMatrix();renderer.render(scene,cam)
 }
 new ResizeObserver(()=>{renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera()}).observe(canvas);
 let drag;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
 canvas.onpointermove=e=>{if(!drag)return;yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=clamp(drag[3]+(e.clientY-drag[1])*.009,-1.52,1.52);camera()};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-.001*e.deltaY),.6,2.6);camera()};
 $('reset').onclick=()=>{yaw=.37;pitch=.38;zoom=1;camera()};
 $('shell').onclick=()=>{shell.visible=!shell.visible;$('shell').textContent=shell.visible?'Hide bag':'Show bag';camera()};
 const objects=new Map();
 const spheres=new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({roughness:.68}),1200);
 const pose=new T.Matrix4(),colors={tee:0xff8427,jeans:0x5686c1,socks:0xfff4ec,stripe:0xe8e2cd,towel:0x9fb9fd,sweat:0x83ad97,bottle:0x3699bd,pouch:0xd87646};
 spheres.position.copy(inside.position);spheres.visible=false;spheres.frustumCulled=false;root.add(spheres);
 $('particles').onclick=()=>{
  spheres.visible=!spheres.visible;$('particles').setAttribute('aria-pressed',spheres.visible);
  if(motion)seek(frame)
 };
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
  const [nx,ny,nz]=b.n,plane=nx*ny;
  model.traverse(m=>{
   if(!m.isMesh)return;
   const geo=m.geometry.clone();geo.applyMatrix4(m.matrixWorld);
   const mesh=new T.Mesh(geo,m.material);group.add(mesh);
   mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
   const attr=geo.attributes.position,idx=new Uint16Array(attr.count),params=new Float32Array(attr.count*3);
   for(let i=0;i<attr.count;i++){
    const point=new V().fromBufferAttribute(attr,i).sub(mid).toArray();
    let base=0;
    for(let a=0;a<3;a++){
     const size=b.size[a],n=b.n[a],offset=point[a]/range[a]*size*.97;
     if(n===1){params[i*3+a]=offset;continue}
     const q=(offset/(size-2*b.r)+.5)*(n-1),cell=clamp(Math.floor(q),0,n-2);
     base+=cell*[1,nx,plane][a];params[i*3+a]=q-cell
    }
    idx[i]=3*base
   }
   parts.push({geo,attr,idx,params})
  });
  // Add surface normals as a second virtual row for single-layer garments.
  const buf=new Float32Array(3*b.count*(b.sheet?2:1));
  function draw(frame){
   buf.set(frame.subarray(b.start*3,(b.start+b.count)*3));
   if(b.sheet){
    const u=new V(),v=new V(),w=new V();
    for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
     const j=i+k*nx;
     u.fromArray(buf,3*(j+(i<nx-1?1:0))).sub(w.fromArray(buf,3*(j-(i?1:0))));
     v.fromArray(buf,3*(j+(k<nz-1?nx:0))).sub(w.fromArray(buf,3*(j-(k?nx:0))));
     v.cross(u).normalize().toArray(buf,3*(j+b.count))
    }
   }
   for(const {geo,attr,idx,params} of parts){
    const out=attr.array;
    for(let i=0,t=0;i<idx.length;i++,t+=3){
     const u=params[t],v=params[t+1],w=params[t+2],a=(1-u)*(1-w),c=u*(1-w),d=(1-u)*w,e=u*w;
     for(let j=0;j<3;j++){
      const l=idx[i]+j,h=l+3*(b.sheet?b.count:nx),z=3*plane;
      const low=a*buf[l]+c*buf[l+3]+d*buf[l+z]+e*buf[l+z+3];
      const high=a*buf[h]+c*buf[h+3]+d*buf[h+z]+e*buf[h+z+3];
      out[t+j]=clamp(b.sheet?low+v*high:low+v*(high-low),.01,[53.99,23.99,33.99][j])
     }
    }
    attr.needsUpdate=true;geo.computeVertexNormals()
   }
  }
  return {group,draw}
 }
 const point=(v,i)=>[(i/165*288+6).toFixed(2),(65-58*v/60).toFixed(2)];
 function ready(r){
  motion=r;inside.clear();
  spheres.count=r.frames[0].length/3;
  for(const b of r.bodies)for(let i=b.start;i<b.start+b.count;i++)spheres.setColorAt(i,new T.Color(colors[b.id]));
  spheres.instanceColor.needsUpdate=true;
  skins=r.bodies.map(b=>{
   const label=kit+'/'+b.id;
   if(!objects.has(label))objects.set(label,skin(b));
   const obj=objects.get(label);inside.add(obj.group);return obj
  });
  const tee=r.bodies.find(b=>b.id==='tee');
  heights=r.frames.map((f,i)=>{
   const a=r.angles[i],c=Math.cos(a),s=Math.sin(a);
   let total=0;
   for(let k=tee.start;k<tee.start+tee.count;k++)total+=(f[3*k]-27)*s+(f[3*k+1]-12)*c;
   return total/tee.count+27*Math.abs(s)+12*Math.abs(c)
  });
  $('curve').setAttribute('d','M'+heights.map(point).join('L'));
  $('reading').textContent='Start '+heights[0].toFixed(1)+' cm   →   End '+heights.at(-1).toFixed(1)+' cm';
  $('message').hidden=true;seek(0);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play(true)
 }
 function seek(x){
  if(!motion)return;
  frame=clamp(x,0,165);const i=Math.round(frame),theta=motion.angles[i];
  root.rotation.z=theta;shadow.position.y=-27*Math.abs(Math.sin(theta))-12*Math.abs(Math.cos(theta))-.85;
  const positions=motion.frames[i];
  for(const [k,obj] of skins.entries()){
   const b=motion.bodies[k];
   obj.group.visible=b.fixed||!spheres.visible;
   if(obj.group.visible)obj.draw(positions);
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
  $('mode').textContent=(degrees?Math.abs(Math.round(theta*180/Math.PI))+'°  ·  ':'')+(i===0?'Starting position':i===165?'End of run':degrees&&i>12&&i<12+seconds*50?'Turning':'Settling');
  camera()
 }
 function play(on){
  playing=on;last=performance.now();
  $('play').textContent=on?'Ⅱ Pause':frame>=165?'↻ Replay':'▶ Play'
 }
 function tick(t){
  requestAnimationFrame(tick);
  if(!playing||!motion)return;
  seek(frame+Math.max(0,Math.min(80,t-last))*(slow?.017:.05));last=t;
  if(frame>=165)play(false)
 }
 requestAnimationFrame(tick);
 $('play').onclick=()=>{if(!motion)return;if(frame>=165)seek(0);play(!playing)};
 $('time').oninput=e=>{play(false);seek(+e.target.value)};
 $('first').onclick=()=>{play(false);seek(10)};
 $('slow').onclick=()=>{slow=!slow;$('slow').setAttribute('aria-pressed',slow)};
 for(const [id,v] of [['start',0],['middle',1],['end',2]])$(id).onclick=()=>{play(false);seek(v===1?(degrees?12+seconds*25:10):v?165:0)};
 const copy={
  release:['Let the shirt fall','A folded shirt starts on its edge with a slight lean. Watch it buckle under gravity before the turn even starts.'],
  handoff:['Eight loose items','The handoff layout starts exactly as packed. Nothing inside is strapped down.'],
  personal:['Around the case','The wrapped camera case is restrained. The loose clothes can slide and pile around it.'],
  probe:['One loose shirt','Change the turn speed and grip to see when a single shirt buckles or lies flat. The smaller test case stays fixed.']
 };
 const cache=new Map();
 const url=URL.createObjectURL(new Blob([pileRun.toString(),'\nonmessage=e=>{const r=pileRun(e.data);postMessage(r,r.frames.map(f=>f.buffer))}'],{type:'text/javascript'}));
 let worker;
 function load(){
  play(false);motion=null;const token=++job;
  worker?.terminate();
  [$('title').textContent,$('intro').textContent]=copy[kit];
  $('first').hidden=kit!=='release'||!degrees;
  $('middle').textContent=degrees?'Mid-turn':'0.2 s';
  for(const [key,val] of Object.entries({kit,angle:degrees,sec:seconds,grip})){
   for(const el of document.querySelectorAll('[data-'+key+']')){
    el.setAttribute('aria-pressed',el.dataset[key]==val);
    if(key==='sec')el.disabled=!degrees;
    el.onclick=()=>{
     if(key==='kit'){kit=el.dataset.kit;degrees=kit==='personal'?180:90}
     else if(key==='angle')degrees=+el.dataset.angle;
     else if(key==='sec')seconds=+el.dataset.sec;
     else grip=+el.dataset.grip;
     load()
    }
   }
  }
  const spec={list:pileFixtures[kit],degrees,seconds,grip},key=JSON.stringify(spec);
  if(cache.has(key)){ready(cache.get(key));return}
  $('message').hidden=false;
  function done(r){
   if(job!==token)return;
   if(cache.size>=5)cache.delete(cache.keys().next().value);
   cache.set(key,r);ready(r)
  }
  try{
   worker=new Worker(url);worker.onmessage=e=>done(e.data);
   worker.onerror=()=>{if(token===job)done(pileRun(spec))};worker.postMessage(spec)
  }catch{done(pileRun(spec))}
 }
 load()
})();
