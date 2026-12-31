// The 3D bag. Solver coordinates (x right, y back, z up, cm) are used everywhere inside `root`.
(function () {
  const T = THREE, col = c => new T.Color(c)
  let renderer, scene, camera, root, bagGroup, itemsGroup, lid, canvas, hooks, spec, dirty = true
  const orbit = { az: 0.55, el: 0.42, dist: 150, target: new T.Vector3(0, 24, 0), to: null }
  const nodes = new Map() // id -> { group, kind, base, mats, soft, loose }
  let state = { spread: 0, closed: 0, over: false, focus: null, glow: new Set(), hidden: new Set() }, anims = []
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  // ---- materials and textures
  let noise
  function clothBump() {
    if (noise) return noise
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d'), d = g.createImageData(128, 128)
    for (let i = 0; i < 128 * 128; i++) {
      const x = i % 128, y = (i / 128) | 0, v = 128 + 50 * Math.sin(x * Math.PI / 4) * Math.sin(y * Math.PI / 4) + (Math.random() - 0.5) * 70
      d.data.set([v, v, v, 255], i * 4)
    }
    g.putImageData(d, 0, 0)
    noise = new T.CanvasTexture(c); noise.wrapS = noise.wrapT = T.RepeatWrapping; noise.repeat.set(5, 4)
    return noise
  }
  const shade = (c, k) => { const q = col(c); return '#' + (k > 0 ? q.lerp(col('#ffffff'), k) : q.lerp(col('#000000'), -k)).getHexString() }
  function paint(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h)
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t
  }
  const mat = (c, rough = 0.5, metal = 0, more) => new T.MeshStandardMaterial({ color: col(c), roughness: rough, metalness: metal, ...more })

  // top side of a folded garment: this is what makes a T-shirt read as a T-shirt
  function clothFace(t, how) {
    const c = t.color, dk = shade(c, -0.28), lt = shade(c, 0.22)
    return paint(560, 400, (g, w, h) => {
      g.fillStyle = c; g.fillRect(0, 0, w, h)
      const line = (pts, s, lw, dash) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = s; g.lineWidth = lw; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]) }
      if (t.stripe) { g.fillStyle = t.stripe; for (let y = 26; y < h; y += 58) g.fillRect(0, y, w, 20) }
      if (how === 'roll') {
        if (t.kind === 'pants') line([[w - 40, 0], [w - 40, h]], dk, 5)
        if (t.kind === 'towel') for (const x of [40, 62, w - 40, w - 62]) line([[x, 0], [x, h]], lt, 9)
        if (t.kind === 'jacket') for (let x = 70; x < w; x += 80) line([[x, 0], [x, h]], dk, 5)
        return
      }
      if (t.kind === 'tee') {
        g.beginPath(); g.ellipse(w / 2, 0, 104, 74, 0, 0, Math.PI); g.fillStyle = shade(c, -0.55); g.fill()
        g.lineWidth = 17; g.strokeStyle = shade(c, -0.14); g.stroke()
        g.beginPath(); g.ellipse(w / 2, 0, 114, 84, 0, 0, Math.PI); g.lineWidth = 2; g.strokeStyle = dk; g.stroke()
        g.fillStyle = '#f7f4ec'; g.fillRect(w / 2 - 20, 6, 40, 24)
        line([[92, 0], [70, h]], dk, 2.5); line([[w - 92, 0], [w - 70, h]], dk, 2.5)
      } else if (t.kind === 'hoodie') {
        g.beginPath(); g.moveTo(w * 0.24, 0); g.quadraticCurveTo(w * 0.27, h * 0.5, w / 2, h * 0.56); g.quadraticCurveTo(w * 0.73, h * 0.5, w * 0.76, 0); g.closePath()
        g.fillStyle = shade(c, -0.18); g.fill(); g.strokeStyle = dk; g.lineWidth = 5; g.stroke()
        g.beginPath(); g.ellipse(w / 2, 20, 82, 96, 0, 0, Math.PI); g.fillStyle = shade(c, -0.5); g.fill()
        for (const s of [-1, 1]) { line([[w / 2 + s * 52, h * 0.42], [w / 2 + s * 62, h * 0.8]], '#eef1ff', 8); line([[w / 2 + s * 62, h * 0.8], [w / 2 + s * 63, h * 0.86]], '#8b92a3', 9) }
      } else if (t.kind === 'pants') {
        g.fillStyle = shade(c, -0.12); g.fillRect(0, 0, w, 50); line([[0, 50], [w, 50]], dk, 4); line([[0, 44], [w, 44]], '#d9a860', 2, [9, 6])
        for (const x of [70, 250, 440]) { g.fillStyle = dk; g.fillRect(x, 0, 18, 58) }
        g.beginPath(); g.moveTo(330, 50); g.quadraticCurveTo(350, 170, w, 180); g.strokeStyle = dk; g.lineWidth = 5; g.stroke()
        g.beginPath(); g.moveTo(330, 58); g.quadraticCurveTo(356, 160, w, 170); g.strokeStyle = '#d9a860'; g.lineWidth = 2; g.setLineDash([9, 6]); g.stroke(); g.setLineDash([])
        g.beginPath(); g.arc(150, 26, 11, 0, 7); g.fillStyle = '#c99a55'; g.fill()
      } else if (t.kind === 'jacket') {
        for (let y = 56; y < h; y += 66) { line([[0, y], [w, y]], shade(c, -0.4), 5); line([[0, y + 6], [w, y + 6]], lt, 3) }
        line([[w / 2, 0], [w / 2, h]], '#2a2d38', 16); line([[w / 2, 0], [w / 2, h]], '#c5cbe0', 5, [6, 5])
      } else if (t.kind === 'towel') { for (const x of [36, 60, w - 36, w - 60]) line([[x, 0], [x, h]], lt, 10) }
      else if (t.kind === 'under') { g.fillStyle = '#e9ecf8'; g.fillRect(0, 0, w, 74); line([[0, 37], [w, 37]], dk, 6, [26, 18]) }
      else if (t.kind === 'sock') { for (let x = 14; x < 190; x += 18) line([[x, 0], [x, h]], dk, 5) }
    })
  }
  const spiral = t => paint(256, 256, g => {
    g.fillStyle = shade(t.color, -0.12); g.fillRect(0, 0, 256, 256)
    g.beginPath(); for (let a = 0; a < 26; a += 0.1) { const r = a * 5.3; g.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)) }
    g.strokeStyle = shade(t.color, -0.5); g.lineWidth = 7; g.stroke()
    g.strokeStyle = shade(t.color, 0.3); g.lineWidth = 2; g.stroke()
  })

  // ---- geometry helpers
  const cache = new Map()
  function rbox(w, d, h, r) { // box with truly round edges, base at z = 0
    r = Math.min(r, w / 2, d / 2, h / 2)
    const key = [w, d, h, r].map(v => v.toFixed(2)).join(); if (cache.has(key)) return cache.get(key)
    const g = new T.BoxGeometry(1, 1, 1, 9, 9, 9), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, d / 2, h / 2]
    const v = [0, 0, 0], q = [0, 0, 0]
    for (let i = 0; i < p.count; i++) {
      let len = 0
      for (let a = 0; a < 3; a++) {
        const k = Math.round((p.getComponent(i, a) + 0.5) * 9), e = k <= 4 ? -1 : 1, m = k <= 4 ? k : 9 - k
        v[a] = e * (half[a] - r); q[a] = e * (1 - m / 4); len += q[a] * q[a]
      }
      len = Math.sqrt(len) || 1
      for (let a = 0; a < 3; a++) { q[a] /= len; p.setComponent(i, a, v[a] + q[a] * r); n.setComponent(i, a, q[a]) }
      p.setZ(i, p.getZ(i) + h / 2)
    }
    cache.set(key, g); return g
  }
  function tube(pts, r, m, closed, seg) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), !!closed, 'catmullrom', 0.12)
    return new T.Mesh(new T.TubeGeometry(curve, seg || pts.length * 3, r, 8, !!closed), m)
  }
  function outline(w0, w1, h0, h1, r0, r1, map) { // rounded rectangle, r0 at the h0 side, r1 at the h1 side
    const pts = []
    for (const [cx, cy, r, a0] of [[w1 - r0, h0 + r0, r0, -90], [w1 - r1, h1 - r1, r1, 0], [w0 + r1, h1 - r1, r1, 90], [w0 + r0, h0 + r0, r0, 180]])
      for (let i = 0; i <= 8; i++) { const a = (a0 + 90 * i / 8) * Math.PI / 180; pts.push(map(cx + r * Math.cos(a), cy + r * Math.sin(a))) }
    return pts
  }
  function loft(rings, m, closed = true) {
    const n = rings[0].length, pos = [], idx = []
    rings.forEach(r => r.forEach(p => pos.push(...p)))
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = k * n + i, b = k * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n)
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    return new T.Mesh(g, m)
  }
  function sheet(ring, m) {
    const c = ring.reduce((a, p) => a.map((v, k) => v + p[k] / ring.length), [0, 0, 0]), pos = [...c], idx = []
    ring.forEach((p, i) => { pos.push(...p); idx.push(0, i + 1, (i + 1) % ring.length + 1) })
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    return new T.Mesh(g, m)
  }

  // ---- hard things, drawn in their own natural position: base at z = 0, centred on x and y
  function build(t) {
    const G = new T.Group()
    const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); G.add(o); return o }
    const b = (w, d, h, r, m, x, y, z) => add(rbox(w, d, h, r), m, x, y, z)
    const cz = (r, h, m, x, y, z, r2) => add(new T.CylinderGeometry(r2 ?? r, r, h, 40), m, x, y, z + h / 2, Math.PI / 2)
    const cy = (r, h, m, x, y, z) => add(new T.CylinderGeometry(r, r, h, 40), m, x, y, z)
    const ink = mat('#171a24', 0.42, 0.1), steel = mat('#a8afc0', 0.3, 0.9), org = mat('#ff5b2e', 0.45), glow = c => mat(c, 0.4, 0, { emissive: col(c), emissiveIntensity: 1.2 })
    const main = mat(t.color, 0.6), zip = mat('#11142a', 0.5), [w, d, h] = t.baseSize
    switch (t.kind) {
      case 'camera': {
        b(13, 7, 8.4, 1.4, main, 0, 3.4, 0.4); b(6, 4.6, 1.8, 0.7, main, 0, 3.2, 8.3)
        for (const x of [-6.6, 6.6]) b(0.8, 7.6, 9.2, 0.3, steel, x, 3.4, 0)
        b(14, 7.6, 0.8, 0.3, steel, 0, 3.4, 0); b(4, 6.4, 7.6, 1.3, mat('#2b2f3d', 0.9), 4.6, 2.6, 0.8)
        cy(4.1, 1.6, ink, 0, -1.2, 4.6); cy(3.7, 4.6, mat('#262a36', 0.5), 0, -4.2, 4.6); cy(4.1, 1.6, ink, 0, -7, 4.6)
        for (const y of [-2.6, -3.4, -4.2]) cy(3.95, 0.35, mat('#3a3f52', 0.8), 0, y, 4.6)
        cy(3.4, 0.2, mat('#25407a', 0.04, 0.6), 0, -7.82, 4.6); cy(1.6, 0.24, mat('#7ea2ff', 0.02, 0.8), 0, -7.84, 4.6)
        cz(0.7, 0.7, org, 4.6, 1.6, 8.6); b(8, 0.4, 5.4, 0.15, mat('#0b0e1a', 0.1, 0.3), -1.4, 6.95, 1.6); break
      }
      case 'lens': {
        cz(4.2, 1.4, ink, 0, 0, 0); cz(3.7, 3, main, 0, 0, 1.4); cz(4.05, 4, mat('#343a4c', 0.85), 0, 0, 4.2); cz(4, 2.2, main, 0, 0, 8.2); cz(4.2, 1.6, ink, 0, 0, 10.4)
        for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283; b(0.35, 0.35, 3.4, 0.1, ink, 4 * Math.cos(a), 4 * Math.sin(a), 4.5) }
        cz(4.08, 0.35, glow('#ff5b2e'), 0, 0, 9.2); break
      }
      case 'light': {
        b(19, 13, 2.6, 0.9, main, 0, 0, 0); b(17.4, 11.4, 0.5, 0.2, mat('#fff1cf', 0.4, 0, { emissive: col('#ffdf9e'), emissiveIntensity: 0.55 }), 0, 0, 2.6)
        for (let x = -7; x <= 7; x += 2) for (let y = -4; y <= 4; y += 2) cz(0.35, 0.12, mat(((x + y) & 2) ? '#ffc478' : '#ffffff', 0.4), x, y, 3.08)
        b(5, 0.3, 1.2, 0.1, mat('#7dffa1', 0.4, 0, { emissive: col('#7dffa1'), emissiveIntensity: 0.6 }), 4, -6.45, 0.7); break
      }
      case 'case': {
        b(15, 10, 3, 0.9, main, 0, 0, 0); b(15, 10, 2.7, 0.9, main, 0, 0, 3.1); b(14.6, 9.6, 0.4, 0.1, zip, 0, 0, 2.85)
        for (const x of [-4, 4]) b(2, 0.5, 1.8, 0.2, steel, x, -5, 2.1); b(6, 3.4, 0.12, 0.05, mat('#f1ead9', 0.7), 0, 0, 5.76); break
      }
      case 'head': {
        cz(3.4, 1.8, main, 0, 0, 0); cz(3, 1.4, ink, 0, 0, 1.8, 2.6); add(new T.SphereGeometry(2.6, 32, 24), mat('#c3c9d8', 0.12, 1), 0, 0, 5); cz(1.5, 1.6, ink, 0, 0, 6.4)
        b(6.4, 4.6, 1.3, 0.4, main, 0, 0, 7.6); b(5.6, 3.8, 0.9, 0.25, org, 0, 0, 9); cy(0.9, 1.2, org, 0, -2.7, 2.4); break
      }
      case 'batts': for (let k = 0; k < 4; k++) { const x = -5.7 + k * 3.8; b(3.5, 4.2, 6.6, 0.45, main, x, 0, 0); b(2.6, 3.2, 0.5, 0.15, mat('#d9b45a', 0.3, 0.9), x, 0, 6.6); b(2.6, 0.12, 2.4, 0.05, mat('#4c6fe0', 0.6), x, -2.1, 2.4); add(new T.SphereGeometry(0.28, 12, 8), glow('#7dffa1'), x, -2.1, 5.6) } break
      case 'phones': {
        const ring = z => { const p = []; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, s = Math.sin(a), c = Math.cos(a); p.push([(8.2 + (s < 0 ? 0.6 : 0)) * Math.sign(c) * Math.abs(c) ** 0.8, 0.4 + 8 * Math.sign(s) * Math.abs(s) ** 0.85, z]) } return p }
        const sc = (r, k) => r.map(p => [p[0] * k, p[1] * k, p[2]])
        const R = [[0, 0.72], [0.35, 0.86], [1.3, 0.97], [3.2, 1], [5.1, 0.97], [6.1, 0.86], [6.5, 0.7]].map(([z, k]) => sc(ring(z), k))
        G.add(loft(R, main), sheet(R[6], main), sheet([...R[0]].reverse(), main)); const z = tube(sc(ring(3.25), 1.005), 0.22, steel, true); G.add(z)
        b(1, 0.3, 2.2, 0.1, org, 3, -7.9, 2); break
      }
      case 'laptop': {
        const al = mat(t.color, 0.32, 0.85); b(31, 22, 0.85, 0.4, al, 0, 0, 0); b(31, 22, 0.75, 0.35, al, 0, 0, 0.92); b(30.4, 21.4, 0.12, 0.05, zip, 0, 0, 0.82); cz(1.5, 0.05, mat('#eef1ff', 0.2, 0.2), 0, 0, 1.66); break
      }
      case 'pouch': {
        b(w, d, h, Math.min(2.6, h * 0.3), main, 0, 0, 0)
        const y = d / 2 * 0.98, r = 2; G.add(tube(outline(-w / 2 + 0.05, w / 2 - 0.05, -y, y, r, r, (a, c) => [a, c, h * 0.72]), 0.2, zip, true)); b(0.7, 0.3, 2, 0.1, steel, w * 0.28, -d / 2 - 0.05, h * 0.72 - 1.9); b(w * 0.3, 0.14, h * 0.2, 0.05, mat('#f1ead9', 0.7), -w * 0.2, -d / 2, h * 0.25); break
      }
      case 'bank': b(14, 7, 1.8, 0.7, main, 0, 0, 0); for (let k = 0; k < 4; k++) add(new T.SphereGeometry(0.2, 10, 8), glow('#7dffa1'), 4 + k * 0.7, -2, 1.8); break
      case 'pass': b(12.5, 8.8, 0.5, 0.2, main, 0, 0, 0); cz(1.7, 0.05, mat('#e3bb62', 0.3, 0.8), 0.8, 0, 0.5); b(0.5, 5, 0.06, 0.02, mat('#e3bb62', 0.3, 0.8), 4.2, 0, 0.5); break
      case 'keys': { const au = mat(t.color, 0.25, 1); add(new T.TorusGeometry(1.5, 0.16, 10, 36), au, -1.8, 0, 0.6); for (const a of [-0.35, 0.3]) { const q = new T.Group(); q.position.set(-0.6, 0, 0.5 + a * 0.4); q.rotation.z = a; const k = new T.Mesh(rbox(4, 0.7, 0.24, 0.1), au); k.position.x = 2.2; const h2 = new T.Mesh(new T.CylinderGeometry(1, 1, 0.25, 24), au); h2.rotation.x = Math.PI / 2; h2.position.z = 0.12; q.add(k, h2); G.add(q) } b(1.6, 2.8, 0.6, 0.25, org, -2.4, -1, 0.2); break }
      case 'bottle': cz(3.7, 18, mat(t.color, 0.15, 0.1, { transparent: true, opacity: 0.75 }), 0, 0, 0.2); cz(3.7, 2, mat(t.color, 0.15, 0.1), 0, 0, 18.2, 2.1); cz(2.1, 3.6, ink, 0, 0, 20.4); cz(3.2, 12, mat('#4aa2d6', 0.1), 0, 0, 0.6); b(3, 0.2, 5, 0.1, mat('#f1ead9', 0.6), 0, -3.65, 7); break
      case 'stand': for (const [x, y] of [[0, 1.7], [-1.6, -1], [1.6, -1]]) { cz(1, 41, main, x, y, 1.5); cz(1.25, 1.5, mat('#555b6e', 0.9), x, y, 0); cz(1.4, 2.2, steel, x, y, 24) } cz(3, 3.4, ink, 0, 0, 40); cz(1.4, 5, steel, 0, 0, 43); cz(3.1, 1.4, org, 0, 0, 36); break
      case 'shoe': shoe(G, t, add); break
      default: b(w, d, h, Math.min(0.9, h * 0.2), main, 0, 0, 0); G.add(tube(outline(-w / 2, w / 2, 0, h, 0.3, 0.3, (a, c) => [a, 0, c]), 0.12, zip, true))
    }
    return G
  }
  function shoe(G, t, add) {
    const { shoeWidth: sw, shoeHeight: sh, shoeBend: sb } = Catalog, side = t.side || 1
    const white = mat(t.color, 0.6), sole = mat('#ffffff', 0.55), dark = mat('#2a3152', 0.9), accent = mat('#ff7a45', 0.55)
    const U = Array.from({ length: 26 }, (_, i) => i / 25), X = u => -14.5 + 29 * u, wid = u => sw(Math.min(0.995, Math.max(0.005, u))) * (u > 0.97 ? 0.8 : 1) * (u < 0.03 ? 0.82 : 1) * 0.5
    const ring = (z0, k) => [...U.map(u => [X(u) * k, side * sb(u) - wid(u) * k, z0]), ...[...U].reverse().map(u => [X(u) * k, side * sb(u) + wid(u) * k, z0])]
    const s = [ring(0, 0.96), ring(0.5, 1), ring(2, 0.995), ring(2.5, 0.965)]
    G.add(loft(s, sole), sheet([...s[0]].reverse(), sole), sheet(s[3], sole)); G.add(tube(ring(1.3, 1.003), 0.12, accent, true, 120))
    const skin = (u, a) => { // point on the upper: arches from heel to toe
      const h = sh(u) - 0.25, w = wid(u) * 0.95, c = Math.cos(a), q = Math.sin(a), k = Math.min(1, Math.max(0, (u - 0.3) / 0.25))
      return [X(u) * 0.955, side * sb(u) - w * Math.sign(c) * Math.abs(c) ** (0.75 + 0.15 * k) * (1 - (0.22 - 0.13 * k) * q), 2.2 + (h - 2.2) * q ** (0.5 + 0.25 * k)]
    }
    const A = 18, rings = U.map(u => Array.from({ length: A + 1 }, (_, k) => skin(u, Math.PI * k / A)))
    const up = loft(rings, white, false); up.material.side = T.DoubleSide; G.add(up)
    const col1 = add(new T.SphereGeometry(1, 28, 18), dark, X(0.2), side * sb(0.2), 9.7); col1.scale.set(4.9, 2.9, 0.75)
    const rim = add(new T.TorusGeometry(1, 0.14, 10, 40), mat('#c9d0e4', 0.9), X(0.2), side * sb(0.2), 9.95); rim.scale.set(4.9, 2.95, 3)
    for (let k = 0; k < 5; k++) { const u = 0.42 + k * 0.06, z = sh(u) - 0.05, l = add(rbox(0.55, 4.4 - k * 0.2, 0.4, 0.18), sole, X(u) * 0.96, side * sb(u), z - 0.25); l.rotation.y = 0.45 }
    for (const e of [-1, 1]) { const p = []; for (let k = 0; k <= 8; k++) { const q = skin(0.26 + 0.045 * k, 0.12 + 0.1 * k); p.push([q[0], side * sb(0.26 + 0.045 * k) - e * (q[1] - side * sb(0.26 + 0.045 * k)) * 1.02, q[2]]) } G.add(tube(p, 0.3, accent)) }
    const hb = add(rbox(0.5, 3.6, 4.6, 0.25), accent, X(0) + 0.75, 0, 3.4); hb.rotation.y = 0.05
  }

  // ---- soft things: pillow layers that follow the solver's lower and upper surface
  function clothGeometry(r, f, turned, seedStr) {
    const w = r.w, d = r.d, nx = w + 1, ny = d + 1, seed = [...seedStr].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)
    const rnd = k => { const s = Math.sin(seed % 977 * 12.9 + k * 78.233) * 43758.5; return s - Math.floor(s) }
    const field = src => {
      let a = new Float32Array(nx * ny)
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        let s = 0, n = 0, m = -1e9
        for (let j = Math.max(0, y - 1); j <= Math.min(d - 1, y); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x); i++) { const v = src[j * w + i]; if (v === v) { s += v; n++; m = Math.max(m, v) } }
        a[y * nx + x] = n ? 0.4 * s / n + 0.6 * m : NaN
      }
      for (let pass = 0; pass < 4; pass++) { // fill cut corners, then smooth
        const b = Float32Array.from(a)
        for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
          let s = 0, n = 0
          for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = x + p, j = y + q; if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const v = a[j * nx + i]; if (v === v) { s += v; n++ } }
          const k = y * nx + x; if (!n) continue
          b[k] = a[k] === a[k] ? a[k] * 0.4 + 0.6 * s / n : s / n
        }
        a = b
      }
      for (let k = 0; k < a.length; k++) if (a[k] !== a[k]) a[k] = r.z
      return a
    }
    const B = field(r.bot), Tt = field(r.top)
    const roll = f.how === 'roll', L = roll ? 1 : f.layers, pos = [], uv = [], idx = [], groups = []
    const start = m => groups.push({ start: idx.length, m })
    const end = () => { const g = groups[groups.length - 1]; g.count = idx.length - g.start }
    const put = (l, s) => { // one surface of one layer; s = 0 lower, 1 upper
      const at = pos.length / 3, inset = roll ? 0 : 0.12 + 0.45 * rnd(l + 3), jx = roll ? 0 : (rnd(l * 2 + 9) - 0.5) * 0.5, jy = roll ? 0 : (rnd(l * 5 + 1) - 0.5) * 0.5
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const k = y * nx + x, b = B[k], t = Math.max(Tt[k], b + 0.25), wr = 0.09 * Math.sin(x * 0.9 + seed % 13 + l) * Math.sin(y * 0.7 + l * 2)
        const lo = b + (t - b) * l / L, hi = b + (t - b) * (l + 1) / L, mid = (lo + hi) / 2, half = (hi - lo) / 2
        let e
        if (roll) { const p = turned ? Math.min(x, w - x) : Math.min(y, d - y), q = Math.min((turned ? w : d) / 2, half + 0.8); e = p >= q ? 1 : Math.sqrt(1 - (1 - p / q) ** 2) }
        else { const p = Math.min(x, w - x, y, d - y), q = Math.min(1.6, half + 0.35); e = p >= q ? 1 : Math.sqrt(1 - (1 - p / q) ** 2) }
        let px = x, py = y
        const cr = roll ? 0.6 : 2.2, ex = Math.min(x, w - x), ey = Math.min(y, d - y) // round the plan corners
        if (ex < cr && ey < cr) { const a = cr - ex, c = cr - ey, m = Math.max(a, c), g = Math.hypot(a, c); if (g > 0) { const q = m / g; px = x < w / 2 ? cr - a * q : w - cr + a * q; py = y < d / 2 ? cr - c * q : d - cr + c * q } }
        px = inset + px * (w - 2 * inset) / w + jx * 0.5; py = inset + py * (d - 2 * inset) / d + jy * 0.5
        pos.push(px, py, mid + (s ? 1 : -1) * half * e * 0.985 + (l === L - 1 && s ? wr : 0) - r.z)
        const u = x / w, v = y / d; if (turned) uv.push(v, 1 - u); else uv.push(u, v)
      }
      const inner = !(l === 0 && !s) && !(l === L - 1 && s) // hidden middles are left out
      for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
        if (inner && Math.min(x, w - 1 - x, y, d - 1 - y) > 2) continue
        const a = at + y * nx + x, b = a + 1, c = a + nx, e = c + 1
        if (s) idx.push(a, b, e, a, e, c); else idx.push(a, e, b, a, c, e)
      }
      return at
    }
    let lowAt, upAt
    start(1); for (let l = 0; l < L; l++) { lowAt = put(l, 0); if (l < L - 1) put(l, 1) } end()
    start(0); upAt = put(L - 1, 1); end()
    if (roll) { // spiral ends
      start(2)
      for (const far of [0, 1]) {
        const n = turned ? nx : ny, at = pos.length / 3
        for (let k = 0; k < n; k++) for (const s of [lowAt, upAt]) {
          const g = turned ? (far ? d : 0) * nx + k : k * nx + (far ? w : 0), i = (s + g) * 3
          pos.push(pos[i], pos[i + 1], pos[i + 2])
        }
        let zl = 1e9, zh = -1e9; for (let k = at; k < pos.length / 3; k++) { zl = Math.min(zl, pos[k * 3 + 2]); zh = Math.max(zh, pos[k * 3 + 2]) }
        for (let k = 0; k < n * 2; k++) uv.push((k >> 1) / (n - 1), (pos[(at + k) * 3 + 2] - zl) / (zh - zl || 1))
        for (let k = 0; k < n - 1; k++) { const a = at + k * 2; if ((far === 1) !== turned) idx.push(a, a + 2, a + 3, a, a + 3, a + 1); else idx.push(a, a + 3, a + 2, a, a + 1, a + 3) }
      }
      end()
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    for (const q of groups) g.addGroup(q.start, q.count, q.m)
    g.computeVertexNormals(); return g
  }
  function clothMats(t, how) {
    const rough = t.kind === 'jacket' ? 0.42 : 0.92, bump = { bumpMap: clothBump(), bumpScale: t.kind === 'towel' ? 2.4 : 0.9 }
    return [new T.MeshStandardMaterial({ map: clothFace(t, how), roughness: rough, ...bump }), mat(t.color, rough, 0, bump), new T.MeshStandardMaterial({ map: spiral(t), roughness: 0.95 })]
  }

  // ---- the see-through bag
  let seams = [], glass = [], ambers = []
  function drawBag(b) {
    spec = b; bagGroup.clear(); lid = null; seams = []; glass = []; ambers = []
    const { w: W, d: D, h: H, shell: S } = b, L = [-S, W + S]
    const seam = mat('#6f86ea', 0.5, 0, { emissive: col('#5f78e8'), emissiveIntensity: 0.55 }), amber = mat('#ffb454', 0.4, 0, { emissive: col('#ffb454'), emissiveIntensity: 0.7 })
    const pane = (c, o) => { const m = new T.MeshStandardMaterial({ color: col(c), roughness: 0.55, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false }); m.userData.open = o; glass.push(m); return m }
    const cloth = mat('#1f2a58', 0.85); seams.push(seam); ambers.push(amber)
    const add = (...o) => (o.forEach(q => bagGroup.add(q)), o[0])
    const bones = (a, c, idx, m, r = 0.16) => idx.forEach(i => add(tube([a[i], c[i]], r, m, false, 2)))
    if (b.id === 'backpack') {
      const at = (y, g, top) => outline(L[0] - g, L[1] + g, -S, H + S + top, b.rbx + S, b.rtx + S, (x, z) => [x, y, z])
      const back = at(D + 3.4, 0, 0.4), mid = at(D / 2, 0.5, 0.3), front = at(-S, 0, -0.4)
      add(sheet(back, pane('#2a3a78', 0.8)), loft([back, mid], pane('#5d74cc', 0.13)), loft([mid, front], pane('#9db4ff', 0.05)), sheet(front, pane('#9db4ff', 0.035)))
      add(tube(back, 0.3, seam, true), tube(mid, 0.2, seam, true), tube(front, 0.3, seam, true)); bones(back, mid, [0, 8, 9, 17, 18, 26, 27, 35], seam); bones(mid, front, [0, 8, 9, 17, 18, 26, 27, 35], seam)
      add(sheet(outline(1, W - 1, 0, 34, 2, 2, (x, z) => [x, D + 0.15, z]), pane('#6f86dd', 0.16)))
      for (const s of [-1, 1]) { const x = W / 2 + s * 8; add(tube([[x, D + 4, H - 3], [x + s * 3, D + 9, H - 9], [x + s * 5, D + 10, H * 0.5], [x + s * 6, D + 7, 12], [x + s * 5, D + 4, 2]], 1.3, cloth, false, 40)) }
      add(tube([[W / 2 - 5, D + 2, H + S], [W / 2 - 3.6, D, H + 6], [W / 2 + 3.6, D, H + 6], [W / 2 + 5, D + 2, H + S]], 0.75, cloth, false, 30))
      const p = outline(W / 2 - 14, W / 2 + 14, 1, 21, 4, 3, (x, z) => [x, -S - 4, z]), p0 = p.map(q => [q[0], -S, q[2]])
      add(sheet(p, pane('#ffcf8a', 0.05)), loft([p0, p], pane('#ffcf8a', 0.05)), tube(p, 0.24, amber, true)); bones(p0, p, [0, 8, 9, 17, 18, 26, 27, 35], amber, 0.12)
      const sp = outline(D / 2 - 5, D / 2 + 5, 0, 16, 2, 1, (y, z) => [W + S + 9.2, y, z]), s0 = sp.map(q => [W + S + 0.4, q[1], q[2]])
      add(loft([s0, sp], pane('#9db4ff', 0.07)), tube(sp, 0.2, seam, true))
      for (const z of [10, 38]) add(tube([[-S, D / 2 - 5, z], [-S - 8.4, D / 2 - 4, z], [-S - 8.8, D / 2 + 4, z], [-S, D / 2 + 5, z]], 0.5, cloth, false, 30))
    } else if (b.id === 'suitcase') {
      const at = (z, g) => outline(L[0] - g, L[1] + g, -S - g, D + S + g, b.corner + S, b.corner + S, (x, y) => [x, y, z])
      const low = at(-S, -1.6), a = at(1, 0), r = at(H * 0.72, 0)
      add(sheet(low, pane('#2a3a78', 0.75)), loft([low, a], pane('#5d74cc', 0.3)), loft([a, r], pane('#7f97ee', 0.09)), tube(low, 0.25, seam, true), tube(r, 0.42, seam, true)); bones(low, a, [0, 8, 9, 17, 18, 26, 27, 35], seam); bones(a, r, [0, 8, 9, 17, 18, 26, 27, 35], seam)
      for (let x = 7; x < W; x += 7.6) add(tube([[x, -S, H * 0.7], [x, -S, 1], [x, 0, -S], [x, D, -S], [x, D + S, 1], [x, D + S, H * 0.7]], 0.1, seam, false, 40))
      for (const y of [1, D - 1]) for (const z of [2, H * 0.6]) { const o = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 1.8, 28), mat('#141a35', 0.6)); o.position.set(-S - 2.8, y, z); add(o) }
      add(tube([[W + S, D / 2 - 7, H * 0.4], [W + S + 3, D / 2 - 5.5, H * 0.4], [W + S + 3, D / 2 + 5.5, H * 0.4], [W + S, D / 2 + 7, H * 0.4]], 0.7, cloth, false, 30))
      lid = new T.Group(); lid.position.set(0, D + S, H * 0.72); bagGroup.add(lid)
      const lp = (z, g) => outline(L[0] - g, L[1] + g, -(D + 2 * S) - g, g, b.corner + S, b.corner + S, (x, y) => [x, y, z]), hh = H * 0.28 + S
      const l0 = lp(0.5, 0), l1 = lp(hh - 1, 0), l2 = lp(hh, -1.6)
      lid.add(loft([l0, l1], pane('#7f97ee', 0.09)), loft([l1, l2], pane('#7f97ee', 0.09)), sheet(l2, pane('#5d74cc', 0.16)), tube(l0, 0.42, seam, true), tube(l2, 0.25, seam, true))
      const pk = outline(W / 2 - 21, W / 2 + 21, -(D / 2 + S + 14), -(D / 2 + S - 14), 3, 3, (x, y) => [x, y, hh - 3.2]); lid.add(sheet(pk, pane('#ffcf8a', 0.07)), tube(pk, 0.24, amber, true))
    } else {
      const at = (x, g) => outline(-S - g, D + S + g, -S, H + S + g, b.rby + S, b.rty + S, (y, z) => [x, y, z])
      const xs = [L[0], 9, W / 2, W - 9, L[1]], R = xs.map((x, i) => at(x, [0, 0.7, 1, 0.7, 0][i]))
      add(loft(R, pane('#8ea6ff', 0.06)), sheet(R[0], pane('#5d74cc', 0.14)), sheet(R[4], pane('#5d74cc', 0.14)), tube(R[0], 0.3, seam, true), tube(R[4], 0.3, seam, true), tube(R[1], 0.2, seam, true), tube(R[3], 0.2, seam, true))
      for (const i of [0, 8, 9, 13, 22, 26, 27, 35]) add(tube(R.map(q => q[i]), 0.14, seam, false, 20))
      add(sheet(outline(0, W, 0, D, 3, 3, (x, y) => [x, y, -S + 0.1]), pane('#2a3a78', 0.7)))
      add(tube([[3, D / 2, H + S + 1], [W / 2, D / 2, H + S + 1.4], [W - 3, D / 2, H + S + 1]], 0.34, amber, false, 20))
      for (const y of [-S - 1, D + S + 1]) add(tube([[W / 2 - 11, y, 4], [W / 2 - 11, y, H * 0.75], [W / 2 - 9, D / 2 + (y - D / 2) * 0.5, H + 8], [W / 2, D / 2 + (y - D / 2) * 0.32, H + 12], [W / 2 + 9, D / 2 + (y - D / 2) * 0.5, H + 8], [W / 2 + 11, y, H * 0.75], [W / 2 + 11, y, 4]], 0.7, cloth, false, 60))
      const p = outline(W / 2 - 18, W / 2 + 18, 0, 19, 3, 2, (x, z) => [x, -S - 4, z]), p0 = p.map(q => [q[0], -S, q[2]])
      add(sheet(p, pane('#ffcf8a', 0.05)), loft([p0, p], pane('#ffcf8a', 0.05)), tube(p, 0.24, amber, true))
    }
    root.position.set(-W / 2, S, D / 2)
    orbit.target.set(0, H * 0.48, 0); setClosed(state.closed); dirty = true
  }
  function setClosed(v) {
    state.closed = v
    glass.forEach(m => { m.opacity = m.userData.open + (0.97 - m.userData.open) * v; m.depthWrite = v > 0.6; m.color.lerpColors(m.userData.c0 || (m.userData.c0 = m.color.clone()), col(ambers.length && m.userData.c0.r > 0.9 ? '#34437f' : '#2b3a78'), v) })
    if (lid) lid.rotation.x = -(1 - v) * 1.75
    dirty = true
  }
  const seamOk = () => { const c = state.over ? '#ff5a4c' : '#5f78e8', b = state.over ? '#ff7a6c' : '#6f86ea'; seams.forEach(m => { m.emissive.set(c); m.color.set(b) }) }

  // ---- putting things in the bag
  const turnMatrix = t => { const m = new T.Matrix4(), e = [0, 1, 2].map(r => [0, 1, 2].map(c => t[r] === c ? t[r + 3] : 0)); m.set(...e[0], 0, ...e[1], 0, ...e[2], 0, 0, 0, 0, 1); return m }
  function pickTurn(size, want) {
    for (const k of ['up', 'side', 'end', 'flip']) for (const t of Solver.TURNS[k]) if ([0, 1, 2].every(a => Math.abs(size[t[a]] - want[a]) < 0.6)) return t
    return Solver.TURNS.up[0]
  }
  function dispose(g) { g.traverse(o => { if (o.geometry && ![...cache.values()].includes(o.geometry)) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose() }) }) }
  function register(id, group, extra) {
    const mats = []
    group.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.id = id; [].concat(o.material).forEach(m => { if (!mats.includes(m)) { mats.push(m); m.userData.o = m.opacity; m.userData.t = m.transparent; m.userData.e = m.emissive.clone(); m.userData.i = m.emissiveIntensity } }) } })
    nodes.set(id, { group, mats, ...extra }); return group
  }
  function rigid(t) { const inner = build(t); if (t.scale) inner.scale.set(...t.scale); return inner }

  // data: { things: Map(id -> resolved thing), items, placed, pockets, nested }
  function setLayout(data) {
    nodes.forEach(n => { n.group.parent && n.group.parent.remove(n.group); dispose(n.group) }); nodes.clear(); anims = anims.filter(a => !a.drop)
    if (lid) [...lid.children].filter(c => c.userData.item).forEach(c => lid.remove(c))
    for (const r of data.placed) {
      const t = data.items[r.i], s = t.shapes[r.si], g = new T.Group()
      if (t.soft) {
        const f = t.forms[s.form]; g.position.set(r.x, r.y, r.z)
        g.add(new T.Mesh(clothGeometry(r, f, s.turned, t.id), clothMats(t, f.how)))
        itemsGroup.add(register(t.id, g, { soft: true, r, f, turned: s.turned, z: r.z, main: true }))
      } else {
        const inner = rigid(t), hold = new T.Group(); hold.add(inner); hold.applyMatrix4(turnMatrix(s.turn)); g.add(hold)
        g.position.set(r.x + r.w / 2, r.y + r.d / 2, r.z); hold.position.set(-s.centre[0], -s.centre[1], -s.centre[2])
        itemsGroup.add(register(t.id, g, { r, z: r.z, main: true, inner }))
      }
    }
    const { w: W, d: D, h: H, shell: S } = spec
    for (const p of data.pockets) {
      const t = data.things.get(p.id), g = new T.Group(), hold = new T.Group(), flat = spec.id === 'suitcase'
      const turn = pickTurn(t.size, flat ? [p.w, p.h, p.t] : [p.w, p.t, p.h]), cz = t.size[2] / 2
      const c = [0, 0, cz], m = [0, 1, 2].map(k => c[turn[k]] * turn[k + 3])
      hold.add(rigid(t)); hold.applyMatrix4(turnMatrix(turn)); hold.position.set(-m[0], -m[1], -m[2]); g.add(hold)
      const pk = spec.pockets.find(q => q.id === p.pocket), wide = Math.max(...data.pockets.filter(q => q.pocket === p.pocket && q.v === p.v).map(q => q.u + q.w)), u = p.u + p.w / 2 - wide / 2
      if (flat) { g.position.set(W / 2 + u, -(D / 2 + S) - pk.h / 2 + p.v + p.h / 2, H * 0.28 + S - 1.7); g.userData.item = true; lid.add(g) }
      else {
        if (p.pocket === 'sleeve') g.position.set(W / 2, D + 1.4 + p.t / 2 - 0.4, 0.5 + p.h / 2)
        else if (p.pocket === 'front') g.position.set(W / 2 + u, -S - 0.4 - 1.6, 1.8 + p.v + p.h / 2)
        else if (p.pocket === 'side') g.position.set(W + S + 0.9 + p.w / 2, D / 2, 0.6 + p.h / 2)
        else g.position.set(-S - 0.6 - p.w / 2, D / 2, p.h / 2 - 1)
        itemsGroup.add(g)
      }
      register(t.id, g, { z: g.position.z, pocket: p.pocket })
    }
    for (const q of data.nested) {
      const t = data.things.get(q.id), host = nodes.get(q.host); if (!host) continue
      const w = 9, d = 5.6, r = { w, d, z: 0, bot: new Float32Array(w * d | 0 || 54).fill(0), top: new Float32Array(54).fill(5) }
      const g = new T.Group(); r.d = 6; r.bot = new Float32Array(54); r.top = new Float32Array(54).fill(5.2)
      g.add(new T.Mesh(clothGeometry(r, { how: 'roll', layers: 1 }, false, t.id), clothMats(t, 'roll'))); g.position.set(-13.2, -3, 6.4)
      host.inner.add(g); register(t.id, g, { nested: q.host, z: 6.4 })
    }
    paintFocus(); place()
  }
  // same things, new heights: used while the squeeze slider moves
  function update(placed, items, over) {
    for (const r of placed) {
      const n = nodes.get(items[r.i].id); if (!n) continue
      n.z = r.z; n.r = r
      if (n.soft) { const m = n.group.children[0]; m.geometry.dispose(); m.geometry = clothGeometry(r, n.f, n.turned, items[r.i].id); n.group.position.set(r.x, r.y, r.z) }
    }
    state.over = over; seamOk(); place()
  }
  function place() { nodes.forEach((n, id) => { if (n.main) n.group.position.z = n.z * (1 + state.spread * 1.25) + (n.drop || 0); else if (!n.nested) { n.group.position.z = n.z + (n.drop || 0) } n.group.visible = !state.hidden.has(id) }); dirty = true }
  function setHidden(ids) { state.hidden = new Set(ids); place() }
  function setSpread(v) { state.spread = v; place() }
  function paintFocus() {
    const f = state.focus
    nodes.forEach((n, id) => {
      const on = !f || f.has(id), hot = (f && f.has(id)) || state.glow.has(id)
      n.mats.forEach(m => {
        m.transparent = on ? m.userData.t : true; m.opacity = on ? m.userData.o : 0.13; m.depthWrite = on
        m.emissive.copy(m.userData.e); m.emissiveIntensity = m.userData.i
        if (hot && m.userData.i <= 1 && m.userData.e.getHex() === 0) { m.emissive.set('#ffb454'); m.emissiveIntensity = 0.16 }
        m.needsUpdate = true
      })
    }); dirty = true
  }
  function setGlow(ids) { state.glow = new Set(ids); paintFocus() }
  function setFocus(ids) { state.focus = ids && ids.length ? new Set(ids) : null; paintFocus() }

  // ---- motion
  const ease = t => 1 - (1 - t) ** 3
  function run(ms, fn, done, drop) { if (calm) { fn(1); done && done(); dirty = true; return } anims.push({ t0: performance.now(), ms, fn, done, drop }); dirty = true }
  function dropIn(id, loose, done) {
    const n = nodes.get(id); if (!n || n.nested) { done && done(); return }
    if (n.soft) n.group.scale.z = loose
    run(520, t => { n.drop = (1 - ease(t)) * (n.pocket ? 16 : spec.h + 12 - n.z * 0.4); place() }, () => {
      if (!n.soft || loose < 1.05) { n.group.scale.z = 1; done && done(); return }
      run(420, t => { n.group.scale.z = loose + (1 - loose) * ease(t); dirty = true }, done, true)
    }, true)
  }
  function settleNow() { anims = anims.filter(a => !a.drop); nodes.forEach(n => { n.drop = 0; if (n.soft) n.group.scale.z = 1 }); place() }
  const VIEWS = { front: [0.0, 0.16], side: [Math.PI / 2, 0.16], back: [Math.PI, 0.2], top: [0, 1.45], free: [0.55, 0.42] }
  function look(name) {
    const [az, el] = VIEWS[name], a0 = orbit.az, e0 = orbit.el, d = ((az - a0 + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
    run(600, t => { orbit.az = a0 + d * ease(t); orbit.el = e0 + (el - e0) * ease(t) })
  }
  function close(v) { const c = state.closed, s = state.spread; run(700, t => { state.spread = s * (1 - ease(t) * v); setClosed(c + (v - c) * ease(t)); place() }) }
  function zoom(k) { orbit.zoom = Math.min(2.6, Math.max(0.55, (orbit.zoom || 1) * k)); dirty = true }

  function frame() {
    requestAnimationFrame(frame)
    const now = performance.now()
    for (const a of [...anims]) { const t = Math.min(1, (now - a.t0) / a.ms); a.fn(t); dirty = true; if (t >= 1) { anims.splice(anims.indexOf(a), 1); a.done && a.done() } }
    if (dirty) { dirty = false; draw() }
  }
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !spec) return
    const pr = Math.min(2, devicePixelRatio || 1)
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) { renderer.setPixelRatio(pr); renderer.setSize(w, h, false) }
    camera.aspect = w / h
    const wide = spec.w + (spec.id === 'backpack' ? 24 : 16), tall = spec.h * (1 + state.spread * 0.95) + (spec.id === 'suitcase' ? 36 * (1 - state.closed) + 14 : 16) + (+state.over || 0), k = Math.tan(camera.fov * Math.PI / 360)
    const dist = Math.max(tall / 2 / k, wide / 2 / k / camera.aspect) * 1.04 + spec.d * 0.6
    const r = dist / (orbit.zoom || 1), ty = spec.h * 0.48 * (1 + state.spread * 0.95) + (spec.id === 'suitcase' ? 12 * (1 - state.closed) : 1) + (+state.over || 0) / 2
    camera.position.set(r * Math.sin(orbit.az) * Math.cos(orbit.el), ty + r * Math.sin(orbit.el), r * Math.cos(orbit.az) * Math.cos(orbit.el))
    camera.lookAt(0, ty, 0); camera.near = 5; camera.far = 900; camera.updateProjectionMatrix()
    renderer.render(scene, camera); hooks.onDraw && hooks.onDraw()
  }
  function screen(id) { // where a thing is on screen, for its label
    const n = nodes.get(id); if (!n || !n.group.visible) return null
    const b = new T.Box3().setFromObject(n.group), p = new T.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2).project(camera)
    return [(p.x + 1) / 2 * canvas.clientWidth, (1 - p.y) / 2 * canvas.clientHeight]
  }
  function pick(e) {
    const b = canvas.getBoundingClientRect(), ray = new T.Raycaster(), hit = []
    ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera)
    nodes.forEach(n => n.group.visible && hit.push(n.group))
    const f = ray.intersectObjects(hit, true)[0]; return f ? f.object.userData.id : null
  }
  function controls() {
    const pts = new Map(); let moved = 0, pinch = 0
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0 })
    canvas.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId)
      if (!p) { if (e.pointerType === 'mouse') hooks.onHover && hooks.onHover(pick(e)); return }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY])
      if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(g / pinch); pinch = g; return }
      orbit.az -= dx * 0.008; orbit.el = Math.min(1.5, Math.max(-0.12, orbit.el + dy * 0.006)); dirty = true
    })
    const up = e => { if (pts.delete(e.pointerId) && e.type === 'pointerup' && moved < 6) hooks.onPick && hooks.onPick(pick(e)) }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0012)) }, { passive: false })
    canvas.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]
      if (k) { e.preventDefault(); orbit.az += k[0]; orbit.el = Math.min(1.5, Math.max(-0.12, orbit.el + k[1])); dirty = true } else if (e.key === '+' || e.key === '=') zoom(1.15); else if (e.key === '-') zoom(1 / 1.15)
    })
  }

  function init(c, h) {
    canvas = c; hooks = h
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1
    scene = new T.Scene(); camera = new T.PerspectiveCamera(26, 1, 5, 900)
    root = new T.Group(); root.rotation.x = -Math.PI / 2; bagGroup = new T.Group(); itemsGroup = new T.Group(); root.add(itemsGroup, bagGroup); scene.add(root)
    const env = new T.Scene(); env.background = col('#141b3c') // soft boxes for reflections
    for (const [c2, i, x, y, z, s] of [['#ffd2a0', 4.5, 60, 60, 50, 40], ['#8fa6ff', 3.5, -70, 30, 30, 50], ['#ffffff', 2.2, 0, 90, -20, 60]]) { const o = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ color: col(c2).multiplyScalar(i), side: T.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); env.add(o) }
    scene.environment = new T.PMREMGenerator(renderer).fromScene(env, 0.04).texture
    scene.add(new T.HemisphereLight('#c9d4ff', '#2a2440', 0.7))
    const key = new T.DirectionalLight('#ffe8cc', 2.3); key.position.set(55, 110, 80); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.25; key.shadow.radius = 5
    Object.assign(key.shadow.camera, { left: -65, right: 65, top: 95, bottom: -40, near: 20, far: 300 }); scene.add(key)
    const rim = new T.DirectionalLight('#8fa6ff', 1.5); rim.position.set(-80, 50, -60); scene.add(rim)
    const floor = new T.Mesh(new T.CircleGeometry(150, 64), new T.ShadowMaterial({ opacity: 0.42 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)
    const pool = new T.Mesh(new T.CircleGeometry(46, 64), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paint(256, 256, g => { const q = g.createRadialGradient(128, 128, 10, 128, 128, 128); q.addColorStop(0, 'rgba(120,142,255,.34)'); q.addColorStop(0.45, 'rgba(90,108,210,.14)'); q.addColorStop(1, 'rgba(90,108,210,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256) }) })); pool.rotation.x = -Math.PI / 2; pool.position.y = -0.1; scene.add(pool)
    controls(); new ResizeObserver(() => { dirty = true }).observe(canvas); requestAnimationFrame(frame)
  }
  window.View = { init, drawBag, setLayout, update, setHidden, setSpread, setFocus, setGlow, dropIn, settleNow, look, close, zoom, screen, redraw: draw, orbit, invalidate: () => { dirty = true }, get closed() { return state.closed } }
})()
