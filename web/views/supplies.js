// What runs out and what to buy. A supply is an ordinary thing whose amount matters.
import { html, useApp, useState, Btn, Icon, Modal, Section } from '../ui.js'
import { newId } from '../store.js'
import { locate } from '../../inventory/index.js'
import { usualBuy } from '../../care/supplies.js'
import { lower } from '../format.js'

const until = s => s.until ? `хватит примерно до ${new Date(s.until).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}` : `держим не меньше ${s.min}`
const amount = s => s.n ? `осталось ${s.n}` : 'кончилось'
export const setLeft = (app, id, n, more = {}) => { const s = app.supplies.list.find(x => x.id === id), item = app.inv.items.get(id), low = n <= (s ? s.min : 1) // from the first word about it, a thing that runs out is a supply
  return app.send([{ kind: 'item.edit', item: id, count: n, ...(s ? {} : { supply: { min: 1 } }), ...more }], `${item.label}: ${n ? `осталось ${n}` : 'кончилось'}${low ? '. В списке покупок' : ''}`) }
export const askBuy = (app, id) => app.setDialog({ type: 'custom', body: close => html`<${Bought} id=${id} onClose=${close} />` })
function Step({ s }) { const app = useApp(); return html`<span class="step2"><button aria-label=${`Меньше: ${s.label}`} disabled=${!s.n} onClick=${() => setLeft(app, s.id, s.n - 1)}><${Icon} n="minus" s=${14} /></button><b>${s.n}</b><button aria-label=${`Больше: ${s.label}`} onClick=${() => setLeft(app, s.id, s.n + 1)}><${Icon} n="plus" s=${14} /></button></span>` }
export function Bought({ id, onClose }) {
  const app = useApp(), s = app.supplies.list.find(x => x.id === id) || { ...app.inv.items.get(id), n: app.inv.items.get(id).count ?? 1, points: [], min: 0 }, home = app.inv.items.get(id).home, [n, setN] = useState(usualBuy(s))
  const save = e => { e.preventDefault(); const k = Math.max(1, Math.round(+n) || 1); onClose(); app.send([{ kind: 'item.edit', item: id, count: s.n + k }, ...(home ? [{ kind: 'seen', item: id, place: home, source: 'tap' }] : [])], `${s.label}: теперь ${s.n + k}`) }
  return html`<${Modal} title=${`Куплено: ${lower(s.label)}`} onClose=${onClose}><form class="form" onSubmit=${save}><label>Сколько купили<input type="number" min="1" max="9999" value=${n} onInput=${e => setN(e.target.value)} /></label><p class="muted">Было ${s.n}, станет ${s.n + Math.max(1, Math.round(+n) || 1)}.${home ? ` Место: ${app.path(home, 2) || app.path(home)}.` : ''}</p><div class="bar"><button class="btn main" type="submit">Записать</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
export const wantEvents = (app, names) => { const have = new Set([...app.supplies.wants, ...app.supplies.list.filter(s => s.low)].map(w => w.label.toLowerCase())); return [...new Set(names)].filter(n => !have.has(n.toLowerCase())).map(n => ({ kind: 'buy.add', buy: newId('b'), label: n[0].toUpperCase() + n.slice(1) })) }
export function Shopping() {
  const app = useApp(), { supplies: { list, wants } } = app, low = list.filter(s => s.low), fine = list.filter(s => !s.low), [text, setText] = useState(''), n = low.length + wants.length
  const add = e => { e.preventDefault(); const events = wantEvents(app, text.split(',').map(s => s.trim()).filter(Boolean)); if (text.trim() && !events.length) app.say('Это уже в списке'); if (events.length) app.send(events, `Купить: ${events.map(x => lower(x.label)).join(', ')}`); setText('') }
  const copy = async () => { const t = ['Купить:', ...low.map(s => `- ${s.label} (${s.n ? `осталось ${s.n}` : 'кончилось'})`), ...wants.map(w => `- ${w.label}`)].join('\n'); try { await navigator.clipboard.writeText(t); app.say('Список скопирован') } catch { app.setDialog({ type: 'custom', body: close => html`<${Modal} title="Список покупок" onClose=${close}><div class="form"><textarea rows="8" aria-label="Список покупок" value=${t} onFocus=${e => e.target.select()}></textarea></div></${Modal}>` }) } }
  return html`<${Section} title=${n ? `Купить: ${n}` : 'Купить'} aside=${!!n && html`<button class="link" onClick=${copy}>Скопировать</button>`}>
      ${low.map(s => html`<div class="row" key=${s.id}><button class="pip" style="padding:0" aria-label=${`Куплено: ${s.label}`} onClick=${() => askBuy(app, s.id)}></button><span><b>${s.label}</b><small>${amount(s)}</small></span></div>`)}
      ${wants.map(w => html`<div class="row" key=${w.id}><button class="pip" style="padding:0" aria-label=${`Куплено: ${w.label}`} onClick=${() => app.send([{ kind: 'buy.done', buy: w.id }], `${w.label}: куплено`)}></button><span><b>${w.label}</b></span><button class="mini" aria-label=${`Не нужно: ${w.label}`} onClick=${() => app.send([{ kind: 'buy.drop', buy: w.id }], `${w.label}: не нужно`)}><${Icon} n="x" s=${14} /></button></div>`)}
      <form class="bar" onSubmit=${add}><input class="grow" style="width:auto" aria-label="Добавить в список покупок" placeholder=${n ? 'Ещё что-нибудь' : 'Например, изолента, мыло'} value=${text} onInput=${e => setText(e.target.value)} /><button class="btn soft" style="height:42px" type="submit" disabled=${!text.trim()} aria-label="Добавить"><${Icon} n="plus" s=${16} /></button></form>
      ${!!fine.length && html`<h3 style="margin-top:6px">Запасы</h3>${fine.map(s => html`<div class="row" key=${s.id}><span><b>${s.label}</b><small>${until(s)}</small></span><${Step} s=${s} /></div>`)}`}</${Section}>`
}
export function Stock({ id }) { const app = useApp(), s = app.supplies.list.find(x => x.id === id); return s ? html`<${Section} title="Запас"><div class="row" style="padding-left:0"><span><b>${s.low ? amount(s) : until(s)}</b><small>${s.low ? 'в списке покупок' : `напомню, когда останется ${s.min}`}</small></span><${Step} s=${s} /></div>${s.low && html`<${Btn} class="small" onClick=${() => askBuy(app, id)}>Куплено</${Btn}>`}</${Section}>` : '' }
