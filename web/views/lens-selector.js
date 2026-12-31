import { html, useLayoutEffect, useMemo, useRef, useState, Btn } from '../ui.js'

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const full = r => r.w === 1 && r.h === 1
const same = (a, b) => ['x', 'y', 'w', 'h'].every(k => Math.abs(a[k] - b[k]) < 1e-9)
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

// Match the centered object-fit: contain image, excluding both letterbox strips.
function fit(img) {
  const { width, height } = img.getBoundingClientRect()
  if (!img.complete || !img.naturalWidth || !width || !height) return null
  const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight)
  const w = img.naturalWidth * scale, h = img.naturalHeight * scale
  return { x: (width - w) / 2, y: (height - h) / 2, w, h }
}

function move(r, dx, dy) {
  return { ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) }
}

function resize(r, dx, dy, corner) {
  const right = r.x + r.w, bottom = r.y + r.h
  const minW = Math.min(.01, r.w), minH = Math.min(.01, r.h)
  const west = corner.endsWith('w'), north = corner.startsWith('n')
  const x = west ? clamp(r.x + dx, 0, right - minW) : r.x
  const y = north ? clamp(r.y + dy, 0, bottom - minH) : r.y
  return { x, y, w: west ? right - x : clamp(r.w + dx, minW, 1 - x),
    h: north ? bottom - y : clamp(r.h + dy, minH, 1 - y) }
}

function Overlay({ box, rect, points }) {
  const x = box.x + rect.x * box.w, y = box.y + rect.y * box.h
  const w = rect.w * box.w, h = rect.h * box.h
  if (points) return html`<svg class="lens-overlay" aria-hidden="true">
    <rect x=${box.x} y=${box.y} width=${box.w} height=${box.h}/>
    ${points.first && html`<circle cx=${box.x+points.first.x*box.w} cy=${box.y+points.first.y*box.h} r="6"/>`}
  </svg>`
  const shade = `M${box.x} ${box.y}h${box.w}v${box.h}h${-box.w}Z M${x} ${y}h${w}v${h}h${-w}Z`
  const corners = [['nw', x, y], ['ne', x + w, y], ['sw', x, y + h], ['se', x + w, y + h]]
  // Keep the center draggable even when the frame is smaller than the hit targets.
  const insetX = Math.min(12, w / 3), insetY = Math.min(12, h / 3)
  return html`<svg class="lens-overlay" aria-hidden="true">
    <path d=${shade} fill-rule="evenodd" />
    <rect class="lens-contrast" x=${x} y=${y} width=${w} height=${h} />
    <rect class="lens-frame" data-action=${full(rect) ? 'draw' : 'move'}
      x=${x} y=${y} width=${w} height=${h} />
    ${corners.map(([corner, cx, cy]) => html`<g key=${corner}>
      <circle cx=${cx} cy=${cy} r="5" />
      <rect data-action=${corner} width="26" height="26"
        x=${cx - (corner.endsWith('w') ? 26 - insetX : insetX)}
        y=${cy - (corner.startsWith('n') ? 26 - insetY : insetY)} />
    </g>`)}
  </svg>`
}

export function LensSelector({ src, rect, onRect, disabled, points, setPoints }) {
  const image = useRef(), drag = useRef(null)
  const [box, setBox] = useState(null)
  const initial = useMemo(() => ({ ...rect }), [src])
  useLayoutEffect(() => {
    const img = image.current, measure = () => setBox(fit(img))
    const observer = new ResizeObserver(measure)
    observer.observe(img)
    img.addEventListener('load', measure)
    measure()
    return () => { observer.disconnect(); img.removeEventListener('load', measure) }
  }, [src])

  useLayoutEffect(() => () => {
    const d = drag.current
    drag.current = null
    if (d?.node.hasPointerCapture(d.id)) d.node.releasePointerCapture(d.id)
  }, [src, disabled])

  function change(next) {
    if (!disabled && !same(next, rect)) onRect(next)
  }

  function reset() {
    if (disabled) return
    image.current.parentElement.focus({ preventScroll: true })
    change({ ...initial })
  }

  function point(e) {
    const { left, top } = e.currentTarget.getBoundingClientRect()
    return { x: (e.clientX - left - box.x) / box.w, y: (e.clientY - top - box.y) / box.h }
  }

  function down(e) {
    if (disabled || !box || drag.current || e.button !== 0 || !e.isPrimary) return
    if (points) {
      e.preventDefault()
      const p = point(e)
      if (p.x<0 || p.x>1 || p.y<0 || p.y>1) return
      e.currentTarget.focus({preventScroll:true})
      drag.current = { node:e.currentTarget, id:e.pointerId, action:'corner' }
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    const { x, y } = point(e), action = e.target.dataset.action || 'draw'
    if (action === 'draw' && (x < 0 || x > 1 || y < 0 || y > 1)) return
    e.preventDefault()
    const node = e.currentTarget
    node.focus({ preventScroll: true })
    node.setPointerCapture(e.pointerId)
    drag.current = { node, id: e.pointerId, x, y, action, rect }
  }

  function update(e) {
    const d = drag.current
    if (!box || disabled || d?.id !== e.pointerId || d.action === 'corner') return
    const p = point(e), dx = p.x - d.x, dy = p.y - d.y
    if (d.action === 'draw') {
      const x = clamp(p.x, 0, 1), y = clamp(p.y, 0, 1)
      const w = Math.abs(x - d.x), h = Math.abs(y - d.y)
      if (w >= .01 && h >= .01) change({ x: Math.min(x, d.x), y: Math.min(y, d.y), w, h })
    } else if (d.action === 'move') change(move(d.rect, dx, dy))
    else change(resize(d.rect, dx, dy, d.action))
  }

  function end(e) {
    if (drag.current?.id !== e.pointerId) return
    if (drag.current.action === 'corner') {
      drag.current = null
      if (!box || !points || e.type !== 'pointerup' || disabled) return
      const p = point(e), a=points.first
      if (p.x<0 || p.x>1 || p.y<0 || p.y>1) return
      if (!a) return setPoints({first:p})
      const w=Math.abs(p.x-a.x), h=Math.abs(p.y-a.y)
      if (w < .01 || h < .01) return setPoints({first:a,small:true})
      change({x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),w,h})
      setPoints(null)
      return
    }
    if (e.type === 'pointerup') update(e)
    drag.current = null
  }

  function key(e) {
    const step = arrows[e.key]
    if (!step || points || disabled || drag.current || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    e.stopPropagation()
    const [dx, dy] = step.map(v => v / 100)
    change(e.shiftKey ? resize(rect, dx, dy, 'se') : move(rect, dx, dy))
  }

  const percent = value => Math.round(value * 100) + '%'
  const status = `Слева ${percent(rect.x)}, сверху ${percent(rect.y)}, ширина ${percent(rect.w)}, высота ${percent(rect.h)}.`
  return html`<div class="lens-selector">
    <div class="lens-surface">
      <div class="lens-plane" role="application" aria-label="Выделение фрагмента фото"
        aria-describedby="lens-help lens-position" tabindex=${disabled ? -1 : 0} aria-disabled=${!!disabled}
        onKeyDown=${key} onPointerDown=${down} onPointerMove=${update}
        onPointerUp=${end} onPointerCancel=${end} onLostPointerCapture=${end}>
        <img key=${src} src=${src} ref=${image} alt="" draggable="false" />
        ${box && html`<${Overlay} box=${box} rect=${rect} points=${points} />`}
      </div>
    </div>
    <div class="lens-caption">
      <small id="lens-help" aria-live="polite">
        ${points ? (points.small?'Точки слишком близко. Укажи противоположный угол.':points.first?'Теперь нажми на противоположный угол.':'Нажми на первый угол будущей рамки.') : html`
        ${full(rect) ? 'Обведи нужный фрагмент на фото.' : 'Тяни за центр или угол. Новую рамку начни снаружи.'}
        <br />Стрелки двигают рамку, Shift + стрелки меняют размер.`}
      </small>
      <${Btn} class="small" aria-pressed=${!!points} disabled=${disabled} onClick=${()=>setPoints(points?null:{})}>
        ${points?'Отменить выбор':'По двум точкам'}
      </${Btn}>
      <${Btn} class="small" icon="undo" disabled=${disabled || !!points || same(initial, rect)}
        aria-label="Сбросить рамку" onClick=${reset}>Сбросить</${Btn}>
    </div>
    <span id="lens-position" role="status" aria-atomic="true">${status}</span>
  </div>`
}
