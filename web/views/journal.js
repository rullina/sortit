// The journal: every record in plain words, and the home as it was at that moment.
import { html, useApp, useEffect, useMemo, useState, Btn, Icon, Empty } from '../ui.js'
import { Panel } from './cards.js'
import { entries, reviewCorrection, spot, until } from '../journal.js'
import { project } from '../../inventory/index.js'
import { clock, count, when } from '../format.js'

const day = t => new Date(t).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
export function Journal({ onDone }) {
  const app = useApp(), { inv, store, viewer, now } = app, [q, setQ] = useState(''), [max, setMax] = useState(60), [pick, setPick] = useState(null), [play, setPlay] = useState(false), [review, setReview] = useState(null)
  const { log, gen } = store
  const all = useMemo(() => entries(store.log), [store.log]), norm = s => s.toLowerCase().replaceAll('ё', 'е'), list = q.trim() ? all.filter(g => norm(`${g.text} ${g.said || ''} ${g.items.map(i => inv.items.get(i)?.label).join(' ')}`).includes(norm(q.trim()))) : all, k = pick ? all.findIndex(g => g.id === pick) : -1, cur = all[k] || null
  const then = useMemo(() => cur ? project(until(store.log, cur.t)) : null, [cur?.t, store.log])
  useEffect(() => { app.setPast(cur ? cur.t : null) }, [cur?.t]); useEffect(() => () => { app.setPast(null); app.setTags([]); viewer && viewer.focus({ all: true }) }, [viewer])
  useEffect(() => { viewer && viewer.setLights(() => 0.85); app.setTags(cur ? cur.items.slice(0, 6).filter(i => then.items.has(i)).map(i => ({ key: 'j-' + i, at: v => v.at.item(i), body: html`<div class="end" style="transform:translate(-50%,-150%)">${inv.items.get(i)?.label || ''}</div>` })) : []) }, [viewer, cur?.id, then])
  const sure = review?.matches(store, cur)
  const cancel = () => { review?.cancel(); setReview(null) }
  useEffect(() => () => review?.cancel(), [review])
  const go = i => { cancel(); const g = all[i]; setPick(g ? g.id : null); if (g) setTimeout(() => document.querySelector('.entry[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }), 40) }
  useEffect(() => { if (!play) return; if (k <= 0) { if (k === 0) setTimeout(() => setPlay(false), 900); else go(Math.min(all.length - 1, 24)); if (k === 0) return } const t = setTimeout(() => go(k - 1), 1100); return () => clearTimeout(t) }, [play, k])
  const drop = () => {
    setPlay(false)
    const stale = () => { cancel(); app.say('Записи изменились. Проверьте их и повторите действие.', 'bad') }
    if (store.readOnly || store.sync() || store.trouble === 'read' || gen !== store.gen || log !== store.log) return stale()
    if (!sure) {
      review?.cancel()
      const next = reviewCorrection(store, cur)
      return next ? setReview(next) : stale()
    }
    const changes = review.take(store, cur)
    if (!changes) return stale()
    setReview(null)
    if (app.send(changes, 'Эта запись больше не считается')) setPick(null)
  }
  const diff = then ? [...inv.items.values()].filter(i => !i.retired || then.items.has(i.id) && !then.items.get(i.id).retired).map(i => ({ i, was: then.items.has(i.id) && !then.items.get(i.id).retired ? spot(then, i.id) : null, is: i.retired ? null : spot(inv, i.id) })).filter(d => d.was !== d.is) : []
  let last = ''
  return html`<${Panel} side="l" label="Журнал" foot=${html`<div class="bar"><${Btn} class="grow" icon=${play ? 'pause' : 'play'} disabled=${all.length < 2} onClick=${() => { if (!play && k <= 0) go(Math.min(all.length - 1, 24)); setPlay(!play) }}>${play ? 'Пауза' : 'Проиграть'}</${Btn}><${Btn} onClick=${onDone}>Закрыть</${Btn}></div>`}>
      <header><h2>Журнал</h2><small>Нажмите на запись, и квартира станет такой, какой была тогда.</small></header><input type="search" value=${q} placeholder="Вещь, место или слово" aria-label="Искать в журнале" onInput=${e => { setQ(e.target.value); setMax(60) }} />
      ${list.length ? html`<div class="journal">${list.slice(0, max).map(g => { const d = day(g.t), head = d !== last; last = d; return html`${head && html`<h3 key=${'h' + d}>${d}</h3>`}<button key=${g.id} class=${`entry ${g.gone ? 'gone' : ''}`} aria-pressed=${g.id === pick} onClick=${() => { setPlay(false); go(g.id === pick ? -1 : all.indexOf(g)) }}><${Icon} n=${g.icon} s=${16} /><span>${g.text}${g.gone ? html`<small>отменено</small>` : g.said ? html`<small>«${g.said}»</small>` : ''}</span><time>${clock(g.t)}</time></button>` })}</div>${list.length > max && html`<button class="link" onClick=${() => setMax(max + 100)}>Показать раньше</button>`}` : html`<${Empty}>${q ? 'Таких записей нет.' : 'Записей пока нет.'}</${Empty}>`}
    </${Panel}>
    ${cur && html`<${Panel} label="Как было" foot=${html`${cur.loose && html`<${Btn} icon="undo" kind=${sure ? 'main' : 'soft'} onClick=${drop}>${sure ? 'Да, не считать эту запись' : 'Записано по ошибке'}</${Btn}>`}<${Btn} kind=${sure ? 'soft' : 'main'} class="big" onClick=${() => { setPlay(false); go(-1) }}>Вернуться в сейчас</${Btn}>`}>
      <header><h2>${when(cur.t, now)}</h2><small>${cur.late ? `Записано позже: ${when(cur.wrote, now)}` : 'Квартира и вещи на этот момент'}</small></header>
      <input type="range" aria-label="Момент" min="0" max=${all.length - 1} value=${all.length - 1 - k} onInput=${e => { setPlay(false); go(all.length - 1 - e.target.value) }} />
      <div class="note"><b>${cur.text}</b>${cur.said ? html`<br /><small>«${cur.said}»</small>` : ''}</div>
      ${sure && html`<div class="note warm">В журнале останется пометка.
        ${cur.members?.map(m => html`<div key=${m.id}>${m.text} · ${when(m.t, now)}</div>`)}
      </div>`}
      <section class="sec"><header><h3>${diff.length ? `С тех пор изменилось: ${count(diff.length, 'вещь', 'вещи', 'вещей')}` : 'С тех пор всё на тех же местах'}</h3></header>${diff.slice(0, 40).map(d => html`<button class="row" key=${d.i.id} onClick=${() => viewer?.focus({ item: d.i.id })}><span class="dot"></span><span><b>${d.i.label}</b><small>${d.was ?? 'ещё не было'} → ${d.is ?? 'больше нет'}</small></span></button>`)}</section>
    </${Panel}>`}`
}
