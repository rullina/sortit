'use strict'
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const {createHash}=require('node:crypto'), {verify}=require('./replay.cjs')
const digest=v=>createHash('sha256').update(v).digest('hex')
const read=f=>fs.readFileSync(path.join(__dirname,f))
const load=f=>JSON.parse(read(f))
const seal=load('../holdout/seal.json')
for(const file of ['cases.json','proof.json']) assert.equal(digest(read('../holdout/'+file)),seal.files['holdout/'+file])
assert.equal(digest(read('replay.cjs')),seal.files['replay.cjs'])
const cases=load('../holdout/cases.json'), proof=load('../holdout/proof.json')
for(const [i,t] of proof.entries()){
  assert.equal(t.id,cases[i].id)
  if(t.kind==='solvable') assert.deepEqual(verify(cases[i],t.out),[])
}
for(const [batch,count] of [['comparison-01',4200],['supplement-01',2400],['holdout-01',1920]]){
  const group=load(batch+'.json'), inputs=new Map(group.cases.map(i=>[i.id,i]))
  const seen=new Set(), passed={}, fresh=batch==='holdout-01'
  if(fresh) assert.deepEqual(group.cases,cases)
  assert.equal(group.rows.length,count)
  let ids=0
  for(const r of group.rows){
    seen.add(JSON.stringify([r.id,r.method,r.ms,r.pass]))
    const item=inputs.get(r.id)
    assert.equal(digest(JSON.stringify(item)),r.inputHash)
    assert.deepEqual(verify(item,r.out),[],r.id)
    ids+=item.items.length
    if(!r.ms)assert.equal(r.out.status,'timeout')
    if(r.out.status!=='candidate') continue
    if(fresh)assert.equal(proof.find(p=>p.id===r.id).kind,'solvable')
    if(r.diagnostic || r.raw?.error || r.raw?.missing.length || r.raw?.duplicate.length || r.raw?.replayInterrupted || r.elapsedMs>=r.ms)continue
    if(r.raw)assert.equal(r.raw.state,'finished')
    if(r.ms===50) passed[r.method]=(passed[r.method]||0)+1
  }
  assert.equal(seen.size,count)
  console.log(batch,count,'verified records,',ids,'item occurrences. Strict 50 ms counts',passed)
}
