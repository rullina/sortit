'use strict'
const {performance} = require('node:perf_hooks')
const {run} = require('./core.cjs')

// At each depth compare legal extensions of every surviving prefix together.
function keep(beam, node, width) {
  let i = beam.length
  while (i && better(node, beam[i-1])) i--
  if (i < width) {
    beam.splice(i,0,node)
    if (beam.length > width) beam.pop()
  }
}
function better(a,b) {
  return a.plan.length !== b.plan.length ? a.plan.length > b.plan.length :
    a.first !== b.first ? a.first > b.first : a.rank < b.rank
}

// Candidate origins align with an aperture edge, a support edge or a neighbour.
// Use a single mirrored starting corner plus a central alternative.
function origins(plan, axis, span, lo, hi, size, last) {
  const max = hi-size
  const values = new Set([lo])
  if (plan.length) values.add(max)
  if (last || !plan.length) values.add(lo+Math.floor((max-lo)/2))
  for (const q of plan) {
    const start = q[axis], end = start+q[span]
    if (end <= max) values.add(end)
    if (start-size >= lo) values.add(start-size)
    if (start <= max) values.add(start)
    if (end-size >= lo) values.add(end-size)
  }
  return values
}

function search(ctx, stopAt) {
  const {items,innerMm:[W,D,H],openingMm:[A,B],limitG,orientations,canPlace} = ctx
  const stop = () => ctx.expired() || performance.now() >= stopAt
  const X = Math.ceil((W-A)/2), Y = Math.ceil((D-B)/2)
  const order = []
  for (const item of items) {
    if (stop()) return []
    if (order.length === 128) break
    const shapes = orientations(item)
    if (!shapes.length || item.massG > limitG) continue
    const [w,d,h] = item.sizeMm
    order.push({item, shapes, area:w*d, volume:w*d*h, top:item.first || item.fragile})
  }
  const empty = {plan:[],mass:0,mx:0,my:0,mz:0,first:0,rank:0,peak:0,gaps:0}
  let best = empty, tries = 0
  const width = order.length > 16 ? 2 : 4
  for (const compare of [
    (a,b) => a.top-b.top || b.area-a.area || b.volume-a.volume,
    (a,b) => b.volume-a.volume || b.area-a.area,
    (a,b) => a.item.massG-b.item.massG || b.item.first-a.item.first || b.area-a.area
  ]) {
    if (stop()) break
    order.sort(compare)
    let beam = [empty]
    for (let i=0; i<order.length; i++) {
      const {item,shapes} = order[i], last = i === order.length-1
      const next = []
      for (const state of beam) {
        if (stop()) return best.plan
        keep(next,state,width)
        const mass = state.mass + item.massG
        if (mass > limitG) continue
        for (const [w,d,h] of shapes) {
          const xs = origins(state.plan,'x','w',X,W-X,w,last)
          const ys = origins(state.plan,'y','d',Y,D-Y,d,last)
          for (const x of xs) for (const y of ys) {
            if (++tries > 24000 || stop()) return best.plan
            // Straight descent leaves only one possible height. Reward contiguous
            // footprints to preserve free space while there are items still to load.
            let z = 0
            let exposed = (x>X)*d+(x+w<W-X)*d+(y>Y)*w+(y+d<D-Y)*w
            for (const q of state.plan) {
              const dx = Math.min(x+w,q.x+q.w)-Math.max(x,q.x)
              const dy = Math.min(y+d,q.y+q.d)-Math.max(y,q.y)
              if (dx>0 && dy>0) z = Math.max(z,q.z+q.h)
            }
            if (z>H-h) continue
            const p = {id:item.id,x,y,z,w,d,h}
            if (!canPlace(state.plan,p)) continue
            for (const q of state.plan) {
              if (q.z > z || q.z+q.h <= z) continue
              if (x+w===q.x || x===q.x+q.w)
                exposed -= Math.max(0,Math.min(y+d,q.y+q.d)-Math.max(y,q.y))
              if (y+d===q.y || y===q.y+q.d)
                exposed -= Math.max(0,Math.min(x+w,q.x+q.w)-Math.max(x,q.x))
            }
            const mx = state.mx + (x+w/2-W/2)*item.massG
            const my = state.my + (y+d/2-D/2)*item.massG
            const mz = state.mz + (z+h/2)*item.massG
            const gaps = state.gaps + exposed/(w+d)
            const peak = Math.max(state.peak,z+h)
            const offset = Math.hypot(mx,my)/mass / Math.hypot(W,D)
            const finalRank = offset*4 + mz/mass/H
            const rank = last ? finalRank : gaps + peak/H + offset + mz/mass/H
            const node = {plan:state.plan.concat(p),mass,mx,my,mz,peak,gaps,
              first:state.first+Number(item.first),rank}
            keep(next,node,width)
            const finished = {...node,rank:finalRank}
            if (better(finished,best)) best = finished
          }
        }
      }
      beam = next
    }
    if (best.plan.length === order.length) break
  }
  return best.plan
}

function solve(input,{ms=50,seed=7}={}) {
  const stopAt = performance.now() + (Number.isFinite(ms) ? ms*0.85 : 0)
  return run(input,{ms,seed},ctx => search(ctx,stopAt))
}
module.exports = {solve}
