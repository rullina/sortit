import init from "jolt-physics"
import R from "@dimforge/rapier3d-compat"
import fs from 'node:fs'
const J=await init();await R.init()
const shape=(offset)=>[[0,-.1,5,.1],[0,.102,.1,.1],[offset,.65,.1,.1]]
function rapier(offset,hz){
 let w=new R.World({x:0,y:-9.81,z:0});w.timestep=1/hz
 let handles=shape(offset).map(([x,y,a,b],i)=>{
 let body=w.createRigidBody((i?R.RigidBodyDesc.dynamic():R.RigidBodyDesc.fixed()).setTranslation(x,y,0))
 w.createCollider(R.ColliderDesc.cuboid(a,b,i?.10:5).setDensity(125).setFriction(.4).setRestitution(0),body);return body.handle}).slice(1)
 let state=()=>handles.map(h=>{let b=w.getRigidBody(h);return [b.translation(),b.rotation(),b.linvel(),b.angvel()].flatMap(v=>[v.x,v.y,v.z,...(v.w===undefined?[]:[v.w])])})
 return {step:()=>w.step(),state,save:()=>w.takeSnapshot(),restore:s=>{w.free();w=R.World.restoreSnapshot(s)},end:()=>w.free()}
}
function jolt(offset,hz){
 let s=new J.JoltSettings();s.mMaxWorkerThreads=0
 let table=new J.ObjectLayerPairFilterTable(2);table.EnableCollision(0,1);table.EnableCollision(1,1)
 let bp=new J.BroadPhaseLayerInterfaceTable(2,2)
 for(let i=0;i<2;i++){let l=new J.BroadPhaseLayer(i);bp.MapObjectToBroadPhaseLayer(i,l);J.destroy(l)}
 s.mObjectLayerPairFilter=table;s.mBroadPhaseLayerInterface=bp;s.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(bp,2,table,2)
 const j=new J.JoltInterface(s);J.destroy(s)
 let sys=j.GetPhysicsSystem(),inter=sys.GetBodyInterface(),g=new J.Vec3(0,-9.81,0);sys.SetGravity(g);J.destroy(g)
 let bodies=shape(offset).map(([x,y,a,b],i)=>{
 let v=new J.Vec3(a,b,i?.1:5), sh=new J.BoxShape(v,0);sh.SetDensity(125)
 let p=new J.RVec3(x,y,0),q=new J.Quat(0,0,0,1),spec=new J.BodyCreationSettings(sh,p,q,i?J.EMotionType_Dynamic:J.EMotionType_Static,i?1:0)
 spec.mFriction=.4;spec.mRestitution=0;spec.mLinearDamping=0;spec.mAngularDamping=0
 let bod=inter.CreateBody(spec);inter.AddBody(bod.GetID(),i?J.EActivation_Activate:J.EActivation_DontActivate)
 for(let t of [v,p,q,spec])J.destroy(t)
 return bod}).slice(1)
 const state=()=>bodies.map(b=>[b.GetPosition(),b.GetRotation(),b.GetLinearVelocity(),b.GetAngularVelocity()].flatMap((p,i)=>[p.GetX(),p.GetY(),p.GetZ(),...(i===1?[p.GetW()]:[])]))
 let snaps=[]
 return {step:()=>j.Step(1/hz,1),state,save:()=>{let r=new J.StateRecorderImpl;snaps.push(r);sys.SaveState(r);return r},restore:r=>{r.Rewind();if(!sys.RestoreState(r))throw Error('restore')},end:()=>{snaps.forEach(p=>J.destroy(p));J.destroy(j)}}
}
const results=[],diff=(a,b)=>Math.max(...a.flat().map((v,i)=>Math.abs(v-b.flat()[i])))
function trial(build,x,hz,rep){
 let w=build(x/1000,hz),initial=w.state(),s0=w.save(),peak=0,t=performance.now()
 for(let n=0;n<hz*2;n++){w.step();if(n%(hz/60)==0){let p=w.state()[0];peak=Math.max(peak,Math.hypot(p[0],p[2])*1000)}}
 let ms=performance.now()-t,end=w.state(),s1=w.save()
 w.restore(s0);let undo=diff(initial,w.state());w.restore(s1);let redo=diff(end,w.state())
 w.end()
 if(!Number.isFinite(undo+redo+peak))throw Error('invalid')
 if(rep>=0)results.push({engine:build.name,x,hz,rep,ms,peak,undo,redo,end})
}
for(let e of [rapier,jolt]) trial(e,120,120,-1)
for(let r=0;r<5;r++)for(let hz of [120,240])for(let x of [0,60,90,100,110,120,150,180,210])for(let build of r%2?[jolt,rapier]:[rapier,jolt])trial(build,x,hz,r)
fs.writeFileSync('results/edges.json',JSON.stringify(results,null,1))
for(let e of ['jolt','rapier'])for(let hz of [120,240]){
 let a=results.filter(v=>v.engine==e&&v.hz==hz)
 console.log(e,hz,a.filter(v=>!v.rep).map(v=>v.peak.toFixed(2)),a.sort((a,b)=>a.ms-b.ms)[22].ms,Math.max(...a.map(v=>v.undo)),Math.max(...a.map(v=>v.redo)),new Set(a.map(v=>JSON.stringify(v.end))).size)
}
