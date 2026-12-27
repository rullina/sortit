// Which labels to print. The page is drawn as it will come out of the printer.
import { html, useApp, useEffect, useRef, useState, Btn, Icon, Modal } from '../ui.js'
import { cableTags, drawPage, labelsFile, placeTags, sheet } from '../labels.js'
import { saveFile } from '../files.js'
import { count } from '../format.js'

export const askLabels = (app, kind, review = false) => {
  // A sync during Retry can advance the store before the parent passes its new projection.
  const inv = review ? app.store.view.inv : app.inv
  const session = { inv, gen: app.store.gen, closed: false, pending: false, review, revision: 0 }
  session.mount = node => { if (!node) session.closed = true }
  app.setDialog({ type: 'custom', body: close => html`<${Labels} key=${session} session=${session} first=${kind} onClose=${close} />` })
}
const byName = (a, b) => a.label.localeCompare(b.label, 'ru', { numeric: true })
// Each preview owns its DOM node. Replacing its key detaches the old canvas at commit,
// even before effect cleanup or a pending font load finishes.
function Preview({ places, at }) {
  const box = useRef()
  useEffect(() => {
    const target = box.current
    if (!target || !places.length) return
    let live = true
    Promise.all([800, 600].map(w => document.fonts.load(`${w} 20px Manrope`, 'Аа1'))).catch(() => {}).then(() => {
      if (live && box.current === target) target.replaceChildren(drawPage(places, at, 4))
    })
    return () => { live = false }
  }, [])
  return html`<div class="paper" ref=${box} role="img" aria-label="Как выглядит лист"></div>`
}
function Labels({ first = 'place', session, onClose: dismiss }) {
  const app = useApp(), { inv, gear } = app, [kind, setKind] = useState(first), [choice, setChoice] = useState({}), [page, setPage] = useState(0), [busy, setBusy] = useState(false)
  const [invalid, setInvalid] = useState(false), revision = session.revision
  const onClose = () => { if (!session.closed) { session.closed = true; dismiss() } }
  const current = () => app.store.gen === session.gen && app.store.view.inv === session.inv && app.store.trouble !== 'read'
  const stale = invalid || inv !== session.inv || !current()
  const retry = () => {
    if (session.closed) return
    app.store.sync()
    session.closed = true
    askLabels(app, kind, true)
  }
  const all = stale ? [] : kind === 'cable' ? [...inv.items.values()].filter(i => i.look === 'cable' && !i.retired).sort(byName) : [...inv.places.values()].filter(p => ['cabinet', 'shelf', 'box'].includes(p.type) && !p.retired).sort((a, b) => app.path(a.id).localeCompare(app.path(b.id), 'ru', { numeric: true }))
  const ids = all.map(x => x.id), chosen = choice[kind] || new Set(session.review ? [] : ids)
  const selected = ids.filter(id => chosen.has(id))
  const options = kind === 'place' ? placeTags(inv, ids, app.path) : []
  const picked = kind === 'cable' ? cableTags(inv, gear.links, selected) : options.filter((_, i) => chosen.has(ids[i]))
  const blocked = picked.some(tag => tag.blocked), tags = blocked ? [] : picked
  const places = sheet(tags), pages = tags.length ? places.at(-1).page + 1 : 0, at = Math.min(page, Math.max(0, pages - 1))
  const key = JSON.stringify([kind, selected, tags, at])
  const verify = () => {
    if (session.closed || revision !== session.revision) return false
    app.store.sync()
    if (session.closed) return false
    if (current()) return true
    session.revision++
    setInvalid(true)
    return false
  }
  const save = async () => {
    if (session.closed || session.pending || revision !== session.revision || !tags.length) return
    session.pending = true
    setBusy(true)
    try {
      if (!verify()) return
      const file = await labelsFile(tags)
      if (!verify()) return
      const ok = await saveFile(`Бирки, ${kind === 'cable' ? 'провода' : 'места'}.pdf`, file)
      if (session.closed || !current()) return
      app.say(ok ? 'Лист готов. Печатайте в масштабе 100%' : 'Здесь файлы не скачиваются.', ok ? 'ok' : 'bad')
      if (ok) onClose()
    } catch (e) {
      if (!session.closed) app.say(e?.code === 'declined' ? 'Лист не сохранён' : 'Сохранить лист не вышло.', e?.code === 'declined' ? 'ok' : 'bad')
    } finally {
      session.pending = false
      if (!session.closed) setBusy(false)
    }
  }
  const choose = selection => { session.revision++; setChoice({ ...choice, [kind]: selection }); setPage(0) }
  const flip = id => { const s = new Set(selected); s.has(id) ? s.delete(id) : s.add(id); choose(s) }
  const tab = k => () => { if (kind !== k) session.revision++; setKind(k); setPage(0) }
  return html`<${Modal} title="Бирки" wide onClose=${onClose}><div class="form" ref=${session.mount}><div class="chips"><button disabled=${busy} aria-pressed=${kind === 'place'} onClick=${tab('place')}>Шкафы, полки, коробки</button><button disabled=${busy} aria-pressed=${kind === 'cable'} onClick=${tab('cable')}>Провода</button></div>
    ${stale ? html`<p class="note hot" role="alert">${app.store.trouble === 'read' ? 'Лист не сохранён' : 'Лист не сохранён. Выберите бирки заново.'}</p>
      <div class="bar"><${Btn} kind="main" disabled>Скачать</${Btn}><${Btn} onClick=${retry}>Повторить</${Btn}><${Btn} onClick=${onClose}>Отмена</${Btn}></div>` : html`<div class="form">
    ${all.length ? html`<div class="tagsheet"><div>
      ${kind === 'place' && html`<label class="tick row"><input type="checkbox" id="all-places" disabled=${busy}
        checked=${selected.length === ids.length} indeterminate=${selected.length > 0 && selected.length < ids.length}
        onChange=${e => choose(new Set(e.currentTarget.checked ? ids : []))} />
        <span>Все</span><small aria-live="polite">${selected.length} / ${ids.length}</small></label>`}
      <div class="options" style=${kind === 'place' ? 'max-height:354px' : ''}>${all.map((x, i) => html`<label class="tick row act" key=${x.id}>
        <input type="checkbox" value=${x.id} checked=${chosen.has(x.id)} disabled=${busy} onChange=${() => flip(x.id)} />
        <span style="overflow-wrap:anywhere">${x.label?.trim() || 'Не указано'}<small>${kind === 'cable' ? x.ends?.join(' и ') || '' : options[i].where}</small>
          ${options[i]?.blocked && html`<small style="color:var(--amber)">Уточните название.</small>`}</span>
      </label>`)}</div></div>
      <div><${Preview} key=${key} places=${places} at=${at} />${pages > 1 && html`<div class="bar" style="justify-content:center"><button class="mini" aria-label="Предыдущий лист" disabled=${!at} onClick=${() => setPage(at - 1)}><${Icon} n="left" s=${16} /></button><small>лист ${at + 1} из ${pages}</small><button class="mini" aria-label="Следующий лист" disabled=${at === pages - 1} onClick=${() => setPage(at + 1)}><${Icon} n="right" s=${16} /></button></div>`}</div></div>
      ${blocked ? html`<p class="note hot" role="alert">Уточните название.</p>` : html`<p class="muted">${kind === 'cable' ? 'По две бирки на провод. Середина оборачивается вокруг провода, половины склеиваются. На каждом конце написано, куда он идёт.' : 'Номера те же, что на сайте: по ним можно говорить и искать.'}</p>`}
      <div class="bar"><${Btn} kind="main" icon="save" disabled=${!tags.length || busy} onClick=${save}>${busy ? 'Готовлю…' : `Скачать: ${count(tags.length, 'бирка', 'бирки', 'бирок')}`}</${Btn}><${Btn} onClick=${onClose}>Отмена</${Btn}></div>` : html`<p class="muted">${kind === 'cable' ? 'Проводов в списке нет.' : 'Шкафов и коробок в списке нет.'}</p>`}
    </div>`}</div></${Modal}>`
}
