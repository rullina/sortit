const axes = [0, 1, 2]
const priority = { fits: 3, tight: 2, unknown: 1, blocked: 0 }

function dimension(size, axis) {
  if (!Array.isArray(size) || size.length > 3) return null
  const mm = size[axis]
  return Number.isFinite(mm) && mm > 0 ? mm : null
}

function evaluate(item, space, rotated, margin) {
  const gaps = axes.map(i => {
    const required = dimension(item, rotated && i < 2 ? 1 - i : i)
    const available = dimension(space, i)
    return required === null || available === null ? null : available - required
  })
  const missing = axes.filter(i => gaps[i] === null)
  const known = gaps.filter(gap => gap !== null)
  const minimum = known.length ? Math.min(...known) : -Infinity
  let state = 'unknown'
  if (known.length && minimum < 0) state = 'blocked'
  else if (!missing.length) state = minimum > margin ? 'fits' : 'tight'
  const axis = state === 'unknown' ? null : gaps.indexOf(minimum)
  return { minimum, result: { state, rotated, gaps, axis, missing } }
}

// Sizes are [width, depth, height] in mm. Margin is the total reserve per axis.
// Gaps and axis indices always refer to the space, even after a quarter turn.
export function fitRect(item, space, options = {}) {
  const { rotate = false, margin = 0 } = options ?? {}
  if (!options || typeof options !== 'object' || Array.isArray(options) ||
      typeof rotate !== 'boolean' || !Number.isFinite(margin) || margin < 0) {
    return { ...evaluate(item, space, false, 0).result, state: 'unknown', axis: null }
  }
  const straight = evaluate(item, space, false, margin)
  if (!rotate) return straight.result
  const turned = evaluate(item, space, true, margin)
  const a = straight.result, b = turned.result
  if (a.state !== b.state) return priority[b.state] > priority[a.state] ? b : a
  if (turned.minimum !== straight.minimum) return turned.minimum > straight.minimum ? b : a
  return b.missing.length < a.missing.length ? b : a
}
