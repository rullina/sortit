import { balance } from './bags.js'
import { expired } from './bag-search.js'

const POCKET = { sleeve: 'в отсек у спины', front: 'в передний карман', side: 'в боковой карман', straps: 'под стяжки сбоку' }

// Keep record IDs opaque. Generated copy IDs are local to this preview.
export function request(items, toPack) {
  const things = [], unknown = [], estimates = [], inferred = [], owner = new Map()
  const used = new Set(items.map(i => i.id))
  for (const item of items) {
    const t = toPack(item), n = item.n > 1 ? item.n : 1
    const label = item.label + (n > 1 ? ' × ' + n : '')
    if (!t) { unknown.push(label); continue }
    if (!item.sizeMm && !item.envelopeMm) {
      estimates.push(label)
      if (!item.pack) inferred.push(label)
    }
    for (let k = 1; k <= n; k++) {
      let id = item.id
      if (n > 1) {
        id += '#' + k
        while (used.has(id)) id += '#'
        used.add(id)
      }
      owner.set(id, item.id)
      things.push(n > 1 ? { ...t, id, name: `${item.label}, ${k} из ${n}` } : t)
    }
  }
  return { things, unknown, estimates, inferred, owner, by: new Map(things.map(t => [t.id, t])) }
}

export function status(input, r) {
  if (!input.things.length) return input.unknown.length ? 'unknown' : 'empty'
  if (expired(r)) return 'timeout'
  return input.unknown.length || r.left.length ? 'partial' : 'ready'
}

// Search completion and the evidence for a fit are different questions.
export function fit(input, r) {
  const state = status(input, r)
  if (state === 'ready') return input.things.every(t => t.envelopeMm) ? 'candidate' : 'estimate'
  if (state !== 'partial') return state
  const reasons = r.parts.issues || []
  if (reasons.length && reasons.length === input.things.length && !input.unknown.length &&
      reasons.every(s => s.reason === reasons[0].reason)) return reasons[0].reason
  return 'partial'
}

export function preview(input, spec, r, solver) {
  const { by } = input, { pockets, nested } = r.parts
  const bag = solver.makeBag(spec), list = solver.prepare(r.parts.main.map(id => by.get(id)))
  const full = solver.replay(bag, list, r.plan, r.p)
  if (full.placed.length !== r.plan.length || !(full.over <= 0.05)) throw Error('Layout replay failed')
  const orientation = size => size ? ' · ' + size.join(' × ') + ' мм' : ''
  const pocket = p => ({ id: p.id, how: (POCKET[p.pocket] || p.pocket) + orientation(p.sizeMm) })
  const main = full.placed.map(q => {
    const t = list[q.i], f = t.soft && t.forms[t.shapes[q.si].form]
    const z = (q.z + q.zTop) / 2 / bag.H, y = (q.y + q.d / 2) / bag.D
    return { id: t.id, how: [f && f.name, q.z < 1.5 ? 'на дно' : z > 0.7 ? 'наверх' : 'в середину',
      y > 0.6 ? 'к спине' : y < 0.4 ? 'к передней стенке' : ''].filter(Boolean).join(', ') + orientation(t.shapes[q.si].size), fold: f && f.text }
  })
  const order = [...pockets.filter(p => p.pocket === 'sleeve').map(pocket), ...main, ...pockets.filter(p => p.pocket !== 'sleeve').map(pocket)]
  const steps = order.flatMap(step => [
    ...nested.filter(n => n.host === step.id).map(n => ({ ...n, how: `вложить в «${by.get(n.host).name}» до укладки` })), step
  ])
  const m = solver.measure(bag, list, { ...full, left: [] }, r.p)
  const out = { sleeve: [spec.w / 2, spec.d, 0.4 * spec.h], front: [spec.w / 2, 0, 0.2 * spec.h],
    side: [spec.w, spec.d / 2, 0.3 * spec.h], straps: [0, spec.d / 2, 0.5 * spec.h] }
  const sits = balance(spec, [...(m.kg ? [{ kg: m.kg, x: m.centre[0], y: m.centre[1], z: m.centre[2] }] : []),
    ...pockets.map(p => ({ kg: by.get(p.id).kg, x: out[p.pocket][0], y: out[p.pocket][1], z: out[p.pocket][2] }))])
  const deep = full.placed.filter(q => q.above).map(q => ({ id: list[q.i].id, above: q.above }))
  // The grid reserves whole cells. Draw the actual envelope in the centred aperture.
  const placed = bag.span ? full.placed.map(q => {
    const [w, d] = list[q.i].shapes[q.si].size.map(v => v / 10)
    return { ...q, w, d, x: q.x + (spec.w - bag.span[0] / 10) / 2, y: q.y + (spec.d - bag.span[1] / 10) / 2 }
  }) : full.placed
  return { ...input, steps, sits, deep, left: r.left, kg: steps.reduce((a, s) => a + by.get(s.id).kg, 0),
    layout: { placed, items: list, things: by, pockets, nested } }
}

// A nested step needs its host visible in the preview. Actual mode uses only checked IDs.
export function visibility(plan, step, inside) {
  const current = plan.steps[step]
  const hidden = plan.steps.filter((s, i) => current ? i > step && s.id !== current.host : !inside.has(plan.owner.get(s.id)))
  return { hidden: hidden.map(s => s.id), focus: current ? [current.id] : null }
}
