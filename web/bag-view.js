// Cache successes only. Comparison and packing steps never need the renderer.
export function scripts(src, document) {
  const pending = new Map()
  return file => {
    if (!pending.has(file)) {
      const p = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = src(file)
        script.onload = resolve
        script.onerror = () => reject(Error(file))
        document.head.append(script)
      }).catch(error => { pending.delete(file); throw error })
      pending.set(file, p)
    }
    return pending.get(file)
  }
}

export function viewer(load, page, three) {
  let ready
  return async () => {
    if (new URLSearchParams(page.location.search).has('flat')) return null
    if (!ready) ready = (async () => {
      const canvas = page.document.createElement('canvas')
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
      if (!gl) return null
      page.THREE = three
      await load('view.js')
      canvas.tabIndex = 0
      canvas.setAttribute('aria-label', 'Рюкзак в объёме. Вращается мышью или стрелками')
      page.View.init(canvas, {})
      return { canvas, gl, view: page.View }
    })()
    try {
      const v = await ready
      if (!v) ready = null
      return v
    } catch {
      ready = null
      return null
    }
  }
}
