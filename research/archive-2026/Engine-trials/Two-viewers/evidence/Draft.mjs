// Isolate the original state transitions. Never write to the product or the event log.
import {execFileSync} from 'node:child_process'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const ledger=JSON.parse(readFileSync(new URL('Inventory.json',import.meta.url)))
function load(path) {
  const text=execFileSync('git',['-C',process.argv[2],'show',ledger.commit+':'+path],{encoding:'utf8'})
  assert.equal(createHash('sha256').update(text).digest('hex'),ledger.sha256[path])
  const lines=text.split('\n')
  return (first,last=first)=>lines.slice(first-1,last).join('\n')
}
const scene=load('scene/viewer.js'), app=load('web/app.js'),stage=load('web/stage.js')
const variant=app(109).match(/variant=\$\{([^}]+)\}/)[1]
const code=[
`const layout={furniture:[{id:'cab',type:'cabinet',room:'studio',at:[1,2],rot:0}]}
const noop=()=>{}, tryLook={},paint={},old=null
let panel=null
function make(){
 const furniture=new Map(),rooms=new Map(),state={},BUILD={cabinet:noop}
 const sizeOf=noop,place=noop,setThings=noop,shadows=noop,touch=noop,tint=noop,applyLights=noop
 const Kit=class {glows=[];slots=[];group(){return {traverse:noop}}}
 const furnG={add:noop},hooks={onDraft:s=>{panel=s}},collision=()=>null
 let draft=null`,
 scene(107,115),scene(120,126),scene(321,324),scene(328,330),
 `return {setFurniture,setFinish:noop,setThings,applyVariant,startDraft,stopDraft,draftState,
     simulateReleasedDrag(){const f=furniture.get('cab').f;f.at=[1.2,2];draft.pick='cab';hooks.onDraft(draftState())}}
 }
 function effects(instance,draft,saved){
 const viewer={current:instance},life=1,finish={},inv={},sceneState=noop,useEffect=f=>f()
 const variantFromApp=((variant)=>${variant})(saved)
 { const variant=variantFromApp`,stage(26,29),`}
 }
 function readSave(viewer){const bridge={`,app(84),`};return bridge.draftNow().moves}
 const original=make();original.startDraft(null);original.simulateReleasedDrag()
 const before=readSave(original),displayed=panel.changes
 const fresh=make();effects(fresh,panel,null)
 const remounted=readSave(fresh)
 const savedControl=make();effects(savedControl,null,before)
 const existingVariant=readSave(savedControl)
 fresh.startDraft(displayed)
 const replayed=readSave(fresh)
 fresh.stopDraft(null)
 const cancelled=readSave(fresh)
 JSON.stringify({before,displayed,remounted,existingVariant,replayed,cancelled,home:layout.furniture[0].at})`
].join('\n')
const out=JSON.parse(runInNewContext(code,Object.create(null),{timeout:1500,contextCodeGeneration:{strings:false,wasm:false}}))
assert.deepEqual(out.before,{cab:{at:[1.2,2],rot:0}})
assert.deepEqual(out.displayed,out.before)
assert.deepEqual(out.remounted,{})
assert.deepEqual(out.existingVariant,out.before)
assert.deepEqual(out.replayed,out.before)
assert.deepEqual(out.cancelled,{})
assert.deepEqual(out.home,[1,2])
console.log(JSON.stringify({commit:ledger.commit,node:process.version,scope:'Retained panel and fresh viewer. Stubbed geometry, collision and effect scheduling. No browser, storage, or event write.',...out},null,2))

