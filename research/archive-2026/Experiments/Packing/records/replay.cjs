'use strict'
// Independent trial audit. Only the caller can time the process or detect input mutation.
const integer = Number.isSafeInteger
const valid = n => integer(n) && n > 0
const label = id => typeof id === 'string' && id.trim() !== ''
const size = (a,n) => Array.isArray(a) && a.length === n && [...a].every(valid)
const fits = ([x,y,z],[w,d,h],turn) => z<=h && (x<=w && y<=d || turn && x<=d && y<=w)
const areaMatch = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.d && b.y < a.y+a.d

// Each interval between X edges needs a gap-free union of Y spans at the target height.
function supported(p,base) {
  if (p.z === 0) return true
  const tops = base.filter(q => q.z+q.h === p.z).sort((a,b)=>a.y-b.y)
  const edges = new Set([p.x])
  for (const q of tops) {
    if (q.x > p.x) edges.add(q.x)
    if (q.x+q.w < p.x+p.w) edges.add(q.x+q.w)
  }
  for (const x of edges) {
    let end = p.y
    for (const q of tops) {
      if (q.y > end) break
      if (q.x <= x && x < q.x+q.w) end = Math.max(end,q.y+q.d)
    }
    if (end < p.y+p.d) return false
  }
  return true
}

// A single child may turn with its whole subtree. Multiple children need a straight
// row in their declared orientations. Missing this sufficient witness means unknown.
function consistent(host,children,locked) {
  if (children.length===1) {
    const child = children[0]
    return fits(child.sizeMm,host.sizeMm,!locked.has(child.id))
  }
  if (!children.every(it=>fits(it.sizeMm,host.sizeMm,false))) return false
  // Bounds on the other two axes plus a shared row imply the volume bound.
  return host.sizeMm.some((length,axis)=>{
    let space = BigInt(length)
    for (const child of children) {
      space -= BigInt(child.sizeMm[axis])
      if (space < 0n) return false
    }
    return true
  })
}

// Trace each declared item upwards. A failure taints the whole connected group.
// The exterior was measured with contents. No internal positions are implied.
function groups(rows,byId) {
  const result = new Map(),contents = new Map(),locked = new Set()
  for (const it of rows) {
    const seen = new Set()
    let root = it, bad = !size(it.sizeMm,3) || !valid(it.massG) ||
      ['soft','fragile','first','turn','protected'].some(k=>k in it && typeof it[k] !== 'boolean')
    if ('inside' in it && byId.has(it.inside)) {
      if (!contents.has(it.inside)) contents.set(it.inside,[])
      contents.get(it.inside).push(it)
    }
    while (root) {
      if (it.turn !== true) locked.add(root.id)
      if (it.fragile && root.protected !== true) bad = true
      if (!('inside' in root)) break
      if (seen.has(root.id)) { root = undefined; break }
      seen.add(root.id)
      root = byId.get(root.inside)
    }
    const id = root?.id
    if (!result.has(id)) result.set(id,{rows:[],bad:!root,mass:0n,first:false,fragile:false})
    const g = result.get(id)
    g.rows.push(it)
    if (valid(it.massG)) g.mass += BigInt(it.massG)
    g.bad ||= bad || g.mass > BigInt(Number.MAX_SAFE_INTEGER)
    g.first ||= it.first === true
    g.fragile ||= it.fragile === true
  }
  for (const [id,g] of result) {
    g.turn = !locked.has(id)
    if (!g.bad) g.bad = g.rows.some(host=>contents.has(host.id) &&
      !consistent(host,contents.get(host.id),locked))
  }
  return result
}

function verify(input,out) {
  if (!out || !['plan','nested','left'].every(k=>Array.isArray(out[k]))) return ['missing result arrays']
  const {plan,nested,left,status,massG} = out, errors = []
  const fail = msg => errors.push(msg)
  const rows = Array.isArray(input?.items) ? [...input.items] : []
  const balance = new Map(),where = new Map()
  for (const it of rows) {
    const id = it?.id ?? null
    balance.set(id,(balance.get(id) ?? 0)+1)
  }
  for (const key of ['plan','nested','left']) for (const row of out[key]) {
    if (!row || typeof row !== 'object' || !('id' in row)) { fail('bad '+key+' row'); continue }
    const {id} = row
    if (!balance.get(id)) fail('duplicate or foreign id '+String(id))
    else balance.set(id,balance.get(id)-1)
    where.set(id,key)
    if (key==='left' && !label(row.reason)) fail('missing leftover reason '+String(id))
    if (row.packed || row.ready || row.safe || row.placed) fail('physical claim '+String(id))
  }
  for (const [id,n] of balance) if (n) fail('missing id '+String(id))
  if (out.packed || out.ready || out.safe || out.placed) fail('physical claim')
  if (status==='candidate' && (out.expired || out.timedOut || out.timeout)) fail('late candidate')
  if (!Array.isArray(input?.items) || rows.length!==balance.size || rows.some(i=>!label(i?.id))) {
    if (status!=='invalid' || plan.length || nested.length || massG!==0) fail('invalid manifest accepted')
    return errors
  }
  if (errors.length) return errors
  const {innerMm,openingMm,limitG} = input
  const compartment = rows.length>0 && size(innerMm,3) && size(openingMm,2) && valid(limitG) &&
    openingMm.every((v,i)=>v<=innerMm[i])
  const byId = new Map(rows.map(t=>[t.id,t]))
  const roots = groups(rows,byId)
  let total = 0n, unknown = !compartment
  for (const [id,g] of roots) {
    unknown ||= g.bad
    const loaded = where.get(id)==='plan'
    if (loaded) total += g.mass
    for (const t of g.rows) {
      const expected = !loaded || g.bad || !compartment ? 'left' : id===t.id ? 'plan' : 'nested'
      if (where.get(t.id)!==expected) fail(t.id+' must be '+expected)
    }
  }
  for (const n of nested) if (byId.get(n.id).inside!==n.inside) fail('wrong host '+n.id)
  if (!integer(massG) || BigInt(massG)!==total) fail('wrong mass')
  if (valid(limitG) && total > BigInt(limitG)) fail('load limit')
  const expected = unknown ? 'unresolved' : left.length ? 'partial' : 'candidate'
  if (status!=='timeout' && status!==expected) fail('expected '+expected+' or timeout')
  if (!compartment || errors.length) return errors
  const placed = []
  for (const p of plan) {
    const {id,x,y,z,w,d,h} = p
    const item = byId.get(id)
    if (![x,y,z].every(n=>integer(n) && n>=0) || !size([w,d,h],3)) return ['invalid coordinates '+id]
    const [a,b,c] = item.sizeMm
    if (h!==c || !(w===a && d===b || roots.get(id).turn && w===b && d===a)) fail('orientation or dimensions '+id)
    if (z>innerMm[2]-h) fail('height '+id)
    for (const [i,pos,length] of [[0,x,w],[1,y,d]]) {
      const margin = (innerMm[i]-openingMm[i])/2
      if (pos<margin || innerMm[i]-length-pos<margin) fail('aperture '+id)
    }
    if (errors.length) return errors
    const below = placed.filter(q=>areaMatch(p,q))
    for (const q of below) {
      const g = roots.get(q.id)
      if (q.z+q.h>z) fail('descent blocked by '+q.id)
      if (g.first) fail('first use blocked '+q.id)
      if (g.fragile) fail('fragile covered '+q.id)
    }
    if (!supported(p,below)) fail('unsupported '+id)
    placed.push(p)
  }
  return errors
}
module.exports = {verify}
