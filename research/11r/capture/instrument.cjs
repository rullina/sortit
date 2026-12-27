'use strict'
// Executed before local scripts. Observe access without changing the normal storage outcome.
module.exports = function instrument() {
  const gls = {}, calls = {}, noGL = window.name === '11R-no-webgl'
  const log = (type, name) => console.debug('11R audit ' + type + ' ' + name)
  for (const name of ['localStorage', 'sessionStorage', 'indexedDB', 'caches']) {
    const d = Object.getOwnPropertyDescriptor(window, name)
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
    if (noGL && /webgl/i.test(type)) return null
    const gl = get.call(this, type, ...args)
    const id = this.id
    if (gl && /webgl/i.test(type) && ['three', 'babylon'].includes(id) && !gls[id]) {
      gls[id] = gl
      calls[id] = 0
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
      lost: gl.isContextLost()
    }]
  }))
}
