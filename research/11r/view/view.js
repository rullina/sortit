(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const names = ['three', 'babylon']
  const engines = {}
  const guarded = new URLSearchParams(window.location.search).get('selection') === '1'
  const prompt = 'Compare hits · location stays fixed'
  if (guarded) {
    $('hint').hidden = true
    $('selection-guide').hidden = $('decision').hidden = false
  }
  const scene = window.apartmentScene
  const model = window.apartmentView
  const targets = names.map($)
  const pins = { three: null, babylon: null }
  let state, frame, selection = null, cursor = null, error = null
  let ready = false, pending = false, drawing = false, initialized = false
  let timer

  function clearPick() {
    selection = cursor = null
    $('spoken').textContent = ''
    if (guarded) $('decision').textContent = error ? 'Picking unavailable' : prompt
    for (const name of names) {
      $(name + '-cross').hidden = true
      $(name + '-hit').textContent = ''
    }
  }

  function hidePins() {
    for (const name of names) {
      pins[name] = null
      $(name + '-pin').hidden = true
    }
  }

  function fail(reason) {
    if (error) return
    error = String(reason?.message || reason)
    ready = false
    clearTimeout(timer)
    hidePins()
    clearPick()
    $('pair').classList.add('unavailable')
    $('pair').setAttribute('aria-busy', 'false')
    $('notice').hidden = false
    $('status').textContent = '3D comparison unavailable'
    $('detail').textContent = error + ' Check WebGL 2 and the extracted files, then reload. The original image is linked above.'
    $('retry').hidden = false
    $('hint').textContent = frame ? 'Location and task settings remain available.' : ''
    for (const name of names) {
      try { engines[name]?.dispose() } catch { /* Keep the original error. */ }
    }
    if (!frame) for (const button of document.querySelectorAll('.controls button')) button.disabled = true
  }

  function place(element, x, y) {
    element.style.left = (x / frame.width * 100) + '%'
    element.style.top = (y / frame.height * 100) + '%'
    element.hidden = false
  }

  function showPins() {
    if (frame.pose !== 'exact' || frame.coarse) return
    for (const name of names) {
      const [x, y] = engines[name].project(model.aim(scene))
      if (!(x >= 0 && x < frame.width && y >= 0 && y < frame.height)) {
        throw new Error(name + ' projected G01 outside its shelf view.')
      }
      pins[name] = [x, y]
      place($(name + '-pin'), x, y)
    }
  }

  function status() {
    for (const id of [...model.poses, ...model.tasks]) {
      $(id).setAttribute('aria-pressed', String(id === frame.pose || id === frame.task))
    }
    $('location').textContent = frame.coarse ? 'Cabinet 01 only' : 'Cabinet 01 · Shelf 03'
    const levels = scene.levels[frame.task]
    $('levels').textContent = frame.task === 'one'
      ? 'Studio ' + levels.studio + ' · Other rooms ' + levels.hall
      : 'All six rooms ' + levels.studio
  }

  // A late adapter must never reveal a stale camera, marker or previous pick.
  async function draw() {
    if (drawing || !initialized || error) return
    drawing = true
    try {
      while (pending && !error) {
        pending = false
        const requested = frame
        timer = setTimeout(() => fail('Rendering timed out.'), 120000)
        await Promise.all(names.map(name => engines[name].draw(requested)))
        clearTimeout(timer)
        if (pending || error) continue
        if (targets.some(canvas => canvas.width !== frame.width || canvas.height !== frame.height)) {
          throw new Error('The two buffers must match the requested viewport.')
        }
        showPins()
        ready = true
        $('pair').setAttribute('aria-busy', 'false')
        $('notice').hidden = true
      }
    } catch (e) { fail(e) }
    finally { drawing = false }
  }

  function request(action) {
    const edge = Math.round(targets[0].getBoundingClientRect().width)
    state = action ? model.next(state, action) : state
    frame = model.frame(scene, state, edge)
    ready = false
    clearPick()
    hidePins()
    status()
    if (error) return
    $('pair').setAttribute('aria-busy', 'true')
    $('notice').hidden = false
    if (initialized) {
      $('status').textContent = 'Updating both views…'
      $('detail').textContent = ''
    }
    pending = true
    draw()
  }

  function pick(name, x, y) {
    if (!ready || !names.includes(name) || !(x >= 0 && x < frame.width && y >= 0 && y < frame.height)) return null
    if (guarded) return guardedPick(name, x, y) ?? null
    return model.hit(scene, frame, engines[name].pick(x, y))
  }

  function setCursor(x, y) {
    cursor = [Math.min(frame.width - 1, Math.max(0, x)), Math.min(frame.height - 1, Math.max(0, y))]
    for (const name of names) place($(name + '-cross'), ...cursor)
  }

  function guardedPick(name, x, y) {
    // A stale or invalid stack must never expose the object behind it.
    const nodes = engines[name].pick(x, y)
    if (!Array.isArray(nodes)) return undefined
    if (!nodes.length) return null
    if (nodes.some(i => !Number.isInteger(i) || !model.hit(scene, frame, [i]))) return undefined
    return model.hit(scene, frame, [nodes[0]])
  }

  function inspect(from, x, y) {
    if (!ready) return
    try {
      setCursor(x, y)
      selection = { from, x: cursor[0], y: cursor[1] }
      const centers = {}
      for (const name of names) {
        const hit = centers[name] = guarded ? guardedPick(name, ...cursor) : pick(name, ...cursor)
        selection[name] = hit ?? null
        $(name + '-hit').textContent = hit === undefined ? 'Unavailable'
          : !hit ? 'No hit' : hit.id == null ? 'Surface' : hit.kind + ' · ' + hit.id
        if (hit === undefined) (selection.unavailable ??= []).push(name)
      }
      $('spoken').textContent = 'Three.js ' + $('three-hit').textContent + '. Babylon.js ' + $('babylon-hit').textContent
      if (guarded) {
        const sample = (name, u, v) => u === selection.x && v === selection.y
          ? centers[name]
          : guardedPick(name, u, v)
        const result = selection.decision = window.selection11R.assess({
          frame, x: selection.x, y: selection.y, pick: sample
        })
        const message = {
          disagree: 'Hits differ · try another spot',
          miss: 'No hit',
          surface: 'Surface · try another view',
          unavailable: 'Incomplete hits · try again',
          edge: 'Uncertain · Shift + arrows, then Enter',
          stable: 'Candidate only · ' + result.candidate?.id
        }[result.reason]
        $('decision').textContent = message
        $('spoken').textContent += '. ' + message
      }
    } catch (e) { fail(e) }
  }

  function key(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || $('guide').open || !frame) return
    const key = event.key.toLowerCase()
    const action = ({ 1: 'overview', 2: 'studio', 3: 'exact', 4: 'coarse', r: 'reset', l: frame.task === 'one' ? 'zero' : 'one' })[key]
    if (action && !event.repeat) request(action)
    if (key === 'escape') clearPick()
    if (!ready || !targets.includes(event.target)) return
    const name = event.target.id
    const [x, y] = cursor || pins[name] || [frame.width / 2, frame.height / 2]
    const delta = ({ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] })[key]
    if (delta) {
      event.preventDefault()
      const step = event.shiftKey ? (guarded ? .5 : 1) : 12
      clearPick()
      setCursor(x + delta[0] * step, y + delta[1] * step)
    } else if (key === 'enter' || key === ' ') {
      event.preventDefault()
      inspect(name, x, y)
    }
  }

  const copy = obj => JSON.parse(JSON.stringify(obj))
  window.viewer11R = Object.freeze({
    snapshot: () => copy({
      frame, ready, error, selection, pins,
      location: frame && model.location(scene, state),
      levels: frame && scene.levels[frame.task],
      engines: Object.fromEntries(names.map(name => [name, engines[name]?.info || null]))
    }),
    project: (name, xyz) => ready && names.includes(name) ? copy(engines[name].project(xyz)) : null,
    pick
  })

  async function start() {
    $('retry').addEventListener('click', () => window.location.reload())
    $('help').addEventListener('click', () => $('guide').showModal())
    if (guarded && !window.selection11R?.assess) throw new Error('Missing selection check.')
    if (!model || scene?.version !== 1 || scene?.rooms?.length !== 6) throw new Error('Missing or incompatible scene.')
    for (const id of [...model.poses, ...model.tasks, 'reset']) {
      $(id).addEventListener('click', () => request(id))
    }
    for (const canvas of targets) {
      canvas.addEventListener('webglcontextlost', () => fail(canvas.id + ' lost its graphics context.'))
      canvas.addEventListener('click', event => {
        const rect = canvas.getBoundingClientRect()
        inspect(canvas.id, (event.clientX - rect.left) * frame.width / rect.width, (event.clientY - rect.top) * frame.height / rect.height)
      })
    }
    document.addEventListener('keydown', key)
    request('reset')
    const observer = new ResizeObserver(() => {
      if (Math.round(targets[0].getBoundingClientRect().width) !== frame.width) request()
    })
    observer.observe(targets[0])
    if (!(window.apartmentBinary instanceof ArrayBuffer) || !window.buildMaps) throw new Error('Missing local scene assets.')
    const maps = window.buildMaps()
    if (maps.length !== scene.maps.length) throw new Error('Incomplete material maps.')
    const factory = { three: window.createThree, babylon: window.createBabylon }
    timer = setTimeout(() => fail('Renderer startup timed out.'), 120000)
    await Promise.all(names.map(async name => {
      if (!factory[name]) throw new Error('Missing ' + name + ' adapter.')
      const canvas = $(name)
      canvas.width = frame.width
      canvas.height = frame.height
      const engine = await factory[name](canvas, scene, window.apartmentBinary, maps, frame)
      if (error) engine.dispose()
      else engines[name] = engine
    }))
    clearTimeout(timer)
    initialized = true
    draw()
  }

  start().catch(fail)
})()
