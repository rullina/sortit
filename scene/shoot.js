// A plan of a shoot at home: where the person, the camera and the lights would stand. A plan never moves a real thing.
//   shoot.save { shoot, title, plan }    the whole plan every time, the last one counts
//   shoot.drop { shoot }
// plan = { subject: { pos, pose }, cam: { pos, height, lens, item? }, lights: [{ id, pos, height, power, tone, item? }], lamp, items: [] }
import { ordered } from '../inventory/index.js'
import { corners, isObstacle, middle, roomAt, area } from './plan.js'
import { sizeOf } from './furniture.js'

export const LENSES = [24, 35, 50, 85], SENSOR = [36, 20.25] // full frame, the 16:9 part of it, mm
export const EYE = { stand: 1.6, sit: 1.2 }
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), round = v => Math.round(v * 20) / 20, spot = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
export const whole = p => !!p && spot(p.subject?.pos) && EYE[p.subject.pose] > 0 && spot(p.cam?.pos) && p.cam.lens > 0 && p.cam.height > 0 && Array.isArray(p.lights) && p.lights.every(l => l.id && spot(l.pos) && l.height > 0)
export function shoots(events) { // a broken plan is skipped, the others still open
  const out = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  for (const { e } of ordered(events)) { if (voided.has(e.id)) continue; if (e.kind === 'shoot.save' && e.shoot && whole(e.plan)) out.set(e.shoot, { id: e.shoot, title: e.title || '', plan: e.plan }); if (e.kind === 'shoot.drop') out.delete(e.shoot) }
  return out
}

// ---- what the lens sees
export function frame(plan) {
  const { cam, subject } = plan, eye = EYE[subject.pose], flat = Math.max(0.1, far(cam.pos, subject.pos)), dist = Math.hypot(flat, cam.height - eye), h = dist * SENSOR[1] / cam.lens
  return { dist, w: dist * SENSOR[0] / cam.lens, h, aim: eye - h / 6, eye } // eyes sit on the upper third
}
export const SIZES = [[0.5, 'крупный план'], [0.95, 'погрудный план'], [1.35, 'по пояс'], [1.9, 'по колено'], [99, 'в полный рост']]
export const sizeName = h => SIZES.find(s => h < s[0])[1]
export function inFrame(plan, [x, y, z]) { // x, y on the floor plan, z up
  const { cam, subject } = plan, f = frame(plan), d = [subject.pos[0] - cam.pos[0], subject.pos[1] - cam.pos[1]], L = Math.hypot(...d) || 1, u = [d[0] / L, d[1] / L], tilt = Math.atan2(f.aim - cam.height, L)
  const q = [x - cam.pos[0], y - cam.pos[1]], ahead = q[0] * u[0] + q[1] * u[1], side = q[1] * u[0] - q[0] * u[1], up = z - cam.height, depth = ahead * Math.cos(tilt) + up * Math.sin(tilt), rise = up * Math.cos(tilt) - ahead * Math.sin(tilt)
  return depth > 0.15 && Math.abs(side) / depth <= SENSOR[0] / 2 / cam.lens && Math.abs(rise) / depth <= SENSOR[1] / 2 / cam.lens
}
const inside = ([x, y], P) => { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], k = Math.sign((c - a) * (y - b) - (d - b) * (x - a)); if (k && s && k !== s) return false; s = k || s } return true }
const wallAt = (layout, [x, y], m = 0) => layout.walls.some(({ r: [a, b, c, d] }) => x > a - m && x < c + m && y > b - m && y < d + m)
const under = new Set(['chair', 'office', 'stools', 'armchair', 'sofa', 'bed', 'bench'])
// what stands on this spot, or null when a tripod or a person fits here
export function stands(layout, pos, r = 0.2, seat = false) {
  if (!roomAt(layout, ...pos) || wallAt(layout, pos, r * 0.6)) return 'wall'
  return layout.furniture.find(f => isObstacle(f) && !(seat && under.has(f.type)) && inside(pos, corners(f, r * 0.8)))?.id || null
}
export function sight(layout, from, z0, to, z1) { // the first thing between two points
  const L = far(from, to), n = Math.ceil(L / 0.06), tall = layout.furniture.filter(isObstacle).map(f => ({ id: f.id, P: corners(f), top: (f.z || 0) + sizeOf(f)[2] }))
  for (let i = 1; i < n; i++) { const t = i / n, p = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], z = z0 + (z1 - z0) * t; if (wallAt(layout, p)) return 'wall'; if (L * (1 - t) < 0.2) break; const f = tall.find(q => z < q.top && inside(p, q.P)); if (f) return f.id }
  return null
}
const front = (layout, plan) => { // furniture that covers the lower part of the person in the picture
  const f = frame(plan), low = Math.max(0.3, f.aim - f.h / 2 + 0.12), { cam, subject } = plan, L = far(cam.pos, subject.pos) || 1, n = [(cam.pos[1] - subject.pos[1]) / L * 0.24, (subject.pos[0] - cam.pos[0]) / L * 0.24]
  for (const k of [0, 1, -1]) { const by = sight(layout, cam.pos, cam.height, [subject.pos[0] + n[0] * k, subject.pos[1] + n[1] * k], low); if (by && by !== 'wall' && !(subject.pose === 'sit' && stands(layout, subject.pos, 0.3) === by)) return by }
  return null
}
function behind(layout, plan) { // how far the background is, and whether it is a window
  const { cam, subject } = plan, L = far(cam.pos, subject.pos) || 1, u = [(subject.pos[0] - cam.pos[0]) / L, (subject.pos[1] - cam.pos[1]) / L]
  for (let d = 0.1; d < 9; d += 0.08) { const p = [subject.pos[0] + u[0] * d, subject.pos[1] + u[1] * d], w = layout.walls.find(({ r: [a, b, c, e] }) => p[0] >= a && p[0] <= c && p[1] >= b && p[1] <= e); if (w) { const [a, b, c, e] = w.r, at = c - a > e - b ? p[0] - a : p[1] - b; return { d, window: (w.windows || []).some(o => at > o.from - 0.3 && at < o.to + 0.3) } } }
  return { d: 9, window: false }
}
// what would spoil the shot, the worst first: [{ what, on?, by? }]
export function advice(layout, plan) {
  const out = [], { cam, subject, lights } = plan, f = frame(plan), camOn = stands(layout, cam.pos), subOn = stands(layout, subject.pos, 0.22, subject.pose === 'sit'), by = sight(layout, cam.pos, cam.height, subject.pos, f.eye), back = behind(layout, plan)
  if (subOn) out.push({ what: 'stands', on: 'subject', by: subOn }); if (camOn) out.push({ what: 'stands', on: 'cam', by: camOn }); if (by && by !== camOn && by !== subOn) out.push({ what: 'blocked', on: 'cam', by })
  else if (!by && !subOn && !camOn) { const it = front(layout, plan); if (it) out.push({ what: 'front', on: 'cam', by: it }) }
  if (f.dist < 0.7) out.push({ what: 'close', on: 'cam' })
  for (const l of lights) { const on = stands(layout, l.pos, 0.15), shade = sight(layout, l.pos, l.height, subject.pos, f.eye); if (on) out.push({ what: 'stands', on: l.id, by: on }); else if (shade) out.push({ what: 'blocked', on: l.id, by: shade }); if (!sight(layout, cam.pos, cam.height, l.pos, l.height) && [l.height, l.height - 0.25, l.height / 2].some(z => inFrame(plan, [...l.pos, z]))) out.push({ what: 'seen', on: l.id }) }
  if (back.window) out.push({ what: 'window' }); else if (back.d < 0.9) out.push({ what: 'wall', d: back.d })
  return out
}

// ---- a first arrangement to start from: half-length shot, key light 45 degrees aside, soft fill on the other side
export const freshLight = (n, pos, more = {}) => ({ id: 'l' + n, pos, height: 1.9, power: 0.7, tone: 'day', ...more })
function aside(layout, plan, turn, dist) { // the free spot nearest to the wanted angle around the person
  const { cam, subject } = plan, a0 = Math.atan2(cam.pos[1] - subject.pos[1], cam.pos[0] - subject.pos[0]), room = roomAt(layout, ...subject.pos); let best = null
  for (let k = 0; k <= 50; k += 5) for (const s of k ? [1, -1] : [1]) for (let d = dist; d >= 0.8; d -= 0.15) {
    const a = a0 + (turn + k * s) * Math.PI / 180, p = [round(subject.pos[0] + Math.cos(a) * d), round(subject.pos[1] + Math.sin(a) * d)], cost = k + (dist - d) * 25; if (best && cost >= best.cost) continue
    if (roomAt(layout, ...p) !== room || stands(layout, p, 0.18) || sight(layout, p, 1.9, subject.pos, EYE[subject.pose]) || far(p, cam.pos) < 0.4 || inFrame(plan, [...p, 1.9]) || inFrame(plan, [...p, 1])) continue
    best = { p, cost }
  }
  return best && best.p
}
export function suggest(layout, roomId, { pose = 'stand', lens = 35 } = {}) {
  const room = layout.rooms.find(r => r.id === roomId) || [...layout.rooms].sort((a, b) => area(b) - area(a))[0], eye = EYE[pose], want = 1.15 * lens / SENSOR[1], free = []; let best = null
  for (const [a, b, c, d] of room.rects) for (let x = a + 0.3; x <= c - 0.3; x += 0.3) for (let y = b + 0.3; y <= d - 0.3; y += 0.3) { const p = [round(x), round(y)]; if (!stands(layout, p, 0.3)) free.push(p) }
  for (const s of free) for (const c of free) {
    const d = far(s, c); if (d < 0.9 || d > want * 1.35) continue; const plan = { subject: { pos: s, pose }, cam: { pos: c, height: round(eye), lens }, lights: [], lamp: false, items: [] }
    let cost = Math.abs(d - want) * 1.4; if (best && cost >= best.cost) continue; const b = behind(layout, plan); cost += Math.max(0, 1.6 - b.d) * 0.9 + (b.window ? 1.5 : 0); if (best && cost >= best.cost || sight(layout, c, eye, s, eye)) continue; if (front(layout, plan)) cost += 2; if (best && cost >= best.cost) continue; best = { plan, cost }
  }
  const plan = best ? best.plan : { subject: { pos: middle(room).map(round), pose }, cam: { pos: [round(middle(room)[0] + 0.9), round(middle(room)[1])], height: round(eye), lens }, lights: [], lamp: false, items: [] }
  const right = aside(layout, plan, 45, 1.6), left = aside(layout, plan, -45, 1.6), key = right || left; if (key) plan.lights.push(freshLight(1, key)); if (right && left) plan.lights.push(freshLight(2, left, { power: 0.25 }))
  return plan
}
export function addLight(layout, plan) { const n = 1 + Math.max(0, ...plan.lights.map(l => +l.id.slice(1) || 0)), p = [140, -140, 70, -70, 45, -45, 100, -100].map(t => aside(layout, plan, t, 1.6)).find(q => q && plan.lights.every(l => far(l.pos, q) > 0.5)) || [round((plan.cam.pos[0] + plan.subject.pos[0]) / 2 + 0.3), round((plan.cam.pos[1] + plan.subject.pos[1]) / 2 + 0.3)]; return freshLight(n, p, { power: 0.4 }) }
