'use strict'
// Synthetic, single-compartment trial. A candidate never records a physical move.
const { performance } = require('node:perf_hooks')
const int = Number.isSafeInteger
const positive = n => int(n) && n > 0
const dimensions = (v,n) => Array.isArray(v) && v.length === n && Array.from(v).every(positive)
const identity = id => typeof id === 'string' && id.trim().length > 0
const flags = ['turn','fragile','first','soft','protected']
const volume = ([w,d,h]) => BigInt(w)*BigInt(d)*BigInt(h)

function issue(item) {
  if (!dimensions(item.sizeMm,3)) return 'size'
  if (!positive(item.massG)) return 'mass'
  if (flags.some(k => k in item && typeof item[k] !== 'boolean')) return 'flag'
  if (item.fragile && !item.protected) return 'protection'
  if ('inside' in item && !identity(item.inside)) return 'host'
}

// Hosts were measured with contents already inside. No new nesting or guessed capacity.
// Visit children before parents. A bad child blocks the entire group. Cycles have no root.
function normalize(items) {
  const nodes = items.map(item => ({
    id:item.id, inside:item.inside, reason:issue(item), count:0, occupied:0n,
    box:{id:item.id, sizeMm:dimensions(item.sizeMm,3) ? [...item.sizeMm] : null,
      massG:item.massG, ...Object.fromEntries(flags.map(k => [k,item[k] === true]))}
  }))
  const byId = new Map(nodes.map(n => [n.id,n]))
  for (const n of nodes) {
    if (n.inside === undefined) continue
    n.parent = byId.get(n.inside)
    if (!n.parent) n.reason ||= 'host'
    else if (++n.parent.count === 2) n.parent.row = [0n,0n,0n]
  }
  const queue = nodes.filter(n => !n.count)
  for (const n of queue) {
    const p = n.parent
    if (n.box.fragile && !n.box.protected) n.reason ||= 'protection'
    // A shared axis gives a constructive aligned row. Other arrangements remain unknown.
    if (!n.reason && n.row && !n.row.some((sum,i) => sum <= BigInt(n.box.sizeMm[i])))
      n.reason = 'no aligned row witness'
    if (!p) continue
    if (!n.reason && !p.reason) {
      const [w,d,h] = n.box.sizeMm, [W,D,H] = p.box.sizeMm
      p.occupied += volume(n.box.sizeMm)
      // Only a sole child may need a local swap. Siblings must fit as declared.
      const canSwap = !p.row && n.box.turn && w <= D && d <= W
      if (h > H || !((w <= W && d <= D) || canSwap))
        n.reason = 'child bounds'
      else if (p.occupied > volume(p.box.sizeMm)) p.reason = 'contents volume'
      else if (p.row) for (let i = 0; i < 3; i++) p.row[i] += BigInt(n.box.sizeMm[i])
    }
    if (n.reason) p.reason ||= 'unresolved contents'
    else if (!p.reason) {
      p.box.massG += n.box.massG
      if (!positive(p.box.massG)) p.reason = 'mass'
      p.box.fragile ||= n.box.fragile
      p.box.first ||= n.box.first
      // A fixed descendant locks every ancestor, including containment bounds above it.
      p.box.turn &&= n.box.turn
    }
    if (!--p.count) queue.push(p)
  }
  for (let i = queue.length - 1; i >= 0; i--) {
    const n = queue[i]
    n.root = n.parent ? n.parent.root : n
  }
  for (const n of nodes) {
    if (!n.root) n.reason ||= 'cycle'
    else n.reason ||= n.root.reason
  }
  return nodes
}

function constraints(inner,opening,limitG,items) {
  const [W,D,H] = inner, [a,b] = opening
  const x0 = Math.ceil((W-a)/2), y0 = Math.ceil((D-b)/2)
  const x1 = W-x0, y1 = D-y0
  const byId = new Map(items.map(i => [i.id,i]))
  function orientations(item) {
    const [w,d,h] = item.sizeMm
    const shapes = [[w,d,h]]
    if (item.turn && w !== d) shapes.push([d,w,h])
    return shapes.filter(([u,v]) => u <= x1-x0 && v <= y1-y0 && h <= H)
  }
  const shapes = new Map(items.map(i => [i.id,orientations(i)]))

  // Fast extension of a legal prefix. Final replay starts over with an empty prefix.
  function canPlace(plan,p) {
    if (!p || !byId.has(p.id) || !Array.isArray(plan)) return false
    const {id,x,y,z,w,d,h} = p
    if (!int(x) || !int(y) || !int(z) || x < x0 || y < y0 || z < 0 ||
        !shapes.get(id).some(([u,v,t]) => w === u && d === v && h === t) ||
        x > x1-w || y > y1-d || z > H-h) return false
    let free = limitG - byId.get(id).massG
    if (free < 0) return false
    const wide = !int(w*d)
    let needed = wide ? BigInt(w)*BigInt(d) : w*d
    for (const q of plan) {
      const base = byId.get(q.id)
      if (!base || q.id === id || (free -= base.massG) < 0) return false
      const dx = Math.min(x+w,q.x+q.w)-Math.max(x,q.x)
      if (dx <= 0) continue
      const dy = Math.min(y+d,q.y+q.d)-Math.max(y,q.y)
      if (dy <= 0) continue
      // A straight descent cannot pass a prior box, even to reach an empty gap.
      if (base.first || base.fragile || q.z+q.h > z) return false
      // Tops at this height are disjoint by induction on the validated prefix.
      if (q.z+q.h === z) needed -= wide ? BigInt(dx)*BigInt(dy) : dx*dy
    }
    return !z || !needed
  }
  return {canPlace,orientations}
}

function run(input,{ms=50,seed=7}={},search) {
  const start = performance.now()
  const expired = () => performance.now()-start >= ms
  const rows = Array.isArray(input?.items) ? Array.from(input.items) : []
  const ids = rows.map(i => i?.id ?? null)
  const reject = (status,reason) => ({status,plan:[],nested:[],massG:0,left:ids.map(id => ({id,reason}))})
  if (!Array.isArray(input?.items) || !ids.every(identity) || new Set(ids).size !== ids.length)
    return reject('invalid','identity or manifest')
  if (!Number.isFinite(ms) || ms < 0 || !int(seed)) return reject('invalid','options')
  if (expired()) return reject('timeout','timeout')
  if (!rows.length || !dimensions(input.innerMm,3) || !dimensions(input.openingMm,2) ||
      input.openingMm.some((a,i) => a > input.innerMm[i]) || !positive(input.limitG))
    return reject('unresolved','manifest or compartment')
  const innerMm = Object.freeze([...input.innerMm]), openingMm = Object.freeze([...input.openingMm])
  const limitG = input.limitG
  const nodes = normalize(rows)
  const items = nodes.filter(n => !n.reason && !n.parent).map(n => {
    Object.freeze(n.box.sizeMm)
    return Object.freeze(n.box)
  })
  const {canPlace,orientations} = constraints(innerMm,openingMm,limitG,items)
  const plan = [], placed = new Set()
  try {
    const result = items.length && !expired()
      ? search({items:items.slice(),innerMm,openingMm,limitG,expired,orientations,canPlace,seed}) : []
    if (!Array.isArray(result) || result.length > items.length) return reject('invalid','plan')
    for (let i = 0; i < result.length; i++) {
      const {id,x,y,z,w,d,h} = result[i]
      const p = {id,x,y,z,w,d,h}
      if (!canPlace(plan,p)) return reject('invalid','placement')
      plan.push(p)
      placed.add(id)
    }
  } catch {
    return reject('invalid','search or placement error')
  }
  const nested = [], left = []
  let massG = 0
  for (const n of nodes) {
    if (n.reason) left.push({id:n.id,reason:n.reason})
    else if (placed.has(n.id)) massG += n.box.massG
    else if (placed.has(n.root.id)) nested.push({id:n.id,inside:n.inside})
    else {
      const root = n.root.box
      const reason = !orientations(root).length ? 'aperture or height' :
        root.massG > limitG ? 'load limit' : 'unplaced'
      left.push({id:n.id,reason})
    }
  }
  const status = expired() ? 'timeout' : nodes.some(n => n.reason) ? 'unresolved' :
    left.length ? 'partial' : 'candidate'
  return {status,plan,left,nested,massG}
}
module.exports = {run}
