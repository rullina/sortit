// Compare PR7's actual batch/pick functions with Babylon's default and explicit predicates.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
const ledger=JSON.parse(readFileSync(new URL('Inventory.json',import.meta.url)))
const read=p=>execFileSync('git',['-C',process.argv[2],'show',ledger.commit+':'+p],{encoding:'utf8'})
const src=read('scene/viewer.js')
assert.equal(createHash('sha256').update(src).digest('hex'),ledger.sha256['scene/viewer.js'])
const vendor=resolve(process.argv[3]||'vendor')
const hash=bytes=>createHash('sha256').update(bytes).digest('base64')
for(const {file,sha256} of JSON.parse(readFileSync(new URL('pins.json',import.meta.url))))
  assert.equal(hash(readFileSync(join(vendor,file))),sha256)
const url=pathToFileURL(join(vendor,'three/three.module.min.js')).href
const T=await import(url)
const util=read('scene/vendor/BufferGeometryUtils.js')
assert.equal(hash(util),'m+BB6WMId10A4mlcxgdkW5qbZP18DnWd2PfACo2Svss=')
const {mergeGeometries}=await import('data:text/javascript;base64,'+Buffer.from(util.replace("from 'three'","from '"+url+"'")).toString('base64'))
const B=createRequire(import.meta.url)(join(vendor,'babylon/babylon.js'))
B.Logger.LogLevels=0
const slice=(a,b)=>src.split('\n').slice(a-1,b).join('\n')
const body=[slice(14,14),slice(157,166),slice(288,298),
`const world=new THREE.Group(),thingsG=new THREE.Group(),furnG=new THREE.Group(),wallsG=new THREE.Group(),floors=[],cablesG=null
const mat=new THREE.MeshStandardMaterial(),geom=new THREE.BoxGeometry(.055,.065,.055),things=new Map(),anims=[],aim=()=>{}
const ray=new THREE.Raycaster(new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1))
let draft=null
function add(i){
 const group=new THREE.Group(),m=new THREE.Mesh(geom,mat)
 m.userData.thing={kind:'item',id:i===0?'head':'other-'+i}
 group.position.x=i*.1;group.add(m);things.set(i,{group});thingsG.add(group)
}
function sample(){
 thingsG.updateMatrixWorld(true);bundle(true)
 return {n:things.size,draft:!!draft,merged:bulk?.children.length||0,originalGroupVisible:things.get(0).group.visible,item:hit(null)?.item}
}
for(let i=0;i<120;i++)add(i)
const out=[sample()];add(120);out.push(sample());draft={};out.push(sample())
mat.dispose();geom.dispose()
JSON.stringify(out)`].join('\n')
const original=JSON.parse(runInNewContext(body,{THREE:T,mergeGeometries},{timeout:4000}))
assert.deepEqual(original.map(x=>[x.n,x.merged,x.originalGroupVisible,x.item]),[[120,0,true,'head'],[121,1,false,'head'],[121,0,true,'head']])
const engine=new B.NullEngine(), scene=new B.Scene(engine)
scene.useRightHandedSystem=true
const mesh=B.MeshBuilder.CreateBox('head',{width:.055,height:.065,depth:.055},scene)
mesh.computeWorldMatrix(true)
const ray=new B.Ray(new B.Vector3(0,0,1),new B.Vector3(0,0,-1))
const pick=predicate=>scene.pickWithRay(ray,predicate)?.pickedMesh?.name||null
const visible=pick()
mesh.isVisible=false
const hidden=pick(),selectProxy=pick(o=>o===mesh&&o.isEnabled()&&o.isPickable)
mesh.setEnabled(false)
const stale=pick(o=>o===mesh),guarded=pick(o=>o===mesh&&o.isEnabled()&&o.isPickable)
scene.dispose();engine.dispose()
const candidate={visible,hidden,selectProxy,stale,guarded}
assert.deepEqual(candidate,{visible:'head',hidden:null,selectProxy:'head',stale:'head',guarded:null})
console.log(JSON.stringify({commit:ledger.commit,original,candidate,limits:'Three original group visibility vs Babylon mesh visibility. Synthetic boxes, no pointer events or WebGL.'},null,2))

