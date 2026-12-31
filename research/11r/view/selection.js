(() => {
  'use strict'
  // A stability probe for semantic IDs. It has no input or output for observations.
  function assess({ frame, x, y, pick, mode = 'pair', radius = .125 }) {
    let queries = 0
    const done = (reason, candidate = null) => ({ candidate, reason, queries })
    const names = mode === 'pair' ? ['three', 'babylon'] : [mode]
    const inside = (u, v) => Number.isFinite(u) && Number.isFinite(v)
      && u >= 0 && v >= 0 && u < frame.width && v < frame.height
    if (!frame || !inside(x, y) || !Number.isFinite(radius) || radius <= 0
        || !['three', 'babylon', 'pair'].includes(mode)) return done('unavailable')

    // Null is an actual miss. Missing, malformed or stale samples cannot vote.
    function sample(name, u, v) {
      queries++
      const hit = pick(name, u, v)
      if (hit === null) return null
      if (!Number.isInteger(hit?.node) || hit.node < 0) return undefined
      if (hit.kind === 'surface' && hit.id === null) return hit
      if (!['item', 'place', 'room', 'furniture'].includes(hit.kind)
          || typeof hit.id !== 'string' || !hit.id || (frame.coarse && hit.id === 'head')) return undefined
      return hit
    }

    const same = (a, b) => a?.kind === b?.kind && a?.id === b?.id
    const centers = names.map(name => sample(name, x, y))
    if (centers.includes(undefined)) return done('unavailable')
    const hit = centers[0]
    if (!centers.every(other => same(hit, other))) return done('disagree')
    if (!hit) return done('miss')
    if (hit.kind === 'surface') return done('surface')
    for (const [u, v] of [[x - radius, y], [x + radius, y], [x, y - radius], [x, y + radius]]) {
      if (!inside(u, v)) return done('edge')
      for (const name of names) {
        const other = sample(name, u, v)
        if (other === undefined) return done('unavailable')
        if (!same(hit, other)) return done('edge')
      }
    }
    return done('stable', { kind: hit.kind, id: hit.id })
  }
  window.selection11R = Object.freeze({ assess })
})()
