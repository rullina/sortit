import { sizeOf } from './furniture.js'
import { isObstacle } from './plan.js'

// Light follows the level the host supplies. Furniture type and room name never imply a task.
export function lampLevel(level) {
  if (!Number.isFinite(level) || level <= 0) return 0
  const x = Math.min(level, 1.5)
  return x * (0.025 + 0.635 * x)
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
    for (const [pad, alpha] of [[0.22, 0.03], [0.16, 0.04], [0.11, 0.055], [0.075, 0.085], [0.04, 0.12], [0.01, 0.17]]) {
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
