// The whole site: one log, five views of it, one 3D home behind them.
import { html, render, App, useState, useEffect, useMemo, useRef, Icon, Btn } from './ui.js'
import { createGuardedStore, newId, KEY } from './store.js'
import { seedEvents } from './seed.js'
import { openHome } from './home.js'
import { connect } from './cloud.js'
import { Arrange, draftEvents } from './views/arrange.js'
import { Shoot, startPlan } from './views/shoot.js'
import { openPhotos } from './photos.js'
import { Journal } from './views/journal.js'
import { until } from './journal.js'
import { Dress } from './views/dress.js'
import { Round } from './views/round.js'
import { askNotes } from './views/notes.js'
import { arrange, facts } from '../scene/arrange.js'
import { shoots } from '../scene/shoot.js'
import { finished, finishOf, mergeFinish } from '../scene/finish.js'
import { freeName, variantsOf } from '../scene/variants.js'
import { savePicture } from './files.js'
import { left, things } from './format.js'
import { selectionMark, viewerMark, focusTarget, pinPoint } from './evidence.js'
import { Stage } from './stage.js'
import { Command } from './command.js'
import { Menu, PlaceDialog, ItemDialog, ListDialog, PlaceEditor, AttachDialog } from './views/dialogs.js'
import { HomeView } from './views/home.js'
import { ThingsView } from './views/things.js'
import { TripsView, quick } from './views/trips.js'
import { WiresView } from './views/wires.js'
import { OrderView } from './views/order.js'
import { pathLabel, project, locate } from '../inventory/index.js'
import { tripReports } from './trip-report.js'
import { currentLeg, check, stage } from '../trips/index.js'
import { dueTasks } from '../care/index.js'
import { runner, walker, middle } from '../scene/plan.js'

const TABS = [['home', 'Квартира', 'home', HomeView], ['things', 'Вещи', 'box', ThingsView], ['trips', 'Сборы', 'bag', TripsView], ['wires', 'Провода', 'wire', WiresView], ['order', 'Порядок', 'broom', OrderView]]
const REASONS = {
  'unreadable-log': 'Не удалось прочитать записи.',
  'writer-busy': 'Только просмотр. Закройте другую вкладку с этой квартирой и обновите страницу для записи.',
  'writer-unavailable': 'Только просмотр. Браузер не дал доступ для записи.',
  cycle: 'Так вещь окажется внутри самой себя.', 'not-empty': 'Сначала переложите вещи отсюда.', 'has-places': 'Внутри ещё есть полки или коробки.', 'unknown-place': 'Такого места больше нет.', 'unknown-item': 'Такой вещи больше нет.', 'no-label': 'Нужно название.' }
const local = { read: k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, write: (k, v) => { if (store.readOnly) return; try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* the site works without it, only forgets the variant */ } } }

const status = { cloud: null, tell: () => {} }, memo = {} // where the second copy is, and what to put back when the page is replaced by a newer one
function Site({ home, store, suffix, was }) {
  const [, bump] = useState(0), [now, setNow] = useState(Date.now()), hash = location.hash.slice(1)
  const [tab, setTab] = useState(TABS.some(t => t[0] === (was.tab || hash)) ? was.tab || hash : 'home'), [sel, setSel] = useState(was.sel || {}), [viewer, setViewer] = useState(null), [tags, setTags] = useState([]), [dialog, setDialog] = useState(null), [toast, setToast] = useState(null), [showing, setShowing] = useState(() => local.read('sortit.showing' + suffix)), [draft, setDraft] = useState(null), [tryLook, setTryLook] = useState(null), [tripId, setTripId] = useState(null), [shoot, setShoot] = useState(null), [round, setRound] = useState(false), [dress, setDress] = useState(false), [journal, setJournal] = useState(false), [past, setPast] = useState(null), [ask, setAsk] = useState(null), [filter, setFilter] = useState(null), kept = useRef(null), pickers = useRef(null), timer = useRef(0)
  Object.assign(memo, { tab, sel }); useEffect(() => { status.tell = say; const off = store.subscribe(() => bump(n => n + 1)), t = setInterval(() => setNow(Date.now()), 20000), s = e => e.key === KEY + suffix && store.sync(); addEventListener('storage', s); return () => { off(); clearInterval(t); removeEventListener('storage', s) } }, [])
  // A graphics restart replaces the viewer. Restore the panel's draft before exposing its controls.
  const activeViewer = useRef(null)
  const ready = v => {
    activeViewer.current = v
    if (v && draft) { v.startDraft(draft.changes); v.pick(draft.pick) }
    setViewer(v)
  }
  const options = useMemo(() => variantsOf(store.log), [store.log]), shown = options.get(showing) || null, variant = shown && Object.keys(shown.moves).length ? shown.moves : null, look = shown && Object.keys(shown.looks).length ? shown.looks : null, showVariant = id => { setShowing(id); local.write('sortit.showing' + suffix, id) }, leaveDraft = v => { setTryLook(null); viewer?.stopDraft(v); viewer?.focus({ all: true }); setDraft(null) }
  const { inv, trips, kits, gear, clothes, outfits, supplies, care } = store.view, moved = facts(store.log), layout = useMemo(() => arrange(home.layout, moved), [home.layout, moved.map(e => e.id).join()])
  const open = [...trips.values()].filter(t => !t.closed).sort((a, b) => (a.home ? 1 : 0) - (b.home ? 1 : 0) || String(a.leaveAt || '9').localeCompare(String(b.leaveAt || '9'))), trip = trips.get(tripId) && !trips.get(tripId).closed ? trips.get(tripId) : open[0] || null
  const say = (text, kind, undo) => { clearTimeout(timer.current); setToast({ text, kind, undo, key: Date.now() }); timer.current = setTimeout(() => setToast(null), kind === 'bad' ? 9000 : 6500) }
  const path = (id, from = 1) => id && inv.places.get(id)?.type === 'person' ? inv.places.get(id).label : id && inv.places.has(id) ? pathLabel(inv, id, ' · ', from) : ''
  const send = (list, note) => {
    let born; const since = id => { if (!born) { born = new Map(); for (const e of store.log) if (e.kind === 'item.add' || e.kind === 'place.add') born.set(e.item || e.place, Date.parse(e.at || e.received || 0)) } return (born.get(id) ?? -1) + 1 }
    // a report cannot be older than the thing or the place it speaks about
    const events = [list].flat().map(e => e.at ? { ...e, at: new Date(Math.max(Date.parse(e.at), since(e.item), since(e.place), since(e.to))).toISOString() } : e)
    const r = store.send(events, note)
    if (!r.ok) { say(REASONS[r.reason] || 'Эту запись нельзя добавить: ' + r.reason, 'bad'); return false }
    if (!r.saved) say('Записано только до закрытия вкладки: браузер не даёт сохранять данные. Скачайте копию в меню.', 'bad'); else if (note) say(note, 'ok', true)
    return true
  }
  const generation = store.gen
  const report = (events, note) => {
    store.sync()
    if (generation !== store.gen) return false
    // A stale trip object cannot match a new projection, even with the same ID.
    const live = store.view
    const { extra, out } = tripReports(live.inv, live.trips, trip, events)
    const one = events[0], name = inv.items.get(one.item)?.label, l = one.at && events.length === 1 && locate(inv, one.item), newer = l && l.at && Date.parse(l.at) > Date.parse(one.at), text = note || (newer ? `${name}: записано в историю. Позже видели здесь: ${path(l.place)}` : '') || (events.length > 1 ? `Записано: ${things(events.length)}` : one.kind === 'absent' ? `${name}: там нет` : one.kind === 'attached' ? `${name}: на ${inv.items.get(one.to)?.label}` : one.kind === 'detached' ? `${name}: отдельно` : `${name}: ${path(one.place)}`)
    const ok = send([...extra, ...out], text + (extra.length ? '. Добавлено в список поездки' : '')); if (ok && events.length === 1 && tab === 'home' && one.item) setSel({ item: one.item }); return ok
  }
  const undo = () => {
    if (store.readOnly) return say(REASONS[store.lockReason], 'bad')
    const target = store.undoable
    if (!target) return say('Отменять нечего')
    if (store.undo()) return say('Отменено')
    if (store.readOnly || store.trouble === 'read') return say(REASONS['unreadable-log'], 'bad')
    say('Не удалось отменить действие.', 'bad', store.undoable === target)
  }
  const jumpTo = useRef(null), previous = useRef(null)
  const select = (s, jump) => { jumpTo.current = jump ? s : null; setSel(s || {}); if (jump && tab !== 'home' && tab !== 'things') go('home') }
  const go = t => { setTab(t); setRound(false); setDress(false); setJournal(false); if (t !== tab || round || dress || journal) setTags([]); if (t !== tab) { setSel(s => t === 'home' || t === 'things' ? s : {}); viewer && viewer.focus({ all: true }) } try { history.replaceState(null, '', location.pathname + location.search + '#' + t) } catch { /* an embedded page may not have its own address */ } }
  const spread = useMemo(() => variant ? { ...layout, furniture: layout.furniture.map(f => variant[f.id] ? { ...f, ...variant[f.id] } : f) } : layout, [layout, variant]), walk = useMemo(() => { let w; return (a, b) => (w ||= walker(spread))(a, b) }, [spread]), run = useMemo(() => { let r; return () => r ||= runner(spread) }, [spread])
  const roomOf = place => { for (let p = inv.places.get(place); p; p = inv.places.get(p.parent)) if (layout.rooms.some(r => r.id === p.id)) return p.id; return null }
  const spotOf = place => { const p = viewer && viewer.at.place(place); if (p) return [p.x, p.z]; const r = layout.rooms.find(r => r.id === roomOf(place)); return r ? middle(r) : null }
  const paint = useMemo(() => finishOf(store.log), [store.log]), wear = mergeFinish(paint, tryLook || look), skin = useMemo(() => finished(home.layout, wear), [home.layout, JSON.stringify(wear)])
  const plans = useMemo(() => shoots(store.log), [store.log])
  const app = {
    store, aside, cloud: status.cloud, inv, trips, kits, gear, clothes, outfits, supplies, care, trip, open, setTripId, now, tab, go, sel, select, viewer, layout, walk, run, roomOf, spotOf, path, send, report, undo, say, setTags, setDialog, variant, draft, home,
    askPlace: (item, utterance, done) => setDialog({ type: 'place', item, utterance, done }), editItem: (id, draft) => setDialog({ type: 'item', id, draft }), editPlace: (id, parent) => setDialog({ type: 'spot', id, parent }), attach: item => setDialog({ type: 'attach', item }),
    paint, wear, tryLook, setTryLook, look, variants: options, showing: shown?.id || null, showVariant,
    // the draft starts from what is shown now; only the buttons of the panel turn it into a variant or a fact
    startDraft: () => { setTryLook({ ...look }); setDraft({ changes: {}, clashes: {} }); viewer.setMode('iso'); viewer.startDraft(variant) },
    pickVariant: id => {
      // The switch dialog can outlive the viewer that opened it.
      const v = options.get(id); showVariant(id); setTryLook({ ...v?.looks })
      if (activeViewer.current) activeViewer.current.startDraft(v?.moves || null)
      else setDraft({ changes: v?.moves || {}, clashes: {} })
    },
    draftNow: () => ({ moves: draft.changes, looks: Object.fromEntries(Object.entries(tryLook || {}).filter(([r, v]) => ['wall', 'floor'].some(k => v[k] && v[k] !== paint[r]?.[k]))) }),
    saveVariant: fresh => {
      const now = app.draftNow(), id = !fresh && shown ? shown.id : newId('v'), label = !fresh && shown ? shown.label : freeName(options)
      if (send({ kind: 'variant.save', variant: id, label, ...now }, `${label}: сохранён. Настоящая квартира осталась в записях.`)) { showVariant(id); return id }
    },
    makeReal: () => { const now = app.draftNow(); if (!send([...draftEvents(app, now.moves), ...Object.entries(now.looks).map(([room, v]) => ({ kind: 'finish.set', room, ...v })), ...(shown ? [{ kind: 'variant.drop', variant: shown.id }] : [])], 'Так и записано: дома теперь так')) return; showVariant(null); leaveDraft(null) },
    stopDraft: () => leaveDraft(variant), resetDraft: () => { setTryLook({ ...look }); viewer.startDraft(variant) }, picture: () => savePicture(app, shoot ? shoot.title || 'Кадр' : 'Квартира'),
    filter, showThings: f => { setFilter(f); go('things') }, quick: () => quick(app), ask, askLine: text => setAsk({ text }), startRound: () => { go('order'); setRound(true) }, setPast, startJournal: () => { go('home'); setSel({}); setJournal(true) }, startDress: () => { go('home'); setSel({}); setDress(true) }, plans, shoot, setShoot, startShoot: id => { const s = id ? { ...plans.get(id), pick: null } : kept.current || startPlan(app); viewer.setMode('iso'); setTags([]); setShoot(JSON.parse(JSON.stringify(s))) }, stopShoot: () => { kept.current = shoot.dirty ? { ...shoot, through: false } : null; viewer.setShoot(null); setShoot(null); viewer.focus({ all: true }) },
    onPick: f => { pickers.current = f }
  }
  // a moment in the past is only drawn, everything else goes on with today
  const old = useMemo(() => { if (!past) return null; const log = until(store.log, past), inv = project(log), l = arrange(home.layout, facts(log)); return { inv, layout: JSON.stringify(l.furniture) === JSON.stringify(layout.furniture) ? layout : l, finish: finished(home.layout, finishOf(log)) } }, [past, store.log, layout])
  // Focus only the committed selection, after Stage updates the viewer's objects.
  const drawn = old?.inv || inv, mark = tab === 'wires' ? null : selectionMark(drawn, sel)
  const follow = !draft && !shoot && !round && !dress && !journal && !old && (tab === 'home' || tab === 'things')
  useEffect(() => {
    const jump = jumpTo.current === sel, last = previous.current
    // Preserve only an explicit request for the current selection. Resolve its location after recovery.
    const requested = follow && (jump || last?.selected === sel)
    jumpTo.current = !viewer && requested ? sel : null
    previous.current = follow && viewer ? { mark, selected: requested ? sel : null } : null
    if (!viewer) return
    viewer.highlight(viewerMark(viewer, mark))
    // A new observation can resolve a disputed selection while the user stays on it.
    const confirmed = last?.selected === sel && !last.mark && !!mark?.item
    const aim = follow && focusTarget(viewer, sel, last?.mark, mark, jump || confirmed)
    if (aim) viewer.focus(aim)
  }, [viewer, drawn, sel, tab, follow, variant, layout])
  const homeView = tab === 'home' && !draft && !shoot && !round && !journal && !dress
  const overview = homeView && !sel.item && !sel.room && !sel.place
  useEffect(() => {
    const inset = draft || shoot ? [70, 360, 16, 16] : overview ? [68, 360, 56, 12] : [70, 360, 58, tab === 'things' ? 612 : homeView ? 264 : 328]
    viewer?.setInset(inset)
  }, [viewer, tab, !!draft, !!shoot, homeView, overview])
  useEffect(() => {
    const k = e => { const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName); if (e.key === 'Escape' && !dialog && !typing) { if (shoot) shoot.through ? setShoot({ ...shoot, through: false }) : app.stopShoot(); else if (draft) app.stopDraft(); else if (dress) setDress(false); else if (journal) setJournal(false); else { setSel({}); viewer && viewer.focus({ all: true }) } } if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !typing && !dialog) { e.preventDefault(); undo() } }
    const q = () => quick(app); addEventListener('keydown', k); const m = () => askNotes(app); addEventListener('sortit-quick', q); addEventListener('sortit-notes', m); return () => { removeEventListener('sortit-notes', m); removeEventListener('keydown', k); removeEventListener('sortit-quick', q) }
  })
  const picked = h => { if (pickers.current && pickers.current(h)) return; if (!h) return; if (h.cable) { go('wires'); setSel({ item: h.cable }) } else if (h.item) select({ item: h.item }, true); else if (h.place) select({ place: h.place }, true); else if (h.room) select({ room: h.room }, true) }
  const lack = trip && !trip.home && currentLeg(trip) ? check(inv, trip).missing.length : 0, shop = supplies.list.filter(s => s.low).length, chores = dueTasks(care, new Date(now).toISOString()).filter(t => t.due).length, badge = { trips: lack, order: chores }
  const View = TABS.find(t => t[0] === tab)[3], st = trip && stage(trip)
  const pins = [...tags, ...(mark?.exact || mark?.place ? [{ key: 'pin', at: v => pinPoint(v, mark), body: html`<div class="pinned">${mark.item ? drawn.items.get(mark.item).label : drawn.places.get(mark.place)?.label}</div>` }] : [])]
  return html`<${App.Provider} value=${app}>
    <${Stage} layout=${old?.layout || layout} shown=${old?.inv || inv} finish=${old?.finish || skin} variant=${draft ? undefined : old ? null : variant} tags=${draft || shoot ? [] : pins} onReady=${ready} onPick=${picked} onDraft=${setDraft} onShoot=${(id, at) => setShoot(s => s && movePiece(s, id, at))} />
    <header class="top" data-view=${overview ? 'overview' : homeView ? 'selection' : tab}>
      <div class="logo"><svg aria-hidden="true" viewBox="0 0 32 32">
        <path d="M16 1 31 9 16 17 1 9Z" fill="#ffe2a1"/>
        <path d="M1 12 14.5 19V31L1 24Z" fill="#ed9952"/>
        <path d="m17.5 19 13.5-7v12l-5 2.6v-7.2l-4 2.2v7.1L17.5 31Z" fill="#ffc16e"/>
      </svg>sortit</div>
      <nav class="tabs glass" role="tablist" onKeyDown=${moveTab} aria-label="Разделы">${TABS.map(([id, label, icon]) => html`<button role="tab" key=${id} aria-selected=${tab === id} onClick=${() => { setFilter(null); go(id) }}><${Icon} n=${icon} />${label}${badge[id] ? html`<em>${badge[id]}</em>` : ''}</button>`)}</nav>
      <${Command} />
      ${trip ? html`<button class="next glass" onClick=${() => go('trips')} style="padding-right:16px"><${Icon} n="clock" /><span><b>${trip.title}</b><br /><small>${st === 'pack' ? trip.leaveAt ? `выезд ${left(trip.leaveAt, now)}` : 'время не задано' : st === 'return' ? 'сборы обратно' : st === 'road' ? 'дорога домой' : 'разобрать дома'}</small></span></button>` : html`<span style="margin-left:auto"></span>`}
      <claude-comment></claude-comment>
      <button class="iconbtn glass" aria-label="Меню" onClick=${() => setDialog({ type: 'menu' })}><${Icon} n="dots" /></button></header>
    ${draft && viewer ? html`<${Arrange} draft=${draft} />` : shoot && viewer ? html`<${Shoot} />` : round ? html`<${Round} key=${'round' + store.gen} onDone=${() => setRound(false)} />` : journal ? html`<${Journal} key=${'journal' + store.gen} onDone=${() => setJournal(false)} />` : dress ? html`<${Dress} key=${'dress' + store.gen} onDone=${() => setDress(false)} />` : html`<${View} key=${tab + store.gen} />`}
    ${!draft && !(shoot && shoot.through) && viewer && html`<${Dock} app=${app} />`}
    ${toast && html`<div class=${`toast glass ${toast.kind || ''} ${tab === 'things' ? 'wide' : ''}`} key=${toast.key} role="status">${toast.text}${toast.undo && html`<${Btn} class="small" kind="ghost" icon="undo" onClick=${undo}>Отменить</${Btn}>`}<button class="mini" aria-label="Скрыть" onClick=${() => setToast(null)}><${Icon} n="x" s=${15} /></button></div>`}
    ${dialog && html`<${{ menu: Menu, place: PlaceDialog, item: ItemDialog, list: ListDialog, spot: PlaceEditor, attach: AttachDialog, custom: Custom }[dialog.type]} ...${dialog} onClose=${() => setDialog(null)} />`}
  </${App.Provider}>`
}
// Move keyboard focus without switching away from an unfinished view. Enter activates the tab.
function moveTab(e) {
  const tabs = [...e.currentTarget.querySelectorAll('[role=tab]')], i = tabs.indexOf(e.target)
  const target = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key]
  if (target == null || i < 0 || e.altKey || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  tabs[(target + tabs.length) % tabs.length].focus()
}
const movePiece = (s, id, at) => { if (!at) return s.pick === id ? s : { ...s, pick: id }; const p = s.plan; return { ...s, pick: id, dirty: true, plan: id === 'subject' || id === 'cam' ? { ...p, [id]: { ...p[id], pos: at } } : { ...p, lights: p.lights.map(l => l.id === id ? { ...l, pos: at } : l) } } }
const Custom = ({ body, onClose }) => body(onClose)
function Dock({ app }) {
  const { viewer, tab, variant } = app, [mode, setMode] = useState(viewer.mode), change = m => { viewer.setMode(m); setMode(m) }
  return html`<div class=${`dock ${tab === 'things' ? 'wide' : ''}`}><div class="glass" role="group" aria-label="Вид"><button aria-pressed=${mode === 'iso'} onClick=${() => change('iso')}>Объём</button><button aria-pressed=${mode === 'top'} onClick=${() => change('top')}>Сверху</button></div>
    <div class="glass"><button aria-label="Приблизить" onClick=${() => viewer.zoom(0.75)}><${Icon} n="plus" s=${16} /></button><button aria-label="Отдалить" onClick=${() => viewer.zoom(1.33)}><${Icon} n="minus" s=${16} /></button>${mode === 'iso' && html`<button aria-label="Повернуть" onClick=${() => viewer.spin(Math.PI / 4)}><${Icon} n="turn" s=${16} /></button>`}<button aria-label="Вся квартира" title="Вся квартира" onClick=${() => viewer.focus({ all: true })}><${Icon} n="home" s=${16} /></button>${tab !== 'things' && html`<button aria-label="Сохранить картинку" title="Сохранить картинку" onClick=${app.picture}><${Icon} n="save" s=${16} /></button>`}</div>
    ${tab === 'home' && mode === 'iso' && !app.shoot && html`<div class="glass"><button onClick=${() => app.startShoot()}><${Icon} n="camera" s=${16} /><span>Съёмка<span class="long"> дома</span></span></button></div><div class="glass"><button onClick=${app.startDraft}><${Icon} n="sofa" s=${16} /><span>${app.showing ? 'Вариант' : 'Расставить'}<span class="long">${app.showing ? ' квартиры' : ' мебель'}</span></span></button></div>`}</div>`
}

const home = await openHome(), suffix = home.layout.id ? '.' + home.layout.id : ''
const key = KEY + suffix
let absent = false, onRelease, stopProvider
const store = await createGuardedStore({
  read() { const raw = localStorage.getItem(key); absent = raw === null; return raw },
  write: text => localStorage.setItem(key, text)
}, key, { onRelease: () => onRelease?.() })
// Only an absent primary is a new home. Leave unreadable bytes in place.
const hadWriter = !store.readOnly, unreadable = store.fresh && !absent
if (hadWriter && unreadable) await store.releaseWriter()
if (!store.readOnly && store.fresh) store.replace(seedEvents(home.seed))
if (!store.readOnly && !store.trouble) { // the one unnamed variant of an earlier version becomes the first named one
  const moves = local.read('sortit.variant.v1' + suffix), looks = local.read('sortit.finish.v1' + suffix)
  if (moves || looks) { const id = newId('v'); if (store.send({ kind: 'variant.save', variant: id, label: freeName(variantsOf(store.log)), moves, looks }).saved) { local.write('sortit.showing' + suffix, id); for (const k of ['variant', 'finish']) local.write(`sortit.${k}.v1${suffix}`, null) } }
}
// Menu replacement preserves the first recovery copy until it can safely be reused.
const here = key + '.here'
const aside = {
  read: () => store.prior ?? aside.legacy(),
  mirror: (selected, next) => !store.readOnly && aside.legacy() === selected && aside.put(next),
  legacy() {
    try {
      const raw = localStorage.getItem(here)
      if (raw === null) return null
      const copy = JSON.parse(raw)
      if (typeof copy === 'string') return copy
    } catch { /* an unreadable slot is occupied */ }
    return undefined
  },
  put(text) {
    if (store.readOnly) return false
    try { localStorage.setItem(here, JSON.stringify(text)); return true } catch { return false }
  },
  keep: () => !store.readOnly && aside.read() === null && aside.put(store.export())
}

const root = document.getElementById('app'); root.textContent = ''
const fit = () => { const k = Math.min(1, innerWidth / 1180); root.style.zoom = k } // a narrow window shows the same desktop, only smaller
fit(); addEventListener('resize', fit)
// Never mount editable controls on a reader. A released writer can still copy
// the records it had in memory, including changes a full disk could not save.
let snapshot
const start = was => {
  if (!store.readOnly) return render(html`<${Site} home=${home} store=${store} suffix=${suffix} was=${was || {}} />`, root)
  if (!snapshot) {
    const date = new Date()
    snapshot = { stamp: date.toLocaleString('ru'), copy: store.log.length ? store.export({ exported: date.toISOString() }) : null }
  }
  const notice = store.unverified ? 'Только просмотр. Не удалось прочитать записи. Обновите страницу и проверьте историю.'
    : unreadable || store.trouble === 'read' ? 'Только просмотр. Не удалось прочитать записи.' : hadWriter ? 'Только просмотр.' : REASONS[store.lockReason]
  render(html`<main style="height:100%;overflow:auto;padding:24px">
    <div class="glass form" style="max-width:680px;margin:4vh auto;padding:24px">
      <h2>sortit</h2>
      <p class="note warm" role="alert">${notice}</p>
      ${snapshot.copy ? html`<p>Текст на ${snapshot.stamp} без фото и более поздних изменений. Сохраните его в отдельный файл.</p>
        <textarea rows="8" readOnly aria-label="Копия данных" value=${snapshot.copy} onFocus=${e => e.target.select()}></textarea>` : html`<p>Записи не загружены.</p>`}
      <button class="btn main" onClick=${() => location.reload()}>Обновить страницу</button>
    </div>
  </main>`, root)
}
const photoWrites = !store.readOnly && !store.trouble && typeof AbortController === 'function' ? new AbortController() : null
onRelease = () => {
  photoWrites?.abort()
  try { stopProvider?.() } catch { /* the reader must still replace the editor */ }
  start()
}
window.sortit = store
if (photoWrites) openPhotos(home.layout.id || 'home', photoWrites.signal)
const hot = self.claude?.hot
if (!store.readOnly && hot?.ready) { hot.snapshot(() => ({ ...memo })); hot.ready(start) } else start(hot?.data)

// opened inside Claude, the page has a private store of its own: a second copy that outlives this browser
if (!store.readOnly && !store.trouble && self.claude?.use) (async () => {
  const db = await self.claude.use('db').catch(() => null); if (!db || store.readOnly) return; let device = local.read('sortit.device'); if (!device) local.write('sortit.device', device = newId('d')); let told = false
  stopProvider = await connect(store, db, { device, started: { read: () => local.read(KEY + suffix + '.started'), write: v => local.write(KEY + suffix + '.started', v) }, onForeign: text => { if (aside.put(text)) status.tell('Открыты записи из второй копии. То, что было только в этом браузере, лежит в меню, «Копия и данные».') }, onState: s => { if (store.readOnly) return; status.cloud = s; if (s === 'error' && !told) { told = true; status.tell('Вторая копия сейчас не сохраняется. В этом браузере всё записано.', 'bad') } } })
  if (store.readOnly) stopProvider?.()
})()
