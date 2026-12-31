// Count existing local files. No server, browser, package manager or shader execution.
import { readFileSync,writeFileSync,existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const root=process.argv[2], base=join(root,'base'),prefix=join(root,'trees')
const studio=join(prefix,'11g-00-studio/scene/lab11g'), vendor=join(root,'evidence/11G/vendor')
const hash=x=>createHash('sha256').update(x).digest('base64')
function file(p,key) {
  const b=readFileSync(p)
  return {key,bytes:b.length,gzip:gzipSync(b,{level:9}).length,sha256:hash(b)}
}
const manifest=JSON.parse(readFileSync(join(vendor,'manifest.json')))
const libs=manifest.map(({file:key,bytes,sha256})=>{
 const r=file(join(vendor,key),'vendor/'+key)
 assert.equal(bytes,r.bytes);assert.equal(sha256,r.sha256)
 return r
})
const list=xs=>xs.map(x=>file(join(studio,x),x))
const shared=[...list(['index.html','studio.css','studio.mjs','fixture.mjs','model.mjs']),
 file(join(studio,'../../contracts/v1/room-trip.json'),'trip.json'),
 file(join(studio,'../../web/fonts/manrope-latin-wght-normal.woff2'),'manrope.woff2'),
 file(join(studio,'../../web/fonts/OFL.txt'),'OFL.txt')]
const sum=arr=>({bytes:arr.reduce((s,x)=>s+x.bytes,0),gzip:arr.reduce((s,x)=>s+x.gzip,0)})
const sets={}
for(const id of ['01-three','02-babylon','03-playcanvas','04-current']){
 const key=id.slice(3),p=join(prefix,'11g-'+id,'scene/lab11g/adapter.mjs')
 if(!existsSync(p)){sets[key]={status:'missing at inspection'};continue}
 const inputs=[...shared,file(p,key+'/adapter.mjs'),...libs.filter(x=>x.key.startsWith('vendor/'+key+'/'))]
 if(key==='current')inputs.push(file(join(prefix,'11g-01-three/scene/lab11g/adapter.mjs'),'three/adapter.mjs'))
 sets[key]={...sum(inputs),inputs}
}
const threePack=['three.module.min.js','THREE-LICENSE.txt','MapControls.js','OrbitControls.js','RoundedBoxGeometry.js','BufferGeometryUtils.js'].map(f=>file(join(base,'scene/vendor',f),f))
const b=libs.filter(x=>x.key.startsWith('vendor/babylon/'))
const bagOnly=threePack.slice(0,2)
const out={created:new Date().toISOString(),node:process.version,zlib:process.versions.zlib,scope:'Per-option physical file subset. Shared assets, adapter, engine and notices, excluding server, optional codecs, runner and other engines. No network or load measurement.',sets,
 engineFilesOnly:{existing:sum(threePack),mixedPruned:sum([...b,...bagOnly]),mixedUnpruned:sum([...b,...threePack]),babylonOnly:sum(b)},threePack}
writeFileSync(new URL('Footprint.json',import.meta.url),JSON.stringify(out,null,2)+'\n')
for(const [k,v] of Object.entries(sets))console.log(k,v.bytes,v.gzip)
console.log(out.engineFilesOnly)

