'use strict'
// Only the main fixture document in the new disposable context gets a synthetic key.
module.exports = function instrument(url) {
  if (window.top !== window || window.location.href !== url || window.location.protocol !== 'file:') return
  const gls = {}, calls = {}, allocations = {}
  const log = (type, name) => console.debug('11R audit ' + type + ' ' + name)
  const sentinel = '11R-synthetic-test'
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload'
  let storage, initial
  try {
    storage = window.localStorage
    if (!storage) throw new Error('Storage unavailable')
    const previous = storage.getItem('test')
    if (previous === null && !reload) {
      storage.setItem('test', sentinel)
      initial = 'seeded'
    } else initial = previous === sentinel ? 'present' : 'unexpected'
    window.captureSentinel = () => {
      try {
        return { initial, preserved: storage.getItem('test') === sentinel }
      } catch (e) { return { initial, preserved: false, reason: e.name } }
    }
  } catch (e) {
    window.captureSentinel = () => ({ initial: 'unsupported', reason: e.name })
  }
  for (const name of ['localStorage', 'sessionStorage', 'indexedDB', 'caches']) {
    const d = Object.getOwnPropertyDescriptor(window, name)
    if (name === 'localStorage' && !d && !storage) continue
    if (!d?.get || !d.configurable) {
      log('probe-failed', name)
      continue
    }
    Object.defineProperty(window, name, { ...d, get() {
      log('storage', name)
      return d.get.call(this)
    } })
  }
  const proto = Document.prototype
  const cookie = Object.getOwnPropertyDescriptor(proto, 'cookie')
  Object.defineProperty(proto, 'cookie', { ...cookie,
    get() { log('storage', 'cookie read'); return cookie.get.call(this) },
    set(value) { log('storage', 'cookie write'); cookie.set.call(this, value) }
  })
  document.addEventListener('securitypolicyviolation', e => log('CSP', e.violatedDirective))
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    const gl = get.call(this, type, ...args)
    const id = this.id
    if (gl && /webgl/i.test(type) && ['three', 'babylon'].includes(id) && !gls[id]) {
      gls[id] = gl
      calls[id] = 0
      allocations[id] = {}
      // Count level-zero storage requests independently of adapter shadow metadata.
      for (const method of ['texStorage2D', 'texImage2D']) {
        const allocate = gl[method]
        if (!allocate) continue
        gl[method] = function(...args) {
          const [target, level, , w, h] = args
          if ((method === 'texStorage2D' || level === 0) && Number.isInteger(w) && Number.isInteger(h)) {
            const kind = target === gl.TEXTURE_CUBE_MAP ? 'cube' : target === gl.TEXTURE_2D ? '2D' : 'face'
            const key = kind + ' ' + w + 'x' + h
            allocations[id][key] = (allocations[id][key] || 0) + 1
          }
          return allocate.apply(this, args)
        }
      }
      for (const method of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        if (!gl[method]) continue
        const draw = gl[method]
        gl[method] = function(...args) {
          calls[id]++
          return draw.apply(this, args)
        }
      }
    }
    return gl
  }
  window.captureAudit = () => Object.fromEntries(Object.entries(gls).map(([id, gl]) => {
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return [id, {
      renderer: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      version: gl.getParameter(gl.VERSION), attributes: gl.getContextAttributes(),
      width: gl.drawingBufferWidth, height: gl.drawingBufferHeight, calls: calls[id],
      lost: gl.isContextLost(), allocations: allocations[id]
    }]
  }))
}
