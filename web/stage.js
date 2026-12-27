// Hosts the 3D home and keeps labels glued to it. Without WebGL the same data is drawn as a flat plan.
import { html, useEffect, useRef, useState, useApp } from './ui.js'
import { createViewer, canDraw } from '../scene/viewer.js'
import { bounds, middle } from '../scene/plan.js'
import { sceneState, flatPlaces, nearFurniture } from './evidence.js'
import { sizeOf } from '../scene/furniture.js'

export { sceneState }
// how much the graphics card is asked for: 'auto' steps down by itself when moving is slow, and the next visit starts there
export function graphics(next) { try { if (next) localStorage.setItem('sortit.graphics', next); return localStorage.getItem('sortit.graphics') || 'auto' } catch { return next || 'auto' } }
export function Stage({ layout, shown, finish, variant, tags = [], onReady, onPick, onDraft, onShoot }) {
  const host = useRef(), viewer = useRef(null), els = useRef(new Map()), [life, setLife] = useState(0), [flat, setFlat] = useState(() => !canDraw() || new URLSearchParams(location.search).has('flat')), [lost, setLost] = useState(false), inv = shown, live = useRef({}); live.current = { tags, onPick, onDraft, onShoot }
  const glue = () => { const v = viewer.current, put = []; if (!v) return; for (const t of live.current.tags) { const el = els.current.get(t.key); if (!el) continue; const p = t.at(v); if (!p) { el.style.display = 'none'; continue } const s = v.screen(p); el.style.display = s.behind ? 'none' : ''; const box = el.firstElementChild, w = (box?.offsetWidth || 40) / 2 + 3, h = (box?.offsetHeight || 26) + 3; if (!s.behind) { for (let n = 0; n < 6; n++) { const o = put.find(q => Math.abs(q.x - s.x) < q.w + w && Math.abs(q.y - s.y) < Math.max(q.h, h)); if (!o) break; s.y = o.y + (s.y < o.y ? -1 : 1) * (Math.max(o.h, h) + 0.5) } put.push({ x: s.x, y: s.y, w, h }) } // labels make room for each other
    el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)` } }
  useEffect(() => {
    if (flat) { onReady(null); return }
    // Pointer releases and dialog callbacks can arrive after this canvas lost its context.
    let active = true
    try { const q = new URLSearchParams(location.search); viewer.current = createViewer(host.current, { layout, samples: q.has('n') ? +q.get('n') : undefined, pixelRatio: +q.get('pr') || undefined, quality: graphics(), onSlow: () => graphics('lite'), onFrame: glue, onPick: h => live.current.onPick(h), onDraft: d => { if (active) live.current.onDraft(d) }, onShoot: (id, at) => live.current.onShoot(id, at) }); window.v = viewer.current; onReady(viewer.current)
      // the graphics driver may restart: build the home again
      const c = viewer.current.canvas
      c.addEventListener('webglcontextlost', e => { if (viewer.current?.canvas !== c) return; e.preventDefault(); active = false; setLost(true); onReady(null) })
      c.addEventListener('webglcontextrestored', () => { if (viewer.current?.canvas !== c) return; setLost(false); setLife(n => n + 1) })
    } catch (e) { console.warn('3D недоступно', e); setFlat(true) }
    return () => { active = false; viewer.current && viewer.current.dispose(); viewer.current = null }
  }, [flat, life])
  useEffect(() => { viewer.current && viewer.current.setFurniture(layout.furniture) }, [layout, life])
  useEffect(() => { viewer.current && viewer.current.setFinish(finish) }, [finish, life])
  useEffect(() => { viewer.current && viewer.current.setThings(sceneState(inv, viewer.current)) }, [inv, layout, life])
  useEffect(() => { viewer.current && variant !== undefined && viewer.current.applyVariant(variant) }, [variant, layout, life])
  useEffect(glue)
  if (flat) return html`<${Plan} layout=${layout} inv=${inv} tags=${tags} onPick=${onPick} />`
  return html`<div class="stage" ref=${host} style=${lost ? 'visibility:hidden' : ''}></div>${lost ? html`<${Plan} layout=${layout} inv=${inv} tags=${tags} onPick=${onPick} />` : tags.map(t => html`<div class="tag" key=${t.key} ref=${el => el ? els.current.set(t.key, el) : els.current.delete(t.key)}>${t.body}</div>`)}`
}
// also shown while the graphics driver is restarting
function Plan({ layout, inv, onPick, tags = [] }) {
  const pending = new Map(tags.filter(t => t.pending).map(t => [t.key, t.pending]))
  const { sel } = useApp(), b = bounds(layout.rooms.flatMap(r => r.rects)), near = flatPlaces(inv, sel)
  const mine = f => nearFurniture(inv, near, f)
  return html`<div class="stage plan2d" role="img" aria-label="План квартиры"><svg viewBox=${`${b[0] - 0.3} ${b[1] - 0.3} ${b[2] - b[0] + 0.6} ${b[3] - b[1] + 0.6}`}>
    ${layout.rooms.map(r => html`<g key=${r.id} onClick=${() => onPick({ room: r.id })} style="cursor:pointer">${r.rects.map(q => html`<rect x=${q[0]} y=${q[1]} width=${q[2] - q[0]} height=${q[3] - q[1]} fill=${pending.has('r-' + r.id) ? '#765031' : '#28324b'} stroke=${near.has(r.id) || sel.room === r.id ? '#88e9ff' : 'none'} stroke-width=${0.27} />`)}</g>`)}
    ${layout.walls.map(w => html`<rect x=${w.r[0]} y=${w.r[1]} width=${w.r[2] - w.r[0]} height=${w.r[3] - w.r[1]} fill="#8d97c4" />`)}
    ${layout.furniture.filter(f => f.place || f.shelves).map(f => { const [w, d] = sizeOf(f); return html`<rect key=${f.id} transform=${`translate(${f.at[0]} ${f.at[1]}) rotate(${-(f.rot || 0)})`} x=${-w / 2} y=${-d / 2} width=${w} height=${d} rx="0.05" fill=${mine(f) ? '#ffb454' : '#51617d'} style="cursor:pointer" onClick=${() => onPick({ place: f.place || f.shelves[0] })} />` })}
    ${layout.rooms.map(r => { const m = r.tag || middle(r), n = pending.get('r-' + r.id); return html`<text x=${m[0]} y=${m[1]} font-size="0.26" font-weight="700" fill="#fff9f2" stroke="#121729" stroke-width=".07" paint-order="stroke" text-anchor="middle" style="pointer-events:none">${inv.places.get(r.id)?.label || r.label}${n ? ' · ' + n : ''}</text>` })}</svg></div>`
}
