// W04 · The home in 3D. Draws a layout and the things in it, moves the camera, turns room lights on and off.
// It never decides where anything is: places come from the inventory, the scene only shows them.
import * as THREE from 'three'
import { MapControls } from './vendor/MapControls.js'
import { placement, sharedPiece, linkPoint, focusElevation, laptopOpen } from './props/siting.js'
import { Kit, DetailChange, material, lampsOf } from './kit.js'
import { BUILD, sizeOf } from './furniture.js'
import { buildThing, footprint } from './things.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
import { glowSprite } from './textures.js'
import { roomAt, bounds, middle, collision, isObstacle } from './plan.js'
import { frame, SENSOR } from './shoot.js'
import { person, cameraRig, lightRig, TONES } from './rigs.js'

const MANY = 120 // things on show, after which they are drawn together
export const TALL = 2.5, LOW = 1.12
const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
const HALTON = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }

export function createViewer(host, options = {}) {
  const layout = options.layout, hooks = options, calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'Объёмная модель квартиры. Стрелки двигают, плюс и минус меняют масштаб'); host.append(canvas)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  const info = renderer.getContext().getExtension('WEBGL_debug_renderer_info'), gpu = info ? renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL) : ''
  const soft = /swiftshader|llvmpipe|software/i.test(gpu); let lite = options.quality === 'lite', samples = options.samples ?? (soft ? 0 : lite ? 28 : 64)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = lite ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#13172c')
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 120), controls = new MapControls(camera, canvas)
  Object.assign(controls, { enableDamping: !calm, dampingFactor: 0.12, minDistance: 2.2, maxDistance: 46, maxPolarAngle: 1.36, zoomToCursor: true, screenSpacePanning: false })
  const world = new THREE.Group(), wallsG = new THREE.Group(), furnG = new THREE.Group(), thingsG = new THREE.Group(), marks = new THREE.Group(); world.add(wallsG, furnG, thingsG, marks); scene.add(world)
  const box = bounds(layout.rooms.flatMap(r => r.rects)), centre = V((box[0] + box[2]) / 2, 0, (box[1] + box[3]) / 2), spanXZ = Math.max(box[2] - box[0], box[3] - box[1])

  // ---- light: a cold evening sky for everyone, one warm lamp per room
  const hemi = new THREE.HemisphereLight('#8ea6ff', '#2a2036', 0.62); scene.add(hemi)
  const sunLike = (color, intensity, size) => { const l = new THREE.DirectionalLight(color, intensity); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.025; l.shadow.autoUpdate = false; const r = spanXZ * 0.78; Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 }); l.target.position.copy(centre); scene.add(l, l.target); return l }
  const moon = sunLike('#9dbcff', 1.25, soft ? 1024 : 2048), dome = sunLike('#8ea6ff', 0, 1024)
  const MOON = V(-0.62, 1, 0.5).normalize(); moon.position.copy(centre).addScaledVector(MOON, 24); dome.position.copy(centre).addScaledVector(V(0, 1, 0.01), 24)
  const rooms = new Map()
  layout.rooms.forEach((r, i) => {
    const m = middle(r), at = r.lamp || [m[0], m[1], 2.0], l = new THREE.PointLight(r.tint || '#ffbd7c', 0, r.reach || 7, 1.7)
    l.position.set(at[0], at[2], at[1]); l.castShadow = i < 8; l.shadow.mapSize.set(soft ? 256 : 512, soft ? 256 : 512); l.shadow.bias = -0.004; l.shadow.normalBias = 0.03; l.shadow.radius = 3; l.shadow.camera.near = 0.08; l.shadow.autoUpdate = false; scene.add(l)
    rooms.set(r.id, { room: r, light: l, home: l.position.clone(), power: r.power ?? 15, level: 1, want: 1, glows: [] })
  })
  const env = new THREE.Scene(); env.background = new THREE.Color('#101736')
  for (const [c, k, p, s] of [['#ffcf96', 3, [4, 6, 3], 5], ['#7f98ff', 2.4, [-7, 4, -3], 6], ['#ffffff', 1.2, [0, 9, -5], 5]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); q.position.set(...p); q.lookAt(0, 0, 0); env.add(q) }
  const pm = new THREE.PMREMGenerator(renderer), envMap = pm.fromScene(env, 0.03).texture; scene.environment = envMap; pm.dispose()
  const setEnv = k => { scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = o.material.metalness > 0.4 ? 1.5 : k }) }

  // ---- ground: a pool of blue light around the house
  { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), q = g.createRadialGradient(256, 256, 30, 256, 256, 256); q.addColorStop(0, '#3a4675'); q.addColorStop(0.28, '#2b345c'); q.addColorStop(0.62, '#1b2140'); q.addColorStop(1, '#13172c'); g.fillStyle = q; g.fillRect(0, 0, 512, 512)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(spanXZ * 4.4, spanXZ * 4.4), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.3, 1.3, 1.3) })); pool.rotation.x = -Math.PI / 2; pool.position.copy(centre).setY(-0.24); scene.add(pool)
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(spanXZ * 4, spanXZ * 4), new THREE.ShadowMaterial({ opacity: 0.6, color: '#02040c' })); sh.rotation.x = -Math.PI / 2; sh.position.copy(centre).setY(-0.235); sh.receiveShadow = true; scene.add(sh) }

  // ---- floors, walls, doors
  const floors = [], tall = []; let skin = layout // the finish may change, the shape does not
  const floorOf = r => { const f = new Kit(); r.rects.forEach(([a, b, c, d]) => f.box(c - a, 0.02, d - b, [(a + c) / 2, -0.02, (b + d) / 2], r.floor || 'planks_oak', { r: 0 })); const g = f.group(); g.traverse(o => { o.userData.room = r.id }); return g }
  { const k = new Kit()
    layout.rooms.forEach(r => r.rects.forEach(([a, b, c, d]) => k.box(c - a + 0.24, 0.2, d - b + 0.24, [(a + c) / 2, -0.225, (b + d) / 2], 'slab', { r: 0 })))
    for (const g of layout.gaps || []) { const [a, b, c, d] = g.r; k.box(c - a, 0.02, d - b, [(a + c) / 2, -0.017, (b + d) / 2], g.mat || 'oak', { r: 0 }) }
    const rest = k.group(); wallsG.add(rest)
    for (const r of layout.rooms) { const g = floorOf(r); floors.push(g); wallsG.add(g) } }
  let capN = 0
  function wallPiece(k, w, top) { // everything of one wall up to height `top`
    const [a, b, c, d] = w.r, alongX = c - a >= d - b, len = alongX ? c - a : d - b, th = alongX ? d - b : c - a, mats = Array.isArray(w.mat) ? w.mat : [w.mat || 'plaster', w.mat || 'plaster']
    const put = (from, to, y0, y1) => { // two leaves, so that each room keeps its own wallpaper. Their touching faces are left out: they flicker through the cap
      const h = Math.min(y1, top) - y0; if (h <= 0.001 || to - from <= 0.001) return
      ;[-1, 1].forEach((s, i) => { let u = from; for (const [end, mat] of Array.isArray(mats[i]) ? mats[i] : [[len, mats[i]]]) { const v = Math.min(to, end); if (v - u < 0.001) continue; const m = (u + v) / 2, off = s * th / 4; if (alongX) k.box(v - u, h, th / 2, [a + m, y0, (b + d) / 2 + off], mat, { r: 0, without: s < 0 ? 4 : 5 }); else k.box(th / 2, h, v - u, [(a + c) / 2 + off, y0, b + m], mat, { r: 0, without: s < 0 ? 0 : 1 }); u = v } })
    }
    const cap = (from, to, y) => { const m = (from + to) / 2, e = 0.006 + 0.00015 * (capN++ % 30); if (alongX) k.box(to - from + 0.012, 0.012 + e, th + 0.012, [a + m, y - 0.004, (b + d) / 2], 'cut', { r: 0 }); else k.box(th + 0.012, 0.012 + e, to - from + 0.012, [(a + c) / 2, y - 0.004, b + m], 'cut', { r: 0 }) }
    const wins = [...(w.windows || [])].sort((p, q) => p.from - q.from); let x = 0
    for (const o of wins) {
      const sill = o.sill ?? 0.85, head = o.head ?? 2.2; put(x, o.from, 0, top); if (o.from > x) cap(x, o.from, top); put(o.from, o.to, 0, sill); if (top > head) { put(o.from, o.to, head, top); cap(o.from, o.to, top) }
      const y1 = Math.min(head, top), mid = (o.from + o.to) / 2, L = o.to - o.from, n = o.panes || 2
      const bar = (u, l, y, h, t = 0.05, m = 'white') => alongX ? k.box(l, h, t, [a + u, y, (b + d) / 2], m, { r: 0.004 }) : k.box(t, h, l, [(a + c) / 2, y, b + u], m, { r: 0.004 })
      bar(mid, L + 0.04, sill - 0.02, 0.03, th + 0.1); bar(mid, L, sill + 0.01, 0.045); if (top >= head) bar(mid, L, head - 0.045, 0.045)
      for (let i = 0; i <= n; i++) bar(o.from + 0.022 + (L - 0.044) * i / n, 0.044, sill, y1 - sill)
      bar(mid, L, sill, y1 - sill, 0.008, o.clear ? 'glass' : 'sky'); x = o.to
    }
    put(x, len, 0, top); if (len > x) cap(x, len, top)
  }
  let lowG = null; const leaves = [], isLow = w => (w.h ?? LOW) <= LOW + 0.01, raise = w => { const cut = new Kit(), full = new Kit(); wallPiece(cut, w, LOW); wallPiece(full, w, w.h); return { cut: cut.group(), full: full.group() } }
  { const low = new Kit()
    layout.walls.forEach((w, i) => {
      const h = w.h ?? LOW
      if (isLow(w)) { wallPiece(low, w, h); return }
      const [a, b, c, d] = w.r, mid = V((a + c) / 2, 0, (b + d) / 2), out = c - a >= d - b ? V(0, 0, mid.z < centre.z ? -1 : 1) : V(mid.x < centre.x ? -1 : 1, 0, 0), T = { id: w.id || 'w' + i, i, ...raise(w), mid, out, up: 1, want: 1, h, with: [] }
      wallsG.add(T.cut, T.full); T.cut.visible = false; tall.push(T)
    })
    for (const d of layout.doors || []) { // hinge, closed direction, opening angle
      const k = new Kit(), h = LOW - 0.03, w = d.w || 0.8; k.box(w, h, 0.04, [w / 2, 0.01, 0], d.mat || 'door', { r: 0.006 }); if (d.glass !== false) k.box(w - 0.2, h * 0.5, 0.046, [w / 2, h * 0.44, 0], 'frost', { r: 0.004 }); for (const z of [-1, 1]) k.cyl(0.011, 0.1, [w - 0.09, h * 0.4, z * 0.045], 'brass', { axis: 'x' })
      const g = k.group(); g.position.set(d.at[0], 0, d.at[1]); g.rotation.y = ({ e: 0, n: 90, w: 180, s: 270 }[d.dir] + (d.open || 0)) * Math.PI / 180; wallsG.add(g); leaves.push(g)
    }
    lowG = low.group(); wallsG.add(lowG) }

  const free = g => { wallsG.remove(g); g.traverse(o => o.geometry && o.geometry.dispose()) }
  function setFinish(next) { // other paint and other floors in the same rooms
    if (next === skin) return; const was = skin, other = (a, b) => JSON.stringify(a) !== JSON.stringify(b); skin = next
    next.rooms.forEach((r, i) => { if (r.floor !== was.rooms[i].floor) { free(floors[i]); floors[i] = floorOf(r); wallsG.add(floors[i]) } })
    const changed = next.walls.map((w, i) => other(w.mat, was.walls[i].mat)); if (changed.some((c, i) => c && isLow(next.walls[i]))) { const k = new Kit(); next.walls.filter(isLow).forEach(w => wallPiece(k, w, w.h ?? LOW)); free(lowG); lowG = k.group(); wallsG.add(lowG) }
    for (const T of tall) if (changed[T.i]) { const g = raise(next.walls[T.i]); g.cut.visible = T.cut.visible; g.full.visible = T.full.visible; g.full.scale.copy(T.full.scale); free(T.cut); free(T.full); Object.assign(T, g); wallsG.add(T.cut, T.full) }
    if (inner && changed.some(Boolean)) { free(inner); inner = null; if (through) dress(true) } setEnv(0.35); shadows()
  }

  // ---- furniture
  const furniture = new Map(), slots = new Map(); let draft = null
  function place(F) { const f = F.f; F.group.position.set(f.at[0], f.z || 0, f.at[1]); F.group.rotation.y = (f.rot || 0) * Math.PI / 180; F.group.updateMatrixWorld(true) }
  function build(f0) {
    const f = { ...f0 }, make = BUILD[f.type]; if (!make) { console.warn('Unknown furniture', f.type); return }
    const k = new Kit(lite), room = f.room || roomAt(layout, ...f.at), R = rooms.get(room); make(k, f, sizeOf(f)); const group = k.group(room)
    for (const q of k.glows) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(...q.pos); s.scale.setScalar(q.size); group.add(s); if (R) R.glows.push(s) }
    group.traverse(o => { o.userData.furniture = f.id }); const F = { f, src: JSON.stringify([f0.type, f0.size, f0.shelves, f0.place]), home: { at: [...f.at], rot: f.rot || 0 }, group, slots: k.slots, room }; furnG.add(group); furniture.set(f.id, F); place(F)
    if (f.on) { const T = tall.find(t => t.id === f.on); if (T) T.with.push(group) }
    for (const s of k.slots) { if (!slots.has(s.place)) slots.set(s.place, []); slots.get(s.place).push({ ...s, F }) }
  }
  layout.furniture.forEach(build)
  function unbuild(id) {
    const F = furniture.get(id), R = rooms.get(F.room); furniture.delete(id); furnG.remove(F.group); F.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); if (R && o.isSprite) R.glows = R.glows.filter(s => s !== o) })
    for (const T of tall) T.with = T.with.filter(g => g !== F.group); for (const [p, list] of slots) { const left = list.filter(s => s.F !== F); left.length ? slots.set(p, left) : slots.delete(p) }
  }
  function setFurniture(list) { // the real furniture changed: rebuild only what is different
    const next = new Map(list.map(f => [f.id, f])); let touched = false
    for (const [id, F] of [...furniture]) { const f = next.get(id); if (!f || F.src !== JSON.stringify([f.type, f.size, f.shelves, f.place])) { unbuild(id); touched = true } }
    for (const f of list) { const F = furniture.get(f.id), rot = f.rot || 0; if (!F) { build(f); touched = true } else if (F.home.at[0] !== f.at[0] || F.home.at[1] !== f.at[1] || F.home.rot !== rot) { F.home = { at: [...f.at], rot }; F.f.at = [...f.at]; F.f.rot = rot; place(F); touched = true } if (F) F.f.label = f.label }
    if (!touched) return; if (detail) detail = updateDetail(); if (draft && !furniture.has(draft.pick)) draft.pick = null
    setThings(state); if (draft) { tint(); hooks.onDraft && hooks.onDraft(draftState()) } applyLights(); shadows()
  }
  for (const s of layout.spots || []) { if (!slots.has(s.place)) slots.set(s.place, []); slots.get(s.place).push({ pos: [s.at[0], s.z || 0, s.at[1]], w: s.w || 0.5, d: s.d || 0.5, h: s.h || 2, F: null }) }
  setEnv(0.35)

  // ---- things
  const things = new Map(); let state = { items: [], places: [] }, homeOf = new Map(), mountPairs = []
  const placeOf = id => state.places.find(p => p.id === id)
  function slotWorld(s) { const p = V(...s.pos), m = s.F ? s.F.group.matrixWorld : new THREE.Matrix4(); return { p: p.applyMatrix4(m), ry: s.F ? s.F.group.rotation.y : 0 } }
  function appearance(a) {
    const h = a.o.look === 'stand' ? Math.min(1.35, a.s.h - (a.clearance || 0)) : undefined
    return { h, open: laptopOpen(a.o, a.s.h, a.k), lite }
  }
  function mountPoint(host, position = host.group.position) {
    const { h: height } = appearance(host.to)
    return position.clone().add(V(0, height * host.scale, 0))
  }

  function followMount(part, host) {
    part.group.position.copy(mountPoint(host))
    part.group.rotation.y = host.group.rotation.y
  }

  function setThings(next) {
    const hadPoint = last.item && things.has('item:' + last.item)
    state = next; const groups = new Map(), wanted = new Map()
    const add = (o, place, kind) => { if (!placement(place, slots, rooms)) return; if (!groups.has(place)) groups.set(place, []); groups.get(place).push({ ...o, kind }) }
    for (const p of next.places) if (p.look) add(p, p.parent, 'place')
    const mounted = next.items.filter(i => i.mount)
    for (const i of next.items) if (!i.mount) add(i, i.place, 'item')
    for (const [place, list] of groups) {
      arrange(slots.get(place)[0], list).forEach(a => wanted.set(a.o.kind + ':' + a.o.id, a))
    }
    for (const i of mounted) {
      const host = wanted.get('item:' + i.mount)
      // Only a rendered stand can carry the part. Leave a disputed or conflicting mount empty.
      if (host?.o.look !== 'stand' || host.o.place !== i.place ||
          mounted.some(other => other !== i && other.mount === i.mount)) continue
      const nominal = footprint({ look: 'head' })[2]
      const clearance = THREE.MathUtils.clamp(footprint(i)[2], nominal * 0.45, nominal * 2.2)
      if (host.s.h <= clearance) continue
      host.clearance = clearance
      wanted.set('item:' + i.id, { o: { ...i, kind: 'item' }, s: host.s, k: host.k })
    }
    let changed = false; const drop = T => { stopFlight(T.group); thingsG.remove(T.group); T.group.traverse(o => o.geometry && o.isMesh && o.geometry.dispose()); changed = true }
    for (const [key, T] of things) if (!wanted.has(key)) { drop(T); things.delete(key) }
    mountPairs = []
    for (const [key, a] of wanted) {
      const { h, open } = appearance(a)
      const sign = [a.o.look, a.o.color, a.o.sizeMm, h, open].join(); let T = things.get(key)
      if (!T || T.sign !== sign) { if (T) drop(T); changed = true; const g = new THREE.Group(); g.add(buildThing(a.o, { h, open, lite })); g.traverse(o => { o.userData.thing = { kind: a.o.kind, id: a.o.id }; if (o.material) o.material.envMapIntensity = o.material.metalness > 0.4 ? 1.5 : 0.35 }); thingsG.add(g); T = { group: g, sign, fresh: true }; things.set(key, T) }
      changed ||= T.to?.o.mount !== a.o.mount
      T.to = a
      if (a.o.mount) {
        const host = things.get('item:' + a.o.mount)
        const goal = mountPoint(host)
        changed ||= T.scale !== a.k || !T.group.position.equals(goal) || T.group.rotation.y !== host.group.rotation.y
        T.scale = a.k; T.group.scale.setScalar(a.k)
        stopFlight(T.group); followMount(T, host); T.fresh = false
        mountPairs.push({ part: T, host })
        continue
      }
      const { p, ry } = slotWorld(a.s), off = V(a.x, 0, a.z).applyAxisAngle(V(0, 1, 0), ry), goal = p.add(off)
      if (T.scale !== a.k || T.group.position.distanceTo(goal) > 0.001 || Math.abs(T.group.rotation.y - ry - (a.o.turn || 0)) > 0.001) changed = true
      T.scale = a.k; T.group.scale.setScalar(a.k); T.group.rotation.y = ry + (a.o.turn || 0)
      if (T.fresh || calm || draft || T.group.position.distanceTo(goal) <= 0.01) {
        stopFlight(T.group)
        T.group.position.copy(goal)
        T.fresh = false
      } else fly(T.group, goal)
    }
    homeOf = new Map(next.items.filter(i => !i.mount || !placement(i.place, slots, rooms)).map(i => [i.id, i.place])); bundle(changed)
    if (lastMark) highlight(lastMark)
    if (hadPoint && !things.has('item:' + last.item)) focus(last)
    if (cables.length) setCables(cables)
    shadows(); touch()
  }
  // Hundreds of things would be thousands of draws for every shadow sample. At rest they are drawn as one mesh for each material.
  // The single groups stay for picking, and are drawn themselves while they fly or while furniture is being moved.
  let bulk = null
  const batchKey = o => o.material.uuid + o.castShadow
  function bundle(changed) {
    const want = !draft && things.size > MANY
    if (detail && (changed || want !== !!bulk)) detail = updateDetail()
    if (want === !!bulk && !(want && changed)) return
    if (bulk) { bulk.children.forEach(m => m.geometry.dispose()); world.remove(bulk); bulk = null }
    const flying = new Set(anims.map(a => a.obj))
    for (const { part, host } of mountPairs) if (flying.has(host.group)) flying.add(part.group)
    for (const T of things.values()) T.group.visible = !want || flying.has(T.group); if (!want) return
    const by = new Map(); bulk = new THREE.Group()
    for (const T of things.values()) if (!T.group.visible) { T.group.updateMatrixWorld(true); T.group.traverse(o => { if (!o.isMesh) return; const key = batchKey(o); if (!by.has(key)) by.set(key, { o, list: [] }); by.get(key).list.push(o.geometry.clone().applyMatrix4(o.matrixWorld)) }) }
    for (const { o, list } of by.values()) { const m = new THREE.Mesh(mergeGeometries(list), o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; bulk.add(m); list.forEach(g => g.dispose()) }
    world.add(bulk)
  }
  // Keep the old batches visible during a quality switch. A placement change supersedes this work.
  function* refreshBatches(change, changedBatches) {
    const by = new Map()
    for (const T of things.values()) if (!T.group.visible) {
      T.group.traverse(o => {
        if (!o.isMesh) return
        const key = batchKey(o)
        if (!changedBatches.has(key)) return
        if (!by.has(key)) by.set(key, [])
        by.get(key).push(o)
      })
      yield
    }
    for (const [key, meshes] of by) {
      const list = []
      for (const o of meshes) {
        list.push((change.geometry.get(o) || o.geometry).clone().applyMatrix4(o.matrixWorld))
        yield
      }
      const m = bulk.children.find(o => batchKey(o) === key)
      change.geometry.set(m, mergeGeometries(list))
      yield
    }
  }
  function arrange(s, list) { // rows of things on one shelf; if they do not fit, everything gets a little smaller
    for (let k = 1; k > 0.3; k -= 0.07) {
      const out = []; let x = 0, z = 0, row = 0, ok = true, line = []; const flush = () => { const used = x - 0.025; line.forEach(a => { a.x += (s.w - used) / 2 - s.w / 2 }); line = [] }
      for (const o of list) {
        const [w, d, h] = footprint(o).map(v => v * k), kk = Math.min(k, k * Math.min(1, (s.h || 9) / h)); if (x + w > s.w + 1e-6 && x > 0) { flush(); z += row + 0.02; x = 0; row = 0 }
        if (w > s.w || z + d > s.d + 1e-6) ok = false
        const a = { o, s, x: x + w / 2, z: z + d / 2, k: o.look === 'stand' ? k : kk }; out.push(a); line.push(a); x += w + 0.025; row = Math.max(row, d)
      }
      flush(); const depth = z + row; out.forEach(a => { a.z += (s.d - depth) / 2 - s.d / 2 })
      if (ok || k <= 0.38) return out
    }
    return []
  }
  // where to look for a place: exact spot, or the piece of furniture or room when only that much is known
  function spotOf(place) {
    for (let id = place, depth = 0; id && depth <= state.places.length; depth++) {
      const room = rooms.get(id)
      if (room) { const m = middle(room.room); return { p: V(m[0], 0.1, m[1]), ry: 0, exact: false, room: id } }
      const s = placement(id, slots, rooms)
      if (s && !depth) return { ...slotWorld(s), exact: true, F: s.F }
      const body = things.get('place:' + id)
      if (body) {
        const h = footprint(body.to.o)[2] * body.scale
        return { p: body.group.position.clone().add(V(0, h / 2, 0)), ry: body.group.rotation.y, exact: false, inside: true }
      }
      const children = state.places.filter(q => q.parent === id).flatMap(q => slots.get(q.id) || [])
      const F = sharedPiece(slots.get(id)) || sharedPiece(children)
      if (F) return { p: F.group.position.clone().add(V(0, sizeOf(F.f)[2] / 2, 0)), ry: F.group.rotation.y, exact: false, F }
      id = placeOf(id)?.parent
    }
    return null
  }
  function whereIs(id, destination = false) {
    const T = things.get('item:' + id)
    if (!T) return spotOf(homeOf.get(id))
    const [w, d, h] = footprint(T.to.o)
    const host = T.to.o.mount && things.get('item:' + T.to.o.mount)
    const end = destination && host && anims.find(a => a.obj === host.group)?.b
    const foot = end ? mountPoint(host, end) : T.group.position.clone()
    const height = T.to.o.look === 'stand' ? appearance(T.to).h : h
    return { foot, size: Math.max(w, d) * T.scale * 0.62 + 0.03,
      p: foot.clone().add(V(0, height * T.scale, 0)), ry: T.group.rotation.y, exact: true, F: T.to.s.F }
  }
  function roomOf(place) { for (let p = place, n = 0; p && n < 20; n++) { if (rooms.has(p)) return p; const s = slots.get(p); if (s && s[0].F && s[0].F.room) return s[0].F.room; if (s) { const r = roomAt(layout, s[0].pos[0], s[0].pos[2]); if (r) return r } p = (placeOf(p) || {}).parent } return null }

  // ---- marks: search beam, soft frame around a cabinet, route, cables
  const spot = new THREE.PointLight('#ffd9a8', 0, 2.4, 1.8); scene.add(spot)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.2, 3.4, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform float k;void main(){gl_FragColor=vec4(1.,.76,.42,1.)*pow(1.-h,1.3)*smoothstep(0.,.2,h)*1.1*k;}' })); beam.visible = false; marks.add(beam)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), new THREE.MeshBasicMaterial({ color: '#ffc478', transparent: true, depthTest: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 5; marks.add(ring)
  let frame3 = null, target = null, routeG = null, cablesG = null, cables = []
  function highlight(what) { // { item } or { place } or null
    if (frame3) { marks.remove(frame3); frame3.traverse(o => { o.geometry.dispose(); o.material.dispose() }); frame3 = null } target = what && (what.item ? whereIs(what.item) : spotOf(what.place)); beam.visible = ring.visible = !!(target && target.exact)
   spot.position.copy(target ? target.p : V(0, -9, 0)).add(target ? V(Math.sin(target.ry) * 0.75, 0.35, Math.cos(target.ry) * 0.75) : V(0, 0, 0)); spot.intensity = target && !target.room ? 1.5 : 0;
    if (target && target.exact) { const s = target.size || 0.14; beam.position.copy(target.p).add(V(0, 1.7, 0)); ring.position.copy(target.foot || target.p).add(V(0, 0.004, 0)); ring.scale.setScalar(s) }
    else if (target && target.F) { const [w, d, h] = sizeOf(target.F.f), e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.06, h + 0.06, d + 0.06)), new THREE.LineBasicMaterial({ color: '#ffc478', transparent: true, depthTest: false })); e.position.copy(target.F.group.position).add(V(0, h / 2, 0)); e.rotation.copy(target.F.group.rotation); e.renderOrder = 5; const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, d + 0.05), new THREE.MeshBasicMaterial({ color: '#ffb454', transparent: true, opacity: 0.1, depthWrite: false })); e.add(f); marks.add(e); frame3 = e }
    touch(); return target
  }
  function setRoute(legs) {
    if (routeG) { marks.remove(routeG); routeG = null }
    if (legs && legs.length) { routeG = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: '#ffb454', transparent: true, opacity: 0.95 }), dot = new THREE.CapsuleGeometry(0.026, 0.09, 3, 8); dot.rotateX(Math.PI / 2)
      const pts = []; for (const leg of legs) { const c = new THREE.CatmullRomCurve3(leg.map(([x, y]) => V(x, 0.05, y))), L = c.getLength(), n = Math.max(1, Math.round(L / 0.24)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; pts.push([c.getPointAt(t), c.getTangentAt(t)]) } }
      const im = new THREE.InstancedMesh(dot, mat, pts.length), o = new THREE.Object3D(); pts.forEach(([p, t], i) => { o.position.copy(p); o.lookAt(p.clone().add(t)); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }); im.frustumCulled = false; routeG.add(im); marks.add(routeG) }
    touch()
  }
  function setCables(list) { // [{ id, from: item, to: item, color, dim, hot, path: plan points along the floor }]
    if (cablesG) { cablesG.traverse(o => { if (o.isMesh) { if (o.material.isMeshStandardMaterial) o.geometry.dispose(); o.material.dispose() } }); marks.remove(cablesG); cablesG = null } cables = list || []
    if (cables.length) { cablesG = new THREE.Group(); cables.forEach((c, i) => {
      const p = linkPoint(whereIs(c.from)), q = linkPoint(whereIs(c.to))
      if (!p || !q) return
      const s = (i - (cables.length - 1) / 2) * 0.05, d = q.clone().sub(p).setY(0), L = d.length(); d.normalize(); const n = V(-d.z, 0, d.x).multiplyScalar(s + 0.04)
      const near = L < 0.9 && Math.abs(p.y - q.y) < 0.25, along = c.path && c.path.filter((r, j, all) => j && j < all.length - 1).map(([x, y]) => V(x, 0.02, y)), pts = along ? [p, V(p.x, 0.04, p.z), ...along, V(q.x, 0.04, q.z), q] : near ? [p, p.clone().lerp(q, 0.3).add(n).setY(Math.min(p.y, q.y) + 0.01), p.clone().lerp(q, 0.7).add(n).setY(Math.min(p.y, q.y) + 0.01), q] : [p, p.clone().addScaledVector(d, 0.16).add(n).setY(p.y * 0.55), p.clone().addScaledVector(d, Math.min(0.4, L * 0.25)).add(n).setY(0.02), q.clone().addScaledVector(d, -Math.min(0.4, L * 0.25)).add(n).setY(0.02), q.clone().addScaledVector(d, -0.16).add(n).setY(q.y * 0.55), q]
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4), along ? Math.min(600, pts.length * 8) : 60, c.hot ? 0.017 : 0.011, 8), new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.5, emissive: c.color, emissiveIntensity: c.hot ? 0.9 : 0.35, transparent: !!c.dim, opacity: c.dim ? 0.25 : 1 })); m.userData.cable = c.id; m.castShadow = !c.dim; cablesG.add(m)
      if (!c.dim) { const g = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: c.color, transparent: true, opacity: c.hot ? 0.5 : 0.22, depthTest: false, depthWrite: false })); g.renderOrder = 4; g.userData.cable = c.id; cablesG.add(g) } }) // seen through furniture, or half of every cable would be lost behind it
     ; marks.add(cablesG) }
    shadows(); touch()
  }

  // ---- a planned shoot: the person, the camera and the lights are only a drawing, the real things stay where they are
  let shoot = null, through = false, inner = null, preview = null, stale = false; const eye = new THREE.PerspectiveCamera(40, 16 / 9, 0.12, 60), rigs = new Map(), guides = new THREE.Group(), finder = document.createElement('div'); finder.className = 'finder'; finder.hidden = true; host.append(finder); guides.renderOrder = 6
  const plan3 = (p, y) => V(p[0], y, p[1])
  function innerWalls() { // indoors walls are full height, with a ceiling: the camera must not look over them
    const k = new Kit(), H = Math.max(TALL, ...layout.walls.map(w => w.h || 0)); skin.walls.forEach(w => { if (isLow(w)) wallPiece(k, w, H) }); for (const { r: [a, b, c, d] } of layout.gaps || []) k.box(c - a, H - 2.05, d - b, [(a + c) / 2, 2.05, (b + d) / 2], 'plaster', { r: 0 })
    const g = k.group(), c = new Kit(); layout.rooms.forEach(r => r.rects.forEach(([a, b, e, d]) => c.box(e - a + 0.24, 0.04, d - b + 0.24, [(a + e) / 2, H, (b + d) / 2], 'white', { r: 0 }))); const top = c.group(); top.traverse(o => { o.castShadow = false }); g.add(top); g.visible = false; wallsG.add(g); setEnv(0.35); return g
  }
  function dress(on) { // the home as the shooting camera sees it, and back
    inner ||= innerWalls(); inner.visible = on; lowG.visible = !on; marks.visible = !on; guides.visible = !on; const c = rigs.get('cam'); if (c) c.group.visible = !on
    for (const g of leaves) g.scale.y = on ? 2.03 / (LOW - 0.03) : 1
    for (const T of tall) { const up = on ? 1 : T.up; T.full.visible = up > 0; T.cut.visible = up === 0; T.full.scale.y = Math.max(0.01, LOW / T.h + (1 - LOW / T.h) * up); for (const g of T.with) g.visible = up > 0.6 }
  }
  const look3 = (o, p) => { o.updateWorldMatrix(true, false); o.lookAt(p) }
  function setShoot(plan, pick) {
    if (!plan && drag?.rig) clearPointer()
    if (!plan) { if (!shoot) return; if (through) { through = false; finder.hidden = true; controls.enabled = true } for (const r of rigs.values()) dropRig(r); rigs.clear(); guides.clear(); scene.remove(guides); shoot = null; dress(false); for (const R of rooms.values()) R.light.visible = true; shadows(); return }
    if (!shoot) scene.add(guides)
    shoot = { plan, pick }; const f = frame(plan), S = plan.subject, C = plan.cam, face = plan3(S.pos, f.eye), want = new Map([['subject', S.pose], ['cam', 'c' + C.height], ...plan.lights.map(l => [l.id, l.height + l.tone])]), here = roomAt(layout, ...S.pos)
    for (const [id, r] of rigs) if (want.get(id) !== r.key) { dropRig(r); rigs.delete(id) }
    for (const [id, key] of want) if (!rigs.has(id)) { const l = plan.lights.find(q => q.id === id), group = id === 'subject' ? person(S.pose) : id === 'cam' ? cameraRig(C.height) : lightRig(l.height, l.tone), r = { id, key, group }; group.traverse(o => { o.userData.shoot = id; if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = o.material.metalness > 0.4 ? 1.5 : 0.35 }); scene.add(group); rigs.set(id, r)
      if (l) { const s = new THREE.SpotLight(TONES[l.tone] || TONES.day, 1, 9, 0.86, 0.85, 1.9); s.castShadow = plan.lights.indexOf(l) < 3; s.shadow.mapSize.set(soft ? 512 : 1024, soft ? 512 : 1024); s.shadow.bias = -0.002; s.shadow.normalBias = 0.02; s.shadow.radius = 4; s.shadow.camera.near = 0.15; s.shadow.autoUpdate = false; scene.add(s, s.target); r.spot = s } }
    const s = rigs.get('subject').group, c = rigs.get('cam').group; s.position.copy(plan3(S.pos, 0)); s.rotation.y = Math.atan2(C.pos[0] - S.pos[0], C.pos[1] - S.pos[1]); c.position.copy(plan3(C.pos, 0)); look3(c.userData.top, plan3(S.pos, f.aim))
    for (const l of plan.lights) { const r = rigs.get(l.id), g = r.group; g.position.copy(plan3(l.pos, 0)); look3(g.userData.top, face); const n = face.clone().sub(plan3(l.pos, l.height)).normalize(); r.home = plan3(l.pos, l.height).addScaledVector(n, 0.06); r.spot.position.copy(r.home); r.spot.target.position.copy(face); r.spot.target.updateMatrixWorld(); r.spot.intensity = 15 * l.power; g.userData.face.material.emissiveIntensity = 0.5 + 2.4 * l.power }
    eye.position.copy(plan3(C.pos, C.height)); eye.lookAt(plan3(S.pos, f.aim)); eye.updateMatrixWorld()
    guides.clear(); const ray3 = (pts, color, o) => { const q = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: o, depthTest: false })); q.renderOrder = 6; guides.add(q) }
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V(x * f.w / 2, y * f.h / 2, -f.dist).applyMatrix4(eye.matrixWorld)), sheet = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([q[0], q[1], q[2], q[0], q[2], q[3]]), new THREE.MeshBasicMaterial({ color: '#ffc478', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); guides.add(sheet)
    ray3(q.flatMap((p, i) => [eye.position, p, p, q[(i + 1) % 4]]), '#ffc478', 0.8); for (const l of plan.lights) ray3([rigs.get(l.id).home, face], TONES[l.tone] || TONES.day, 0.35)
    const at = pick === 'subject' ? S.pos : pick === 'cam' ? C.pos : plan.lights.find(l => l.id === pick)?.pos; if (at) { const m = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.36, 48), new THREE.MeshBasicMaterial({ color: '#ffc478', transparent: true, depthTest: false })); m.rotation.x = -Math.PI / 2; m.position.copy(plan3(at, 0.01)); m.renderOrder = 6; guides.add(m) }
    for (const [id, R] of rooms) R.light.visible = id === here // the other rooms are dark, and their shadow maps are free for the lamps
    if (through) dress(true); shadows()
  }
  function dropRig(r) { scene.remove(r.group); r.group.traverse(o => o.geometry && o.geometry.dispose()); if (r.spot) { scene.remove(r.spot, r.spot.target); r.spot.dispose() } }
  function setThrough(on) { if (!shoot || through === on) return; through = on; finder.hidden = !on; controls.enabled = !on; flight = null; dress(on); shadows() }
  const spots = () => [...rigs.values()].map(r => r.spot).filter(Boolean)

  // ---- camera
  let inset = [0, 0, 0, 0], flight = null, mode = 'iso', isoAz = layout.view?.az ?? -0.52
  const dirOf = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  function pose(points, az, el, pad = 1.08) { // distance at which all points fit the free part of the canvas
    const d = dirOf(az, el), c = points.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / points.length), cam = camera.clone(); cam.position.copy(c).add(d.clone().multiplyScalar(20)); cam.lookAt(c); cam.updateMatrixWorld()
    const inv = cam.matrixWorldInverse, t = Math.tan(camera.fov * Math.PI / 360), q = points.map(p => p.clone().applyMatrix4(inv))
    const fx = Math.max(0.3, 1 - (inset[1] + inset[3]) / Math.max(1, host.clientWidth)), fy = Math.max(0.3, 1 - (inset[0] + inset[2]) / Math.max(1, host.clientHeight))
    const span = (k, s) => { const hi = Math.max(...q.map(p => p[k] + (p.z + 20) * s)), lo = Math.min(...q.map(p => p[k] - (p.z + 20) * s)); return [(hi + lo) / 2, (hi - lo) / 2 / s] } // nearer points look wider, so both edges are measured in perspective
    const [cx, dx] = span('x', t * camera.aspect * fx), [cy, dy] = span('y', t * fy), D = Math.max(2.4, dx * pad, dy * pad)
    c.addScaledVector(V(1, 0, 0).applyQuaternion(cam.quaternion), cx).addScaledVector(V(0, 1, 0).applyQuaternion(cam.quaternion), cy)
    const k = d.y > 0.05 ? c.y / d.y : 0; return { at: c.clone().addScaledVector(d, D), to: c.clone().addScaledVector(d, -k) } // the target sits on the floor so that panning feels right
  }
  const cloud = (rects, h) => rects.flatMap(([a, b, c, d]) => [a, c].flatMap(x => [b, d].flatMap(z => [V(x, 0, z), V(x, h, z)])))
  function stopFlight(obj) {
    const i = anims.findIndex(a => a.obj === obj)
    if (i >= 0) anims.splice(i, 1)
  }
  function fly(obj, goal) { stopFlight(obj); anims.push({ obj, a: obj.position.clone(), b: goal.clone(), t: 0, lift: 0.35 }) }
  const anims = []
  function go(p, fast) { if (calm || fast) { camera.position.copy(p.at); controls.target.copy(p.to); camera.lookAt(p.to); controls.update(); flight = null } else flight = { a: camera.position.clone(), b: p.at, c: controls.target.clone(), d: p.to, t: 0 }; touch() }
  let last = { all: true }
  function focus(what = { all: true }, fast) {
    last = what; const top = mode === 'top', az = top ? 0 : isoAz, el = top ? 1.5 : layout.view?.el ?? 0.8
    if (what.room && rooms.has(what.room)) return go(pose(cloud(rooms.get(what.room).room.rects, top ? 0 : 1.2), az, top ? 1.5 : 0.92, 1.14), fast)
    const t = what.item ? whereIs(what.item, what.destination) : what.place ? spotOf(what.place) : null
    if (t && !t.room) {
      const s = t.size ? Math.min(0.72, Math.max(0.26, 2.4 * t.size)) : t.inside ? 0.52 : t.exact ? 0.75 : 1.25
      const p = t.p, face = t.F || t.inside ? t.ry : az
      const delta = Math.atan2(Math.sin(az - face), Math.cos(az - face))
      const a = top ? 0 : face + (Math.abs(delta) < 0.9 ? delta * 0.6 : 0.42 * Math.sign(delta || 1))
      const low = Math.min(p.y - s * 0.5, t.foot ? t.foot.y - 0.12 : p.y)
      const points = [p.x - s, p.x + s].flatMap(x => [p.z - s, p.z + s].flatMap(z => [V(x, low, z), V(x, p.y + s * 0.6, z)]))
      return go(pose(points, a, top ? 1.5 : focusElevation(t)), fast)
    }
    if (t && t.room) return focus({ room: t.room }, fast)
    const far = top ? [] : tall.filter(T => T.out.dot(dirOf(az, el)) < 0).flatMap(T => cloud([layout.walls[T.i].r], T.h)) // the walls behind stand higher than the cut ones
    last = { all: true }; go(pose([...cloud([...rooms.values()].flatMap(r => r.room.rects), 0.9), ...far], az, el, top ? 1.08 : 1.06), fast)
  }
  controls.addEventListener('start', () => { flight = null; hooks.onGrab && hooks.onGrab() }); controls.addEventListener('change', () => touch())

  // ---- pointer: picking, dragging furniture in a draft
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(V(0, 1, 0), 0); let down = null, drag = null, hover = null
  const aim = e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera) }
  function hit(e) {
    aim(e); if (cablesG) { const c = ray.intersectObject(cablesG, true)[0]; if (c) return { cable: c.object.userData.cable } }
    for (const h of ray.intersectObjects([thingsG, furnG, ...floors, ...wallsG.children.filter(g => g.visible)], true)) {
      if (!h.object.isMesh || !h.object.visible) continue; const u = h.object.userData
      if (u.thing) return { [u.thing.kind]: u.thing.id }
      if (u.furniture) { const F = furniture.get(u.furniture); if (!F.group.visible) continue; const pl = F.slots.length > 1 ? nearest(F, h.point) : F.slots[0]; return { furniture: u.furniture, place: pl ? pl.place : null, room: F.room } }
      if (u.room) return { room: u.room }
      return null
    }
    return null
  }
  const nearest = (F, p) => { const q = F.group.worldToLocal(p.clone()); return [...F.slots].sort((a, b) => Math.abs(a.pos[1] + 0.12 - q.y) + Math.abs(a.pos[0] - q.x) * 0.3 - Math.abs(b.pos[1] + 0.12 - q.y) - Math.abs(b.pos[0] - q.x) * 0.3)[0] }
  let contextLost = false
  function clearPointer() {
    const held = drag, id = down?.id
    drag = down = null
    if (held) {
      controls.enabled = !through
      if (canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id)
    }
    return held
  }
  function cancelPointer(e) {
    if (!down || (e.pointerId != null && e.pointerId !== down.id)) return
    const held = clearPointer()
    if (held?.F && draft) {
      held.F.f.at = held.start
      place(held.F); setThings(state); tint()
    }
  }
  canvas.addEventListener('pointerdown', e => {
    if (dead || contextLost || drag) return
    down = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.focus({ preventScroll: true })
    if (shoot && !through && e.button === 0) { aim(e); const h = ray.intersectObjects([...rigs.values()].map(r => r.group), true)[0], id = h && h.object.userData.shoot; if (id) { const p = V(0, 0, 0); ray.ray.intersectPlane(plane, p); const at = id === 'subject' || id === 'cam' ? shoot.plan[id].pos : shoot.plan.lights.find(l => l.id === id).pos; drag = { rig: id, dx: at[0] - p.x, dz: at[1] - p.z }; controls.enabled = false; hooks.onShoot && hooks.onShoot(id) } }
    if (draft && e.button === 0) {
      const h = hit(e), F = h && h.furniture && furniture.get(h.furniture)
      draft.pick = F && isObstacle(F.f) ? h.furniture : null
      if (draft.pick) {
        const p = V(0, 0, 0); ray.ray.intersectPlane(plane, p)
        drag = { F, start: [...F.f.at], dx: F.f.at[0] - p.x, dz: F.f.at[1] - p.z }
        controls.enabled = false
        try { canvas.setPointerCapture?.(e.pointerId) } catch (error) {
          clearPointer()
          if (error.name !== 'NotFoundError') throw error
        }
      }
      hooks.onDraft && hooks.onDraft(draftState()); touch()
    }
  }, true)
  canvas.addEventListener('pointermove', e => {
    if (dead || contextLost || (drag && down.id !== e.pointerId)) return
    if (drag && drag.rig) { aim(e); const p = V(0, 0, 0), s = v => Math.round(v * 20) / 20; if (ray.ray.intersectPlane(plane, p)) { const at = [s(p.x + drag.dx), s(p.z + drag.dz)]; if (roomAt(layout, ...at)) hooks.onShoot && hooks.onShoot(drag.rig, at) } return }
    if (drag) {
      aim(e)
      const p = V(0, 0, 0)
      if (!ray.ray.intersectPlane(plane, p)) return
      const s = v => Math.round(v * 20) / 20, at = [s(p.x + drag.dx), s(p.z + drag.dz)]
      if (at[0] === drag.F.f.at[0] && at[1] === drag.F.f.at[1]) return
      drag.F.f.at = at; place(drag.F); setThings(state); tint()
      return
    }
    if (shoot && !through && !e.buttons) { aim(e); canvas.style.cursor = ray.intersectObjects([...rigs.values()].map(r => r.group), true).length ? 'move' : 'grab'; return }
    if (e.buttons || !hooks.onHover) return; const h = hit(e), key = JSON.stringify(h); if (key !== hover) { hover = key; hooks.onHover(h); canvas.style.cursor = h && (h.item || h.place || h.cable || (draft && h.furniture)) ? 'pointer' : 'grab' }
  })
  function onUp(e) {
    if (!down || down.id !== e.pointerId) return
    const origin = down, held = clearPointer()
    if (held) {
      if (held.F && draft) { setThings(state); hooks.onDraft && hooks.onDraft(draftState()) }
      return
    }
    if (e.target === canvas && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 5 && !draft && !shoot) hooks.onPick && hooks.onPick(hit(e))
  }
  addEventListener('pointerup', onUp)
  addEventListener('pointercancel', cancelPointer)
  addEventListener('blur', cancelPointer)
  for (const type of ['pointercancel', 'lostpointercapture', 'blur']) canvas.addEventListener(type, cancelPointer)
  canvas.addEventListener('webglcontextlost', e => { contextLost = true; cancelPointer(e) })
  canvas.addEventListener('webglcontextrestored', () => { contextLost = false })
  canvas.addEventListener('keydown', e => {
    if (dead || contextLost) return
    if (draft && draft.pick && (e.code === 'KeyR')) { rotatePick(); e.preventDefault(); return }
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
    if (k) { const r = V(1, 0, 0).applyQuaternion(camera.quaternion), f = V(-r.z, 0, r.x).negate(); if (e.shiftKey) { const o = camera.position.clone().sub(controls.target).applyAxisAngle(V(0, 1, 0), -k[0] * 0.18); camera.position.copy(controls.target).add(o) } else { const m = r.multiplyScalar(k[0] * 0.5).addScaledVector(f, -k[1] * 0.5); camera.position.add(m); controls.target.add(m) } flight = null; controls.update(); touch(); e.preventDefault() }
    else if (e.key === '+' || e.key === '=') zoom(0.8); else if (e.key === '-') zoom(1.25)
  })
  function zoom(k) { const o = camera.position.clone().sub(controls.target), L = Math.min(46, Math.max(2.2, o.length() * k)); go({ at: controls.target.clone().add(o.setLength(L)), to: controls.target.clone() }) }

  // ---- draft layout: the real home stays as it was until the person keeps the variant
  const changes = () => Object.fromEntries([...furniture].filter(([, F]) => F.f.at[0] !== F.home.at[0] || F.f.at[1] !== F.home.at[1] || (F.f.rot || 0) !== F.home.rot).map(([id, F]) => [id, { at: [...F.f.at], rot: F.f.rot || 0 }]))
  const nowLayout = () => ({ ...layout, furniture: [...furniture.values()].map(F => F.f) })
  function clashes() { const L = nowLayout(), out = {}; for (const id of Object.keys(changes())) { const c = collision(L, furniture.get(id).f); if (c) out[id] = c } return out }
  const draftState = () => ({ pick: draft && draft.pick, changes: changes(), clashes: clashes() })
  let tinted = []
  function tint() { tinted.forEach(m => marks.remove(m)); tinted = []; if (!draft) return; const bad = clashes(); for (const id of new Set([...Object.keys(bad), draft.pick].filter(Boolean))) { const F = furniture.get(id), [w, d, h] = sizeOf(F.f), e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.04, h + 0.04, d + 0.04)), new THREE.LineBasicMaterial({ color: bad[id] ? '#ff5b2e' : '#ffc478', depthTest: false, transparent: true })); e.position.set(F.f.at[0], h / 2, F.f.at[1]); e.rotation.y = (F.f.rot || 0) * Math.PI / 180; marks.add(e); tinted.push(e) } }
  function rotatePick() { if (drag) return; const F = furniture.get(draft.pick); F.f.rot = ((F.f.rot || 0) + 90) % 360; place(F); setThings(state); tint(); hooks.onDraft && hooks.onDraft(draftState()) }
  function applyVariant(v) { for (const [id, F] of furniture) { const q = v && v[id]; F.f.at = q ? [...q.at] : [...F.home.at]; F.f.rot = q ? q.rot : F.home.rot; place(F) } setThings(state); shadows(); touch() }
  const startDraft = v => { clearPointer(); draft = { pick: null }; applyVariant(v); tint(); hooks.onDraft && hooks.onDraft(draftState()) }
  const stopDraft = v => { clearPointer(); applyVariant(v); draft = null; tint(); bundle(false) }

  // ---- lights of rooms
  function setLights(levels) { for (const [id, R] of rooms) R.want = typeof levels === 'function' ? levels(id) : levels[id] ?? 0; if (calm) for (const R of rooms.values()) R.level = R.want; touch() }
  function applyLights() { for (const [id, R] of rooms) { R.light.intensity = R.power * R.level; for (const m of lampsOf(id)) m.emissiveIntensity = m.userData.full * (0.03 + 0.97 * R.level); for (const s of R.glows) s.material.opacity = 0.85 * R.level } }

  // ---- drawing. While something moves: one plain frame. At rest: many frames with shifted lights add up to soft shadows
  let dirty = true, shade = true, idle = 0, n = 0, raf = 0, dead = false, t0 = performance.now()
  // A weak graphics card gets fewer pixels while something moves and all of them at rest. When even that is slow, simpler shadows follow.
  let fit = 1, coarse = false, pace = 0.016, frames = 0, was = false, gap = 0, cost = 0.016
  function keepUp(dt) {
    pace = pace * 0.88 + dt * 0.12; if (++frames < 10 || options.pixelRatio) return
    if (pace > 0.027) { if (fit > 0.5) fit = Math.max(0.5, fit * Math.min(0.88, Math.sqrt(0.018 / pace))); else if (pace > 0.034 && !lite && options.quality !== 'full') { setQuality('lite'); hooks.onSlow && hooks.onSlow() } frames = 0; pace = 0.02 }
    else if (pace < 0.0185 && fit < 1 && frames > 90) { fit = Math.min(1, fit * 1.12); frames = 0 }
  }
  // A change can start during a flight. Yield between models and leave their scene nodes in place.
  // A second switch replaces the iterator. New arrivals already use the requested detail.
  let detail = null
  function* updateDetail() {
    const change = new DetailChange(), changedBatches = new Set()
    for (const { f, room, group } of furniture.values()) {
      if (!Kit.needsDetail(group, lite)) continue
      const k = new Kit(lite)
      BUILD[f.type](k, f, sizeOf(f))
      change.stage(group, k.group(room))
      yield
    }
    for (const T of things.values()) {
      const model = T.group.children[0]
      if (!Kit.needsDetail(model, lite)) continue
      change.stage(model, buildThing(T.to.o, appearance(T.to)))
      if (bulk && !T.group.visible) for (const mesh of model.children) changedBatches.add(batchKey(mesh))
      yield
    }
    if (bulk && changedBatches.size) yield* refreshBatches(change, changedBatches)
    change.apply()
    shadows()
  }
  function setQuality(q) {
    options.quality = q; const next = q === 'lite'; if (next === lite) return; lite = next; samples = options.samples ?? (soft ? 0 : lite ? 28 : 64); renderer.shadowMap.type = lite ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap
    detail = updateDetail()
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true })
    frames = 0; resize(false); shadows()
  }
  const touch = () => { dirty = true }, shadows = () => { shade = true; dirty = true }
  const rt = (type, s) => new THREE.WebGLRenderTarget(4, 4, { type, samples: s, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: s !== -1 })
  const base = rt(THREE.HalfFloatType, 4), one = rt(THREE.HalfFloatType, 0); let sum = rt(THREE.FloatType, 0), sum2 = rt(THREE.FloatType, 0)
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), quadScene = new THREE.Scene(); quadScene.add(quad); quad.frustumCulled = false
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const addMat = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null } }, vertexShader: vs, fragmentShader: 'varying vec2 v;uniform sampler2D a,b;void main(){gl_FragColor=texture2D(a,v)+min(texture2D(b,v),vec4(12.));}', depthTest: false, depthWrite: false })
  const outMat = new THREE.ShaderMaterial({ uniforms: { a: { value: base.texture }, s: { value: 1 }, b: { value: null }, n: { value: 1 }, k: { value: 0 }, e: { value: options.exposure ?? 1.3 } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 v;uniform sampler2D a,b;uniform float n,k,e,s;
    vec3 aces(vec3 x){const mat3 I=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=I*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(O*x,0.,1.);}
    void main(){vec3 c=texture2D(a,v*s).rgb;if(k>0.)c=mix(c,texture2D(b,v).rgb/n,k);c=aces(c*e/.8);c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06);
    c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));float h=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(c+(h-.5)/255.,1.);}` })
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quadScene, quadCam) }
  const size = new THREE.Vector2()
  function resize(refocus = true) { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const pr = Math.min(options.pixelRatio || (soft ? 1 : lite ? 1.25 : 2), devicePixelRatio || 1); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); renderer.getDrawingBufferSize(size); for (const t of [base, one, sum, sum2]) t.setSize(size.x, size.y); camera.aspect = w / h; view(); if (refocus && !moved) focus(last, true); dirty = true }
  let moved = false // free space: the panels cover the edges, so the middle of the picture shifts
  const lens = () => through ? eye : camera
  function view(jx = 0, jy = 0) {
    const [t, r, b, l] = inset, w = host.clientWidth, h = host.clientHeight
    if (through) { const W = Math.max(80, Math.min(w - l - r - 48, (h - t - b - 48) * 16 / 9)), H = W * 9 / 16; eye.aspect = w / h; eye.fov = 2 * Math.atan(SENSOR[1] / 2 / shoot.plan.cam.lens * h / H) * 180 / Math.PI; Object.assign(finder.style, { width: W + 'px', height: H + 'px', left: (w + l - r - W) / 2 + 'px', top: (h + t - b - H) / 2 + 'px' }) }
    camera.near = Math.max(1, (camera.position.distanceTo(controls.target) - spanXZ * 1.2) * 0.8) // a closer near plane would make the thin caps of the walls flicker from afar
    lens().setViewOffset(w, h, (r - l) / 2 + jx, (b - t) / 2 + jy, w, h)
  }
  const small = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 4 })
  function drawPreview() { // the same scene through the planned camera, copied into a small picture of the panel
    const W = Math.min(640, size.x, Math.floor(size.y * 16 / 9)), H = Math.round(W * 9 / 16), c = preview.getContext('2d'), pr = renderer.getPixelRatio(); if (preview.width !== W || preview.height !== H) { preview.width = W; preview.height = H }
    eye.clearViewOffset(); eye.aspect = 16 / 9; eye.fov = 2 * Math.atan(SENSOR[1] / 2 / shoot.plan.cam.lens) * 180 / Math.PI; eye.updateProjectionMatrix(); dress(true); once(); renderer.setRenderTarget(small); renderer.render(scene, eye)
    outMat.uniforms.s.value = 1; outMat.uniforms.a.value = small.texture; outMat.uniforms.k.value = 0; renderer.setViewport(0, 0, W / pr, H / pr); pass(outMat, null); renderer.setViewport(0, 0, size.x / pr, size.y / pr); outMat.uniforms.a.value = base.texture
    c.drawImage(canvas, 0, size.y - H, W, H, 0, 0, W, H); dress(false); stale = false; shade = true
  }
  controls.addEventListener('start', () => { moved = true })
  function cutaway() { const d = camera.position.clone().sub(controls.target).setY(0).normalize(), flat = camera.position.clone().sub(controls.target).normalize().y > 0.95; for (const T of tall) T.want = flat || d.dot(T.out) > -0.05 ? 0 : 1 }
  const once = () => { for (const l of [moon, ...[...rooms.values()].map(R => R.light), ...spots()]) l.shadow.needsUpdate = true }
  const ambient = () => { let a = 0; for (const R of rooms.values()) a += Math.min(1, R.level); return shoot ? 0.62 : 0.42 + 0.58 * a / rooms.size } // the darker the home, the more a single lamp says
  function plain(moving) { const s = moving ? fit : 1; coarse = s < 1; base.viewport.set(0, 0, Math.round(size.x * s), Math.round(size.y * s)); const k = ambient(); hemi.intensity = 0.62 * k; dome.intensity = 0; moon.intensity = 1.3 * k * (shoot ? 0.5 : 1); if (shoot && preview && !through && (shade || stale)) drawPreview(); if (shade) { once(); shade = false } view(); outMat.uniforms.s.value = s; renderer.setRenderTarget(base); renderer.render(scene, lens()); calls = renderer.info.render.calls; triangles = renderer.info.render.triangles; outMat.uniforms.k.value = 0; pass(outMat, null) }
  let calls = 0, triangles = 0
  const lit = () => [...rooms.values()].filter(R => R.level > 0.02)
  function refine() { // one more sample
    if (n === 0) { renderer.setRenderTarget(sum); renderer.setClearColor(0, 0); renderer.clear() } n++
    const u = HALTON(n, 2), q = HALTON(n, 3), el = Math.asin(0.2 + 0.8 * u), az = q * 6.2832; dome.position.copy(centre).addScaledVector(dirOf(az, el), 24); dome.shadow.needsUpdate = true; dome.intensity = 1.05 * ambient(); hemi.intensity = 0.1 * ambient()
    moon.position.copy(centre).addScaledVector(MOON.clone().add(V((HALTON(n, 5) - 0.5) * 0.16, 0, (HALTON(n, 7) - 0.5) * 0.16)).normalize(), 24); moon.shadow.needsUpdate = true
    const on = lit(); on.forEach((R, i) => { if (on.length < 3 || (i + n) % 3 === 0 || n < 3) { const a = HALTON(n + i * 7, 5) * 6.2832, s = Math.sqrt(HALTON(n + i * 7, 3)) * 0.24; R.light.position.copy(R.home).add(V(Math.cos(a) * s, (HALTON(n + i, 7) - 0.5) * 0.2, Math.sin(a) * s)); R.light.shadow.needsUpdate = true } })
    for (const [i, r] of [...rigs.values()].filter(r => r.spot).entries()) { const a = HALTON(n + i * 5, 5), b = HALTON(n + i * 5, 3); r.spot.position.copy(r.home).add(V((a - 0.5) * 0.5, (b - 0.5) * 0.36, 0).applyQuaternion(r.group.userData.top.quaternion)); r.spot.shadow.needsUpdate = true }
    view(HALTON(n, 2) - 0.5, HALTON(n, 3) - 0.5); renderer.setRenderTarget(one); renderer.render(scene, lens()); addMat.uniforms.a.value = sum.texture; addMat.uniforms.b.value = one.texture; pass(addMat, sum2); [sum, sum2] = [sum2, sum]
    outMat.uniforms.b.value = sum.texture; outMat.uniforms.n.value = n; outMat.uniforms.k.value = Math.min(1, Math.max(0, (n - 6) / 18)); if (n > 6) pass(outMat, null); view()
  }
  function settle() { n = 0; moon.position.copy(centre).addScaledVector(MOON, 24); for (const R of rooms.values()) R.light.position.copy(R.home); for (const r of rigs.values()) if (r.spot) r.spot.position.copy(r.home); shade = true }
  function tick(now) {
    if (dead) return; raf = requestAnimationFrame(tick); if (!ready) { t0 = now; return } const dt = Math.min(0.25, (now - t0) / 1000); t0 = now; let busy = false
    if (detail) {
      const end = performance.now() + 4
      do { if (detail.next().done) detail = null } while (detail && performance.now() < end)
    }
    if (flight) { flight.t = Math.min(1, flight.t + dt / 0.95); const k = ease(flight.t); camera.position.lerpVectors(flight.a, flight.b, k); controls.target.lerpVectors(flight.c, flight.d, k); camera.lookAt(controls.target); if (flight.t >= 1) { flight = null; hooks.onArrive && hooks.onArrive() } busy = true } else if (!through && controls.update()) busy = true
    if (!through) cutaway(); if (!through) for (const T of tall) if (T.up !== T.want) { T.up = calm ? T.want : T.want > T.up ? Math.min(1, T.up + dt * 4) : Math.max(0, T.up - dt * 4); T.full.visible = T.up > 0; T.cut.visible = T.up === 0; T.full.scale.y = Math.max(0.01, LOW / T.h + (1 - LOW / T.h) * T.up); for (const g of T.with) g.visible = T.up > 0.6; shade = true; busy = true }
    for (const R of rooms.values()) if (R.level !== R.want) { const s = dt * 2.6; R.level = Math.abs(R.want - R.level) <= s ? R.want : R.level + Math.sign(R.want - R.level) * s; busy = true; stale = true } applyLights()
    const movingMounts = mountPairs.length && anims.length ? new Set() : null
    const selected = target && things.get('item:' + lastMark?.item)
    let refreshMark = false
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]
      a.t = Math.min(1, a.t + dt / 0.8)
      a.obj.position.lerpVectors(a.a, a.b, ease(a.t))
      a.obj.position.y += Math.sin(a.t * Math.PI) * a.lift
      if (a.t >= 1) anims.splice(i, 1)
      shade = true; busy = true
      movingMounts?.add(a.obj)
      refreshMark ||= !!target && (a.t >= 1 || a.obj === selected?.group)
      if (!anims.length && cables.length && !movingMounts) setCables(cables)
    }
    if (movingMounts) {
      for (const { part, host } of mountPairs) if (movingMounts.has(host.group)) {
        followMount(part, host)
        refreshMark ||= part === selected
      }
      if (!anims.length && cables.length) setCables(cables)
    }
    if (refreshMark) highlight(lastMark)
    if (busy || dirty) { if (n) settle(); beam.material.uniforms.k.value = Math.min(1, Math.max(0, ((target ? camera.position.distanceTo(target.p) : 0) - 6) / 6)); dirty = false; idle = 0; gap = 0; plain(busy); if (busy && was) keepUp(dt); was = busy; hooks.onFrame && hooks.onFrame() }
    else if (coarse) { was = false; idle += dt; if (idle > 0.09) { idle = 0; plain(); hooks.onFrame && hooks.onFrame() } }
    else if (!detail && samples && n < samples) { was = false; idle += dt; if (idle > 0.12 && gap-- <= 0) { refine(); cost = cost * 0.8 + dt * 0.2; gap = Math.min(4, Math.round(cost / 0.03) - 1) } }
  }
  let lastMark = null
  const ro = new ResizeObserver(() => resize()); ro.observe(host); resize(); applyLights(); focus({ all: true }, true)
  // the graphics driver prepares its programs in the background, meanwhile the panels already answer; a driver that never reports back is not waited for
  let ready = false; const show = () => { if (ready || dead) return; ready = true; dirty = true; canvas.style.opacity = 1 }; canvas.style.opacity = 0; if (!calm) canvas.style.transition = 'opacity .5s'
  setTimeout(() => { if (dead) return; renderer.setRenderTarget(base); const wait = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); wait.then(show, show); setTimeout(show, 6000) }); raf = requestAnimationFrame(tick)
  const screen = p => { const q = p.clone().project(lens()); return { x: (q.x + 1) / 2 * host.clientWidth, y: (1 - q.y) / 2 * host.clientHeight, behind: q.z > 1 } }
  return {
    canvas, soft, layout, setThings, setLights, setRoute, setCables, zoom, roomOf, hasSlot: id => slots.has(id), highlight: w => { lastMark = w; return highlight(w) },
    focus: (w, fast) => { moved = false; focus(w, fast) }, setInset: v => { inset = v; view(); if (!moved) focus(last, true) },
    setMode: m => { mode = m; controls.enableRotate = m !== 'top'; moved = false; focus(last) }, get mode() { return mode },
    spin: k => { isoAz += k; focus(last) }, setFurniture, startDraft, stopDraft, setShoot, setThrough, rigs: () => Object.fromEntries([...rigs].map(([id, r]) => [id, r.group.userData.top ? r.group.userData.top.getWorldPosition(V(0, 0, 0)) : r.group.position.clone()])), get through() { return through }, setPreview: c => { preview = c; stale = true; dirty = true }, rotatePick, pick: id => { if (draft && (!id || furniture.has(id))) { draft.pick = id || null; tint(); hooks.onDraft && hooks.onDraft(draftState()); touch() } }, applyVariant, draftState,
    at: { room: id => { const R = rooms.get(id), m = R.room.tag || middle(R.room); return V(m[0], 0.35, m[1]) }, item: id => things.has('item:' + id) ? whereIs(id).p : undefined, place: id => spotOf(id)?.p, isExact: id => !!whereIs(id)?.exact }, screen,
    setFinish, async picture() { // the free middle of the picture, or the frame of the planned camera
      const end = performance.now() + 8000; while (!dead && (detail || n < samples) && performance.now() < end) await new Promise(r => setTimeout(r, 60))
      if (dead) throw new Error('Viewer disposed')
      return new Promise((yes, no) => requestAnimationFrame(() => {
        if (dead) return no(new Error('Viewer disposed'))
        if (n > 6) { outMat.uniforms.a.value = base.texture; outMat.uniforms.k.value = Math.min(1, (n - 6) / 18); pass(outMat, null) } else plain()
        const k = renderer.getPixelRatio(), [t, r, b, l] = inset, q = through ? [finder.offsetLeft, finder.offsetTop, finder.offsetWidth, finder.offsetHeight] : [l, t, host.clientWidth - l - r, host.clientHeight - t - b], c = document.createElement('canvas'); c.width = Math.round(q[2] * k); c.height = Math.round(q[3] * k)
        c.getContext('2d').drawImage(canvas, q[0] * k, q[1] * k, q[2] * k, q[3] * k, 0, 0, c.width, c.height); c.toBlob(x => x ? yes(x) : no(new Error('empty')), 'image/png')
      }))
    },
    async finish() { while (!dead && (detail || n < (samples || 0))) await new Promise(r => setTimeout(r, 30)) }, // for pictures and tests
    setQuality, stats: () => ({ gpu, n, fit, lite, pace, calls, triangles, changingDetail: !!detail }), redraw: touch,
    dispose() { dead = true; clearPointer(); detail = null; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', cancelPointer); removeEventListener('blur', cancelPointer); controls.dispose(); renderer.dispose(); finder.remove(); canvas.remove() }
  }
}
let able = null // asked once: every probe would hold a graphics context, and browsers allow only a few
export const canDraw = () => { if (able === null) { try { const g = document.createElement('canvas').getContext('webgl2'); able = !!g; g && g.getExtension('WEBGL_lose_context')?.loseContext() } catch { able = false } } return able }
