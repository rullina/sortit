// SPDX-License-Identifier: 0BSD
// Inlay textiles. Synthetic silhouettes only. The room owns sizes and placement.
import * as THREE from 'three'

// Stitch chamfered sections together. Local pattern coordinates in millimetres.
// Each row gives height, half width, half depth, corner cut and optional z/x shifts.
function sew(k, mat, rows) {
  const points = [], faces = []
  for (const [y, w, d, cut, z = 0, x = 0] of rows) {
    const a = w - cut, b = d - cut, start = points.length / 3
    for (const [u, v] of [[-a,d],[a,d],[w,b],[w,-b],[a,-d],[-a,-d],[-w,-b],[-w,b]]) {
      points.push((x + u) / 1000, y / 1000, (z + v) / 1000)
    }
    if (start) for (let i = 0; i < 8; i++) {
      const p = start + i, q = start + (i + 1) % 8
      faces.push(p - 8, q - 8, p, p, q - 8, q)
    }
  }
  // Separate cap vertices keep the pressed faces flat.
  const cap = points.length / 3
  points.push(...points.slice(0, 24), ...points.slice(-24))
  for (let i = 1; i < 7; i++) {
    faces.push(cap, cap + i + 1, cap + i, cap + 8, cap + 8 + i, cap + 9 + i)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  k.add(g, mat)
}

function zip(k, width, y, front) {
  k.box(width, 0.006, 0.004, [0, y, front], 'ink', { r: 0 })
  const x = width * 0.34
  k.box(0.014, 0.009, 0.006, [x, y - 0.002, front + 0.002], 'ink', { r: 0 })
  k.box(0.01, 0.028, 0.003, [x - 0.007, y - 0.024, front + 0.005], 'brass', { r: 0, rz: -0.26 })
}

export function backpack(k, c) {
  const shell = c || 'orange'
  sew(k, 'ink', [[0,142,70,21,-8], [15,160,86,31,-8], [39,160,86,31,-8]])
  sew(k, shell, [[37,159,85,31,-8], [225,162,85,32,-8], [348,152,83,32,-9],
    [402,132,74,32,-13], [435,93,54,24,-15], [445,62,39,17,-15]])
  // Webbing straps arch away from the back and narrow at the lower anchors.
  for (const s of [-1, 1]) {
    sew(k, 'ink', [[44,14,5,3,-82,s*102], [117,15,5,3,-113,s*106],
      [255,24,7,4,-122,s*92], [340,26,7,4,-114,s*83], [401,21,7,4,-78,s*64]])
  }
  k.tube([[-0.052,0.437,-0.032],[-0.033,0.484,-0.032],[0.033,0.484,-0.032],
    [0.052,0.437,-0.032]], 0.008, 'ink', { seg: 12, caps: false })
  sew(k, shell, [[50,102,19,11,86], [66,124,31,18,89], [210,122,31,18,89],
    [226,116,27,17,87], [238,102,17,12,80]])
  zip(k, 0.202, 0.18, 0.121)
  k.box(0.22, 0.008, 0.005, [0, 0.322, 0.075], 'ink', { r: 0 })
}

export function pouch(k, c) {
  sew(k, c || 'peach', [[0,87,35,11], [10,98,43,14], [78,99,43,15],
    [100,96,33,14], [111,85,14,9]])
  k.box(0.169, 0.003, 0.011, [0, 0.11, 0], 'ink', { r: 0 })
  zip(k, 0.158, 0.069, 0.043)
}

// Pinch the hem between two fuller layers. Offset each fold slightly.
function fold(k, mat, y, x, z, w, bias) {
  sew(k, mat, [[y,w-10,95,10,z,x], [y+8,w,108,13,z,x], [y+16,w-4,103,12,z,x],
    [y+24,w-1,109,12,z,x+bias], [y+35,w-12,98,10,z,x+bias]])
}

export function shirt(k, c) {
  const cloth = c || 'linen'
  fold(k, cloth, 0, 0, 0, 141, 2)
  // An inset neckline and two raised short sleeves folded across the chest.
  k.cyl(0.043, 0.004, [0, 0.035, -0.06], 'grey', { seg: 20, scale: [1, 1, 0.7] })
  k.cyl(0.035, 0.002, [0, 0.039, -0.06], cloth, { seg: 20, scale: [1, 1, 0.7] })
  for (const s of [-1, 1]) {
    k.box(0.109, 0.008, 0.066, [s * 0.08, 0.034, 0.008], cloth, { ry: s * 0.42, r: 0.003 })
    k.box(0.009, 0.002, 0.063, [s * 0.035, 0.041, 0.028], 'grey', { ry: s * 0.42, r: 0 })
  }
}

export function clothes(k, c) {
  fold(k, 'linen', 0, -4, 0, 140, 2)
  fold(k, c || 'royal', 35, 3, 3, 136, -3)
  fold(k, 'peach', 70, -1, -3, 138, 4)
  fold(k, 'linen', 105, 4, 2, 134, -3)
  k.box(0.026, 0.003, 0.015, [0.084, 0.139, 0.088], 'peach', { r: 0 })
}
