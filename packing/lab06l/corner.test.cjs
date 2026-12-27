'use strict'
const assert = require('node:assert/strict')
const {performance} = require('node:perf_hooks')
const {solve} = require('./solver.cjs')
const {run} = require('./core.cjs')
const {cases} = require('./cases.cjs')
const opts = {ms:50,seed:7}

for (const id of ['photo','clothing','identical','adversarial','novel','nested']) {
  const input = cases.find(c => c.id === id)
  const out = solve(input,opts)
  assert.equal(out.status,'candidate',id)
  assert.deepEqual(solve(input,opts),out,id)
}

// A misses a necessary turn in all four greedy orders. A valid witness exists.
const turnTrap = {
  id:'turn-trap', innerMm:[400,300,100], openingMm:[400,300], limitG:300,
  items:[
    {id:'A',sizeMm:[300,200,100],massG:100,turn:true},
    {id:'B',sizeMm:[200,200,100],massG:200}
  ]
}
const miss = solve(turnTrap,opts)
assert.equal(miss.status,'partial')
assert.deepEqual(miss.left,[{id:'B',reason:'unplaced'}])
const witness = run(turnTrap,opts,() => [
  {id:'A',x:0,y:0,z:0,w:200,d:300,h:100},
  {id:'B',x:200,y:0,z:0,w:200,d:200,h:100}
])
assert.equal(witness.status,'candidate')

// Advance a virtual clock inside the search and check an interrupted prefix.
const input = cases.find(c => c.id === 'deadline')
const saved = Object.getOwnPropertyDescriptor(performance,'now')
let tick = 0
try {
  Object.defineProperty(performance,'now',{value:() => tick++,configurable:true})
  const early = solve(input,opts)
  assert.equal(early.status,'partial')
  assert.ok(early.plan.length > 0 && early.left.length > 0 && tick < opts.ms)
  tick = 0
  Object.defineProperty(performance,'now',{value:() => ++tick >= 20 ? 60 : tick,configurable:true})
  const late = solve(input,opts)
  assert.equal(late.status,'timeout')
  assert.ok(late.plan.length > 0 && late.left.length > 0)
  assert.deepEqual([...late.plan,...late.left].map(i => i.id).sort(),input.items.map(i => i.id).sort())
} finally {
  if (saved) Object.defineProperty(performance,'now',saved)
  else delete performance.now
}
console.log('Passed repeatability, turn trap with witness, early cutoff and late interruption.')
