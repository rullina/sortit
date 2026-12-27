'use strict'
const assert = require('node:assert/strict')
const {solve} = require('./solver.cjs')
const {run} = require('./core.cjs')
const {tile} = require('./tile.cjs')
const opts = {ms:50,seed:7}
const load = (W,D,sizes) => ({
  innerMm:[W+4,D+6,1],openingMm:[W+1,D+1],limitG:sizes.length,
  items:sizes.map(([w,d,turn=false],i) => ({id:String(i),sizeMm:[w,d,1],massG:1,turn}))
})
const direct = input => run(input,opts,ctx => tile({...ctx,x0:2,y0:3,stop:ctx.expired}) || [])
function check(input,status) {
  const before = structuredClone(input)
  const start = performance.now()
  const out = solve(input,opts)
  const elapsed = performance.now()-start
  assert.equal(out.status,status)
  assert.deepEqual(input,before)
  assert.deepEqual(run(input,opts,() => out.plan),out)
  assert.deepEqual([...out.plan,...out.nested,...out.left].map(i => i.id).sort(),
    input.items.map(i => i.id).sort())
  console.log(status, out.plan.length, 'placed', elapsed.toFixed(3),'ms')
  assert.ok(elapsed < opts.ms)
  return out
}

// A nonslicing windmill needs two turns. Test an odd margin and large coordinates.
const wheel = (n,turn=true) => load(5*n,5*n,[...Array(4).fill([3*n,2*n,turn]),[n,n]])
for (const n of [1,47,100000000]) {
  const out = check(wheel(n),'candidate')
  assert.equal(out.plan.filter(p => p.w===2*n).length,2)
}
check(wheel(1,false),'partial')
check(load(4,4,[[3,3],[2,2],[3,1,true]]),'partial')
const host = wheel(10)
Object.assign(host.items[4],{protected:true})
host.items.push({id:'glass',inside:'4',sizeMm:[8,8,1],fragile:true,first:true,protected:true,massG:2})
host.limitG += 2
assert.deepEqual(check(host,'candidate').nested,[{id:'glass',inside:'4'}])
host.limitG--
check(host,'partial')
host.items[5].sizeMm = null
check(host,'unresolved')
assert.equal(solve(wheel(10),{ms:0}).status,'timeout')

// Independent tiny-grid oracle. Place each box in declared order at every
// integer origin and orientation, with a 20-cell occupancy bit mask.
function possible(sizes) {
  const sets = sizes.map(([a,b,turn]) => {
    const masks = []
    for (const [w,d] of turn ? [[a,b],[b,a]] : [[a,b]]) {
      for (let x=0; x<=5-w; x++) for (let y=0; y<=4-d; y++) {
        let mask = 0
        for (let j=0; j<d; j++) mask |= ((1<<w)-1) << (5*(y+j)+x)
        masks.push(mask)
      }
    }
    return masks
  }).sort((a,b) => a.length-b.length)
  const test = (i,taken) => i===sets.length ||
    sets[i].some(m => !(taken&m) && test(i+1,taken|m))
  return test(0,0)
}
const catalog = [[1,1],[1,2],[2,1,true],[2,2],[3,1,true],[3,2],[3,2,true],[4,1],[2,4,true],[3,3]]
let yes = 0, no = 0
function visit(sizes,area,from) {
  if (area === 20) {
    const ok = possible(sizes)
    if (ok) yes++
    else no++
    assert.equal(direct(load(5,4,sizes)).status,ok ? 'candidate' : 'partial',JSON.stringify(sizes))
    return
  }
  if (area>20 || sizes.length===5) return
  for (let i=from; i<catalog.length; i++) {
    const [w,d] = catalog[i]
    visit([...sizes,catalog[i]],area+w*d,i)
  }
}
visit([],0,0)
assert.ok(yes && no)
console.log('Oracle comparisons passed:',yes,'tileable,',no,'untileable')
