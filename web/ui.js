// Shared pieces of the interface.
import { h, render, Fragment, createContext } from 'preact'
import { useState, useEffect, useRef, useMemo, useContext, useCallback, useLayoutEffect } from 'preact/hooks'
import htm from 'htm'
export { h, render, Fragment, createContext, useState, useEffect, useRef, useMemo, useContext, useCallback, useLayoutEffect }
export const html = htm.bind(h)
export const App = createContext(null)
export const useApp = () => useContext(App)

const P = {
  shirt: 'M8.5 4c.7 1.8 6.300 1.800 7 0L21 6.800l-2 5-2.500-.8V20h-9v-9L5 11.800l-2-5z',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  save: 'M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4', eye: 'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5', lamp: 'M8 3h8l3 8H5zM12 11v9M8 20h8',
  home: 'M2 11 12 3l10 8M5 9v11h5v-6h4v6h5V9M17 6V4h2v4',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M8 5l9 4v3',
  bag: 'M9 6V4q0-1 1-1h4q1 0 1 1v2M6 6h12q2 0 2 2v10q0 2-2 2H6q-2 0-2-2V8q0-2 2-2ZM8 10v6M16 10v6M8 20v1M16 20v1',
  wire: 'M5 3v4M9 3v4M3 7h8v2a4 4 0 0 1-8 0zM7 13v2a5 5 0 0 0 10 0v-4M14 11h6V6h-6zM16 6V3h2v3',
  broom: 'M15 2l-3 9M8 10l9 3-1 8-13-4zM7 18l2-4M12 19l1-3M18 5h4M20 3v4',
  arrow: 'M3 12h18M14 5l7 7-7 7',
  rail: 'M4 14h13q5 0 3-3l-4-5q-1-1-4-1H4M4 9h14M12 5v4M3 18h18M7 14v1M16 14v1',
  search: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15M16 16l5 5', check: 'M5 12.5 10 17l9-10', x: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', dots: 'M5.5 12h.01M12 12h.01M18.5 12h.01', undo: 'M8 6 4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3', right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', down: 'M6 9l6 6 6-6',
  pin: 'M12 21s6-5.6 6-11a6 6 0 0 0-12 0c0 5.4 6 11 6 11M12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2', warn: 'M12 4 3 19h18zM12 10v4M12 16.8v.01', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', bolt: 'M13 3 6 13h5l-1 8 7-10h-5z', link: 'M9 15l6-6M8 11l-2 2a3.5 3.5 0 0 0 5 5l2-2M16 13l2-2a3.5 3.5 0 0 0-5-5l-2 2', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', turn: 'M5 12a7 7 0 1 1 2 5M5 20v-4h4', sofa: 'M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6H3z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'
}
export const Icon = ({ n, s = 18 }) => html`<svg class="icon" width=${s} height=${s} viewBox="0 0 24 24" aria-hidden="true"><path d=${P[n] || P.box} /></svg>`
export const Btn = ({ kind = 'soft', icon, children, class: c = '', ...p }) => html`<button type="button" class=${`btn ${kind} ${c}`} ...${p}>${icon && html`<${Icon} n=${icon} />`}${children}</button>`
export const Section = ({ title, aside, children }) => html`<section class="sec">${title && html`<header><h3>${title}</h3>${aside}</header>`}${children}</section>`
export const Empty = ({ children }) => html`<p class="muted">${children}</p>`

export function Modal({ title, onClose, children, wide }) {
  const box = useRef()
  useEffect(() => { const was = document.activeElement; (box.current.querySelector('input,select,textarea,button:not(.close)') || box.current).focus(); const k = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } if (e.key === 'Tab') { const f = [...box.current.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { f.at(-1).focus(); e.preventDefault() } else if (!e.shiftKey && document.activeElement === f.at(-1)) { f[0].focus(); e.preventDefault() } } }; document.addEventListener('keydown', k, true); return () => { document.removeEventListener('keydown', k, true); was && was.focus && was.focus() } }, [])
  return html`<div class="veil" onPointerDown=${e => e.target === e.currentTarget && onClose()}><div class=${`modal glass ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${box}><header><h2>${title}</h2><button class="close" aria-label="Закрыть" onClick=${onClose}><${Icon} n="x" /></button></header>${children}</div></div>`
}
// a list with a filter, for choosing a place or a thing
export function Picker({ options, onPick, placeholder, autofocus = true, max = 60 }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), norm = s => s.toLowerCase().replaceAll('ё', 'е'), ref = useRef(), list = useRef()
  const found = options.filter(o => norm(o.label + ' ' + (o.hint || '')).includes(norm(q))).slice(0, max)
  useEffect(() => { if (autofocus) ref.current.focus() }, []); useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }) }, [at])
  const key = e => { if (e.key === 'ArrowDown') { setAt(a => Math.min(found.length - 1, a + 1)); e.preventDefault() } else if (e.key === 'ArrowUp') { setAt(a => Math.max(0, a - 1)); e.preventDefault() } else if (e.key === 'Enter' && found[at]) { onPick(found[at]); e.preventDefault() } }
  return html`<div class="picker"><input ref=${ref} type="search" value=${q} placeholder=${placeholder} aria-label=${placeholder} onInput=${e => { setQ(e.target.value); setAt(0) }} onKeyDown=${key} /><div class="options" ref=${list} role="listbox">${found.map((o, i) => html`<button type="button" role="option" aria-selected=${i === at} class=${i === at ? 'on' : ''} key=${o.id} onClick=${() => onPick(o)}><span>${o.label}</span><small>${o.hint}</small></button>`)}${!found.length && html`<p class="muted">Ничего не нашлось</p>`}</div></div>`
}
// a long list opens a little at a time
export function More({ list, n = 6, step = 20, row }) { const [k, setK] = useState(n), rest = list.length - k; return html`${list.slice(0, k).map(row)}${rest > 0 && html`<button class="link" onClick=${() => setK(k + step)}>Ещё ${rest}</button>`}` }
