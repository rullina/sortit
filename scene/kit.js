// Small modelling kit: rounded boxes, cylinders and tubes collected into one mesh per material.
// Units are metres. y is up, the front of every model looks at +z, the origin is the middle of its footprint.
import * as THREE from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { texture, metres } from './textures.js'

// ---- materials: [colour, roughness, options]
const M = {
  plaster: ['#ffffff', 0.92, { map: 'plaster' }], pink: ['#ffffff', 0.9, { map: 'pink' }], blue: ['#ffffff', 0.9, { map: 'blue' }], sagewall: ['#ffffff', 0.9, { map: 'sagewall' }],
  tilewall: ['#ffffff', 0.3, { map: 'tile_white' }], tealwall: ['#ffffff', 0.3, { map: 'tile_teal' }], woodwall: ['#ffffff', 0.55, { map: 'pine' }],
  planks_oak: ['#ffffff', 0.42, { map: 'planks_oak' }], planks_walnut: ['#ffffff', 0.42, { map: 'planks_walnut' }], planks_pale: ['#ffffff', 0.45, { map: 'planks_pale' }], parquet: ['#ffffff', 0.4, { map: 'parquet' }],
  terracotta: ['#ffffff', 0.3, { map: 'terracotta' }], tile_white: ['#ffffff', 0.28, { map: 'tile_white' }], tile_grey: ['#ffffff', 0.35, { map: 'tile_grey' }], splash: ['#ffffff', 0.2, { map: 'splash' }],
  cherry: ['#ffffff', 0.35, { map: 'cherry' }], cherry2: ['#c98f78', 0.38, { map: 'cherry' }], oak: ['#ffffff', 0.5, { map: 'oak' }], pine: ['#ffffff', 0.5, { map: 'pine' }], walnut: ['#ffffff', 0.4, { map: 'walnut' }], door: ['#a08072', 0.38, { map: 'cherry' }],
  cut: ['#2f2e36', 0.9], slab: ['#8f8474', 0.95], white: ['#f2f1ec', 0.42], cream: ['#efe6d0', 0.35], ceramic: ['#fbf9f2', 0.12], marble: ['#f3f1ec', 0.16], steel: ['#c4c9cd', 0.32, { metal: 1 }], chrome: ['#e4e7ea', 0.12, { metal: 1 }], brass: ['#d0aa5e', 0.28, { metal: 1 }],
  black: ['#15161b', 0.35], darkmetal: ['#292a30', 0.42, { metal: 0.6 }], ink: ['#22252e', 0.5], screen: ['#0f1622', 0.08], glass: ['#dcecf5', 0.05, { opacity: 0.22 }], smoke: ['#4b4a52', 0.1, { opacity: 0.6 }], frost: ['#e9b45c', 0.25, { opacity: 0.8 }],
  sky: ['#2b3f74', 0.2, { glow: 0.55, own: '#31477c' }], sage: ['#8aa872', 0.9], curtain: ['#6c8448', 0.95, { two: true }], beige: ['#dccaa8', 0.95, { two: true }], sheer: ['#f6f5f0', 0.95, { opacity: 0.5, two: true }],
  leaf: ['#3f7a3a', 0.6, { two: true }], leaf2: ['#6a9a4a', 0.6, { two: true }], trunk: ['#6b4a2e', 0.85], pot: ['#e8e2d6', 0.6], soil: ['#3a2a1e', 1], water: ['#a6d6ee', 0.06],
  orange: ['#ff5b2e', 0.5], orange2: ['#d9451f', 0.55], teal: ['#3f9c90', 0.65], royal: ['#4a68cf', 0.65], lilac: ['#a995d6', 0.65], peach: ['#f4a98d', 0.75], yellow: ['#ffc533', 0.45], grey: ['#8d93a0', 0.6], red: ['#b8433c', 0.6], card: ['#c99a63', 0.9], paperw: ['#f2ead9', 0.85], green: ['#4f8a5b', 0.7],
  duvet: ['#e4e9f1', 0.95, { cloth: true }], linen: ['#ffffff', 0.95, { cloth: true }], sofa: ['#4f6d8c', 0.95, { cloth: true }], sofa2: ['#40597a', 0.95, { cloth: true }], navy: ['#31416f', 0.95, { cloth: true }], wool: ['#d9a15b', 1, { cloth: true }],
  rug: ['#ffffff', 1, { map: 'rug', fit: true }], rug_blue: ['#ffffff', 1, { map: 'rug_blue', fit: true }],
  lamp: ['#fff0c8', 0.4, { lamp: 2.6 }], strip: ['#ffe2b0', 0.4, { lamp: 1.6 }], screenon: ['#5f8fe6', 0.3, { glow: 0.95 }], led: ['#7dffa1', 0.4, { glow: 1.4 }]
}
const made = new Map()
export function material(name) { // a name from the table or any #colour
  if (made.has(name)) return made.get(name)
  const [color, roughness, o = {}] = M[name] || [name, 0.6], m = new THREE.MeshStandardMaterial({ color, roughness, metalness: o.metal || 0 })
  if (o.map) m.map = texture(o.map)
  if (o.cloth) { m.bumpMap = texture('cloth'); m.bumpScale = 0.8 }
  if (o.opacity) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false }
  if (o.two) m.side = THREE.DoubleSide
  if (o.glow || o.lamp) { m.emissive = new THREE.Color(o.own || color); m.emissiveIntensity = o.glow || o.lamp; m.userData.lamp = !!o.lamp }
  m.name = name; made.set(name, m); return m
}
// the same material for one room only, so that its lamps can go out with the room
export function roomLamp(name, room) {
  const key = name + '@' + room
  if (!made.has(key)) { const m = material(name).clone(); m.name = key; m.userData = { lamp: true, room, full: material(name).emissiveIntensity }; made.set(key, m) }
  return made.get(key)
}
export const lampsOf = room => [...made.values()].filter(m => m.userData.room === room)
const repeat = name => { const o = (M[name] || [])[2] || {}; return o.fit ? 0 : o.map ? metres(o.map) : o.cloth ? 0.35 : 1 }

// ---- texture coordinates in metres, projected along the main axis of each face
function project(g, scale) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i += 3) {
    const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2))
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y]
      uv[k * 2] = u / scale; uv[k * 2 + 1] = v / scale
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}
const shapes = new Map()
function shape(key, make) {
  if (!shapes.has(key)) { let g = make(); if (g.index) g = g.toNonIndexed(); shapes.set(key, g) }
  return shapes.get(key).clone()
}

// a plain box minus one hidden face, 0..5 = right, left, top, bottom, front, back
function without(box, face) { if (face == null) return box; const g = box.toNonIndexed(); for (const [k, a] of Object.entries(g.attributes)) g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from([...a.array].filter((_, i) => Math.floor(i / a.itemSize / 6) !== face)), a.itemSize)); return g }

const levels = new WeakMap()
// Stage geometry off-scene. The renderer and raycaster must see the same level on every frame.
export class DetailChange {
  geometry = new Map()
  groups = new Map()

  stage(current, next) {
    const meshes = current.children.filter(o => o.isMesh)
    if (meshes.length !== next.children.length || meshes.some((o, i) => o.material !== next.children[i].material)) {
      throw new Error('Detail levels must preserve material batches')
    }
    meshes.forEach((o, i) => this.geometry.set(o, next.children[i].geometry))
    this.groups.set(current, levels.get(next))
  }

  apply() {
    for (const [mesh, geometry] of this.geometry) {
      mesh.geometry.dispose()
      mesh.geometry = geometry
    }
    for (const [group, lite] of this.groups) levels.set(group, lite)
  }
}
export class Kit {
  static needsDetail(group, lite) { return levels.has(group) && levels.get(group) !== lite }
  constructor(lite = false) { this.lite = lite; this.variable = false; this.parts = new Map(); this.slots = []; this.glows = [] }
  add(geometry, mat, matrix) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry
    if (matrix) g.applyMatrix4(matrix)
    const scale = repeat(mat); if (scale) project(g, scale); else fitTop(g)
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat).push(g); return this
  }
  at(pos, o = {}) {
    const e = new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')
    return new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(...(o.scale || [1, 1, 1])))
  }
  // pos is the middle of the bottom face
  box(w, h, d, pos, mat, o = {}) {
    const r = Math.min(o.r ?? 0.008, 0.48 * Math.min(w, h, d))
    // Keep tilted bevels and ring cross-sections at their original extrema.
    const tilted = o.rx || o.ry || o.rz
    const seg = r > 0.02 && (!this.lite || tilted) ? 3 : 1
    if (r > 0.02 && !tilted) this.variable = true
    const g = r < 0.002 ? shape(`b${w},${h},${d},${o.without ?? ''}`, () => without(new THREE.BoxGeometry(w, h, d), o.without)) : shape(`r${seg}:${w.toFixed(4)},${h.toFixed(4)},${d.toFixed(4)},${r.toFixed(4)}`, () => new RoundedBoxGeometry(w, h, d, seg, r))
    g.translate(0, h / 2, 0); return this.add(g, mat, this.at(pos, o))
  }
  cyl(r, h, pos, mat, o = {}) { // o.top = upper radius, o.axis = 'x' | 'z' lies down around pos
    if (!o.seg) this.variable = true
    const radius = Math.max(r, o.top ?? r)
    const sides = o.seg || (!this.lite ? 28 : radius < 0.02 ? 8 : radius < 0.08 ? 12 : 20)
    const g = shape(`c${r},${o.top ?? r},${h},${sides}`, () => new THREE.CylinderGeometry(o.top ?? r, r, h, sides))
    if (o.axis === 'x') g.rotateZ(-Math.PI / 2); else if (o.axis === 'z') g.rotateX(Math.PI / 2); else g.translate(0, h / 2, 0)
    return this.add(g, mat, this.at(pos, o))
  }
  ball(r, pos, mat, scale = [1, 1, 1]) {
    this.variable = true
    const [sides, rows] = !this.lite ? [24, 16] : r < 0.04 ? [8, 6] : [12, 8]
    return this.add(shape(`s${r},${sides},${rows}`, () => new THREE.SphereGeometry(r, sides, rows)), mat, this.at(pos, { scale }))
  }
  ring(r, t, pos, mat, o = {}) {
    this.variable = true
    const sides = 10, steps = !this.lite ? 40 : r < 0.08 ? 20 : 32
    const g = shape(`t${r},${t},${sides},${steps}`, () => new THREE.TorusGeometry(r, t, sides, steps))
    if (!o.up) g.rotateX(Math.PI / 2)
    return this.add(g, mat, this.at(pos, o))
  }
  lathe(profile, pos, mat, segments = 32) {
    const points = profile.map(([radius, y]) => new THREE.Vector2(radius, y))
    return this.add(new THREE.LatheGeometry(points, segments), mat, this.at(pos))
  }
  tube(points, r, mat, o = {}) {
    const v = points.map(p => new THREE.Vector3(...p)), path = o.straight ? new THREE.CurvePath() : new THREE.CatmullRomCurve3(v, !!o.closed, 'catmullrom', 0.3)
    if (o.straight) for (let k = 0; k < v.length - 1; k++) path.add(new THREE.LineCurve3(v[k], v[k + 1]))
    this.add(new THREE.TubeGeometry(path, o.seg || (o.straight ? (v.length - 1) * 2 : v.length * 8), r, 8, !!o.closed), mat)
    if (!o.closed && o.caps !== false && r > 0.004) for (const p of [v[0], v.at(-1)]) this.ball(r, p.toArray(), mat)
    return this
  }
  quad(a, b, c, d, mat) { // counter-clockwise seen from the front
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return this.add(g, mat)
  }
  curtain(w, h, pos, mat, folds = 6, amp = 0.045) {
    const g = new THREE.PlaneGeometry(w, h, folds * 10, 6), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) / w + 0.5, low = 0.5 - p.getY(i) / h; p.setZ(i, amp * (0.55 + 0.45 * low) * Math.sin(t * folds * 2 * Math.PI)); p.setX(i, p.getX(i) + 0.012 * Math.sin(t * folds * 4 * Math.PI)) }
    g.computeVertexNormals(); g.translate(0, h / 2, 0); return this.add(g, mat, this.at(pos))
  }
  leaves(pos, rx, ry, n, size, seed = 3) {
    let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (const mat of ['leaf', 'leaf2']) {
      const pts = []
      for (let i = 0; i < n / 2; i++) {
        const a = r() * 6.283, u = r() * 2 - 1, k = Math.cbrt(r()), q = Math.sqrt(1 - u * u) * k
        const m = this.at([pos[0] + q * Math.cos(a) * rx, pos[1] + u * k * ry, pos[2] + q * Math.sin(a) * rx], { ry: r() * 6.283, rx: (r() - 0.5) * 2 }), z = size * (0.7 + r() * 0.55)
        const [A, B, C, D] = [[0, 0, -z], [z * 0.48, z * 0.12, 0], [0, 0, z], [-z * 0.48, z * 0.12, 0]].map(p => new THREE.Vector3(...p).applyMatrix4(m).toArray())
        pts.push(...A, ...B, ...C, ...A, ...C, ...D)
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); this.add(g, mat)
    }
    return this
  }
  glow(pos, size = 0.5) { this.glows.push({ pos, size }); return this }
  // a surface things can stand on: middle of the surface, width, depth and free height
  slot(place, pos, w, d, h = 0.4, o = {}) { if (place) this.slots.push({ place, pos, w, d, h, ...o }); return this }

  group(room) {
    const G = new THREE.Group()
    for (const [name, list] of this.parts) {
      const m = material(name), mesh = new THREE.Mesh(mergeGeometries(list), m.userData.lamp && room ? roomLamp(name, room) : m)
      mesh.castShadow = !m.transparent && !m.userData.lamp; mesh.receiveShadow = !m.transparent; G.add(mesh)
    }
    if (this.variable) levels.set(G, this.lite)
    return G
  }
}
function fitTop(g) { // stretch one picture over the whole piece, used for rugs
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - b.min.x) / (b.max.x - b.min.x); uv[i * 2 + 1] = (p.getZ(i) - b.min.z) / (b.max.z - b.min.z) }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}
