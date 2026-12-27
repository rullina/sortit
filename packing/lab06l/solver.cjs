'use strict'
const {run} = require('./core.cjs')
const {performance} = require('node:perf_hooks')

// Each space extends from a fully supported base to the ceiling.
// Join only whole faces at the same height. This permits bridges across level tops.
function insert(spaces, s, stop) {
  if (!s.w || !s.d || !s.h) return
  for (let i = 0; i < spaces.length; i++) {
    if (stop()) return
    const t = spaces[i]
    if (s.z !== t.z) continue
    if (s.y === t.y && s.d === t.d && (s.x+s.w === t.x || t.x+t.w === s.x)) {
      s.x = Math.min(s.x,t.x)
      s.w += t.w
    } else if (s.x === t.x && s.w === t.w && (s.y+s.d === t.y || t.y+t.d === s.y)) {
      s.y = Math.min(s.y,t.y)
      s.d += t.d
    } else continue
    spaces.splice(i,1)
    i = -1
  }
  spaces.push(s)
}

function cut(ctx, order, alongX, stop) {
  const [W,D,H] = ctx.innerMm, [a,b] = ctx.openingMm
  const x = Math.ceil((W-a)/2), y = Math.ceil((D-b)/2)
  const spaces = [{x,y,z:0,w:W-2*x,d:D-2*y,h:H}]
  const plan = [], soft = []
  for (const {item,shapes} of order) {
    if (stop()) break
    let best
    for (const [w,d,h] of shapes) {
      for (const s of spaces) {
        if (stop()) return plan
        if (w > s.w || d > s.d || h > s.h) continue
        // A merged top can bridge several materials. Reject any soft column below fragile gear.
        if (item.fragile && s.z && soft.some(q => q.x < s.x+w && s.x < q.x+q.w &&
            q.y < s.y+d && s.y < q.y+q.d)) continue
        const raised = (item.fragile || item.first) && s.z > 0
        const area = s.w*s.d, gap = Math.min(s.w-w,s.d-d)
        if (best && raised && !best.raised) continue
        if (!best || raised < best.raised || area < best.area || (area === best.area &&
            (gap < best.gap || (gap === best.gap && s.z < best.s.z)))) {
          best = {raised,area,gap,s,p:{id:item.id,x:s.x,y:s.y,z:s.z,w,d,h}}
        }
      }
    }
    if (!best || !ctx.canPlace(plan,best.p)) continue
    const {s,p} = best, {w,d,h} = p
    plan.push(p)
    if (item.soft) soft.push(p)
    spaces.splice(spaces.indexOf(s),1)
    // Two vertical cuts leave disjoint side strips. The final cut exposes a top.
    insert(spaces,{...s,x:s.x+w,w:s.w-w,d:alongX ? s.d : d},stop)
    insert(spaces,{...s,y:s.y+d,d:s.d-d,w:alongX ? w : s.w},stop)
    if (!item.first && !item.fragile)
      insert(spaces,{...s,z:s.z+h,w,d,h:s.h-h},stop)
  }
  return plan
}

function solve(input,{ms=50,seed=7}={}) {
  const start = performance.now()
  return run(input,{ms,seed},ctx => {
    const stop = () => ctx.expired() || performance.now()-start >= ms*0.85
    const [a,b] = ctx.openingMm
    const rows = []
    for (const item of ctx.items) {
      if (stop()) return []
      const shapes = ctx.orientations(item)
      if (!shapes.length || item.massG > ctx.limitG) continue
      const [w,d] = item.sizeMm
      rows.push({item,shapes,area:w*d,top:Number(item.first || item.fragile),
        span:Math.min(...shapes.map(([u,v]) => Math.max(u/a,v/b)))})
    }
    let best = []
    for (const compare of [
      (u,v) => v.area-u.area,
      (u,v) => u.top-v.top || v.area-u.area,
      (u,v) => u.top-v.top || v.span-u.span || v.area-u.area
    ]) {
      if (stop()) break
      const order = rows.slice().sort(compare)
      for (const alongX of [true,false]) {
        if (stop()) return best
        const plan = cut(ctx,order,alongX,stop)
        if (plan.length > best.length) best = plan
        if (best.length === rows.length) return best
      }
    }
    return best
  })
}
module.exports = {solve}
