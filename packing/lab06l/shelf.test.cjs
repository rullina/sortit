'use strict'
const assert = require('node:assert/strict')
const {cases} = require('./cases.cjs')
const {solve} = require('./solver.cjs')
const fixture = id => structuredClone(cases.find(c => c.id === id))
const ids = rows => rows.map(r => r.id)

const bricks = solve(fixture('identical'))
assert.equal(bricks.status,'candidate')
assert.equal(bricks.massG,1200)
assert.equal(bricks.plan.length,12)
for (const [i,{x,y,z}] of bricks.plan.entries())
  assert.deepEqual([x,y,z],[10+i%3*100,10+Math.floor(i%6/3)*100,Math.floor(i/6)*60])

// A complete solution exists, but input order can consume all accessible floor.
const trap = fixture('adversarial')
const partial = solve(trap)
assert.equal(partial.status,'partial')
assert.deepEqual(ids(partial.plan),['retrieve'])
assert.deepEqual(ids(partial.left),['left','right'])
trap.items.push(trap.items.shift())
const rescued = solve(trap)
assert.equal(rescued.status,'candidate')
assert.equal(rescued.plan[2].z,70)
assert.deepEqual(ids(rescued.plan),['left','right','retrieve'])
assert.deepEqual(solve(trap,{seed:99}),rescued)

const photo = solve(fixture('photo'))
assert.deepEqual(ids(photo.left),['cables'])
assert.deepEqual(photo.nested,[{id:'camera',inside:'camera-case'}])
assert.equal(photo.massG,2650)
assert.equal(photo.plan.at(-1).w,50)
const clothes = solve(fixture('clothing'))
assert.equal(clothes.status,'partial')
assert.deepEqual(ids(clothes.plan),['jeans','hoodie'])

// An overweight middle box must not force a new row.
const parcel = id => ({id,sizeMm:[10,10,10],massG:100})
const load = {innerMm:[24,14,20],openingMm:[21,11],limitG:200,
  items:[parcel('one'),{...parcel('two'),massG:101},parcel('three')]}
const gap = solve(load)
assert.deepEqual(ids(gap.left),['two'])
assert.deepEqual(gap.plan.map(p => [p.x,p.y,p.z]),[[2,2,0],[12,2,0]])
load.innerMm = [10,10,20]
load.openingMm = [10,10]
load.items = [{...parcel('case'),fragile:true,protected:true},parcel('stack')]
assert.deepEqual(ids(solve(load).left),['stack'])
assert.equal(solve(load,{ms:0}).status,'timeout')
console.log('Shelf checks passed')
