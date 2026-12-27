'use strict'
const {performance} = require('node:perf_hooks')
const {run} = require('./core.cjs')

// A legal prefix is already a usable subset. Undo one placement to try a
// different orientation, position or next item. Reserve time for core replay.
function solve(input,{ms=50,seed=7}={}) {
  const start = performance.now()
  return run(input,{ms,seed},ctx => search(ctx,start + ms * 0.85))
}

function search({items,innerMm,openingMm,limitG,expired,orientations,canPlace},stop) {
  const [W,D,H] = innerMm
  const x0 = Math.ceil((W-openingMm[0])/2), y0 = Math.ceil((D-openingMm[1])/2)
  const X = W-x0, Y = D-y0
  const plan = [], boxes = []
  let best = [], probes = 0
  const done = () => probes >= 60000 || expired() || performance.now() >= stop
  for (const item of items) {
    if (done() || boxes.length === 128) break
    const shapes = orientations(item)
    if (!shapes.length || item.massG > limitG) continue
    const [w,d,h] = item.sizeMm
    const keepClear = item.fragile || item.first
    const spans = shapes.some(([u,v]) => u === X-x0 || v === Y-y0)
    boxes.push({item,shapes,spans,keepClear,area:w*d,volume:BigInt(w)*BigInt(d)*BigInt(h),
      key:[w,d,h,item.turn,keepClear,item.massG].join('/'),used:false})
  }
  // Broad surfaces first. Reserve the tops of stacks for unobstructed access.
  boxes.sort((a,b) => a.keepClear-b.keepClear || b.spans-a.spans ||
    b.area-a.area || b.item.massG-a.item.massG)
  const byMass = [...boxes].sort((a,b) => a.item.massG-b.item.massG)
  const byVolume = [...boxes].sort((a,b) => a.volume < b.volume ? -1 : a.volume > b.volume ? 1 : 0)
  // Even the lightest or smallest remaining boxes may exceed the budget.
  // Count those optimistic fits independently and keep the tighter upper bound.
  function bound(load,space) {
    let light = 0, small = 0
    for (const b of byMass) if (!b.used) {
      if ((load -= b.item.massG) < 0) break
      light++
    }
    for (const b of byVolume) if (!b.used) {
      if ((space -= b.volume) < 0n) break
      small++
    }
    return plan.length + Math.min(light,small)
  }

  // Drop at edge intersections. The highest overlapping top is the only
  // possible landing height. canPlace still checks the entire footprint.
  function options(box) {
    const result = []
    for (const [w,d,h] of box.shapes) {
      const xs = new Set([x0,X-w]), ys = new Set([y0,Y-d])
      for (const q of plan) {
        if (q.x <= X-w) xs.add(q.x)
        if (q.y <= Y-d) ys.add(q.y)
        if (q.x+q.w <= X-w) xs.add(q.x+q.w)
        if (q.y+q.d <= Y-d) ys.add(q.y+q.d)
      }
      for (const y of ys) for (const x of xs) {
        if (done()) return result
        probes++
        let z = 0
        for (const q of plan) {
          if (x < q.x+q.w && y < q.y+q.d && q.x < x+w && q.y < y+d)
            z = Math.max(z,q.z+q.h)
        }
        if (z > H-h) continue
        const p = {id:box.item.id,x,y,z,w,d,h}
        if (canPlace(plan,p)) result.push(p)
      }
    }
    // Prefer stacks that leave floor space for later boxes.
    result.sort((a,b) => b.z-a.z || a.y-b.y || a.x-b.x)
    return result
  }

  const capacity = BigInt(X-x0)*BigInt(Y-y0)*BigInt(H)
  const target = bound(limitG,capacity)
  function visit(load,space,changes) {
    if (plan.length > best.length) best = plan.slice()
    if (best.length === target || done() || bound(load,space) <= best.length) return
    const seen = new Set()
    let order = 0
    for (const box of boxes) {
      if (done() || order > changes) break
      if (box.used || seen.has(box.key) || box.item.massG > load) continue
      seen.add(box.key)
      const moves = options(box)
      if (!moves.length) continue
      box.used = true
      for (let i=0; i<moves.length && order+i<=changes; i++) {
        if (done() || best.length === target) break
        const p = moves[i]
        const cost = box.keepClear ? BigInt(p.w)*BigInt(p.d)*BigInt(H-p.z) : box.volume
        plan.push(p)
        visit(load-box.item.massG,space-cost,changes-order-i)
        plan.pop()
      }
      box.used = false
      if (best.length === target) return
      order++
    }
  }
  // Widen deviations from the preferred branch gradually. This lets an
  // early mistake unwind before exploring every suffix of the same mistake.
  for (let changes=0; changes<=8 && best.length<target && !done(); changes++)
    visit(limitG,capacity,changes)
  return best
}

module.exports = {solve}
