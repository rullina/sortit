import {execFileSync} from 'node:child_process'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const out=resolve(process.argv[2]), root=resolve(out,'../../..')
const pins=[
 ['playcanvas','playcanvas@2.25.0/build/playcanvas.min.mjs','RrTcclHouBZIbfGDazyj+kk42rWBz7nXrKWlZ3iuuow='],
 ['babylon','babylonjs@9.40.0/babylon.js','0lLdHRblaNEZQnMXnCJzQcYC5b41NuuE4RixYNcog6A='],
 ['babylon','babylonjs@9.40.0/license.md','k2LqnqF8siGiDLvWP0BHEINMwnPSqae2AxT9aKtwLNY='],
 ['babylon','babylonjs@9.40.0/NOTICE.md','IlRj79gVWPEgpuDN1/TBAH7UhgBtEijEhJ/uDElxWCM='],
 ['playcanvas','playcanvas@2.25.0/LICENSE','QvpR3dVWvhUaKfOB+5ful1gl3MRU6AXqPqnAecygTTQ='],
 ['current','three@0.188.0/build/three.module.js','OShdOdNcwiANb3AqTs3XIonukF/cR+/ugjs7JUIh4l0='],
 ['current','three@0.188.0/build/three.core.js','0bOZCIQjhncbp06jJK8eDpd4+cNmepX7LkvvBwOFGac='],
 ['current','three@0.188.0/LICENSE','izeOvmDi/lABWMsKxxy16LfZKVPCq8xjoOuQSZZTtbw='],
 ['three','three@0.160.1/build/three.module.min.js','is0H+AOLQZxodE0alNJLJuOiA0ebWWQLCOVXhkzpKNY='],
 ['three','three@0.160.1/THREE-LICENSE.txt','pw1twtKmRk7p7lA7GIHVqohKvexjtMcGTwxa2Cen0rQ=']
]
const rows=[]
for(const [id,p,hash] of pins) {
 const name=p.split('/').at(-1), dest=resolve(out,id,name)
 const url='https://cdn.jsdelivr.net/npm/'+p.replace('THREE-LICENSE.txt','LICENSE')
 mkdirSync(resolve(out,id),{recursive:true})
 try{
 let b
 try {b=readFileSync(dest)} catch {
 b=id!=='three'?execFileSync('curl.exe',['-fsSL','--connect-timeout','6','--max-time','30','--retry','1',url],{maxBuffer:12e6}):readFileSync(resolve(root,'base/scene/vendor',name))
 }
 const sha256=createHash('sha256').update(b).digest('base64')
 if(hash&&sha256!==hash)throw Error('Digest mismatch '+sha256)
 writeFileSync(dest,b)
 rows.push({file:id+'/'+name,url,bytes:b.length,sha256,origin:id!=='three'?'jsDelivr':'base b02ad84'})
 console.log(name,b.length)
 }catch(e){console.error(e.message);process.exitCode=1}
}
writeFileSync(resolve(out,'manifest.json'),JSON.stringify(rows,null,2)+'\n')

