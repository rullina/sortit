'use strict'
// Isolated production comparison. The solver and web path are unchanged.
const {performance} = require('node:perf_hooks')
const {resolve} = require('node:path')
const {run} = require('./core.cjs')
const production = require('../solver.js')

function trial(ctx, solver, deadline, reserve, raw) {
  const {items, innerMm:[W,D,H], openingMm:[a,b], limitG, seed, expired, canPlace} = ctx
  const x0 = Math.ceil((W-a)/2), y0 = Math.ceil((D-b)/2)
  const w = Math.floor((W-2*x0)/10), d = Math.floor((D-2*y0)/10)
  raw.input = items.map(i => i.id)
  raw.precision = {originMm:[x0,y0],gridMm:[10*w,10*d],trimMm:[a-10*w,b-10*d],rasterDeltaMm:[]}
  // The product creates several typed arrays and performs a non-preemptible decode per yield.
  if (!w || !d || w*d > 4096 || items.length > 64 || H > 10000 ||
      items.some(i => i.sizeMm.some(n => n > 10000) ||
        Math.ceil(i.sizeMm[0]/10)*Math.ceil(i.sizeMm[1]/10) > 4096)) {
    raw.state = 'grid-limit'
    return []
  }
  const bag = {w,d,h:H/10,corner:0,rbx:0,rby:0,rtx:0,rty:0}
  const things = items.map(i => ({
    id:i.id,kg:i.massG/1000,fragile:i.fragile,soon:i.first,lay:['up'],
    prims:[{c:[0,0,0],h:i.sizeMm.map(n => n/20)}]
  }))
  raw.ms = deadline-performance.now()-reserve
  if (expired() || raw.ms <= 0) { raw.state = 'cutoff'; return [] }
  const iterator = solver.search(bag,things,{ms:raw.ms,seed})
  let best
  for (let count=0; ; count++) {
    if (expired() || performance.now() >= deadline-reserve/3 || count >= 50000) {
      raw.state = 'cutoff'
      iterator.return()
      break
    }
    const {done,value} = iterator.next()
    raw.tried = value.stats.tried
    best = value.best
    if (done) {
      const finished = solver.finish(value)
      raw.state = finished.timedOut ? 'timeout' : 'finished'
      raw.left = finished.left
      break
    }
  }
  // All inputs are rigid single boxes. Pressure cannot change best.res geometry.
  // No pocket or host assignment is requested. Indices remain in input order.
  if (raw.state === 'cutoff') raw.left = best?.res.left.map(i => items[i].id) ?? []
  if (!best && raw.state === 'cutoff') return []
  for (const r of best?.res.placed ?? []) {
    const {id,sizeMm:[u,v,h]} = items[r.i]
    // Rigid prepare() deduplicates UP turns in order. Shape 1 is the XY swap.
    const [w,d] = r.si === 1 ? [v,u] : [u,v]
    const z = Math.round(10*r.z)
    raw.placed.push({id,x:x0+10*r.x,y:y0+10*r.y,z,w,d,h})
    if (10*r.w !== w || 10*r.d !== d || 10*r.z !== z)
      raw.precision.rasterDeltaMm.push({id,delta:[10*r.w-w,10*r.d-d,10*r.z-z]})
  }
  const seen = new Set()
  for (const id of [...raw.placed.map(p => p.id),...raw.left]) {
    if (seen.has(id)) raw.duplicate.push(id)
    seen.add(id)
  }
  raw.missing = raw.input.filter(id => !seen.has(id))
  if (raw.duplicate.length) return []

  const plan = [], byId = new Map(items.map(i => [i.id,i]))
  let mass = 0
  for (const p of raw.placed) {
    if (expired()) { raw.replayInterrupted = true; break }
    const it = byId.get(p.id)
    if (canPlace(plan,p)) {
      plan.push(p)
      mass += it.massG
      continue
    }
    const below = plan.filter(q => q.x < p.x+p.w && p.x < q.x+q.w && q.y < p.y+p.d && p.y < q.y+q.d)
    const reason = !it.turn && it.sizeMm[0] !== p.w ? 'fixed turn' :
      p.x+p.w > W-x0 || p.y+p.d > D-y0 || p.z+p.h > H ? 'bounds' :
      mass+it.massG > limitG ? 'load' :
      below.some(q => byId.get(q.id).fragile) ? 'fragile' :
      below.some(q => byId.get(q.id).first) ? 'first use' : 'support, overlap or identity'
    raw.rejected.push({id:p.id,reason})
  }
  return plan
}

function solve(input,{ms=50,seed=7,modulePath,onRaw}={}) {
  const solver = modulePath ? require(resolve(modulePath)) : production
  const raw = {state:'skipped',error:null,tried:0,missing:[],duplicate:[],placed:[],left:[],rejected:[],precision:null}
  const deadline = performance.now()+ms
  const out = run(input,{ms,seed},ctx => {
    try {
      return trial(ctx,solver,deadline,Math.min(ms*0.1,5),raw)
    } catch (error) {
      raw.state = 'crash'
      raw.error = error.stack.split('\n').slice(0,3).join('\n')
      return []
    }
  })
  if (raw.state === 'cutoff' || raw.state === 'timeout') out.status = 'timeout'
  if (raw.state === 'crash' || raw.state === 'grid-limit' || raw.missing.length || raw.duplicate.length)
    out.diagnostic = raw.error || (raw.missing.length || raw.duplicate.length ? 'raw accounting failure' : raw.state)
  if (onRaw) onRaw(raw)
  return out
}
module.exports = {solve}

if (require.main === module) {
  for (const input of require('./cases.cjs').cases) {
    let raw
    const out = solve(input,{modulePath:process.argv[2],onRaw:r => raw=r})
    console.log(JSON.stringify({id:input.id,raw,out}))
  }
}
