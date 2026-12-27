'use strict'
const assert = require('node:assert/strict')
const {run} = require('./core.cjs')
const {solve} = require('./solver.cjs')
const {cases} = require('./cases.cjs')

function check(input,ms=50) {
  const before = structuredClone(input)
  const result = solve(input,{ms,seed:7})
  assert.deepEqual(input,before)
  assert.notEqual(result.status,'invalid')
  const replay = run(input,{ms:500},() => result.plan)
  assert.notEqual(replay.status,'invalid')
  for (const key of ['plan','nested','massG']) assert.deepEqual(result[key],replay[key])
  if (result.status==='timeout' && !result.plan.length && result.left.some(i => i.reason==='timeout')) {
    // Expiry before normalization returns every ID with an explicit timeout.
    assert.deepEqual(result.left,input.items.map(({id}) => ({id,reason:'timeout'})))
  } else assert.deepEqual(result.left,replay.left)
  if (result.status!=='timeout') assert.equal(result.status,replay.status)
  const ids = [...result.plan,...result.left,...result.nested].map(i => i.id).sort()
  assert.deepEqual(ids,input.items.map(i => i.id).sort())
  console.log(input.id,ms,result.status,result.plan.length,'placed',result.nested.length,'nested',result.left.length,'left')
  return result
}

const item = (id,w,d,extra) => ({id,sizeMm:[w,d,1],massG:1,...extra})
const tray = (id,w,d,items) => ({id,innerMm:[w,d,1],openingMm:[w,d],limitG:items.length,items})
const turn = tray('turn',6,5,[item('a',4,3,{turn:true}),item('b',3,4)])
const rotated = check(turn)
assert.equal(rotated.status,'candidate')
assert.equal(rotated.plan.find(p => p.id==='a').w,3)
turn.items[0].turn = false
assert.equal(check(turn).plan.length,1)

// The heaviest and largest piece cannot occur in a maximum-count subset.
const load = tray('load',5,2,[item('heavy',3,2,{massG:2}),item('light',2,2),item('lighter',2,2)])
load.limitG = 2
assert.deepEqual(check(load).plan.map(p => p.id),['light','lighter'])

// Concentric rings have explicit legal tilings. Starting with the largest
// square in a corner cannot finish even the first ring.
function rings(n) {
  const side = 6+4*n, witness = [], items = []
  function place(id,x,y,w,d) {
    items.push(item(id,w,d))
    witness.push({id,x,y,z:0,w,d,h:1})
  }
  place('center',2*n,2*n,6,6)
  for (let i=1;i<=n;i++) {
    const a = 2*(n-i), len = 4+4*i
    place('north'+i,a+2,a,len,2)
    place('south'+i,a,a+len,len,2)
    place('west'+i,a,a,2,len)
    place('east'+i,a+len,a+2,2,len)
  }
  const input = tray('rings-'+n,side,side,items)
  assert.equal(run(input,{ms:50},() => witness).status,'candidate')
  return input
}
const ring = check(rings(1))
assert.equal(ring.status,'candidate')
assert.notEqual(ring.plan[0].id,'center')
check(rings(2)) // Keep the missed witness visible. Improving it is allowed.
for (const input of cases.filter(c => ['novel','adversarial','clothing','photo','identical','nested'].includes(c.id)))
  assert.equal(check(input).status,'candidate')
const stress = cases.find(c => c.id==='deadline')
assert.equal(check(stress,0).status,'timeout')
check(stress,1)
check(stress)
