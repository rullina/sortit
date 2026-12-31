// Inspect public object keys without calling renderer methods or getters.
import {runInNewContext} from 'node:vm'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const i=JSON.parse(readFileSync(new URL('Inventory.json',import.meta.url)))
const body=p=>{
  const s=execFileSync('git',['-C',process.argv[2],'show',i.commit+':'+p],{encoding:'utf8'})
  assert.equal(createHash('sha256').update(s).digest('hex'),i.sha256[p]);return s.split('\n')
}
const view=body('scene/viewer.js').slice(409,427).join('\n').replace(/^\s*return /,'')
const bag=body('packing/view.js')[505].split('window.View = ')[1]
function keys(src){
 const stubs=Object.fromEntries([...src.matchAll(/\b[a-zA-Z_]\w*\b/g)].map(m=>[m[0],null]))
 const ctx=Object.create(null);Object.assign(ctx,stubs)
 return Object.keys(runInNewContext('('+src+')',ctx,{timeout:1000,contextCodeGeneration:{strings:false,wasm:false}}))
}
const roomKeys=keys(view),bagKeys=keys(bag)
const calls=body('web/bag.js').flatMap((line,n)=>[...line.matchAll(/\b(?:View|V)\??\.(\w+)/g)].map(m=>({name:m[1],line:n+1})))
const used=[...new Set(calls.map(c=>c.name))]
assert.ok(used.every(k=>bagKeys.includes(k)))
console.log(JSON.stringify({commit:i.commit,roomKeys,bagKeys,used,calls},null,2))

