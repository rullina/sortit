// Which home to show: one given by the page, one loaded by the person earlier, or the invented example.
import demo from './demo.js'
import { problems } from '../scene/plan.js'

const KEY = 'sortit.home.v1'
export async function openHome() {
  if (document.documentElement.hasAttribute('data-personal')) {
    const layout = await (await fetch('/layout')).json()
    const addInterior = layout.interior ? (await import('/interior.js')).addInterior : null
    const yard = layout.yard ? await fetch('/yard.json').then(res=>res.ok ? res.json() : null).catch(()=>null) : null
    return { personal:true, layout, seed:bareSeed(layout), addInterior, yard }
  }
  if (window.SORTIT_HOME) return { ...window.SORTIT_HOME, own: true }
  const file = new URLSearchParams(location.search).get('home') // ?home=home/my.json, a file next to the page that Git ignores
  if (file && /^[\w./-]+$/.test(file) && !file.startsWith('/')) { try { const d = await (await fetch(file)).json(); if (!problems(d.layout).length) return { seed: bareSeed(d.layout), ...d, own: true } } catch (e) { console.warn('Не удалось открыть план', e) } }
  try { const own = JSON.parse(localStorage.getItem(KEY)); if (own && !problems(own.layout).length) return { ...own, own: true } } catch { /* no storage or an old file: show the example */ }
  const layout = window.SORTIT_FILES?.layout || await (await fetch(new URL('../scene/layouts/demo.json', import.meta.url))).json()
  return { layout, seed: demo, own: false }
}
// { layout, seed? } or a bare layout. Returns what is wrong, or null when it was kept
export function keepHome(text) {
  let d; try { d = JSON.parse(text) } catch { return ['Внутри не JSON'] }
  if (d && d.rooms) d = { layout: d }
  const bad = problems(d && d.layout); if (bad.length) return bad
  if (!d.seed) d.seed = bareSeed(d.layout)
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { return ['Браузер не дал сохранить файл'] }
  return null
}
export const forgetHome = () => { try { localStorage.removeItem(KEY) } catch { /* nothing was kept */ } }
// a plan without a list of places still gets them: rooms, and every piece of furniture that can hold things
export function bareSeed(layout) {
  const inRoom = (f, r) => f.room ? f.room === r.id : r.rects.some(([a, b, c, d]) => f.at[0] >= a && f.at[0] <= c && f.at[1] >= b && f.at[1] <= d)
  return { items: [], places: [{ id: 'home', label: layout.name || 'Квартира', type: 'home', in: layout.rooms.map(r => ({ id: r.id, label: r.label, type: 'room', in: layout.furniture.filter(f => (f.place || f.shelves) && inRoom(f, r)).map(f => ({ id: f.place || f.id, label: f.label || f.id, type: f.shelves ? 'cabinet' : 'surface', in: (f.shelves || []).map((id, i, all) => ({ id, label: `Полка ${String(all.length - i).padStart(2, '0')}`, type: 'shelf' })) })) })) }] }
}
