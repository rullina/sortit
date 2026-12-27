const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(process.argv[2])
const B = require(path.join(root, 'runtime/vendor/babylon.js'))
const build = require('./babylon.js')
const s = require(path.join(root, 'fixture/scene.json'))
const before = JSON.stringify(s)
const bytes = fs.readFileSync(path.join(root,'fixture/scene.bin'))
const binary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
const maps = s.maps.map(({ width, height }) => ({ width, height, getContext: () => ({
  getImageData: () => ({ data: new Uint8ClampedArray(width * height * 4) })
}) }))
const frame = (pose, task = 'one', coarse = pose === 'coarse') => ({
  pose, task, coarse, width: 560, height: 560, camera: s.cameras[pose],
  overrides: coarse ? s.cameras.coarse.overrides : {}
})
const frames = [
  frame('overview'), frame('overview', 'zero'), frame('studio'), frame('exact'),
  frame('coarse'), frame('overview','one',true), frame('exact'), frame('overview')
]
const fixtureHead = s.items.find(item => item.id === 'head')
const aim = fixtureHead.point.map((v,i) => (v + fixtureHead.foot[i]) / 2)
const cab = s.places.find(p => p.id === 'cab').point
const source = B.ShaderStore.IncludesShadersStore.shadowsFragmentFunctions
const declarations = source => [...source.matchAll(/uniform\s+(?:(?:lowp|mediump|highp)\s+)?[iu]?sampler\w+\s+(\w+)/g)].map(m=>m[1])
const rgbd = Object.values(B).find(obj => typeof obj?.ExpandRGBDTexture === 'function')
const digest = require('node:crypto').createHash('sha256').update(fs.readFileSync(require.resolve('./babylon.js'))).digest('hex')
console.log('Adapter SHA-256', digest)
assert.equal(B.Engine.Version,'9.40.0')
assert.equal(s.source,'2155444f6d7597b64202627a297b8b1f1c65eeb1')
assert.match(B.ShaderStore.IncludesShadersStore.pbrHelperFunctions, /square\(roughness\)\+MINIMUMVARIANCE/)
assert.match(B.ShaderStore.IncludesShadersStore.pbrIBLFunctions, /log2\(microsurfaceAverageSlopeTexels\)/)

// Run Babylon's actual typed-array uploader against a GL call recorder.
function recordCubeCalls(engine, calls) {
  const noop = () => {}
  engine.createRawCubeTexture = function(...args) {
    const old = [this._gl, this._bindTextureDirectly, this._unpackFlipY, this._webGLVersion]
    this._gl = {
      FLOAT: 5126, HALF_FLOAT: 5131, HALF_FLOAT_OES: 36193, UNSIGNED_BYTE: 5121, RGB: 6407, RGBA: 6408,
      RGBA8: 32856, TEXTURE_CUBE_MAP: 34067, TEXTURE_CUBE_MAP_POSITIVE_X: 34069,
      TEXTURE_MAG_FILTER: 10240, TEXTURE_MIN_FILTER: 10241, LINEAR: 9729, LINEAR_MIPMAP_LINEAR: 9987,
      texImage2D: (...a) => calls.push(['image', ...a.slice(0,-1), a.at(-1).length]),
      generateMipmap: target => calls.push(['mip', target]),
      texParameteri: (...a) => calls.push(['param', ...a])
    }
    this._webGLVersion = 2
    this._bindTextureDirectly = noop
    this._unpackFlipY = flip => calls.push(['flip', flip])
    try { return B.Engine.prototype.createRawCubeTexture.apply(this, args) }
    finally { [this._gl, this._bindTextureDirectly, this._unpackFlipY, this._webGLVersion] = old }
  }
}

let baseline
// Project generated shader taps onto a straight depth discontinuity. This
// bounds ideal visibility steps before actual cube addressing and rasterization.
function edges(fragment,sg) {
  const scale = sg.blurScale
  const nine = fragment.includes('lanternVisibility')
  const body = nine ? fragment.split('lanternVisibility = (')[1].split(') / 9.0;')[0] :
    fragment.split('vec3 poissonDisk[4];')[1].split('return min(1.0,visibility+darkness);')[0]
  const offsets = [...body.matchAll(/vec3\(([-0-9.,]+)\)/g)].map(m => {
    const values = m[1].split(',').map(Number)
    return (values.length === 1 ? Array(3).fill(values[0]) : values).map(x=>x*scale)
  })
  assert.equal(offsets.length,nine ? 9 : 4)
  const centroid = [0,1,2].map(i=>offsets.reduce((v,t)=>v+t[i],0)/offsets.length)
  if (nine) assert.deepEqual(centroid,[0,0,0])
  const lamp = s.lights.find(l=>l.room==='studio')
  const delta = aim.map((x,i)=>(x-lamp.position[i])*(i===1 ? -1 : 1))
  const d = B.Vector3.FromArray(delta).normalize()
  const a = B.Vector3.Cross(d,B.Vector3.Up()).normalize(), b = B.Vector3.Cross(d,a)
  const maxJump = n => {
    const bins = new Map()
    for (const t of offsets) {
      const key = Math.round(1e6 * B.Vector3.Dot(B.Vector3.FromArray(t), n))
      bins.set(key,(bins.get(key)||0)+1)
    }
    return Math.max(...bins.values())/offsets.length
  }
  const jumps = Array.from({length:180},(_,i) => maxJump(a.scale(Math.cos(i*Math.PI/180)).add(b.scale(Math.sin(i*Math.PI/180)))))
  console.log('Ideal edge steps, before texture quantization', { taps: offsets.length, scale, centroid,
    studioToHeadBest: Math.min(...jumps), studioToHeadWorst: Math.max(...jumps), axisAligned: maxJump(B.Vector3.Right()) })
}

async function run(label, search, limits = {}) {
  const options = build.trialOptions(search)
  const engine = new B.NullEngine({ renderWidth: 560, renderHeight: 560 })
  engine._shaderProcessor = new B.WebGL2ShaderProcessor()
  engine._shaderPlatformName = 'WEBGL2'
  engine._webGLVersion = 2
  engine.setSize = () => {}
  engine.getGlInfo = () => ({ renderer: 'software stub' })
  engine._features.supportShadowSamplers = !limits.noPCF
  Object.assign(engine.getCaps(), { textureLOD: true, standardDerivatives: true, ...limits.caps })
  const calls = []
  recordCubeCalls(engine,calls)
  // NullEngine has no BRDF image width or GPU post-process. Keep RGBD packed
  // for this check of float shadow code. Restore the pinned method on exit.
  const expand = rgbd.ExpandRGBDTexture
  if (limits.float) rgbd.ExpandRGBDTexture = () => {}
  try {
    const {scene,nodes,api} = build(B,engine,s,binary,maps,frames[0],options)
    const trial = api.info.trial
    const reflected = options.reflections && !limits.noCube
    assert.deepEqual(trial.active,{reflections: reflected,shadows: options.shadows})
    assert.equal(trial.samplerBudget.fragmentWithCube,10)
    assert.equal(trial.fallback.length,Number(!!limits.noPCF)+Number(!!limits.noCube))
    if (reflected) {
      assert.deepEqual(calls.filter(c => c[0]==='image'),Array.from({length:6},(_,i) =>
        ['image',34069+i,0,32856,64,64,0,6408,5121,16384]))
      assert.deepEqual(calls.filter(c=>c[0]==='flip'),[['flip',false]])
      assert.deepEqual(calls.filter(c=>c[0]==='mip'),[['mip',34067]])
      assert.ok(calls.some(c=>c[0]==='param' && c[2]===10241 && c[3]===9987))
    } else assert.equal(calls.length,0)
    for (const t of scene.textures) t.isReady = () => true
    scene.onReadyTimeoutDuration = 10000
    await new Promise((resolve,reject) => {
      scene.onReadyTimeoutObservable.addOnce(() => reject(Error('NullEngine timeout')))
      scene.executeWhenReady(resolve)
    })
    const history = []
    for (const f of frames) {
      api.draw(f)
      const effect = nodes[141].subMeshes[0].effect
      assert.match(effect.defines,limits.noPCF ? /#define SHADOWPOISSON1/ : /#define SHADOWPCF1/)
      for (let i = 2; i <= 7; ++i) {
        assert.ok(effect.defines.includes('#define SHADOWPOISSON'+i))
        assert.ok(effect.defines.includes('#define SHADOWCUBE'+i))
      }
      const xy = api.project(aim)
      const headHit = api.pick(...xy)[0]
      if (f.pose === 'exact') assert.equal(headHit,410)
      if (f.coarse) {
        assert.equal(s.nodes[headHit]?.item === 'head',false)
        assert.equal(nodes[410].isEnabled(),false)
        if (f.pose === 'coarse') assert.equal(api.pick(...api.project(cab))[0],141)
      }
      history.push([xy, headHit, api.info.activeTriangles, scene.lights.map(l=>l.intensity)])
    }
    if (baseline) assert.deepEqual(history,baseline)
    else baseline = history
    const seen = new Set(), effects = new Set()
    let receive = 0, maxFragment = 0, maxVertex = 0
    for (const mesh of scene.meshes) {
      const effect = mesh.subMeshes[0].effect
      if (!effects.has(effect)) {
        effects.add(effect)
        maxFragment = Math.max(maxFragment,declarations(effect.fragmentSourceCode).length)
        maxVertex = Math.max(maxVertex,declarations(effect.vertexSourceCode).length)
      }
      const d = s.materials[s.nodes[mesh.metadata.index].material]
      if (d.type !== 'MeshStandardMaterial') {
        assert.ok(!mesh.material.reflectionTexture)
        continue
      }
      const m = mesh.material
      seen.add(m)
      assert.equal(m.metallic,d.metalness)
      assert.equal(m.roughness,d.roughness)
      assert.equal(m.ambientColor.r,reflected ? 0 : d.envMapIntensity)
      if (reflected) {
        assert.equal(m.reflectionTexture,nodes[410].material.reflectionTexture)
        assert.equal(m.environmentIntensity,3*d.envMapIntensity)
        assert.equal(m.reflectionTexture.lodGenerationScale,1)
        assert.equal(m.reflectionTexture.gammaSpace,false)
        assert.ok(m.reflectionTexture.sphericalPolynomial.yy.asArray().every(Number.isFinite))
      } else assert.ok(!m.reflectionTexture)
      const e = mesh.subMeshes[0].effect
      const has = name => e.defines.split('\n').includes('#define ' + name)
      assert.equal(has('REFLECTIONMAP_CUBIC'), reflected)
      assert.equal(has('REFLECTIONMAP_OPPOSITEZ'),false)
      assert.equal(has('USESPHERICALFROMREFLECTIONMAP'),reflected)
      assert.equal(has('GAMMAREFLECTION'),false)
      if (!mesh.receiveShadows) continue
      ++receive
      assert.ok(!has('USEIRRADIANCEMAP') && !has('SHADOWPCSS1'))
      assert.equal(has('SHADOWFLOAT'), !!limits.float)
      if (!options.shadows) assert.ok(!e.fragmentSourceCode.includes('lanternVisibility'))
      else {
        const kernel = e.fragmentSourceCode.split('lanternVisibility = (')[1]?.split(') / 9.0;')[0]
        assert.ok(kernel)
        assert.equal(kernel.match(/step\(depth,/g).length,9)
        assert.equal((kernel.match(/unpack\(/g) || []).length,limits.float ? 0 : 9)
        assert.equal(kernel.match(/texture\(shadowSampler/g).length,9)
        assert.equal(e.fragmentSourceCode.match(/computeShadowWithPoissonSamplingCube\(vPositionW/g).length,6)
      }
    }
    assert.equal(maxVertex,0)
    assert.equal(maxFragment,reflected ? 10 : 9)
    const cubes = scene.lights.filter(l => l.getShadowGenerator() && l.needCube()).map(l=>l.getShadowGenerator())
    assert.equal(cubes.length,6)
    if (label === 'control' || label === 'both') edges(nodes[141].subMeshes[0].effect.fragmentSourceCode,cubes[0])
    for (const sg of cubes) {
      assert.equal(sg.filter,B.ShadowGenerator.FILTER_POISSONSAMPLING)
      if (options.shadows) assert.equal(sg.blurScale,1.5)
    }
    if (label === 'control') {
      const sg = cubes[0]
      const variants = {}
      for (const name of ['usePercentageCloserFiltering','useContactHardeningShadow',
        'useBlurExponentialShadowMap','useBlurCloseExponentialShadowMap','usePoissonSampling']) {
        sg[name] = true
        variants[name] = sg.filter
      }
      assert.deepEqual(Object.values(variants),[2,2,1,4,2])
      console.log('Actual Babylon point-filter fallbacks',variants,'Poisson scale',sg.blurScale)
    }
    console.log(label, 'lit materials',seen.size,'receivers',receive,'WebGL2 effects',effects.size,'processed sampler declarations',
      {maxFragment,maxVertex},'eight-frame identity, geometry counts and direct lights unchanged',trial.active,trial.fallback)
    if (label === 'both') console.log('Cabinet fragment uniforms',declarations(nodes[141].subMeshes[0].effect.fragmentSourceCode))
    assert.equal(B.ShaderStore.IncludesShadersStore.shadowsFragmentFunctions,source)
    assert.equal(JSON.stringify(s),before)
    assert.deepEqual(Buffer.from(binary),bytes)
  } finally {
    if (limits.float) rgbd.ExpandRGBDTexture = expand
    engine.dispose()
  }
}

async function main() {
  const both = '?reflections=1&shadows=1'
  assert.deepEqual(build.trialOptions('?reflections=true&shadows=0'),{reflections:false,shadows:false})
  await run('control','')
  await run('panels','?reflections=1')
  await run('filter','?shadows=1')
  await run('both',both)
  await run('float depth',both,{ float:true,caps:{ textureFloat:true,textureFloatLinearFiltering:true,textureFloatRender:true } })
  await run('no LOD or moon PCF',both,{ noCube:true,noPCF:true,caps:{textureLOD:false} })
  await run('insufficient fragment budget',both,{ noCube:true,caps:{maxTexturesImageUnits:9} })
  await run('insufficient combined budget',both,{ noCube:true,caps:{maxCombinedTexturesImageUnits:9} })
  await run('boundary budget',both,{ caps:{maxTexturesImageUnits:10,maxCombinedTexturesImageUnits:10} })
  console.log('PASS. NullEngine, WebGL2 CPU processor, mock GL upload, simulated caps, texture readiness, dimensions and input pixels. BRDF RGBD expansion disabled in float test. No GPU or shader link.')
}
main().catch(e => { console.error(e.stack.slice(0,1600)); process.exitCode=1 })
