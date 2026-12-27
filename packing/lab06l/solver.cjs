'use strict'
const {performance} = require('node:perf_hooks')
const {run} = require('./core.cjs')
const {tile} = require('./tile.cjs')

const area = ({sizeMm:[w,d]}) => w*d
const volume = item => area(item)*item.sizeMm[2]
const exposed = item => Number(item.fragile || item.first)
const floor = (a,b) => a.z-b.z || a.y-b.y || a.x-b.x
const stack = (a,b) => a.y-b.y || a.x-b.x || a.z-b.z
const passes = [
  [(a,b) => exposed(a)-exposed(b) || area(b)-area(a), floor],
  [(a,b) => volume(b)-volume(a), floor],
  [(a,b) => volume(b)-volume(a), stack],
  [(a,b) => a.massG-b.massG, floor]
]

function solve(input,{ms=50,seed=7}={}) {
  const start = performance.now()
  return run(input,{ms,seed},({items,innerMm,openingMm,limitG,expired,orientations,canPlace}) => {
    const [x0,y0] = openingMm.map((n,i) => Math.ceil((innerMm[i]-n)/2))
    let best = [], probes = 0
    const stop = () => expired() || probes >= 6000 || performance.now()-start >= ms*0.8
    for (const [order,priority] of passes) {
      if (stop() || best.length === items.length) break
      const plan = []
      let points = [{x:x0,y:y0,z:0}]
      let free = limitG
      next: for (const item of items.slice().sort(order)) {
        if (stop()) return best
        if (item.massG > free) continue
        const shapes = orientations(item)
        if (!shapes.length) continue
        for (let i=0; i<points.length; i++) {
          const {x,y,z} = points[i]
          for (const [w,d,h] of shapes) {
            if (stop()) return best
            probes++
            const p = {id:item.id,x,y,z,w,d,h}
            if (!canPlace(plan,p)) continue
            plan.push(p)
            if (plan.length > best.length) best = plan
            free -= item.massG
            // A covered corner cannot receive a later straight descent.
            points = points.filter(q => q.z >= z+h || q.x < x || q.y < y || q.x >= x+w || q.y >= y+d)
            if (x+w < innerMm[0]-x0) points.push({x:x+w,y,z})
            if (y+d < innerMm[1]-y0) points.push({x,y:y+d,z})
            if (!exposed(item) && z+h < innerMm[2]) points.push({x,y,z:z+h})
            points.sort(priority)
            continue next
          }
        }
      }
    }
    if (best.length === items.length || stop()) return best
    return tile({items,innerMm,x0,y0,limitG,orientations,canPlace,stop}) || best
  })
}
module.exports = {solve}
