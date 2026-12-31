/* Offline Lantern study, fixture v1. Load the pinned Babylon 9.40 UMD first. */
;(function (host) {
  'use strict'

  async function createBabylon(canvas, fixture, binary, maps, firstFrame) {
    const B = host.BABYLON
    if (B?.Engine.Version !== '9.40.0') throw Error('Babylon.js 9.40.0 required')
    const engine = new B.Engine(canvas, true, {
      alpha: false, stencil: false, depth: true, preserveDrawingBuffer: false,
      doNotHandleContextLost: true, useExactSrgbConversions: true
    }, false)
    let lost
    try {
      if (engine.webGLVersion !== 2) throw Error('Babylon requires WebGL 2')
      engine.setHardwareScalingLevel(1)
      const { scene, api } = build(B, engine, fixture, binary, maps, firstFrame)
      await new Promise((resolve, reject) => {
        lost = () => reject(Error('Babylon context lost during preparation'))
        canvas.addEventListener('webglcontextlost', lost, { once: true })
        scene.onReadyTimeoutDuration = 30000
        scene.onReadyTimeoutObservable.addOnce(() => reject(Error('Babylon shader warmup timed out')))
        scene.executeWhenReady(resolve)
      })
      return api
    } catch (err) {
      engine.dispose()
      throw err
    } finally {
      if (lost) canvas.removeEventListener('webglcontextlost', lost)
    }
  }

  // Central differences approximate the source height map with a tangent normal map.
  function cloth(B, scene, canvas, gain) {
    const { width: w, height: h } = canvas
    const pixels = canvas.getContext('2d').getImageData(0, 0, w, h).data
    const out = new Uint8Array(pixels.length)
    const height = (x, y) => pixels[4 * ((y + h) % h * w + (x + w) % w)] / 255
    for (let y = 0, i = 0; y < h; ++y) for (let x = 0; x < w; ++x, i += 4) {
      const dx = gain * (height(x - 1, y) - height(x + 1, y)) / 2
      const dy = gain * (height(x, y + 1) - height(x, y - 1)) / 2
      const k = 127.5 / Math.hypot(dx, dy, 1)
      out[i] = Math.round(127.5 + dx * k)
      out[i + 1] = Math.round(127.5 + dy * k)
      out[i + 2] = Math.round(127.5 + k)
      out[i + 3] = 255
    }
    return B.RawTexture.CreateRGBATexture(out, w, h, scene, true, true)
  }

  function build(B, engine, s, binary, maps, firstFrame) {
    if (s.version !== 1 || s.maps.length !== maps.length) throw Error('Unexpected apartment fixture')
    const scene = new B.Scene(engine)
    const vec = p => B.Vector3.FromArray(p)
    const rgb = p => B.Color3.FromArray(p)
    const identity = B.Matrix.Identity()
    scene.useRightHandedSystem = true
    // The bedside glow has a nonzero local offset under rotated furniture.
    const prevBillboard = B.TransformNode.BillboardUseParentOrientation
    B.TransformNode.BillboardUseParentOrientation = true
    scene.onDisposeObservable.addOnce(() => { B.TransformNode.BillboardUseParentOrientation = prevBillboard })
    scene.skipPointerMovePicking = true
    const camera = new B.FreeCamera('Lantern', vec(firstFrame.camera.position), scene)
    camera.fovMode = B.Camera.FOVMODE_VERTICAL_FIXED
    scene.activeCamera = camera
    const image = scene.imageProcessingConfiguration
    image.toneMappingEnabled = true
    image.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES
    image.exposure = 1.21 / .8
    // Approximate diffuse energy from the three environment panels. No PMREM.
    const ambient = rgb(s.environment.background)
    for (const p of s.environment.planes) {
      const solidAngle = 4 * Math.atan((p.size / 2) ** 2 /
        (Math.hypot(...p.position) * Math.sqrt(vec(p.position).lengthSquared() + p.size ** 2 / 2)))
      ambient.addInPlace(rgb(p.color).scale(solidAngle / (4 * Math.PI)))
    }
    scene.ambientColor = ambient
    const bg = rgb(s.background).toGammaSpace(true)
    scene.clearColor = new B.Color4(bg.r, bg.g, bg.b, 1)

    const renderer = engine.getGlInfo()?.renderer || 'unknown'
    const software = /swiftshader|llvmpipe|software/i.test(renderer)
    const lights = [], shadows = []
    for (const data of s.lights) {
      if (!data.intensity && !data.one) continue
      const p = vec(data.position)
      let light
      if (data.type === 'HemisphereLight') {
        light = new B.HemisphericLight('sky', p.normalize(), scene)
        light.groundColor = rgb(data.groundColor)
        light.specular = B.Color3.Black()
      } else if (data.type === 'DirectionalLight') {
        light = new B.DirectionalLight('moon', vec(data.target).subtract(p).normalize(), scene)
        light.position = p
        light.shadowFrustumSize = data.shadow.camera.right - data.shadow.camera.left
        light.intensityMode = B.Light.INTENSITYMODE_ILLUMINANCE
        light.specular = rgb(data.color)
      } else {
        light = new B.PointLight(data.room, p, scene)
        light.range = data.distance
        light.intensityMode = B.Light.INTENSITYMODE_LUMINOUSINTENSITY
        light.falloffType = B.Light.FALLOFF_GLTF
        light.specular = rgb(data.color)
      }
      light.diffuse = rgb(data.color)
      // Babylon hemispheric diffuse omits the 1/pi in Three's Lambert term.
      lights.push({ data, light, scale: data.groundColor ? 1 / Math.PI : 1 })
      if (data.castShadow) {
        const spec = data.shadow
        light.shadowMinZ = spec.camera.near
        light.shadowMaxZ = data.distance || spec.camera.far
        const size = software ? Math.min(spec.mapSize[0], data.room ? 256 : 1024) : spec.mapSize[0]
        const sg = new B.ShadowGenerator(size, light)
        sg.bias = Math.abs(spec.bias)
        sg.normalBias = spec.normalBias
        if (data.room) sg.usePoissonSampling = true
        else {
          sg.usePercentageCloserFiltering = true
          sg.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM
        }
        sg.getShadowMap().refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE
        shadows.push(sg)
      }
    }

    // This plane receives only the moon's native shadow, over the unlit blue pool.
    class CatchShadow extends B.MaterialPluginBase {
      getClassName() { return 'LanternShadow' }
      getCustomCode(stage) {
        return stage === 'fragment' ? { CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: 'color.a *= 1.0 - shadow;' } : null
      }
    }

    const textures = new Map(), materials = new Map()
    function texture(index, alpha = false, bump = 0) {
      if (textures.has(index)) return textures.get(index)
      const d = s.maps[index], c = maps[index]
      if (!c || c.width !== d.width || c.height !== d.height) throw Error('Missing or resized map ' + d.name)
      const t = bump ? cloth(B, scene, c, bump) : new B.DynamicTexture(d.name, c, scene,
        d.generateMipmaps, d.generateMipmaps ? B.Texture.TRILINEAR_SAMPLINGMODE : B.Texture.BILINEAR_SAMPLINGMODE)
      t.name = d.name
      t.gammaSpace = !bump && d.colorSpace === 'srgb'
      t.hasAlpha = alpha
      t.anisotropicFilteringLevel = d.anisotropy
      t.wrapU = d.wrapS === 1000 ? B.Texture.WRAP_ADDRESSMODE : B.Texture.CLAMP_ADDRESSMODE
      t.wrapV = d.wrapT === 1000 ? B.Texture.WRAP_ADDRESSMODE : B.Texture.CLAMP_ADDRESSMODE
      ;[t.uScale, t.vScale] = d.repeat
      ;[t.uOffset, t.vOffset] = d.offset
      if (!bump) t.update(d.flipY, false)
      textures.set(index, t)
      return t
    }
    function material(index) {
      if (materials.has(index)) return materials.get(index)
      const d = s.materials[index], name = 'material/' + index
      let m
      if (d.type === 'ShadowMaterial') {
        m = new B.StandardMaterial(name, scene)
        m.maxSimultaneousLights = 1
        m.diffuseColor = m.specularColor = B.Color3.Black()
        m.emissiveColor = rgb(d.color).toGammaSpace(true)
        new CatchShadow(m, 'LanternShadow', 200, {}, true, true)
      } else {
        m = new B.PBRMaterial(name, scene)
        m.unlit = d.type === 'MeshBasicMaterial' || d.type === 'SpriteMaterial'
        m.maxSimultaneousLights = lights.length
        m.albedoColor = rgb(d.color)
        m.metallic = d.metalness
        m.roughness = d.roughness
        m.ambientColor = B.Color3.White().scale(d.envMapIntensity)
        m.emissiveColor = rgb(d.emissive)
        m.emissiveIntensity = d.emissiveIntensity
        if (d.map != null) {
          m.albedoTexture = texture(d.map, d.transparent)
          m.useAlphaFromAlbedoTexture = d.transparent
        }
        if (d.emissiveMap != null) m.emissiveTexture = texture(d.emissiveMap)
        if (d.bumpMap != null) m.bumpTexture = texture(d.bumpMap, false, d.bumpScale)
        m.useSpecularOverAlpha = m.useRadianceOverAlpha = false
        m.twoSidedLighting = d.side === 2
      }
      m.alpha = d.opacity
      m.transparencyMode = d.transparent ? B.Material.MATERIAL_ALPHABLEND : B.Material.MATERIAL_OPAQUE
      if (d.blending === 2) m.alphaMode = B.Engine.ALPHA_ADD
      m.disableDepthWrite = !d.depthWrite
      m.forceDepthWrite = d.transparent && d.depthWrite
      m.backFaceCulling = d.side !== 2 && d.type !== 'SpriteMaterial'
      m.sideOrientation = B.Material.CounterClockWiseSideOrientation
      materials.set(index, m)
      return m
    }

    const nodes = [], physical = [], geometries = new Map()
    function geometry(index) {
      if (geometries.has(index)) return geometries.get(index)
      const g = s.geometries[index], v = new B.VertexData()
      v.positions = new Float32Array(binary, ...g.position)
      v.normals = new Float32Array(binary, ...g.normal)
      v.uvs = new Float32Array(binary, ...g.uv)
      v.indices = new Uint32Array(binary, ...g.index)
      const geom = new B.Geometry('geometry/' + index, scene, v)
      geometries.set(index, geom)
      return geom
    }
    for (const [index, n] of s.nodes.entries()) {
      const name = 'node/' + index
      let obj
      if (n.visible && (n.type === 'Mesh' || n.type === 'Sprite')) {
        const glow = n.type === 'Sprite'
        obj = glow ? B.MeshBuilder.CreatePlane(name, { size: 1 }, scene) : new B.Mesh(name, scene)
        if (glow) obj.billboardMode = B.Mesh.BILLBOARDMODE_ALL
        else geometry(n.geometry).applyToMesh(obj)
        obj.material = material(n.material)
        const mat = s.materials[n.material]
        obj.isPickable = mat.type === 'MeshStandardMaterial'
        if (obj.isPickable) physical.push(obj)
        if (mat.type === 'ShadowMaterial') {
          for (const { light } of lights) if (light.name !== 'moon') light.excludedMeshes.push(obj)
        }
        obj.alphaIndex = n.renderOrder
        obj.receiveShadows = n.receiveShadow
        if (n.castShadow) for (const sg of shadows) sg.addShadowCaster(obj, false)
      } else obj = new B.TransformNode(name, scene)
      if (n.parent >= 0) obj.parent = nodes[n.parent]
      obj.metadata = { index, item: n.item, place: n.place, room: n.room, furniture: n.furniture }
      obj.position.copyFromFloats(...n.position)
      obj.rotationQuaternion = B.Quaternion.FromArray(n.quaternion)
      obj.scaling.copyFromFloats(...n.scale)
      obj.setEnabled(n.visible)
      nodes.push(obj)
    }

    const glowPlanes = scene.meshes.filter(m => m.billboardMode === B.Mesh.BILLBOARDMODE_ALL).length
    const info = {
      engine: 'Babylon.js', version: B.Engine.Version, api: 'WebGL2', antialiasRequested: true,
      renderer, meshes: scene.meshes.length - glowPlanes, glowPlanes, materials: materials.size, geometries: geometries.size,
      maps: textures.size, mapNames: [...textures.values()].map(t => t.name), lights: lights.length,
      shadows: shadows.map(sg => ({ name: sg.getLight().name, size: sg.getShadowMap().getSize().width,
        cube: sg.getLight().needCube(), filter: sg.filter })),
      picking: 'createPickingRay, intersectsMesh with side filtering, nearest hit per physical mesh',
      differences: 'PBR, glTF distance attenuation, uniform environment fill, cloth normal conversion, per-material ACES. Moon PCF and six Poisson cubes cached until visibility changes. Moon-only ground catcher. No jitter or reflection prefilter.'
    }
    let w, h, priorCoarse
    function apply(f) {
      if (w !== f.width || h !== f.height) {
        w = f.width
        h = f.height
        engine.setSize(w, h, true)
        if (engine.getRenderWidth(true) !== w || engine.getRenderHeight(true) !== h) throw Error('Babylon buffer size mismatch')
      }
      const c = f.camera
      camera.minZ = c.near
      camera.maxZ = c.far
      camera.fov = c.fov * Math.PI / 180
      camera.position.copyFromFloats(...c.position)
      camera.setTarget(vec(c.target))
      const one = f.task === 'one'
      for (const { data, light, scale } of lights) light.intensity = (one ? data.one : data.intensity) * scale
      for (const [i, m] of materials) {
        const d = s.materials[i]
        if (d.one) {
          m.alpha = one ? d.one.opacity ?? d.opacity : d.opacity
          m.emissiveIntensity = one ? d.one.emissiveIntensity ?? d.emissiveIntensity : d.emissiveIntensity
        }
      }
      if (f.coarse !== priorCoarse) {
        for (const i of Object.keys(s.cameras.coarse.overrides)) {
          nodes[i].setEnabled(f.overrides[i]?.visible ?? s.nodes[i].visible)
        }
        for (const sg of shadows) sg.getShadowMap().resetRefreshCounter()
        priorCoarse = f.coarse
      }
    }
    function draw(frame) {
      apply(frame)
      scene.render()
      const active = scene.getActiveMeshes()
      info.activeMeshes = active.length
      info.activeTriangles = 0
      for (let i = 0; i < active.length; ++i) info.activeTriangles += active.data[i].getTotalIndices() / 3
    }
    const ab = new B.Vector3(), ac = new B.Vector3(), normal = new B.Vector3()
    function front(a, b, c, ray) {
      b.subtractToRef(a, ab)
      c.subtractToRef(a, ac)
      B.Vector3.CrossToRef(ab, ac, normal)
      return B.Vector3.Dot(normal, ray.direction) < 0
    }
    function pick(x, y) {
      const ray = scene.createPickingRay(x, y, identity, camera)
      // Match Three's triangle bounds. Babylon's default .001 padding can select a nearby leaf.
      ray.epsilon = 0
      const forward = camera.getForwardRay().direction
      ray.length = (camera.maxZ - camera.minZ) / B.Vector3.Dot(ray.direction, forward)
      const hits = []
      for (const m of physical) {
        if (!m.isEnabled() || !m.isVisible) continue
        const hit = ray.intersectsMesh(m, false, m.material.backFaceCulling ? front : undefined)
        if (hit.hit) hits.push({ index: m.metadata.index, distance: hit.distance })
      }
      return hits.sort((a, b) => a.distance - b.distance).map(hit => hit.index)
    }
    function project(p) {
      const pixel = B.Vector3.Project(vec(p), identity, scene.getTransformMatrix(), camera.viewport.toGlobal(w, h))
      return [pixel.x, pixel.y]
    }
    apply(firstFrame)
    return { scene, nodes, api: { draw, project, pick, info, dispose: () => engine.dispose() } }
  }
  if (typeof module === 'object' && module.exports) module.exports = build
  else host.createBabylon = createBabylon
})(globalThis)
