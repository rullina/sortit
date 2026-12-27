'use strict'
// Run in isolation. Only the production generator sees simulated elapsed times.
// core.run and the adapter retain the real 500 ms emergency bound on each probe.
const assert = require('node:assert/strict')
const {solve} = require('./solver.cjs')
const {cases} = require('./cases.cjs')
const modulePath = process.argv[2] // 8c1ba14 only for the paired regression check
const fixture = id => cases.find(c => c.id === id)
let passed = 0

function probe(input,delay=0) {
  const clock = globalThis.performance
  // b02 reads now at initialization, then after nine random yields.
  // 8c1ba14 also reads once per random yield.
  let ticks = 0, raw, out
  try {
    globalThis.performance = {now:() => {
      const n = ticks++ - (modulePath ? 10 : 1)
      return n < 0 ? 0 : delay + n*10
    }}
    out = solve(input,{ms:500,seed:7,modulePath,onRaw:r => raw=r})
  } finally {
    globalThis.performance = clock
  }
  const ids = [...out.plan,...out.left,...out.nested].map(i => i.id).sort()
  assert.deepEqual(ids,input.items.map(i => i.id).sort())
  assert.notEqual(out.status,'timeout','wall limit exceeded during controlled probe')
  console.log(JSON.stringify({id:input.id,delay,state:raw.state,error:raw.error,missing:raw.missing,
    rejected:raw.rejected,status:out.status,delta:raw.precision?.rasterDeltaMm}))
  passed++
  return {raw,out}
}
for (const delay of [53,90,600]) {
  const {raw,out} = probe(fixture('v1-exact'),delay)
  if (modulePath) {
    assert.equal(raw.state,'finished')
    assert.equal(out.status,'candidate')
    assert.deepEqual(raw.missing,[])
  } else {
    assert.equal(out.status,'partial')
    assert.equal(out.left[0].id,'head')
    if (delay === 600) {
      assert.equal(raw.state,'finished')
      assert.deepEqual(raw.missing,['head'])
    } else {
      assert.equal(raw.state,'crash')
      assert.match(raw.error,delay === 53 ? /null .*gene/ : /null .*'m'/)
    }
  }
}
for (const name of ['v1-exact','nested']) assert.equal(probe(fixture(name)).out.status,'candidate')
for (const name of ['v1-narrow','v1-minus-one','no-compression']) assert.equal(probe(fixture(name)).out.status,'partial')
assert.equal(probe(fixture('unknown')).out.status,'unresolved')
assert.equal(probe(fixture('overload')).raw.rejected[0].reason,'load')
assert.ok(probe(fixture('fixed-turn')).raw.rejected.some(r => r.reason === 'fixed turn'))
for (const [reason,flags] of [['fragile',{fragile:true,protected:true}], ['first use',{first:true}]]) {
  const blocked = {id:reason,innerMm:[100,100,100],openingMm:[100,100],limitG:200,
    items:[{id:'base',sizeMm:[100,100,50],massG:100,...flags},{id:'top',sizeMm:[30,30,50],massG:100}]}
  const result = probe(blocked)
  assert.equal(result.raw.rejected[0].reason,reason)
  assert.deepEqual(result.out.plan.map(p => p.id),['base'])
}
const extra = {...fixture('overload'),id:'one-mm-over',items:[{id:'too-wide',sizeMm:[201,100,100],massG:20}]}
const {raw,out} = probe(extra)
assert.equal(raw.precision.rasterDeltaMm[0].delta[0],-1)
assert.equal(out.status,'partial')
assert.equal(raw.rejected[0].reason,'bounds')
assert.equal(solve(extra,{ms:0,modulePath}).status,'timeout')
console.log('Controlled probes passed',passed)
