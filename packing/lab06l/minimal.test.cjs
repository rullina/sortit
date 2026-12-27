'use strict'
const assert = require('node:assert/strict')
const {solve} = require('./solver.cjs')
const part = (id,w,props) => ({id,sizeMm:[w,20,10],massG:10,...props})
const load = (id,w,items) => ({id,innerMm:[w,20,20],openingMm:[w,20],limitG:100,items})
const glass = {fragile:true,protected:true}
const soft = part('garment',20,{soft:true})
const hard = part('rigid',20)
const lens = part('lens',20,glass)
const trials = [
  [load('soft',20,[soft,lens]),'partial'],
  [load('rigid',20,[hard,lens]),'candidate',10],
  [load('side-by-side',40,[soft,lens]),'candidate',0],
  [load('floor-first',55,[hard,part('card',15,{first:true})]),'candidate',0],
  [load('mixed-bridge',40,[hard,soft,part('screen',40,glass)]),'partial'],
  [load('rigid-bridge',40,[hard,part('case',20),part('screen',40,glass)]),'candidate',10],
  [load('nested-fragile',20,[soft,part('case',20,{protected:true}),{...lens,inside:'case'}]),'partial']
]
if (require.main === module) {
  for (const [input,status,height] of trials) {
    const result = solve(input)
    assert.equal(result.status,status,input.id)
    if (height !== undefined) assert.equal(result.plan.at(-1).z,height,input.id)
    assert.deepEqual([...result.plan,...result.left,...result.nested].map(p=>p.id).sort(),
      input.items.map(p=>p.id).sort())
    assert.equal(solve(input,{ms:0}).status,'timeout')
  }
  console.log('Support and floor tests passed:',trials.length)
}
module.exports = {trials}
