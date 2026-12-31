import {readFileSync, existsSync, readdirSync, statSync} from 'node:fs'
import {join, resolve, dirname, posix} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {verify, engines, hash, babylon} from './start.mjs'
import {fixture} from './site/fixture.mjs'

const script = fileURLToPath(import.meta.url)
const base = dirname(script)
const read = path => readFileSync(join(base,path))
const json = path => JSON.parse(read(path))
const data = path => json('evidence/' + path + '.json')
const report = 'Comparison.html'
const versions = {three:'0.160.1',current:'0.188.0',babylon:'9.40.0',playcanvas:'2.25.0'}
const labels = {...versions,three:'r160',current:'r188'}
const pins = {three:670687,current:2176000,babylon:9118177,playcanvas:2982314}
const rootFiles = ['README.md','sources.json','start.mjs','verify.mjs','runs.csv']
function staleRays() {
  const {probes,failures} = data('stale-ray-check')
  assert.equal(probes.length,128)
  assert.deepEqual(failures,[])
  const heads = new Set(fixture.parts.filter(p=>p.id==='head').map(p=>p.key))
  for (const id of engines) for (const [w,h] of [[960,600],[720,540]]) {
    for (const [view,point,known] of [['s03','s03',1],['cab','s03',1],['front','front',4],['cab','front',4]]) {
      const batch = probes.filter(p=>p.id===id && p.w===w && p.h===h && p.view===view && p.point===point)
      assert.deepEqual(batch.map(p=>p.n),[known,2,3,known])
      for (const p of batch) {
        assert(p.x>=0 && p.x<w && p.y>=0 && p.y<h)
        assert.equal(p.x,batch[0].x)
        assert.equal(p.y,batch[0].y)
        assert.deepEqual(p.head, p.hits.filter(k=>heads.has(k)))
        assert.equal(p.head.length>0,p.n===known)
      }
    }
  }
}
function png(path,digest) {
  const bytes=read(path)
  assert.equal(hash(bytes),digest,path)
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  for (let n=8;n<bytes.length;n+=bytes.readUInt32BE(n)+12)
    assert(['IHDR','IDAT','IEND'].includes(bytes.toString('ascii',n+4,n+8)),path)
}
function browserRun(r) {
  const e = key => r.events.find(ev=>ev.key===key)
  assert.deepEqual([r.faults,r.warnings,r.external],[[],[],[]])
  const empty = {writes:[],local:0,session:0,databases:0,cookies:''}
  assert.deepEqual(r.storage,empty)
  assert.equal(e('initial').mode,r.blocked?'flat':'ready')
  assert.equal(e('obs2').frame.place,'cab')
  assert.deepEqual(e('obs5').frame.missing,['head'])
  assert.deepEqual(r.routes.map(([key,status])=>{assert.equal(status,200);return key}).sort(),[...r.requests].sort())
  if (r.blocked) {
    assert.deepEqual(e('keyboard stand').frame.missing,['head'])
    assert.equal(r.requests.some(key=>key.startsWith('vendor/') || key.endsWith('adapter.mjs')),false)
    assert(!r.gl && !r.assets && !e('initial').info)
    return
  }
  assert.deepEqual(r.beforeReload,empty)
  assert.equal(e('initial').info.version,labels[r.id])
  assert.deepEqual(r.gl.size,[960,600])
  assert.equal(r.gl.error,0)
  assert.match(r.gl.renderer,/RTX 3060.*D3D11/)
  assert.doesNotMatch(r.gl.renderer,/0x/i)
  for (const [key,id,a,b] of [['through window','head','window','front-ball'],['empty pocket','front','window','lining'],['opaque rear','bag','body','lining']]) {
    assert.deepEqual(e(key).hits.slice(0,2),[a,b])
    assert.equal(e(key).id,id)
    assert.equal(e(key+' pointer').picked,id)
  }
  const rayEvents=r.events.filter(event=>event.expected && event.actual)
  assert.equal(rayEvents.length,9)
  for (const {expected,actual} of rayEvents)
    assert(Math.hypot(expected[0]-actual[0],expected[1]-actual[1]) < 1)
  assert.deepEqual(e('obs3').frame.missing,['head'])
  assert.deepEqual(e('obs6').frame.missing,[])
  for(const key of ['fresh canvas','return after import']) assert.deepEqual(e(key).frame.missing,['head'])
  assert.equal(e('fresh canvas').picked,'head')
}
export function auditRuns() {
  const files=verify()
  const sources=json('sources.json')
  const env=data('environment')
  const vendor=json('site/manifest.json')
  const runs=data('summary')
  const ids=engines.flatMap(id=>[id,id+'-blocked'])
  assert.deepEqual(runs.map(r=>r.name),ids)
  const keys=['studio',...engines]
  assert.deepEqual(Object.keys(env.revisions).sort(),keys.sort())
  for(const {head,branch,dirty} of Object.values(env.revisions)){
    assert.equal(dirty,'')
    assert.equal(head,sources.branches[branch])
  }
  for(const device of env.devices)
    assert.deepEqual(Object.keys(device).sort(),['deviceString','driverVendor','driverVersion'])
  for(const [key,b] of [...files,['/',files.get('/index.html')]]) {
    assert.equal(env.hashes[key],hash(b),key)
    assert.equal(env.originalHashes[key],key==='/'+babylon?sources.babylon.original.sha256:hash(b),key)
  }
  staleRays()
  const names=['environment.json','summary.json','stale-ray-check.json']
  const plan=new Map()
  const rows=[]
  for (const {name,checks,failure} of runs) {
    const r=data(name), id=r.id, blocked=r.blocked
    assert.equal(name, id+(blocked?'-blocked':''))
    assert.equal(failure,null)
    assert.equal(checks,blocked?9:52)
    assert.equal(r.checks.length,checks)
    assert(r.checks.every(([_,ok])=>ok===true))
    const tasks=r.checks.map(([task])=>task)
    assert.equal(new Set(tasks).size,checks)
    if (!plan.has(blocked)) plan.set(blocked,tasks)
    assert.deepEqual(tasks,plan.get(blocked))
    browserRun(r)
    const libs=[...new Set(r.requests.filter(url=>url.startsWith('vendor/')))]
    const expected=blocked?[]:vendor.filter(v=>v.file.startsWith(id+'/') && v.file.endsWith('js'))
    assert.deepEqual(r.assets||[],expected)
    assert.deepEqual([...libs].sort(),expected.map(row=>'vendor/'+row.file).sort())
    const bytes=libs.reduce((n,path)=>n+sources.served[path].bytes,0)
    assert.equal(bytes,blocked?0:pins[id])
    const images=[]
    for (const [key,digest] of Object.entries(r.images)) {
      const file=name+'-'+key+'.png'
      png('evidence/'+file,digest)
      names.push(file)
      images.push('evidence/'+file)
    }
    assert.equal(images.length,blocked?3:12)
    names.push(name+'.json')
    rows.push({
      run:name,engine:id,pin:versions[id],mode:blocked?'blocked':'webgl2',
      observed_version:blocked?'unloaded':r.events[0].info.version,
      checks,passed:tasks.length,failed:0,skipped:0,faults:r.faults.length,warnings:r.warnings.length,
      external_requests:r.external.length,storage_writes:r.storage.writes.length,
      served_vendor_js_bytes_per_load:bytes,adapter_revision:env.revisions[id].head,
      studio_revision:env.revisions.studio.head,all_trees_clean:true,source_hashes_match:true,
      matched_replay_within_mode:true,rendered:!blocked,pixel_parity_proven:false,
      timing_comparable:false,product_comparable:false,
      context_aa:blocked?'unavailable':r.gl.attributes.antialias,
      engine_samples:blocked?'unavailable':(r.events[0].info.samples??'unreported'),
      log:'evidence/'+name+'.json',image_count:images.length,images:images.join('|')
    })
  }
  assert.equal(names.length,71)
  assert.deepEqual(readdirSync(join(base,'evidence')).sort(),names.sort())
  const lines=[Object.keys(rows[0]),...rows.map(r=>Object.values(r))]
  return lines.map(line=>line.join(',')).join('\r\n')+'\r\n'
}

function links(html) {
  const targets = new Set([...html.matchAll(/\bid=(["'])(.*?)\1/gi)].map(m=>m[2]))
  let local=0,external=0
  for(const m of html.matchAll(/\b(?:src|href)\s*=\s*(["'])(.*?)\1/gi)){
    const ref=m[2]
    if (/^https:\/\//i.test(ref)) { external++;continue }
    if (/^data:image\//i.test(ref)) continue
    const [key,anchor]=ref.split('#')
    const file=posix.normalize(decodeURIComponent(key.split('?')[0]) || report)
    assert(!/^(?:\/|\.\.)|[:\\]/.test(file),ref)
    assert(existsSync(join(base,file)) && statSync(join(base,file)).isFile(),ref)
    if (anchor && file===report) assert(targets.has(decodeURIComponent(anchor)),ref)
    local++
  }
  assert(local>0,'No local report links found')
  console.log(local+' local references verified, '+external+' external references left offline.')
}
export function checksums() {
  const files=[...rootFiles,...Object.keys(json('sources.json').served).map(k=>'site/'+k),
    ...readdirSync(join(base,'evidence')).map(k=>'evidence/'+k)]
  if(existsSync(join(base,report))) files.push(report)
  return Object.fromEntries(files.sort().map(name=>[name,hash(read(name))]))
}
export function checkBundle(final=false) {
  assert.equal(read('runs.csv').toString(),auditRuns())
  const expected=json('hashes.json')
  const actual=checksums()
  if (actual[report]) {
    links(read(report).toString())
    if (!final && !expected[report]) {
      delete actual[report]
      console.log('Report added after assembly. Rebuild before final delivery.')
    }
  } else {
    assert(!final,'Comparison.html missing')
    console.log('Report pending. Evidence only.')
  }
  assert.deepEqual(actual,expected)
  console.log('Verified 8 cases, 244 browser assertions, 60 PNGs, 128 Node probes and 23 runtime files. '+Object.keys(expected).length+' file hashes match.')
}
if(process.argv[1] && resolve(process.argv[1])===script) checkBundle(process.argv.includes('--final'))
