// Run the original load and Compare effect bodies under controlled success/failure.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
const ledger=JSON.parse(readFileSync(new URL('Inventory.json',import.meta.url)))
const src=execFileSync('git',['-C',process.argv[2],'show',ledger.commit+':web/bag.js'],{encoding:'utf8'})
assert.equal(createHash('sha256').update(src).digest('hex'),ledger.sha256['web/bag.js'])
const slice=(a,b)=>src.split('\n').slice(a-1,b).join('\n')
const code=[
`(async fail=>{
 const scripts=[],THREE={},src=x=>x,doc=()=>({setAttribute(){}})
 const document={createElement:doc,head:{append(s){scripts.push(s.src);s.onload()}}}
 let inits=0,calls=0,rows=[],status='pending'
 const window={Catalog:{BAGS:{bag:{id:'bag',name:'bag'}}},View:{init(){inits++;if(fail)throw Error('simulated renderer init')}}}
 const bags=[],items=[],copies=()=>[],time=()=>0,side={},solve=async()=>{calls++;return {left:[]}}
 const setRows=f=>{rows=f(rows)},setNow=v=>{status=v==='bag'?'working':v?'error':'finished'}`,
slice(9,15),
`const first=load()
 try{await first}catch{}
 fail=false
 const cached=first===load()
 const useEffect=fn=>fn()`,
slice(83,91),
`for(let i=0;i<10;i++)await Promise.resolve()
 return JSON.stringify({scripts,inits,cached,solverCalls:calls,rows:rows.length,status})
})(fail)`
].join('\n')
const test=async fail=>JSON.parse(await runInNewContext(code,{fail},{timeout:1500,contextCodeGeneration:{strings:false,wasm:false}}))
const success=await test(false),failureThenRetry=await test(true),fresh=await test(false)
assert.deepEqual(success,{scripts:['things.js','solver.js','view.js'],inits:1,cached:true,solverCalls:1,rows:1,status:'finished'})
assert.deepEqual(failureThenRetry,{...success,solverCalls:0,rows:0,status:'error'})
assert.deepEqual(success,fresh)
console.log(JSON.stringify({commit:ledger.commit,scope:'PR7 web/bag.js lines 9-15 and 83-91. Stubbed scripts, renderer, UI and solver. No browser, GPU or data writes.',success,failureThenRetry,fresh},null,2))

