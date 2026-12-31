const {chromium}=require('playwright-core'),fs=require('fs'),{performance}=require('perf_hooks')
async function setup(mode){
const canvas=document.querySelector('canvas'),init={x:0,angle:0,light:2},stack=[init];let i=0,drag=null,paint,read
let color='#db9244'
if(mode==='three'){
 const t=THREE,renderer=new t.WebGLRenderer({canvas,preserveDrawingBuffer:true}),scene=new t.Scene(),cam=new t.PerspectiveCamera(48,1.5,.1,100)
 renderer.setSize(600,400);renderer.setClearColor(0x142f39);cam.position.set(0,2,6);cam.lookAt(0,0,0)
 const mesh=new t.Mesh(new t.BoxGeometry(1.1,2,0.55),new t.MeshStandardMaterial({color})),l=new t.PointLight(0xfff2d5,45)
 scene.add(mesh,l,new t.AmbientLight(0xffffff,.45))
 paint=v=>{mesh.position.x=v.x/1000;mesh.rotation.y=v.angle*Math.PI/180;l.position.set(v.light,2,2);renderer.render(scene,cam)}
 read=()=>mesh.position.x
}else if(mode==='babylon'){
 const B=BABYLON,e=new B.Engine(canvas,false,{preserveDrawingBuffer:true}),s=new B.Scene(e);s.useRightHandedSystem=true;s.clearColor=new B.Color4(.08,.18,.22,1)
 const cam=new B.FreeCamera('cam',new B.Vector3(0,2,6),s);cam.setTarget(B.Vector3.Zero());cam.fov=48*Math.PI/180
 const mesh=B.MeshBuilder.CreateBox('wardrobe',{width:1.1,height:2,depth:.55},s),l=new B.PointLight('lamp',new B.Vector3(2,2,2),s)
 mesh.material=new B.StandardMaterial('material',s);mesh.material.diffuseColor=B.Color3.FromHexString(color)
 paint=v=>{mesh.position.x=v.x/1000;mesh.rotation.y=v.angle*Math.PI/180;l.position.x=v.light;s.render()}
 read=()=>mesh.position.x
}else{
 const p=pc,app=new p.Application(canvas,{graphicsDeviceOptions:{preserveDrawingBuffer:true}}),cam=new p.Entity(),box=new p.Entity(),lamp=new p.Entity()
 cam.addComponent('camera',{fov:48,clearColor:new p.Color(.08,.18,.22)});cam.setPosition(0,2,6);cam.lookAt(0,0,0)
 box.addComponent('render',{type:'box'});box.setLocalScale(1.1,2,.55);let mat=new p.StandardMaterial();mat.diffuse.set(.86,.57,.27);mat.update();box.render.meshInstances[0].material=mat
 lamp.addComponent('light',{type:'omni',range:8,intensity:2});[cam,box,lamp].forEach(n=>app.root.addChild(n));app.start();app.autoRender=false
 paint=v=>{box.setPosition(v.x/1000,0,0);box.setEulerAngles(0,v.angle,0);lamp.setPosition(v.light,2,2);app.render()}
 read=()=>box.getPosition().x
}
function commit(v){stack.splice(i+1);stack.push(v);i++;paint(v)}
canvas.onpointerdown=e=>{if(!drag&&Math.abs(e.clientX-300)<45&&Math.abs(e.clientY-200)<55)drag=[e.pointerId,e.clientX,stack[i].x]}
canvas.onpointermove=e=>{if(drag&&drag[0]===e.pointerId)paint({...stack[i],x:drag[2]+(e.clientX-drag[1])*10})}
canvas.onpointerup=e=>{if(drag&&drag[0]===e.pointerId){commit({...stack[i],x:drag[2]+(e.clientX-drag[1])*10});drag=null}}
onkeydown=e=>{let v=stack[i];if(e.key==='r')commit({...v,angle:30});if(e.key==='l')commit({...v,light:-2});if(e.key==='ArrowRight')commit({...v,x:v.x+7});if(e.ctrlKey){e.preventDefault();if(e.key==='z')i=Math.max(0,i-1);if(e.key==='y')i=Math.min(stack.length-1,i+1);paint(stack[i])}}
paint(init)
window.redraw=()=>paint(stack[i]); window.statusNow=()=>({i,v:stack[i],x:read()*1000,active:!!drag,renderer:canvas.getContext('webgl2')?.getParameter(7937)})
}
;(async()=>{let b=await chromium.launch({channel:'chrome'}),report={version:b.version(),runs:[]}
try{for(let [mode,path] of Object.entries({three:'three/build/three.min.js',babylon:'babylonjs/babylon.js',playcanvas:'playcanvas/build/playcanvas.min.js'})){
 let p=await b.newPage({viewport:{width:600,height:400}}),r={mode,events:[],errors:[]};report.runs.push(r);p.on('pageerror',e=>r.errors.push(e.message))
 try{await p.route('**/*',r=>r.abort());await p.setContent('<body style="margin:0"><canvas width=600 height=400></canvas></body>');await p.addScriptTag({path:'node_modules/'+path});await p.evaluate(setup,mode)
 let check=async name=>{if(name!='second')await p.evaluate(async()=>{for(let j=0;j<8;j++){await new Promise(requestAnimationFrame);window.redraw()}});let s=await p.evaluate(()=>window.statusNow());r.events.push({name,...s});return p.screenshot({path:'results/steady/'+mode+'-'+name+'.png'})}
 let a=await check('start');await p.mouse.move(300,200);await p.mouse.down();await p.mouse.move(322,200)
 await p.evaluate(()=>{for(let n of ['pointerdown','pointermove','pointerup'])document.querySelector('canvas').dispatchEvent(new PointerEvent(n,{pointerId:9,clientX:300,clientY:200}))})
 await check('second');await p.mouse.move(350,200,{steps:5});await p.mouse.up();await check('drag')
 await p.keyboard.press('ArrowRight');await check('fine');await p.keyboard.press('r');let d=await check('rotation');await p.keyboard.press('l');let f=await check('light')
 for(let i=0;i<4;i++)await p.keyboard.press('Control+z');let u=await check('undo')
 for(let i=0;i<4;i++)await p.keyboard.press('Control+y');let v=await check('redo')
 r.pixels={changed:!a.equals(f),lightChanged:!d.equals(f),undo:a.equals(u),redo:f.equals(v)}
 }catch(e){r.error=e.message.slice(0,250)}finally{await p.close()}
 console.log(mode,r.error,r.errors,r.pixels,r.events.map(s=>[s.i,s.x]))
}}finally{await b.close();fs.writeFileSync('results/steady/screen.json',JSON.stringify(report,null,2))}})()
