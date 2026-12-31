'use strict'

// Classic script in a local worker. Node uses exactly the same checks.
function specimen(id) {
  if (!['tee', 'sweat'].includes(id)) throw Error('Unknown specimen')
  return {
    dims: [29, 19, 14],
    list: [
      { id: 'cam', x: 6, y: 0, z: 2, w: 8, h: 6, d: 10, g: 220 },
      { id, fi: 0, x: 9, y: 6, z: 2, w: 14, h: 4, d: 10, g: 100 }
    ]
  }
}

function inspectReplay(run, spec) {
  const { frames, bodies, contactError, rate } = run
  const block = spec.list[0], body = bodies[1]
  const nx = 6, nz = 4, width = nx * 2, count = width * nz
  const eps = 0.001
  if (rate !== 50 || frames.length !== 166 || !bodies[0].fixed || bodies[0].count !== 0 ||
      body.panels?.layers !== 2 || body.panels.nx !== nx || body.panels.nz !== nz ||
      body.r !== 1 || body.count !== count || body.start !== 0) throw Error('Unexpected PR7 geometry or time base')
  if (!(contactError >= 0 && contactError <= eps)) throw Error('Unresolved contacts')

  const series = frames.map((f, t) => {
    if (f.length !== count * 3 || !f.every(Number.isFinite)) throw Error('Invalid coordinates')
    let gap = 0, x = 0, y = 0, z = 0
    for (let i = 0; i < f.length; i += 3) {
      const point = [f[i], f[i+1], f[i+2]]
      if (point.some((p,a) => p < 1 - eps || p > spec.dims[a] - 1 + eps)) throw Error('Wall breach')
      if (point.every((p,a) => p > block['xyz'[a]] - 1 + eps &&
          p < block['xyz'[a]] + block['whd'[a]] + 1 - eps)) throw Error('Block breach')
      // PR7 permits neighbouring spheres to overlap, but an edge must retain length.
      const a = i/3
      for (let b = 0; b < a; b++) {
        const sq = (point[0]-f[3*b])**2 + (point[1]-f[3*b+1])**2 + (point[2]-f[3*b+2])**2
        if (Math.abs(a%width - b%width) <= 1 &&
            Math.abs(Math.floor(a/width) - Math.floor(b/width)) <= 1) {
          if (sq <= eps**2) throw Error('Collapsed adjacent edge')
          continue
        }
        if (sq < (2-eps)**2) throw Error('Self penetration')
      }
      x += point[0]
      y += point[1]
      z += point[2]
      if (i % (3 * width) === 0) {
        const j = i + 3 * (width - 1)
        gap += Math.hypot(point[0]-f[j], point[1]-f[j+1], point[2]-f[j+2]) / nz
      }
    }
    const drift = Math.hypot(x/count - 16, y/count - 8, z/count - 7)
    if (!t && (Math.abs(gap - 2) > 1e-5 || drift > 1e-5)) throw Error('Changed initial state')
    return { gap, drift }
  })
  return { frames, series, nx, nz }
}

function compare(id, simulate, measure) {
  const spec = specimen(id), turns = []
  const scores = measure(spec, options => {
    // Capture the frames omitted by ranking's finalOnly storage optimization.
    const run = simulate({ ...options, finalOnly: false })
    turns.push({ ...inspectReplay(run, spec), degrees: options.degrees })
    return run
  })
  if (scores.length !== 4 || turns.length !== 4) throw Error('Incomplete comparison')
  return turns.map((turn,i) => {
    const score = scores[i]
    const patches = i < 2 ? 60 : 80
    const end = turn.series.at(-1)
    const penalty = .4 * score.bare + .25 * end.drift / Math.hypot(...spec.dims)
    if (score.degrees !== turn.degrees || turn.degrees !== [90,-90,180,-180][i] ||
        score.patches !== patches || score.hard !== 0 || !Number.isFinite(score.bare) ||
        score.bare < 0 || score.bare > 1 || !(Math.abs(score.drift - end.drift) <= 1e-8) ||
        !(Math.abs(score.penalty - penalty) <= 1e-8)) throw Error('Transport mismatch')
    return { ...turn, score }
  })
}

if (typeof module !== 'undefined') module.exports = { specimen, inspectReplay, compare }
