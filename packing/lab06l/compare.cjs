'use strict'
// Local supplement. Pass the original Cut lab and the independent audit directory.
const assert = require('node:assert/strict')
const path = require('node:path')
const [baseline,tools] = process.argv.slice(2).map(p=>path.resolve(p))
const {held} = require(path.join(tools,'held.cjs'))
const {verify} = require(path.join(tools,'replay.cjs'))
const {cases} = require('./cases.cjs')
const {trials} = require('./minimal.test.cjs')
const solvers = [require(path.join(baseline,'solver.cjs')),require('./solver.cjs')]

// Independently split each column across its depth. Only the unordered sizes reach solve.
const fresh = Array.from({length:48},(_,i) => {
  const a = 20 + 13*i%63, b = 17 + 23*i%53, c = 19 + 37*i%51
  const items = [[101-a,89-c],[a,b],[101-a,c],[a,89-b]].map(([w,d],j) =>
    ({id:'part-'+j,sizeMm:[w,d,10],massG:10}))
  return {id:'columns-'+i,innerMm:[101,89,10],openingMm:[101,89],limitG:40,items}
})
const triples = fresh.map((input,i) => {
  const w = 19 + 29*i%50, d = 7 + 17*i%77
  const end = [d,89-d].map((depth,j)=>({id:'end-'+j,sizeMm:[w,depth,10],massG:10}))
  return {id:'triples-'+i,innerMm:[101+w,89,10],openingMm:[101+w,89],limitG:60,
    items:[...input.items,...end]}
})
for (const inputs of [[...cases,...held],trials.map(t=>t[0]),fresh,triples]) {
  const counts = [0,0]
  for (const input of inputs) {
    const results = solvers.map(({solve},i)=>{
      const copy = structuredClone(input)
      const start = performance.now()
      const out = solve(input,{ms:50,seed:7})
      const elapsed = performance.now()-start
      assert.deepEqual(copy,input)
      assert.deepEqual(verify(copy,out),[],input.id)
      if (out.status === 'candidate' && elapsed < 50) counts[i]++
      return [out.status,out.plan.length,out.nested.length,elapsed.toFixed(3)].join('/')
    })
    console.log(input.id,...results)
  }
  console.log('Strict candidates out of',inputs.length,...counts)
}
