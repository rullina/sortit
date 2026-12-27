'use strict'

// A straight line crossing a tiled gap meets each remaining box at most once.
// Keep all possible sums of lengths, including skipping a box. Separate sums
// for X and Y are necessary only. Omit the filter for unusually large spans.
function spans(pieces, used, axis, length) {
  if (length > 8192) return () => true
  const mask = (1n << BigInt(length + 1)) - 1n
  let bits = 1n
  for (let i=0; i<pieces.length; i++) {
    if (used & (1 << i)) continue
    const prev = bits
    for (const shape of pieces[i].shapes) bits |= (prev << BigInt(shape[axis])) & mask
  }
  return n => !!(bits & (1n << BigInt(n)))
}

// Each segment records the first uncovered Y across [x,x+w). Raise part
// of the lowest segment and coalesce adjacent segments at the same level.
function raise(line, at, w, d) {
  const {x,y,w:width} = line[at]
  const next = line.slice()
  let top = {x,y:y+d,w}
  if (w < width) next.splice(at+1,0,{x:x+w,y,w:width-w})
  const right = next[at+1], left = next[at-1]
  if (right?.y === top.y) {
    top.w += right.w
    next.splice(at+1,1)
  }
  next[at] = top
  if (left?.y === top.y) next.splice(at-1,2,{x:left.x,y:top.y,w:left.w+top.w})
  return next
}

function tile({items,innerMm,x0,y0,limitG,orientations,canPlace,stop}) {
  // Bound recursion and use one bit per root. Coordinates are integer mm.
  if (items.length > 24) return
  const W = innerMm[0]-2*x0, D = innerMm[1]-2*y0
  const pieces = []
  let area = BigInt(W)*BigInt(D), free = limitG
  for (const item of items) {
    if (stop() || (free -= item.massG) < 0) return
    const shapes = orientations(item)
    if (!shapes.length) return
    const [w,d] = item.sizeMm
    area -= BigInt(w)*BigInt(d)
    pieces.push({id:item.id,shapes,area:w*d,key:JSON.stringify(shapes)})
  }
  if (area !== 0n) return
  pieces.sort((a,b) => b.area-a.area)

  const plan = []
  let probes = 0
  function visit(line,used) {
    if (stop()) return false
    if (plan.length === pieces.length) return true
    const depth = spans(pieces,used,1,D)
    let at = 0
    for (let i=0; i<line.length; i++) {
      if (!depth(D-line[i].y)) return false
      if (line[i].y < line[at].y) at = i
    }
    const width = spans(pieces,used,0,W)
    const {x,y,w:gap} = line[at]
    for (const segment of line) {
      if (segment.y === y && !width(segment.w)) return false
    }
    // Every full tiling covers this first uncovered cell. The covering
    // rectangle cannot extend left or down without crossing an earlier one.
    const tried = new Set()
    for (let i=0; i<pieces.length; i++) {
      if (used & (1 << i)) continue
      const {id,shapes,key} = pieces[i]
      if (tried.has(key)) continue
      tried.add(key)
      for (const [w,d,h] of shapes) {
        if (stop() || ++probes > 8192) return false
        if (w > gap || d > D-y) continue
        const p = {id,x:x0+x,y:y0+y,z:0,w,d,h}
        if (!canPlace(plan,p)) continue
        plan.push(p)
        if (visit(raise(line,at,w,d),used | (1 << i))) return true
        plan.pop()
      }
    }
    return false
  }
  if (visit([{x:0,y:0,w:W}],0)) return plan
}
module.exports = {tile}
