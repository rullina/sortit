'use strict'
const assert = require('node:assert/strict')
const {solve} = require('./solver.cjs')
const {run} = require('./core.cjs')

// Four fixed bars surround the center. No full straight first cut separates these tiles.
const tiles = [
  ['north',0,0,30,10], ['east',30,0,10,30], ['south',10,30,30,10],
  ['west',0,10,10,30], ['center',10,10,20,20]
]
const input = {id:'pinwheel',innerMm:[40,40,10],openingMm:[40,40],limitG:500,
  items:tiles.map(([id,,,w,d]) => ({id,sizeMm:[w,d,10],massG:100}))}
const options = {ms:50,seed:7}
const witness = tiles.map(([id,x,y,w,d]) => ({id,x,y,z:0,w,d,h:10}))
assert.equal(run(input,options,() => witness).status,'candidate')
const out = solve(input,options)
assert.equal(out.status,'partial')
assert.deepEqual(out,run(input,options,() => out.plan))
console.log('Pinwheel witness placed 5. Cut placed',out.plan.length,'and left',out.left)
