// Textures are drawn in the browser, so the repository carries no image files.
import * as THREE from 'three'

function rng(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('') }

function canvas(size, draw, seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = size
  draw(c.getContext('2d'), size, rng(seed)); return c
}
function grainNoise(g, S, r, amp) {
  const d = g.getImageData(0, 0, S, S), p = d.data
  for (let i = 0; i < p.length; i += 4) { const n = (r() - 0.5) * 2 * amp; p[i] += n; p[i + 1] += n; p[i + 2] += n }
  g.putImageData(d, 0, 0)
}
function planks(base, alt, rows = 8) {
  return (g, S, r) => {
    const h = S / rows
    for (let i = 0; i < rows; i++) {
      const cut = r() * S, L = S * 0.5
      for (let k = 0; k < 3; k++) {
        const x = (cut + k * L) % (S + L) - L, c = mix(base, alt, r())
        for (const o of [0, S, -S]) {
          g.fillStyle = c; g.fillRect(x + o, i * h, L, h)
        }
        for (let q = 0; q < 26; q++) {
          const y = i * h + 3 + r() * (h - 6), a = x + r() * L * 0.9, w = 30 + r() * L * 0.5, end = Math.min(a + w, x + L)
          g.strokeStyle = mix(c, '#5a3a22', r() * 0.3); g.lineWidth = 0.6 + r() * 1.8
          for (const o of [0, S, -S]) { g.beginPath(); g.moveTo(a + o, y); g.quadraticCurveTo((a + end) / 2 + o, y + (r() - 0.5) * 7, end + o, y); g.stroke() }
        }
        g.fillStyle = 'rgba(48,28,14,.55)'; for (const o of [0, S, -S]) g.fillRect(x + o - 1, i * h, 2, h)
      }
      g.fillStyle = 'rgba(48,28,14,.5)'; g.fillRect(0, i * h - 1, S, 2)
    }
    grainNoise(g, S, r, 5)
  }
}
const wood = (base, dark, n = 420) => (g, S, r) => {
  g.fillStyle = base; g.fillRect(0, 0, S, S)
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, L = 80 + r() * S * 0.7, a = r() * 5
    g.strokeStyle = mix(base, dark, r() * 0.7); g.globalAlpha = 0.6; g.lineWidth = 0.6 + r() * 2.2
    for (const o of [0, -S]) { g.beginPath(); for (let t = 0; t <= L; t += 12) g.lineTo(x + a * Math.sin(t / 38), y + t + o); g.stroke() }
  }
  g.globalAlpha = 1; grainNoise(g, S, r, 5)
}
const tiles = (base, line, n, w = 4, tint = 0.05) => (g, S, r) => {
  const s = S / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = mix(base, r() < 0.5 ? '#ffffff' : '#8a98a6', r() * tint * 2); g.fillRect(i * s, j * s, s, s) }
  g.fillStyle = line; for (let i = 0; i <= n; i++) { g.fillRect(i * s - w / 2, 0, w, S); g.fillRect(0, i * s - w / 2, S, w) }
  grainNoise(g, S, r, 3)
}
const paper = (base, light, dark, n, size) => (g, S, r) => {
  g.fillStyle = base; g.fillRect(0, 0, S, S)
  for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, q = 0.5 + r() * size; g.fillStyle = mix(base, r() < 0.6 ? light : dark, r()); g.beginPath(); g.ellipse(x, y, q / 2, q, 0, 0, 7); g.fill() }
  grainNoise(g, S, r, 3)
}
const parquet = (g, S, r) => {
  const n = 4, s = S / n, m = 6
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < m; k++) {
    g.fillStyle = mix('#cf9a52', '#a67034', r()); const q = s / m
    if ((i + j) % 2) g.fillRect(i * s + k * q, j * s, q - 1.5, s - 1.5); else g.fillRect(i * s, j * s + k * q, s - 1.5, q - 1.5)
  }
  grainNoise(g, S, r, 6)
}
const ornament = (g, S, r) => { // terracotta tiles with an octagon pattern
  const n = 2, s = S / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * s + s / 2, y = j * s + s / 2, base = mix('#aa694f', '#864b39', r())
    g.fillStyle = base; g.fillRect(i * s, j * s, s, s)
    const oct = (k, fill, line, w) => { g.beginPath(); for (let a = 0; a < 8; a++) { const t = Math.PI / 8 + a * Math.PI / 4; g.lineTo(x + k * s * Math.cos(t), y + k * s * Math.sin(t)) } g.closePath(); if (fill) { g.fillStyle = fill; g.fill() } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke() } }
    oct(0.46, null, '#d69664', 4); oct(0.37, mix(base, '#783822', 0.2)); oct(0.25, null, '#deaa78', 2); oct(0.18, '#ba7054')
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.strokeStyle = '#e8b886'; g.lineWidth = 5; g.strokeRect(-s * 0.11, -s * 0.11, s * 0.22, s * 0.22); g.restore()
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.save(); g.translate(i * s + a * s, j * s + b * s); g.rotate(Math.PI / 4); g.fillStyle = '#7e3a24'; g.fillRect(-s * 0.085, -s * 0.085, s * 0.17, s * 0.17); g.restore() }
    g.strokeStyle = 'rgba(70,30,18,.6)'; g.lineWidth = 3; g.strokeRect(i * s, j * s, s, s)
  }
  grainNoise(g, S, r, 6)
}
const splash = (g, S, r) => {
  tiles('#efede7', '#cfcac0', 4, 3)(g, S, r)
  for (let x = 0; x < S; x += S / 16) { g.strokeStyle = '#c4b08c'; g.lineWidth = 3; g.beginPath(); g.arc(x + S / 32, S * 0.5, S / 40, Math.PI, 0); g.stroke() }
  g.fillStyle = '#ccbc9c'; g.fillRect(0, S * 0.445, S, 4); g.fillRect(0, S * 0.525, S, 4)
}
const weave = (base, k = 26) => (g, S, r) => {
  g.fillStyle = base; g.fillRect(0, 0, S, S)
  for (let y = 0; y < S; y += 4) for (let x = (y / 4 % 2) * 4; x < S; x += 8) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * k / 255})`; g.fillRect(x, y, 5, 3) }
}
const carpet = (a, b, c) => (g, S, r) => { // stripes and diamonds, for the middle of a room
  g.fillStyle = a; g.fillRect(0, 0, S, S); g.strokeStyle = b; g.lineWidth = S * 0.02; g.strokeRect(S * 0.05, S * 0.05, S * 0.9, S * 0.9)
  g.strokeStyle = c; g.lineWidth = S * 0.012
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.save(); g.translate(S * (0.18 + i * 0.16), S * (0.18 + j * 0.16)); g.rotate(Math.PI / 4); const radius = S * (i + j === 4 || i === j ? 0.052 : 0.026)
    g.strokeRect(-radius, -radius, radius * 2, radius * 2)
    g.fillStyle = b
    g.fillRect(-0.012 * S, -0.012 * S, 0.024 * S, 0.024 * S); g.restore() }
  weaveOver(g, S, r)
}
function weaveOver(g, S, r) { for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '40,30,20'},.09)`; g.fillRect(r() * S, r() * S, 3, 2) } }

// name: [painter, metres covered by one repeat]
// Fitted to each opening. Original imaginary skyline, no photographs or location data.
function skyline(g, S, r) {
  const sky = g.createLinearGradient(0, 0, 0, S)
  sky.addColorStop(0, '#1c2553')
  sky.addColorStop(0.42, '#475299')
  sky.addColorStop(0.72, '#ed9189')
  sky.addColorStop(1, '#271f4f')
  g.fillStyle = sky
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 48; i++) {
    g.fillStyle = 'rgba(224,240,255,.7)'
    g.fillRect(r() * S, r() * S * 0.5, 1, 2)
  }
  for (const [layer, color] of ['#514979', '#302f57', '#171c37'].entries()) {
    const step = 5 + layer * 2
    for (let x = -3; x < S;) {
      const y = Math.round((0.38 + 0.15 * layer + 0.28 * r()) * S)
      const w = (2 + Math.floor(r() * 5)) * step
      g.fillStyle = color
      g.fillRect(x, y, w, S - y)
      if (r() > 0.6) g.fillRect(x + 4, y - 12, step, 12)
      for (let u = x + 3; u < x + w - 1; u += step) for (let v = y + 6; v < S; v += 2 * step) {
        if (r() < 0.66) continue
        g.fillStyle = r() < 0.36 ? '#839cd6' : r() < 0.65 ? '#c58169' : '#ffd899'
        g.fillRect(u, v, step * 0.45, step * 0.75)
      }
      x += w
    }
  }
}
function screenArt(g, S) {
  g.fillStyle = '#223466'
  g.fillRect(0, 0, S, S)
  g.fillStyle = '#ffc07b'
  g.beginPath()
  g.ellipse(S * 0.7, S * 0.46, S * 0.11, S * 0.19, 0, 0, 7)
  g.fill()
  for (const [i, color] of ['#626dc9', '#46539d', '#273a77'].entries()) {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(0, S)
    for (let x = 0; x <= S; x += 2) g.lineTo(x, S * (0.48 + i * 0.14 + 0.08 * Math.sin(6 * x / S + i * 1.2)))
    g.lineTo(S, S)
    g.fill()
  }
}
function pleats(g, S, r) {
  const q = g.createLinearGradient(0, 0, 0, S)
  q.addColorStop(0, '#cf9e70')
  q.addColorStop(0.42, '#fff1d5')
  q.addColorStop(1, '#ffd292')
  g.fillStyle = q
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < S; i += S / 24) {
    g.fillStyle = 'rgba(91,46,27,0.24)'
    g.fillRect(i, 0, S / 96, S)
    g.fillStyle = 'rgba(255,255,255,0.38)'
    g.fillRect(i + S / 96, 0, S / 120, S)
  }
  grainNoise(g, S, r, 4)
}
const RECIPES = {
  pleats: [pleats, 1],
  skyline: [skyline, 1], display: [screenArt, 1],
  planks_oak: [planks('#d3a56f', '#bd8c58'), 1.5], planks_walnut: [planks('#986446', '#725043'), 1.5], planks_pale: [planks('#dcc09a', '#cbab82'), 1.5],
  parquet: [parquet, 1.2], terracotta: [ornament, 0.9], tile_white: [tiles('#bdcbd4', '#8192a1', 4, 5), 1.0], tile_teal: [tiles('#458383', '#24485c', 6, 6, 0.12), 1.0], tile_grey: [tiles('#a9afba', '#868d9a', 2, 5, 0.06), 1.0], splash: [splash, 0.6],
  cherry: [wood('#93603c', '#5c361e'), 0.9], oak: [wood('#cca06c', '#8f683f'), 0.9], pine: [wood('#dcb17a', '#b1824c'), 0.9], walnut: [wood('#6e4630', '#3e2416'), 0.9],
  plaster: [paper('#ece5d6', '#f6f1e6', '#d8cdb9', 2600, 3), 1.4], pink: [paper('#e29d8a', '#f3c0b2', '#c97d6c', 4200, 3), 1.1], blue: [paper('#d3dff0', '#f4f8ff', '#b2c4e2', 1200, 4), 1.2], sagewall: [paper('#7a9691', '#a6b8a5', '#607970', 2600, 3), 1.2],
  rug: [carpet('#ba9480', '#f2cf94', '#5e4550'), 1], rug_blue: [carpet('#274559', '#dcb070', '#73a3a0'), 1], cloth: [weave('#ffffff'), 0.35]
}
const cache = new Map()
export function texture(name, size = 1024) {
  if (cache.has(name)) return cache.get(name)
  const [draw, metres] = RECIPES[name], t = new THREE.CanvasTexture(canvas(['cloth', 'display', 'pleats'].includes(name) ? 256 : Math.min(size, 512), draw))
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { metres }
  cache.set(name, t); return t
}
export const metres = name => RECIPES[name][1]

export function glowSprite() {
  if (cache.has('glow')) return cache.get('glow')
  const t = new THREE.CanvasTexture(canvas(128, (g, S) => { const q = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); q.addColorStop(0, 'rgba(255,220,160,.9)'); q.addColorStop(0.25, 'rgba(255,190,110,.28)'); q.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S) }))
  t.colorSpace = THREE.SRGBColorSpace; cache.set('glow', t); return t
}
