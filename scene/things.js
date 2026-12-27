import { head, camera, stand } from './props/filming.js'
import { backpack, pouch, clothes, shirt } from './props/travel.js'
import { keys, book, bottle, brush } from './props/daily.js'
import { laptop, hub, cable, charger } from './props/signal.js'
// Visual stand-ins for belongings, at real scale in metres. They show what a thing is, not its measured shape.
import { Kit } from './kit.js'

// look: default footprint [width, depth, height] and a painter
const L = {
  camera: [[0.14, 0.15, 0.11], camera],
  lens: [[0.09, 0.09, 0.12], k => { k.cyl(0.037, 0.12, [0, 0, 0], 'ink'); k.cyl(0.041, 0.045, [0, 0.04, 0], 'black'); k.cyl(0.0405, 0.004, [0, 0.092, 0], 'orange'); k.cyl(0.032, 0.002, [0, 0.12, 0], 'screen') }],
  light: [[0.2, 0.09, 0.27], k => { k.box(0.09, 0.012, 0.07, [0, 0, 0], 'darkmetal'); k.cyl(0.008, 0.12, [0, 0.01, 0], 'darkmetal'); k.box(0.19, 0.13, 0.03, [0, 0.13, 0], 'ink', { r: 0.009 }); k.box(0.172, 0.112, 0.004, [0, 0.139, 0.016], 'paperw', { r: 0 }) }],
  case: [[0.16, 0.11, 0.07], (k, c) => { k.box(0.15, 0.058, 0.1, [0, 0, 0], c || 'teal', { r: 0.012 }); k.box(0.152, 0.003, 0.102, [0, 0.03, 0], 'ink', { r: 0 }); for (const x of [-0.04, 0.04]) k.box(0.02, 0.018, 0.005, [x, 0.022, 0.051], 'steel') }],
  head: [[0.08, 0.08, 0.13], head],
  stand: [[0.2, 0.2, 1.35], stand],
  laptop: [[0.32, 0.24, 0.02], laptop],
  tablet: [[0.25, 0.18, 0.01], k => { k.box(0.25, 0.007, 0.175, [0, 0, 0], 'grey', { r: 0.003 }); k.box(0.23, 0.001, 0.157, [0, 0.007, 0], 'screen', { r: 0 }) }],
  battery: [[0.17, 0.05, 0.08], k => { for (let i = 0; i < 4; i++) { const x = -0.063 + i * 0.042; k.box(0.037, 0.066, 0.044, [x, 0, 0], 'ink', { r: 0.005 }); k.box(0.028, 0.005, 0.03, [x, 0.066, 0], 'brass', { r: 0 }); k.ball(0.004, [x, 0.054, 0.023], 'led') } }],
  charger: [[0.12, 0.08, 0.05], charger],
  hub: [[0.13, 0.07, 0.03], hub],
  cable: [[0.15, 0.15, 0.04], cable],
  bottle: [[0.08, 0.08, 0.25], bottle],
  keys: [[0.09, 0.05, 0.03], keys],
  bank: [[0.08, 0.15, 0.02], (k, c) => { k.box(0.07, 0.018, 0.14, [0, 0, 0], c || 'navy', { r: 0.007 }); for (let i = 0; i < 4; i++) k.ball(0.0025, [-0.012 + i * 0.008, 0.018, 0.05], 'led') }],
  phones: [[0.18, 0.17, 0.09], (k, c) => { for (const x of [-1, 1]) { k.cyl(0.038, 0.03, [x * 0.074, 0.042, 0.02], c || 'ink', { axis: 'x' }); k.ring(0.028, 0.01, [x * 0.057, 0.042, 0.02], 'grey', { up: true, ry: Math.PI / 2 }) } k.tube([[-0.08, 0.05, 0.02], [-0.078, 0.06, -0.05], [0, 0.066, -0.09], [0.078, 0.06, -0.05], [0.08, 0.05, 0.02]], 0.008, c || 'ink') }],
  passport: [[0.09, 0.13, 0.01], k => { k.box(0.088, 0.006, 0.125, [0, 0, 0], 'red', { r: 0.002 }); k.cyl(0.018, 0.001, [0, 0.006, -0.01], 'brass') }],
  clothes: [[0.3, 0.24, 0.16], clothes],
  shirt: [[0.3, 0.24, 0.05], shirt],
  pants: [[0.28, 0.24, 0.05], (k, c) => { const m = c || 'navy'; k.box(0.27, 0.022, 0.22, [0, 0, 0], m, { r: 0.01 }); k.box(0.262, 0.02, 0.212, [0.003, 0.022, 0], m, { r: 0.01 }); k.box(0.1, 0.002, 0.09, [-0.06, 0.042, 0.03], m, { r: 0.001 }); k.box(0.02, 0.003, 0.05, [0.1, 0.042, 0.06], 'card', { r: 0.001 }) }],
  hat: [[0.2, 0.2, 0.12], (k, c) => { const m = c || 'grey'; k.cyl(0.092, 0.035, [0, 0, 0], m); k.cyl(0.084, 0.06, [0, 0.035, 0], m, { top: 0.05 }); k.ball(0.024, [0, 0.105, 0], 'linen') }],
  jacket: [[0.32, 0.26, 0.11], (k, c) => { for (let i = 0; i < 4; i++) k.box(0.3, 0.05, 0.066, [0, 0.0, -0.09 + i * 0.06], c || 'lilac', { r: 0.024 }); for (let i = 0; i < 3; i++) k.box(0.28, 0.05, 0.066, [0, 0.04, -0.06 + i * 0.06], c || 'lilac', { r: 0.024 }) }],
  socks: [[0.14, 0.12, 0.06], (k, c) => { k.box(0.055, 0.05, 0.1, [-0.032, 0, 0], c || 'grey', { r: 0.023 }); k.box(0.055, 0.05, 0.1, [0.032, 0, 0], 'red', { r: 0.023 }) }],
  towel: [[0.3, 0.2, 0.08], (k, c) => { for (let i = 0; i < 2; i++) k.box(0.28, 0.038, 0.18, [0, i * 0.036, 0], c || 'wool', { r: 0.017 }) }],
  shoes: [[0.22, 0.3, 0.12], (k, c) => { for (const x of [-0.052, 0.052]) { k.box(0.09, 0.026, 0.28, [x, 0, 0], 'white', { r: 0.012 }); k.box(0.084, 0.05, 0.27, [x, 0.02, 0], c || 'white', { r: 0.024 }); k.box(0.08, 0.08, 0.13, [x, 0.03, -0.065], c || 'white', { r: 0.034 }); k.box(0.05, 0.012, 0.09, [x, 0.068, 0.03], 'orange', { r: 0.005, rx: 0.35 }) } }],
  brush: [[0.08, 0.08, 0.19], brush],
  pouch: [[0.21, 0.1, 0.12], pouch],
  box: [[0.36, 0.26, 0.2], (k, c) => { k.box(0.34, 0.18, 0.24, [0, 0, 0], c || 'card', { r: 0.008 }); k.box(0.35, 0.03, 0.25, [0, 0.165, 0], c || 'card', { r: 0.008 }); k.box(0.11, 0.045, 0.003, [0, 0.07, 0.121], 'paperw', { r: 0 }) }],
  crate: [[0.36, 0.26, 0.16], (k, c) => { const m = c || 'orange'; k.box(0.34, 0.012, 0.24, [0, 0, 0], m); for (const z of [-1, 1]) k.box(0.34, 0.13, 0.012, [0, 0, z * 0.114], m); for (const x of [-1, 1]) k.box(0.012, 0.13, 0.24, [x * 0.164, 0, 0], m) }],
  backpack: [[0.34, 0.26, 0.5], backpack],
  suitcase: [[0.4, 0.24, 0.62], (k, c) => { const m = c || 'royal'; k.box(0.38, 0.52, 0.22, [0, 0.05, 0], m, { r: 0.045 }); for (let i = 0; i < 5; i++) k.box(0.022, 0.42, 0.008, [-0.12 + i * 0.06, 0.1, 0.11], m, { r: 0.003 }); k.tube([[-0.07, 0.56, -0.05], [-0.07, 0.66, -0.05], [0.07, 0.66, -0.05], [0.07, 0.56, -0.05]], 0.007, 'steel'); for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball(0.022, [x * 0.14, 0.024, z * 0.07], 'ink') }],
  book: [[0.16, 0.22, 0.04], book],
  tool: [[0.26, 0.14, 0.14], (k, c) => { k.box(0.24, 0.09, 0.12, [0, 0, 0], c || 'red', { r: 0.01 }); k.box(0.24, 0.016, 0.12, [0, 0.092, 0], 'ink', { r: 0.006 }); k.tube([[-0.06, 0.105, 0], [-0.05, 0.135, 0], [0.05, 0.135, 0], [0.06, 0.105, 0]], 0.007, 'ink') }],
  umbrella: [[0.08, 0.5, 0.08], (k, c) => { k.cyl(0.022, 0.4, [0, 0.026, 0.02], c || 'navy', { axis: 'z', top: 0.012 }); k.cyl(0.009, 0.1, [0, 0.026, -0.22], 'walnut', { axis: 'z' }) }],
  small: [[0.09, 0.07, 0.05], (k, c) => { k.box(0.08, 0.04, 0.06, [0, 0, 0], c || 'yellow', { r: 0.008 }) }]
}
export const LOOKS = Object.keys(L)
export const footprint = item => { const d = (L[item.look] || L.small)[0]; return item.look === 'stand' || !item.sizeMm ? d : item.sizeMm.map(v => v / 1000) }
export function buildThing(item, options = {}, existing) {
  const k = new Kit(options.lite), [size, paint] = L[item.look] || L.small; paint(k, item.color, options)
  const g = k.group(undefined, existing); if (item.sizeMm && item.look !== 'stand') { const s = item.sizeMm.map((v, i) => Math.min(2.2, Math.max(0.45, v / 1000 / size[i]))); g.scale.set(s[0], s[2], s[1]) }
  return g
}
