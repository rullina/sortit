'use strict';
function buildExperiment(canvas){
 const T=THREE,V=T.Vector3,world=new T.Scene(),camera=new T.OrthographicCamera(-30,30,20,-20,.1,500);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
 renderer.localClippingEnabled=true;renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const light=new T.DirectionalLight(0xfff7ea,2.05);light.position.set(-34,70,46);light.castShadow=true;
 light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{top:61,bottom:-41,left:-50,right:50,near:1,far:165});light.shadow.normalBias=.085;light.shadow.bias=-.0002;
 const edge=new T.DirectionalLight(0xd7f3ff,1.55);edge.position.set(44,46,-45);
 world.add(new T.HemisphereLight(0xfffefd,0xc8d1db,1.9),edge,light);
 const front=new T.DirectionalLight(0xfff9ea,.88);front.position.set(0,13,50);world.add(front);
 const ground=new T.Mesh(new T.PlaneGeometry(240,180),new T.ShadowMaterial({opacity:.105}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.75;ground.receiveShadow=true;world.add(ground);
 const shade=document.createElement('canvas');shade.width=shade.height=128;
 const ctx=shade.getContext('2d'),map=ctx.createImageData(128,128);
 for(let i=0;i<128**2;i++)map.data[4*i+3]=165*Math.max(0,1-((i%128-64)/64)**4-((Math.floor(i/128)-64)/64)**4)**2;
 ctx.putImageData(map,0,0);
 const blob=new T.Mesh(new T.PlaneGeometry(68,46),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,color:0x20332f}));
 blob.position.y=-.7;blob.rotation.x=-Math.PI/2;world.add(blob);
 const flat=buildLuggage('flat'),wheel=buildLuggage('wheel'),clothes=buildLabCloth();
 const bag=makeBag({W:48.8,D:30.8,H:19.3}),clip=[new T.Plane(new V(0,0,-1),12.7)];
 const support=new T.Group(),inside=new T.Group(),walls=new T.Group(),wrap=new T.Group(),pads=new T.Group();
 world.add(flat,wheel,clothes,bag,support);support.add(inside,walls,wrap,pads);
 const slate=0x254345,foam=0x537173,green=0x65ae98;
 function cushion(parent,color,w,h,d,x,y,z,r=.35){
   let g=new T.BoxGeometry(w,h,d,Math.max(9,Math.ceil(w*2)),9,Math.max(9,Math.ceil(d*1.5)));
   const pos=g.attributes.position,u=new V(),v=new V();r=Math.min(r,w*.48,h*.48,d*.48);
   for(let i=0;i<pos.count;i++){
     u.fromBufferAttribute(pos,i);v.set(...u.toArray().map((n,j)=>Math.sign(n)*Math.min(Math.abs(n),[w,h,d][j]/2-r)));
     u.sub(v).normalize().multiplyScalar(r).add(v);
     if(parent===wrap)u.y+=.055*Math.cos(u.z*.7)*Math.sin(u.x*1.9);
     pos.setXYZ(i,u.x+x,u.y+y,u.z+z)
   }
   g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.79}));
   parent.add(m);m.castShadow=m.receiveShadow=true;return m
 }
 const moving=[];
 function bend(m){moving.push([m.geometry,m.geometry.attributes.position.array.slice()]);return m}
 cushion(walls,slate,18,1,15,0,.5,0);
 cushion(walls,slate,18,10.4,.7,0,5.6,-7.12);
 for(const s of [-1,1]){
   cushion(walls,slate,.7,10.6,15,s*8.65,5.6,0);
   cushion(walls,foam,.52,9.7,14,s*8,5.75,0);
   cushion(wrap,green,1.93,12.6,18.7,s*9.97,6,0,.76);
   cushion(pads,0xa8b8be,1.93,11.9,18.7,s*9.97,6,0,.76)
 }
 cushion(walls,foam,16.7,1.14,14.3,0,1.5,0);
 cushion(walls,foam,.59,8.73,14.2,2.46,6,0);
 const top=bend(cushion(walls,slate,18,.94,15,0,11.53,0));
 bend(cushion(walls,foam,17.6,.34,14.9,0,10.92,0));
 bend(cushion(wrap,green,21.95,2,18.9,0,13,0,.72));
 bend(cushion(wrap,green,21.95,2,18.9,0,-1,0,.72));
 for(let i=0;i<3;i++)bend(cushion(wrap,0x397461,20.6,.047,.06,0,12.82+i*.13,9.45));
 const face=new T.Group(),wrapFace=new T.Group();
 walls.add(face);wrap.add(wrapFace);
 cushion(face,slate,18,10.5,.75,0,5.64,7.17);
 cushion(wrapFace,green,19.5,12.2,1.92,0,6,8.49,.76);
 for(const s of [-1,1])cushion(face,0xff652c,1.45,1.8,.46,s*4.7,10.52,7.68);
 const {body,lens}=cameraParts(),[_,w,d,h]=catalog.cam.forms[0];
 inside.add(body,lens);
 for(const [o,width,height,depth,x] of [[body,9.76,8.13,6.5,-2.85],[lens,4.82,4.82,6.7,5.24]]){
   o.rotation.x=Math.PI/2;o.scale.set(width/w,depth/h,height/d);o.position.set(x,2.02+height/2,.65)
 }
 cushion(walls,foam,4.92,3.37,12,5.23,8.5,0,.65);
 const alertBand=new T.Group();walls.add(alertBand);
 for(let i=-10;i<=10;i++){
   const band=bend(cushion(alertBand,0xffc851,.28,.68,15.13,i*.785,11.53,0,.025));
   const [geo,rest]=moving.at(-1);
   for(let j=0;j<rest.length;j+=3)rest[j]+=(rest[j+1]-11.53)*.53;
   band.castShadow=false;band.material.emissive.setHex(0x9a5600)
 }
 const shellData=bag.children.map(m=>[m.geometry,m.geometry.attributes.position.array.slice()]);
 let yaw,pitch,zoom,view,mode,offset=0,drop=0,travel=0,select;
 function angle(v){
   view=v;yaw=v==='detail'?.025:v==='full'?.59:.205;pitch=v==='detail'?.033:v==='full'?.49:.208;zoom=1;
   bag.userData.setOpacity(v==='full'?.43:.19);
   for(let obj of bag.children){obj.material.clippingPlanes=v==='full'?[]:clip;obj.material.needsUpdate=true}
   inside.position.z=v==='detail'?-.6:2.6;
   face.visible=wrapFace.visible=v==='full';clothes.userData.cutaway(v!=='full');
 }
 angle('cut');
 function update(p,result,lift){
   const isCase=p.protection!=='none',wrapped=p.protection==='wrapped';
   mode=p.mode;offset=p.offset;drop=result.drop;travel=lift;
   flat.visible=mode==='flat';wheel.visible=!flat.visible;
   select=flat.visible?flat:wheel;
   select.position.set(offset,19-result.drop+lift,0);
   if(wheel.visible)wheel.rotation.y=-.29;
   walls.visible=isCase;wrap.visible=wrapped;pads.visible=p.protection==='case';
   const base=wrapped?2:0;
   support.position.y=base-result.bottomDrop;
   inside.scale.setScalar(isCase?1:1.19);inside.position.y=isCase?0:-2.35;
   top.material.color.setHex(slate);
   alertBand.visible=isCase&&result.clearance<=0;
   for(const [g,a] of moving){
     const pos=g.attributes.position;
     for(let j=0;j<a.length;j+=3){
       const x=a[j],y=a[j+1],z=view==='detail'&&y>9?(a[j+2]-(y>12?9.45:7.5))*.5:a[j+2];
       pos.array[j+2]=z;
       pos.array[j+1]=y>12||y<0?result.at(x,z,y+base)-support.position.y:y-result.roofDrop(x,z)+result.bottomDrop
     }
     pos.needsUpdate=true;g.computeVertexNormals()
   }
   for(const [g,a] of shellData){
     const pos=g.attributes.position;
     for(let j=0;j<a.length;j+=3)pos.array[j+1]=result.at(a[j],a[j+2],a[j+1]);
     pos.needsUpdate=true
   }
   clothes.userData.deform(result,p.protection,view==='detail');
 }
 function draw(){
   if(!select||!canvas.clientWidth)return;
   const width=canvas.clientWidth,height=canvas.clientHeight,small=width<600,detail=view==='detail';
   if(canvas.width!==Math.floor(width*renderer.getPixelRatio())||canvas.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false);
   const wheelMode=mode==='wheel',centerY=detail?10.5:wheelMode?20:15.8;
   const aim=new V(0,centerY,0);
   camera.position.set(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw)).multiplyScalar(140).add(aim);
   camera.lookAt(aim);
   const a=Math.abs(Math.cos(yaw)),b=Math.abs(Math.sin(yaw));
   const span=(detail?28:Math.max(54,51*a+35*b));
   const h=detail?25:(wheelMode?46:34)*Math.cos(pitch)+(32*a+48*b)*Math.sin(pitch);
   const scale=Math.min(width*(small?.89:.86)/span,(height-(small?131:179))/h)*zoom;
   const x=width/scale/2,y=height/scale/2;
   Object.assign(camera,{left:-x,right:x,top:y,bottom:-y});camera.updateProjectionMatrix();
   renderer.render(world,camera);
   const anchor=detail?new V(0,17.8-drop*.6,4):new V(offset+(wheelMode?7:0),19-drop+travel+(wheelMode?25:12.65),0);
   anchor.project(camera);
   const label=$('#labLabel'),py=(1-anchor.y)*height*.5-5;
   label.style.left=Math.max(64,Math.min(width-64,(1+anchor.x)*width*.5))+'px';
   label.style.top=Math.max(small?98:86,py)+'px';label.hidden=zoom>1.15||pitch>.85||detail;
 }
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 let drag=null;
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=clamp(drag[3]+(e.clientY-drag[1])*.008,.009,1.54);draw()};
 canvas.onlostpointercapture=()=>drag=null;
 function magnify(n){zoom=clamp(zoom*n,.6,2.65);draw()}
 canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0013))};
 canvas.onkeydown=e=>{
  if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','+','-'].includes(e.key))return;
  e.preventDefault();if(e.key==='Home')angle(view);
  yaw+=e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0;pitch=clamp(pitch+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0),.009,1.54);
  magnify(e.key==='+'?1.16:e.key==='-'?.86:1)
 };
 new ResizeObserver(draw).observe(canvas);
 return {update,draw,angle,magnify}
}
