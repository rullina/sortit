// Pieces of a planned shoot: a clay person, a camera on a tripod and a light panel on a stand. All look at +z.
import * as THREE from 'three'
import { Kit, material } from './kit.js'
import { buildThing } from './things.js'

const CLAY = '#b98a6c', SHIRT = '#3f5f7d', TROUSERS = '#2c3346', SHOES = '#1c1f2b', HAIR = '#2f211a'
const turned = (k, profile, y, mat, deep) => { const g = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([r, h]) => new THREE.Vector2(r, h))).getPoints(28), 40); g.scale(1, 1, deep); g.translate(0, y, 0); g.computeVertexNormals(); k.add(g, mat) } // a soft body turned like clay
export function person(pose) {
  const k = new Kit(), sit = pose === 'sit', up = sit ? -0.4 : 0, hip = 0.92 + up
  for (const s of [-1, 1]) {
    if (sit) { k.tube([[s * 0.1, hip, 0], [s * 0.115, hip + 0.02, 0.24], [s * 0.115, hip - 0.02, 0.43]], 0.075, TROUSERS); k.tube([[s * 0.115, hip - 0.02, 0.43], [s * 0.115, 0.08, 0.46]], 0.056, TROUSERS, { straight: true }); k.box(0.095, 0.08, 0.26, [s * 0.115, 0, 0.51], SHOES, { r: 0.035 }) }
    else { k.tube([[s * 0.1, hip, 0], [s * 0.1, 0.5, 0.012], [s * 0.1, 0.09, 0]], 0.07, TROUSERS); k.box(0.095, 0.08, 0.26, [s * 0.1, 0, 0.05], SHOES, { r: 0.035 }) }
    k.tube([[s * 0.165, 1.385 + up, 0], [s * 0.225, 1.3 + up, 0], [s * 0.245, 1.14 + up, 0], [s * 0.225, 1.0 + up, 0.09]], 0.045, SHIRT); k.tube([[s * 0.225, 1.0 + up, 0.09], [s * (sit ? 0.14 : 0.19), (sit ? 0.99 : 0.88) + up * 0.98, sit ? 0.29 : 0.2]], 0.034, CLAY); k.ball(0.046, [s * (sit ? 0.13 : 0.185), (sit ? 0.99 : 0.85) + up * 0.98, sit ? 0.31 : 0.215], CLAY, [0.85, 1.15, 0.85])
  }
  turned(k, [[0.158, 0.86], [0.152, 0.98], [0.168, 1.12], [0.19, 1.27], [0.18, 1.36], [0.12, 1.42], [0.052, 1.455], [0, 1.46]], up, SHIRT, 0.6); turned(k, [[0, 0.8], [0.12, 0.8], [0.165, 0.84], [0.16, 0.9], [0.15, 0.92]], up, TROUSERS, 0.63)
  k.cyl(0.048, 0.14, [0, 1.4 + up, 0], CLAY); k.ball(0.1, [0, 1.6 + up, 0.005], CLAY, [0.86, 1.2, 1]); k.ball(0.104, [0, 1.635 + up, -0.018], HAIR, [0.9, 1.05, 0.98]); k.ball(0.016, [0, 1.585 + up, 0.108], CLAY, [0.8, 1.3, 1]); for (const s of [-1, 1]) { k.ball(0.02, [s * 0.088, 1.6 + up, 0], CLAY, [0.5, 1.2, 0.8]) }
  if (sit) { k.cyl(0.18, 0.04, [0, 0.4, 0], 'walnut'); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; k.tube([[0.12 * Math.sin(a), 0.41, 0.12 * Math.cos(a)], [0.18 * Math.sin(a), 0.01, 0.18 * Math.cos(a)]], 0.012, 'walnut', { straight: true }) } }
  return k.group()
}
function legs(h, spread) {
  const k = new Kit(); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1.047, p = [spread * Math.sin(a), 0.01, spread * Math.cos(a)]; k.tube([p, [0, h * 0.62, 0]], 0.012, 'ink', { straight: true }); k.ball(0.016, p, 'black') }
  k.cyl(0.013, h * 0.42, [0, h * 0.55, 0], 'steel'); k.cyl(0.026, 0.05, [0, h * 0.6, 0], 'orange'); return k.group()
}
const pack = (height, spread, head) => { const G = new THREE.Group(), top = new THREE.Group(); top.position.y = height; top.add(head); G.add(legs(height - 0.03, spread), top); G.userData.top = top; return G }
export function cameraRig(height) { const g = buildThing({ look: 'camera' }); g.position.y = -0.05; return pack(height, Math.min(0.34, height * 0.24), g) }
export function lightRig(height, tone) {
  const k = new Kit(); k.box(0.62, 0.44, 0.05, [0, -0.22, -0.03], 'ink', { r: 0.02 }); const g = k.group(), face = new THREE.Mesh(new THREE.PlaneGeometry(0.57, 0.39), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: TONES[tone] || TONES.day, emissiveIntensity: 1 })); face.position.z = 0.021; g.add(face)
  const G = pack(height, 0.3, g); G.userData.face = face; return G
}
export const TONES = { day: '#e6ecff', warm: '#ffbf80' }
