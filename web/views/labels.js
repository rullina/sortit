// Which labels to print. The page is drawn as it will come out of the printer.
import { html, useApp, useEffect, useRef, useState, Btn, Icon, Modal } from '../ui.js'
import { cableTags, drawPage, labelsFile, placeTags, sheet } from '../labels.js'
import { saveFile } from '../files.js'
import { count } from '../format.js'

export const askLabels = (app, kind) => app.setDialog({ type: 'custom', body: close => html`<${Labels} first=${kind} onClose=${close} />` })
const byName = (a, b) => a.label.localeCompare(b.label, 'ru', { numeric: true })
function Labels({ first = 'place', onClose }) {
  const app = useApp(), { inv, gear } = app, [kind, setKind] = useState(first), [off, setOff] = useState(new Set()), [page, setPage] = useState(0), [busy, setBusy] = useState(false), box = useRef()
  const all = kind === 'cable' ? [...inv.items.values()].filter(i => i.look === 'cable' && !i.retired).sort(byName) : [...inv.places.values()].filter(p => ['cabinet', 'shelf', 'box'].includes(p.type) && !p.retired).sort((a, b) => app.path(a.id).localeCompare(app.path(b.id), 'ru', { numeric: true }))
  const ids = all.map(x => x.id).filter(id => !off.has(id)), tags = kind === 'cable' ? cableTags(inv, gear.links, ids) : placeTags(inv, ids, app.path), places = sheet(tags), pages = tags.length ? places.at(-1).page + 1 : 0, at = Math.min(page, Math.max(0, pages - 1)), key = JSON.stringify([tags, at])
  useEffect(() => { let live = true; Promise.all([800, 600].map(w => document.fonts.load(`${w} 20px Manrope`, 'Аа1'))).catch(() => {}).then(() => { if (live && box.current) box.current.replaceChildren(...(tags.length ? [drawPage(places, at, 4)] : [])) }); return () => { live = false } }, [key])
  const save = async () => { setBusy(true); try { const ok = await saveFile(`Бирки, ${kind === 'cable' ? 'провода' : 'места'}.pdf`, await labelsFile(tags)); app.say(ok ? 'Лист готов. Печатайте в масштабе 100%' : 'Здесь файлы не скачиваются.', ok ? 'ok' : 'bad'); if (ok) onClose() } catch (e) { app.say(e?.code === 'declined' ? 'Лист не сохранён' : 'Сохранить лист не вышло.', e?.code === 'declined' ? 'ok' : 'bad') } setBusy(false) }
  const flip = id => { const s = new Set(off); s.has(id) ? s.delete(id) : s.add(id); setOff(s) }, tab = k => () => { setKind(k); setOff(new Set()); setPage(0) }
  return html`<${Modal} title="Бирки" wide onClose=${onClose}><div class="form"><div class="chips"><button aria-pressed=${kind === 'place'} onClick=${tab('place')}>Шкафы, полки, коробки</button><button aria-pressed=${kind === 'cable'} onClick=${tab('cable')}>Провода</button></div>
    ${all.length ? html`<div class="tagsheet"><div class="options">${all.map(x => html`<label class="tick row" key=${x.id}><input type="checkbox" checked=${!off.has(x.id)} onChange=${() => flip(x.id)} /><span>${x.label}<small>${kind === 'cable' ? x.ends?.join(' и ') || '' : app.path(x.parent)}</small></span></label>`)}</div>
      <div><div class="paper" ref=${box} role="img" aria-label="Как выглядит лист"></div>${pages > 1 && html`<div class="bar" style="justify-content:center"><button class="mini" aria-label="Предыдущий лист" disabled=${!at} onClick=${() => setPage(at - 1)}><${Icon} n="left" s=${16} /></button><small>лист ${at + 1} из ${pages}</small><button class="mini" aria-label="Следующий лист" disabled=${at === pages - 1} onClick=${() => setPage(at + 1)}><${Icon} n="right" s=${16} /></button></div>`}</div></div>
      <p class="muted">${kind === 'cable' ? 'По две бирки на провод. Середина оборачивается вокруг провода, половины склеиваются. На каждом конце написано, куда он идёт.' : 'Номера те же, что на сайте: по ним можно говорить и искать.'}</p>
      <div class="bar"><${Btn} kind="main" icon="save" disabled=${!tags.length || busy} onClick=${save}>${busy ? 'Готовлю…' : `Скачать: ${count(tags.length, 'бирка', 'бирки', 'бирок')}`}</${Btn}><${Btn} onClick=${onClose}>Отмена</${Btn}></div>` : html`<p class="muted">${kind === 'cable' ? 'Проводов в списке нет.' : 'Шкафов и коробок в списке нет.'}</p>`}</div></${Modal}>`
}
