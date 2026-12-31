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
  let scene
  const model = window.apartmentView
  const targets = names.map($)
  const pins = { three: null, babylon: null }
  let state, frame, selection = null, cursor = null, error = null
  let ready = false, pending = false, drawing = false, initialized = false
  let timer

  // Bind every typed record, mesh tag, transform, override and geometry byte to
  // the reviewed 2155444 export. Never reuse the mutable globals after admission.
  async function admit() {
    const json = JSON.stringify(window.apartmentScene)
    const source = window.apartmentBinary
    if (!json || !(source instanceof ArrayBuffer) || source.byteLength !== 6033944) return null
    const binary = new Uint8Array(source).slice().buffer
    const sha256 = async bytes => {
      const digest = await crypto.subtle.digest('SHA-256', bytes)
      return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('')
    }
    const [metadata, geometry] = await Promise.all([sha256(new TextEncoder().encode(json)), sha256(binary)])
    if (metadata !== '2ba4947e7dd16286e306b40355dc3d11f52eb7759204aa23c27bdf3d5248fb88'
        || geometry !== '9ec2870f697ff01522846981e1e3907582ecba721e976d15f6b8c483506df121') return null
    const frozen = JSON.parse(json, (_, value) => value && typeof value === 'object' ? Object.freeze(value) : value)
    return { scene: frozen, binary }
  }

  function disableControls(disabled) {
    $('exact').hidden = $('coarse').hidden = disabled
    for (const id of ['overview', 'studio', 'exact', 'coarse', 'one', 'zero', 'reset', 'help']) {
      $(id).disabled = disabled
    }
  }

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
    $('detail').textContent = error + (frame ? ' Check WebGL 2 and the extracted files, then reload.'
      : ' Use the complete local folder and a browser with Web Crypto, then reload.') + ' The original image is linked above.'
    $('retry').hidden = false
    $('hint').textContent = frame ? 'Location and task settings remain available.' : ''
    for (const name of names) {
      try { engines[name]?.dispose() } catch { /* Keep the original error. */ }
    }
    if (!frame) {
      $('location').textContent = 'Location unknown'
      disableControls(true)
    }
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
    const labels = { cab: 'Cabinet 01 only', s03: 'Cabinet 01 · Shelf 03' }
    $('location').textContent = labels[model.location(scene, state).place] ?? 'Location unknown'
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

  function inside(x, y) {
    return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x < frame.width && y >= 0 && y < frame.height
  }

  function pick(name, x, y) {
    if (!ready || !names.includes(name) || !inside(x, y)) return null
    if (guarded) return guardedPick(name, x, y) ?? null
    return model.hit(scene, frame, engines[name].pick(x, y))
  }

  function setCursor(x, y) {
    cursor = [x, y]
    for (const name of names) place($(name + '-cross'), ...cursor)
  }

  function guardedPick(name, x, y) {
    // A stale or invalid stack must never expose the object behind it.
    const nodes = engines[name].pick(x, y)
    if (!Array.isArray(nodes)) return undefined
    if (!nodes.length) return null
    for (const i of nodes) if (!Number.isInteger(i) || !model.hit(scene, frame, [i])) return undefined
    return model.hit(scene, frame, [nodes[0]])
  }

  function inspect(from, x, y) {
    if (!ready) return
    if (!inside(x, y)) return clearPick()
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
      // Preserve fractional pointer positions. Only limit keyboard movement.
      const move = (value, direction, size) => {
        const next = value + direction * step
        return next >= size ? Math.max(value, size - 1) : Math.max(0, next)
      }
      setCursor(move(x, delta[0], frame.width), move(y, delta[1], frame.height))
    } else if (key === 'enter' || key === ' ') {
      event.preventDefault()
      inspect(name, x, y)
    }
  }

  const copy = obj => JSON.parse(JSON.stringify(obj))
  window.viewer11R = Object.freeze({
    snapshot: () => copy({
      frame, ready, error, selection, pins,
      location: frame ? model.location(scene, state) : null,
      levels: frame ? scene.levels[frame.task] : null,
      engines: Object.fromEntries(names.map(name => [name, engines[name]?.info || null]))
    }),
    project: (name, xyz) => ready && names.includes(name) ? copy(engines[name].project(xyz)) : null,
    pick
  })

  async function start() {
    disableControls(true)
    $('retry').addEventListener('click', () => window.location.reload())
    if (guarded && !window.selection11R?.assess) throw new Error('Missing selection check.')
    const fixture = await admit().catch(() => null)
    if (!fixture || !model) throw new Error('Cannot verify the apartment fixture.')
    scene = fixture.scene
    $('help').addEventListener('click', () => $('guide').showModal())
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
    disableControls(false)
    const observer = new ResizeObserver(() => {
      if (Math.round(targets[0].getBoundingClientRect().width) !== frame.width) request()
    })
    observer.observe(targets[0])
    if (!window.buildMaps) throw new Error('Missing local scene assets.')
    const maps = window.buildMaps()
    if (maps.length !== scene.maps.length) throw new Error('Incomplete material maps.')
    const factory = { three: window.createThree, babylon: window.createBabylon }
    timer = setTimeout(() => fail('Renderer startup timed out.'), 120000)
    await Promise.all(names.map(async name => {
      if (!factory[name]) throw new Error('Missing ' + name + ' adapter.')
      const canvas = $(name)
      canvas.width = frame.width
      canvas.height = frame.height
      const engine = await factory[name](canvas, scene, fixture.binary, maps, frame)
      if (error) engine.dispose()
      else engines[name] = engine
    }))
    clearTimeout(timer)
    initialized = true
    draw()
  }

  start().catch(fail)
})()
