/* Synthetic Lantern v1 only. Plain frame and display curve from scene/viewer.js at 2155444. */
(() => {
  'use strict'

  window.createThree = async function (canvas, data, binary, maps, firstFrame) {
    const T = window.THREE
    if (T?.REVISION !== '160') throw new Error('Missing Three.js r160.')
    if (maps.length !== data.maps.length || data.maps.some((m, i) =>
      maps[i]?.width !== m.width || maps[i]?.height !== m.height)) throw new Error('Incomplete scene textures.')

    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl?.getExtension('EXT_color_buffer_float')) throw new Error('Three.js requires WebGL 2 with float color targets.')
    const renderer = new T.WebGLRenderer({ canvas, context: gl })
    const resources = new Set()
    function keep(resource) { resources.add(resource); return resource }
    function dispose() {
      for (const resource of resources) resource.dispose()
      resources.clear()
      renderer.dispose()
    }
    try {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFSoftShadowMap
      renderer.toneMapping = T.NoToneMapping
      let shaderError = false
      renderer.debug.onShaderError = () => { shaderError = true }

      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      const gpu = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
      const software = /swiftshader|llvmpipe|software/i.test(gpu)
      const samples = Math.max(0, ...gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
        .filter(n => n <= 4))
      const info = {
        engine: 'Three.js', version: '0.160.1', renderer: gpu, samples,
        maps: maps.length, geometries: data.geometries.length, materials: data.materials.length,
        color: 'Linear half-float, PMREM, Lantern ACES fit, exposure 1.21, saturation 1.06, sRGB and dither',
        shadows: 'PCFSoft, moon and six room lights, refresh on visibility change',
        limits: 'Static export, preset cameras, no accumulation, editing, selection shader or flight'
      }

      const textures = data.maps.map(({ repeat, offset, width, height, ...settings }, i) => {
        const map = keep(new T.CanvasTexture(maps[i]))
        Object.assign(map, settings)
        map.repeat.fromArray(repeat)
        map.offset.fromArray(offset)
        return map
      })
      const materials = data.materials.map(record => {
        // The source selection beam is hidden in all four captures.
        const m = keep(new T[record.type]())
        for (const k of ['name', 'opacity', 'transparent', 'depthTest', 'depthWrite', 'side',
          'blending', 'alphaTest', 'bumpScale', 'roughness', 'metalness', 'envMapIntensity', 'emissiveIntensity']) {
          if (k in m && k in record) m[k] = record[k]
        }
        m.color?.fromArray(record.color)
        m.emissive?.fromArray(record.emissive)
        for (const k of ['map', 'emissiveMap', 'bumpMap']) if (k in record) m[k] = textures[record[k]]
        return m
      })
      const geometries = data.geometries.map(record => {
        const g = keep(new T.BufferGeometry())
        for (const k of ['position', 'normal', 'uv']) {
          g.setAttribute(k, new T.BufferAttribute(new Float32Array(binary, ...record[k]), k === 'uv' ? 2 : 3))
        }
        g.setIndex(new T.BufferAttribute(new Uint32Array(binary, ...record.index), 1))
        return g
      })

      const lights = data.lights.map(record => {
        const l = keep(new T[record.type]())
        l.color.fromArray(record.color)
        if (record.groundColor) l.groundColor.fromArray(record.groundColor)
        if (l.isPointLight) {
          l.distance = record.distance
          l.decay = record.decay
        }
        if (record.castShadow) {
          const sh = l.shadow
          const { mapSize, camera, ...values } = record.shadow
          Object.assign(sh, values)
          Object.assign(sh.camera, camera)
          sh.camera.updateProjectionMatrix()
          sh.autoUpdate = false
          sh.mapSize.fromArray(mapSize)
          // Mirror the original viewer's software-renderer caps.
          if (software) sh.mapSize.min(new T.Vector2().setScalar(l.isPointLight ? 256 : 1024))
        }
        return l
      })
      info.shadowSizes = lights.filter((l, i) => data.lights[i].castShadow && data.lights[i].one > 0)
        .map(l => l.shadow.mapSize.toArray())

      const scene = new T.Scene()
      scene.background = new T.Color().fromArray(data.background)
      const nodes = []
      const physical = []
      for (const [i, record] of data.nodes.entries()) {
        const m = materials[record.material]
        const o = record.type === 'Scene' ? scene
          : record.type === 'Mesh' ? new T.Mesh(geometries[record.geometry], m)
          : record.type === 'Sprite' ? new T.Sprite(m)
          : record.light != null ? lights[record.light]
          : new T[record.type]()
        nodes.push(o)
        if (record.parent >= 0) nodes[record.parent].add(o)
        o.position.fromArray(record.position)
        o.quaternion.fromArray(record.quaternion)
        o.scale.fromArray(record.scale)
        o.visible = record.visible
        o.castShadow = record.castShadow
        o.receiveShadow = record.receiveShadow
        o.renderOrder = record.renderOrder
        o.userData.index = i
        if (o.isMesh && !m.isShadowMaterial && !['contact', 'pool'].includes(m.map?.name)) physical.push(o)
      }
      // Each exported directional target immediately follows its source light.
      nodes.forEach((o, i) => { if (o.isDirectionalLight) o.target = nodes[i + 1] })
      scene.updateMatrixWorld(true)

      const env = new T.Scene()
      env.background = new T.Color().fromArray(data.environment.background)
      for (const { size, color, position } of data.environment.planes) {
        const plane = new T.Mesh(new T.PlaneGeometry(size, size),
          new T.MeshBasicMaterial({ color: new T.Color().fromArray(color), side: T.DoubleSide }))
        plane.position.fromArray(position)
        plane.lookAt(0, 0, 0)
        env.add(plane)
      }
      const pm = new T.PMREMGenerator(renderer)
      try { scene.environment = keep(pm.fromScene(env, data.environment.sigma)).texture }
      finally {
        pm.dispose()
        for (const plane of env.children) { plane.geometry.dispose(); plane.material.dispose() }
      }

      const camera = new T.PerspectiveCamera()
      const target = keep(new T.WebGLRenderTarget(firstFrame.width, firstFrame.height, {
        type: T.HalfFloatType, samples, minFilter: T.LinearFilter, magFilter: T.LinearFilter
      }))
      const screen = new T.Scene()
      const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
      const display = keep(new T.ShaderMaterial({
        uniforms: { a: { value: target.texture }, e: { value: 1.21 } },
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        depthTest: false, depthWrite: false,
        fragmentShader: `varying vec2 v;uniform sampler2D a;uniform float e;
          vec3 aces(vec3 x){
            const mat3 I=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),
              O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
            x=I*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);
            return clamp(O*x,0.,1.);
          }
          void main(){
            vec3 c=texture2D(a,v).rgb;
            c=aces(c*e/.8);c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06);
            c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
            float h=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
            gl_FragColor=vec4(c+(h-.5)/255.,1.);
          }`
      }))
      const quad = new T.Mesh(keep(new T.PlaneGeometry(2, 2)), display)
      quad.frustumCulled = false
      screen.add(quad)

      let first = true
      function apply(frame) {
        const { width, height, camera: pose, overrides, task } = frame
        if (width !== canvas.width || height !== canvas.height) renderer.setSize(width, height, false)
        target.setSize(width, height)
        camera.position.fromArray(pose.position)
        camera.quaternion.fromArray(pose.quaternion)
        for (const k of ['fov', 'aspect', 'near', 'far']) camera[k] = pose[k]
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld(true)

        let refresh = first
        nodes.forEach((o, i) => {
          const visible = overrides[i]?.visible ?? data.nodes[i].visible
          if (o.visible !== visible) refresh = true
          o.visible = visible
        })
        materials.forEach((m, i) => {
          const source = data.materials[i]
          if (source.one) for (const k of Object.keys(source.one)) m[k] = task === 'one' ? source.one[k] : source[k]
        })
        lights.forEach((l, i) => {
          const record = data.lights[i]
          l.intensity = task === 'one' ? record.one : record.intensity
          if (refresh && l.castShadow && l.intensity > 0) l.shadow.needsUpdate = true
        })
      }
      apply(firstFrame)
      renderer.setRenderTarget(target)
      const compileScene = renderer.compileAsync(scene, camera)
      renderer.setRenderTarget(null)
      await Promise.all([compileScene, renderer.compileAsync(screen, ortho)])

      function draw(frame) {
        apply(frame)
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
        info.mainPass = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
        renderer.setRenderTarget(null)
        renderer.render(screen, ortho)
        if (shaderError || gl.isContextLost()) throw new Error('Three.js could not render the apartment.')
        first = false
      }

      const ray = new T.Raycaster()
      function pick(x, y) {
        ray.setFromCamera(new T.Vector2(2 * x / canvas.width - 1, 1 - 2 * y / canvas.height), camera)
        // Raycaster distances follow the ray, while camera clip distances are axial.
        const cosine = ray.ray.direction.dot(camera.getWorldDirection(new T.Vector3()))
        ray.near = camera.near / cosine
        ray.far = camera.far / cosine
        const hits = ray.intersectObjects(physical.filter(o => o.visible), false)
        return [...new Set(hits.map(hit => hit.object.userData.index))]
      }
      function project(xyz) {
        const p = new T.Vector3().fromArray(xyz).project(camera)
        return [(p.x + 1) * canvas.width / 2, (1 - p.y) * canvas.height / 2]
      }
      return { draw, pick, project, info, dispose }
    } catch (error) {
      dispose()
      throw error
    }
  }
})()
