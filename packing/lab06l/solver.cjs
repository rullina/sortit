'use strict'
const {performance} = require('node:perf_hooks')
const {run} = require('./core.cjs')

function solve(input,{ms=50,seed=7}={}) {
  // Reserve half the budget for the core's independent replay of the legal prefix.
  const stop = performance.now() + (Number.isFinite(ms) ? ms/2 : 0)
  return run(input,{ms,seed},({items,innerMm,openingMm,expired,orientations,canPlace}) => {
    const x0 = Math.ceil((innerMm[0]-openingMm[0])/2)
    const y0 = Math.ceil((innerMm[1]-openingMm[1])/2)
    const plan = []
    let x = x0, y = y0, z = 0, rowEnd = y0, top = 0
    const done = () => expired() || performance.now() >= stop
    nextItem: for (const item of items) {
      if (done()) break
      const shapes = orientations(item)
      // Advance only on acceptance. A skipped box must not consume a row or layer.
      const starts = [[x,y,z]]
      if (x > x0) starts.push([x0,rowEnd,z])
      if (top > z) starts.push([x0,y0,top])
      for (const [u,v,t] of starts) {
        for (const [w,d,h] of shapes) {
          if (done()) return plan
          const p = {id:item.id,x:u,y:v,z:t,w,d,h}
          if (!canPlace(plan,p)) continue
          plan.push(p)
          rowEnd = t > z ? v+d : Math.max(rowEnd,v+d)
          top = Math.max(top,t+h)
          x = u+w
          y = v
          z = t
          continue nextItem
        }
      }
    }
    return plan
  })
}
module.exports = {solve}
