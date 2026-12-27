import { sizeOf } from './furniture.js'
import { area, isObstacle } from './plan.js'

// Light follows the level the host supplies. Furniture type and room name never imply a task.
export function lampLevel(level) {
  if (!Number.isFinite(level) || level <= 0) return 0
  const x = Math.min(level, 1.5)
  return x * (0.012 + 0.84 * x)
}

// Give larger rooms more coverage. No room names, finish or inventory enter the calculation.
export function fillGain(room) {
  return Math.max(0.72, Math.min(1.45, Math.sqrt(area(room) / 12)))
}

// Soft local cones supplement each room's shadowed fill. The source is a model's glow
// or the lowest middle bulb of a string. Always aim away from a nearby wall.
export function coneAim(rects, x, y, z) {
  const rect = rects.find(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d)
  if (!rect || y <= 0) return null
  const [a, b, c, d] = rect, reach = Math.min(1.05, 0.84 * y)
  const inset = (v, lo, hi) => {
    const pad = Math.min((hi - lo) / 2, reach)
    return Math.max(lo + pad, Math.min(hi - pad, v))
  }
  return [inset(x, a, c), 0, inset(z, b, d)]
}

export function practicalLights(THREE, scene, rooms) {
  // Keep lights outside the cutaway groups. Orbiting the camera should not change the light count.
  const pool = []
  let stale = true
  function position(furniture) {
    let count = 0
    for (const F of furniture.values()) {
      if (count === 6) break
      const R = rooms.get(F.room)
      if (!R || !F.emitter || !R.power) continue
      const p = F.group.localToWorld(new THREE.Vector3(...F.emitter))
      const aim = coneAim(R.room.rects, p.x, p.y, p.z)
      if (!aim) continue
      if (!pool[count]) {
        const light = new THREE.SpotLight('#ffb566', 0, 2, 0.78, 0.82, 0.65)
        scene.add(light, light.target)
        pool.push({ light })
      }
      const source = pool[count++], light = source.light
      source.room = R
      light.position.copy(p)
      light.target.position.set(...aim)
      light.color.set(R.room.tint || '#ffb566')
      light.distance = Math.min(3.1, p.y * 1.6)
      source.scale = Math.min(1, p.y / 1.4) * Math.min(1, R.power / 10)
    }
    while (pool.length > count) {
      const { light } = pool.pop()
      scene.remove(light, light.target)
      light.dispose()
    }
    stale = false
  }
  return {
    moved() { stale = true },
    update(furniture, enabled) {
      if (stale) position(furniture)
      for (const { light, room, scale } of pool) {
        light.visible = enabled
        light.intensity = 5.2 * scale * lampLevel(room.level)
      }
    },
    dispose() { position([]) }
  }
}

// A cabinet can expose several shelves under the same ID. Only a unique slot
// permits the viewer to draw a precise point or a cable endpoint.
export function commonShelf(choices) {
  const F = choices?.[0]?.F
  return choices?.length > 1 && F && choices.every(s => s.F === F) ? F : null
}

export function slotOf(choices) {
  return choices?.length === 1 ? choices[0] : null
}

// Bake ambient contact in plan space. One transparent sheet above the floor and rugs,
// out of picking and shadow maps. Update after editing, never while navigating.
export function contactSheet(THREE, layout, bounds) {
  const [x0, z0, x1, z1] = bounds, w = x1 - x0, d = z1 - z0
  const c = document.createElement('canvas'), pixels = 512 / Math.max(w, d)
  c.width = Math.max(1, Math.ceil(w * pixels))
  c.height = Math.max(1, Math.ceil(d * pixels))
  const ctx = c.getContext('2d'), map = new THREE.CanvasTexture(c)
  map.generateMipmaps = false
  map.minFilter = THREE.LinearFilter
  const mat = new THREE.MeshBasicMaterial({ map, color: '#100e20', transparent: true, depthWrite: false })
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
  sheet.rotation.x = -Math.PI / 2
  sheet.position.set((x0 + x1) / 2, 0.0165, (z0 + z1) / 2)
  sheet.renderOrder = -1
  function stamp(x, z, width, depth, angle, opacity) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-angle * Math.PI / 180)
    ctx.fillStyle = '#fff'
    for (const [pad, alpha] of [[0.24, 0.012], [0.2, 0.018], [0.16, 0.027], [0.13, 0.035], [0.1, 0.046], [0.075, 0.06], [0.05, 0.08], [0.03, 0.105], [0.01, 0.14]]) {
      ctx.globalAlpha = opacity * alpha
      ctx.beginPath()
      ctx.roundRect(-width / 2 - pad, -depth / 2 - pad, width + 2 * pad, depth + 2 * pad, pad)
      ctx.fill()
    }
    ctx.restore()
  }
  function update(furniture) {
    ctx.save()
    ctx.scale(c.width / w, c.height / d)
    ctx.translate(-x0, -z0)
    ctx.clearRect(x0, z0, w, d)
    ctx.beginPath()
    for (const room of layout.rooms) for (const [a, b, e, f] of room.rects) ctx.rect(a, b, e - a, f - b)
    ctx.clip()
    for (const { r: [a, b, e, f] } of layout.walls) stamp((a + e) / 2, (b + f) / 2, e - a, f - b, 0, 1.2)
    for (const piece of furniture) {
      if (!isObstacle(piece) || piece.on || piece.z > 0.05) continue
      const [width, depth] = sizeOf(piece)
      const raised = ['chair', 'table', 'round', 'desk', 'office', 'stools', 'coffee'].includes(piece.type)
      stamp(...piece.at, width * 0.92, depth * 0.92, piece.rot || 0, raised ? 0.35 : 1.35)
    }
    ctx.restore()
    map.needsUpdate = true
  }
  update(layout.furniture)
  return { sheet, update, dispose() { sheet.geometry.dispose(); map.dispose(); mat.dispose() } }
}
