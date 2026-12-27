'use strict'
const assert = require('node:assert/strict')
const {performance} = require('node:perf_hooks')
const {run} = require('./core.cjs')
const {cases} = require('./cases.cjs')
const {solve} = require('./solver.cjs')

const fixture = name => cases.find(input => input.id === name)
const check = (input,status) => {
  const result = solve(input,{ms:50,seed:7})
  assert.equal(result.status,status,input.id)
  const replay = run(input,{ms:50},() => result.plan)
  assert.deepEqual(result,replay)
  return result
}

// Isolate the beam algorithm from host scheduling. Smoke tests use the real clock.
const original = Object.getOwnPropertyDescriptor(performance,'now')
let now = 0, tick = 0
try {
  Object.defineProperty(performance,'now',{configurable:true,value:() => now+=tick})
  for (const name of ['photo','clothing','identical','adversarial','novel','nested']) {
    const input = fixture(name)
    const result = check(input,'candidate')
    assert.deepEqual(solve(input),result)
    if (name === 'adversarial') assert.equal(result.plan.at(-1).id,'retrieve')
    if (name === 'photo') assert.deepEqual(result.nested,[{id:'camera',inside:'camera-case'}])
  }
  const single = check(fixture('v1-clear'),'candidate').plan[0]
  assert.deepEqual([single.x,single.y],[35,25])
  const overload = fixture('overload')
  const priority = {...overload,items:[overload.items[0],{...overload.items[1],first:true}]}
  assert.equal(check(priority,'partial').plan[0].id,'b')

  // Largest footprint first misses a valid offset pinwheel even with unlimited time.
  const tiles = [[1,1,6,6],[0,0,7,1],[7,0,3,7],[1,7,9,3],[0,1,1,9]]
  const witness = tiles.map(([x,y,w,d],i) => ({id:String(i),x,y,z:0,w,d,h:1}))
  const pinwheel = {id:'offset',innerMm:[10,10,1],openingMm:[10,10],limitG:5,
    items:witness.map(({id,w,d}) => ({id,sizeMm:[w,d,1],massG:1}))}
  assert.equal(run(pinwheel,{ms:50},() => witness).status,'candidate')
  const miss = check(pinwheel,'partial')
  assert.equal(miss.plan.length,4)
  assert.deepEqual(miss.left,[{id:'4',reason:'unplaced'}])
  console.log('Witness 5/5, offset pinwheel beam 4/5')

  const stress = fixture('deadline')
  tick = 0.1
  const early = solve(stress)
  assert.equal(early.status,'partial')
  assert.ok(early.plan.length && now < 50)
  assert.equal(early.plan.length+early.left.length,stress.items.length)
  console.log('Simulated elapsed ms including replay',now.toFixed(1))
  tick = 1
  assert.equal(solve(stress,{ms:1}).status,'timeout')
} finally {
  if (original) Object.defineProperty(performance,'now',original)
  else delete performance.now
}
console.log('Beam checks passed')
