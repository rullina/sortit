// Run the actual Lantern viewer with no WebGL, persistence, browser or file-backed inventory.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'

const root = new URL('../../../', import.meta.url)
const path = name => new URL(name, root)
const source = name => readFileSync(path(name), 'utf8').replaceAll('\r\n','\n')
const load = name => import(path(name))
const noop = () => {}
const size = 800
let frame, scene, camera, environment
class Element {
  style = {}
  clientWidth = size
  clientHeight = size
  addEventListener() {} removeEventListener() {} remove() {} setAttribute() {} append() {} focus() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: size, height: size } }
  getContext() {
    // Only the contact sheet uses a rectangular canvas. Record its vector commands.
    const cmds = this.commands = this.width !== this.height ? [] : null
    const gradient = () => ({ addColorStop: noop })
    return new Proxy({
      getImageData: () => ({ data: [] }), createLinearGradient: gradient, createRadialGradient: gradient
    }, {
      get: (o,k) => o[k] ?? (cmds ? (...args) => { cmds.push([k,...args]) } : noop),
      set(o,k,v) { if (cmds) cmds.push(['=',k,v]); o[k] = v; return true }
    })
  }
}
class Renderer {
  shadowMap = {}
  info = { render: { calls: 0, triangles: 0 } }
  getContext() { return { getExtension: () => null } }
  setPixelRatio() {} getPixelRatio() { return 1 }
  getDrawingBufferSize(out) { return out.set(size,size) }
  setSize() {} setRenderTarget() {} dispose() {} compileAsync() { return Promise.resolve() }
  render(s,c) {
    if (!c.isPerspectiveCamera) return
    c.updateMatrixWorld(true)
    s.updateMatrixWorld(true)
    scene = s
    camera = c
  }
}
class Env {
  fromScene(s, sigma) {
    environment = { background:s.background.toArray(), sigma, planes:s.children.map(o => ({
      color:o.material.color.toArray(), position:o.position.toArray(), size:o.geometry.parameters.width
    })) }
    return { texture:null, dispose:noop }
  }
  dispose() {}
}
Object.assign(globalThis, {
  Renderer, Env, window:globalThis, devicePixelRatio:1,
  document:Object.assign(new Element(),{createElement:()=>new Element()}),
  matchMedia:()=>({matches:true}), addEventListener:noop, removeEventListener:noop,
  requestAnimationFrame:f=>{frame=f;return 1}, cancelAnimationFrame:noop,
  ResizeObserver:class { observe() {} disconnect() {} }, setTimeout:f=>{f();return 1}
})
const threePath = path('scene/vendor/three.module.min.js').href
registerHooks({
  resolve(s,c,next) {
    if (s !== 'three') return next(s,c)
    return {shortCircuit:true,url:'data:text/javascript,' + encodeURIComponent(
      'export * from "' + threePath + '"; export const WebGLRenderer=globalThis.Renderer, PMREMGenerator=globalThis.Env;')}
  },
  load(url,c,next) {
    const mod = next(url,c)
    if (url !== path('scene/textures.js').href) return mod
    return {...mod,source:source('scene/textures.js') + '\nexport {cache}\n'}
  }
})

export async function capture() {
  const { createViewer } = await load('scene/viewer.js')
  const { cache } = await load('scene/textures.js')
  const { createStore } = await load('web/store.js')
  const { seedEvents } = await load('web/seed.js')
  const { locate } = await load('inventory/index.js')
  const { default:demo } = await load('web/demo.js')
  const layout = JSON.parse(source('scene/layouts/demo.json'))
  assert.equal(layout.synthetic,true)
  const app = createStore({read(){return this.saved??null},write(s){this.saved=s}})
  app.replace(seedEvents(demo,Date.parse('2026-05-05T10:00:00Z')))
  const viewer = createViewer(new Element(),{layout,samples:0,pixelRatio:1})
  const draw = () => frame(performance.now()+30)
  function display() {
    const inv = app.view.inv
    const items = [...inv.items.values()].filter(i=>!i.retired && locate(inv,i.id)?.place)
      .map(i=>({...i,place:locate(inv,i.id).place}))
    const places = [...inv.places.values()]
    viewer.setThings({items,places})
    draw()
    return {items,places}
  }
  const {items,places} = display()
  const coarse = () => {
    app.send({kind:'seen',item:'head',place:'cab'})
    display()
    assert.equal(locate(app.view.inv,'head').place,'cab')
    assert.equal(viewer.at.item('head'),undefined)
    assert.equal(viewer.at.isExact('head'),false)
  }
  const names = new Map([...cache].map(([name,map])=>[map,name]))
  const mapName = map => names.get(map) ?? (map.image.commands ? 'contact' : 'pool')
  return {layout,viewer,scene,camera,environment,draw,coarse,items,places,mapName}
}

// Preserve original seed, grain and gradients. Replace only texture wrappers with canvas output.
export function mapProgram(textures,mapName) {
  const file = source('scene/textures.js')
  const painters = file.slice(file.indexOf('function rng'),file.indexOf('const cache ='))
  const glow = file.slice(file.indexOf('canvas(128,'),file.indexOf('\n  t.colorSpace',file.indexOf('canvas(128,'))).trim().slice(0,-1)
  const pool = source('scene/viewer.js').split('// ---- ground:')[1].split('\n')[1].trim()
  assert.ok(pool.startsWith('{ const c = document.createElement'))
  const raw = textures.filter(map=>!map.userData.metres).map(mapName).sort()
  assert.deepEqual(raw,['contact','glow','pool'])
  const contact = textures.find(t=>mapName(t)==='contact').image
  return `// Sortit 2155444. Painters from scene/textures.js and viewer.js. Contact commands from evening.js.
window.buildMaps = function buildMaps() {
${painters}
  function pool() ${pool}
    return c
  }
  function contact() {
    const c=document.createElement('canvas')
    c.width=${contact.width}
    c.height=${contact.height}
    const ctx=c.getContext('2d')
    for(const [op,...args] of ${JSON.stringify(contact.commands)}) {
      if(op==='=') ctx[args[0]]=args[1]
      else ctx[op](...args)
    }
    return c
  }
  return ${JSON.stringify(textures.map(t=>[mapName(t),t.image.width]))}.map(([name,size])=>{
    if(name==='contact') return contact()
    if(name==='pool') return pool()
    if(name==='glow') return ${glow}
    return canvas(size,RECIPES[name][0])
  })
}
`
}
