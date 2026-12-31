// One host draw submits one frame. The host owns scheduling and recovery.
export async function create(canvas, fixture) {
  const pc = await import('/vendor/playcanvas/playcanvas.min.mjs')
  const device = new pc.WebglGraphicsDevice(canvas, {
    alpha: false, antialias: true, depth: true, stencil: false, preserveDrawingBuffer: false
  })
  return make(pc, device, fixture)
}

export function make(pc, device, fixture) {
  const app = new pc.AppBase(device.canvas)
  const options = new pc.AppOptions()
  options.graphicsDevice = device
  options.componentSystems = [pc.CameraComponentSystem, pc.LightComponentSystem, pc.RenderComponentSystem]
  options.devtools = false
  app.init(options)
  app.scene.clusteredLightingEnabled = false // One local light gets its own 1024 map.
  const materials = []
  function dispose() {
    if (!app.graphicsDevice) return
    for (const material of materials) material.destroy()
    app.destroy()
  }

  function entity(name) {
    const node = new pc.Entity(name, app)
    app.root.addChild(node)
    return node
  }

  const rgb = hex => new pc.Color().fromString(hex)
  const models = new Map()
  function model(shape) {
    if (!models.has(shape)) {
      const geometry = {
        sphere: () => new pc.SphereGeometry({ latitudeBands: 16, longitudeBands: 32 }),
        cylinder: () => new pc.CylinderGeometry({ capSegments: 32, heightSegments: 1 }),
        box: () => new pc.BoxGeometry()
      }[shape]()
      const mesh = pc.Mesh.fromGeometry(device, geometry)
      const vertices = new Float32Array(geometry.positions)
      models.set(shape, { mesh, vertices, indices: geometry.indices })
    }
    return models.get(shape)
  }

  function makePart(part) {
    const node = entity(part.key)
    const material = new pc.StandardMaterial()
    materials.push(material)
    material.diffuse = rgb(part.color)
    material.useMetalness = true
    material.metalness = part.metalness
    material.gloss = 1 - part.roughness
    material.enableGGXSpecular = true
    if (part.alpha < 1) {
      material.blendType = pc.BLEND_NORMAL
      material.opacity = part.alpha
      material.depthWrite = false
    }
    if (part.glow) {
      material.emissive = rgb(part.color)
      material.emissiveIntensity = part.glow
    }
    material.update()
    const geometry = model(part.shape)
    const instance = new pc.MeshInstance(geometry.mesh, material, node)
    node.setLocalScale(...part.size)
    node.setPosition(...part.p)
    node.addComponent('render', {
      meshInstances: [instance], castShadows: part.cast, receiveShadows: part.receive
    })
    return { node, instance, material, part, geometry }
  }

  function light(name, position, target, settings) {
    const node = entity(name)
    node.addComponent('light', settings)
    node.setPosition(...position)
    node.lookAt(...target)
    node.rotateLocal(90, 0, 0) // Light direction is local -Y. lookAt aligns -Z.
    return node
  }

  try {
    const view = entity('view')
    view.addComponent('camera', {
      clearColor: rgb(fixture.clear), gammaCorrection: pc.GAMMA_SRGB,
      toneMapping: pc.TONEMAP_NONE, aspectRatioMode: pc.ASPECT_MANUAL, horizontalFov: false
    })
    const camera = view.camera.camera
    const { fill, key, position, target, color, range, angle } = fixture.light
    // PlayCanvas uses direct diffuse weights and 16/(1+d²) attenuation.
    // Match Three's Lambert term at the lamp target, including the shared range cutoff.
    const distance2 = new pc.Vec3(...position).sub(new pc.Vec3(...target)).lengthSq()
    const gain = linear => linear >= 1 ? linear : linear ** (1 / 2.2)
    const directional = gain(1.65 / Math.PI)
    const intensity = gain(5 * (1 + distance2) / (16 * Math.PI * distance2))
    app.scene.ambientLight = rgb(fill).linear().mulScalar(0.86 / Math.PI).gamma()
    light('fill', key, [0, 0, 0], {
      type: 'directional', color: rgb(fill), intensity: directional, castShadows: false
    })
    const lamp = light('lamp', position, target, {
      type: 'spot', color: rgb(color), intensity, range, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED,
      outerConeAngle: angle, innerConeAngle: angle * 0.55,
      castShadows: true, shadowResolution: 1024, shadowType: pc.SHADOW_PCF5,
      shadowUpdateMode: pc.SHADOWUPDATE_REALTIME, shadowBias: 0.1, normalOffsetBias: 0.002
    })
    const parts = fixture.parts.map(makePart)
    const info = {
      version: pc.version, revision: pc.revision, samples: device.samples,
      ambientLinearScale: 0.86 / Math.PI, directional, intensity, spotRange: range,
      inner: lamp.light.innerConeAngle, outer: lamp.light.outerConeAngle,
      shadow: { resolution: lamp.light.shadowResolution, pcf5: lamp.light.shadowType === pc.SHADOW_PCF5 },
      pick: 'PlayCanvas screenToWorld + Ray + mesh AABB, CPU front triangles from rendered geometry',
      limitations: 'Native light falloff matched at target only. Engine MSAA resolves to canvas. Host recreates on loss.'
    }

    function draw({ width, height, eye, target, fov, near, far, offset, place, packed, lamp: on }) {
      if (device.width !== width || device.height !== height) device.setResolution(width, height)
      camera.aspectRatio = width / height
      camera.fov = fov
      camera.nearClip = near
      camera.farClip = far
      view.setPosition(...eye)
      view.lookAt(...target)
      lamp.enabled = on
      for (const { node, part, material } of parts) {
        node.enabled = (!part.only || part.only === place) && !(packed && part.id === 'stand')
        if (part.movable) node.setPosition(part.p[0] + offset, part.p[1], part.p[2])
        if (part.glow && material.emissiveIntensity !== (on ? part.glow : 0)) {
          material.emissiveIntensity = on ? part.glow : 0
          material.update()
        }
      }
      app.render()
    }

    function project(point) {
      const p = camera.worldToScreen(new pc.Vec3(...point), device.width, device.height)
      return [p.x, p.y]
    }

    function pick(x, y) {
      const eye = view.getPosition()
      const point = camera.screenToWorld(x, y, 1, device.width, device.height)
      const ray = new pc.Ray(eye, point.sub(eye).normalize())
      const cosine = ray.direction.dot(view.forward)
      const hits = []
      for (const { node, instance, geometry, part } of parts) {
        if (!node.enabled || !instance.aabb.intersectsRay(ray)) continue
        const inv = new pc.Mat4().copy(node.getWorldTransform()).invert()
        const origin = inv.transformPoint(ray.origin)
        // Leave the transformed direction unnormalized to compare world distances.
        const direction = inv.transformVector(ray.direction)
        const distance = hit(pc, geometry, origin, direction, camera.nearClip / cosine, camera.farClip / cosine)
        if (Number.isFinite(distance)) hits.push({ key: part.key, distance })
      }
      return hits.sort((a, b) => a.distance - b.distance).map(h => h.key)
    }

    return { draw, pick, project, dispose, info }
  } catch (error) {
    dispose()
    throw error
  }
}

// Moller-Trumbore on the uploaded indexed triangles. Keep the nearest face per part.
function hit(pc, { vertices, indices }, origin, direction, near, far) {
  const a = new pc.Vec3(), b = new pc.Vec3(), c = new pc.Vec3()
  const p = new pc.Vec3(), q = new pc.Vec3(), s = new pc.Vec3()
  const vertex = (v, i) => v.set(vertices[i * 3], vertices[i * 3 + 1], vertices[i * 3 + 2])
  let best = Infinity
  for (let i = 0; i < indices.length; i += 3) {
    vertex(a, indices[i])
    vertex(b, indices[i + 1]).sub(a)
    vertex(c, indices[i + 2]).sub(a)
    p.cross(direction, c)
    const det = b.dot(p)
    if (det <= 1e-10) continue
    s.sub2(origin, a)
    const u = s.dot(p) / det
    if (u < 0 || u > 1) continue
    q.cross(s, b)
    const v = direction.dot(q) / det
    if (v < 0 || u + v > 1) continue
    const t = c.dot(q) / det
    if (t >= near && t <= far && t < best) best = t
  }
  return best
}
