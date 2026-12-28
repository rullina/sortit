// Pure projections. Suggestions never move items, complete a cycle or fix a cable identity.
import { locate, ordered, within } from '../../inventory/index.js'
import { short } from '../labels.js'

export function pendingHomes(inv, bag) {
  const available = []
  for (const item of inv.items.values()) {
    if (item.retired || item.home || item.owner) continue
    const at = locate(inv, item.id)
    if (at?.attached || at?.doubt || (at?.place && bag && within(inv, at.place, bag))) continue
    if (inv.places.get(at?.place)?.type === 'person') continue
    available.push({item, place:at?.place})
  }
  return available.reverse()
}

export function cableList(inv, links) {
  const codes = new Map(), active = []
  for (const i of inv.items.values()) {
    if (i.look !== 'cable') continue
    const code = short(i.label), key = code.toUpperCase().replaceAll('K','К')
    codes.set(key, (codes.get(key) || 0) + 1)
    if (!i.retired) active.push({i,code,key,link:links.find(l => l.id === i.id)})
  }
  let number = 1
  while (codes.has('К' + String(number).padStart(2,'0'))) number++
  return { suggestion:'К' + String(number).padStart(2,'0'), list:active.map(row => ({
    ...row, issue: (row.i.count ?? 1) !== 1 ? 'group' : codes.get(row.key)>1 ? 'duplicate' : /^К\d{1,4}$/.test(row.key) ? '' : 'unnumbered'
  })) }
}

// A check time is metadata of a specific load. Undo, a second load and later reports supersede it.
export function washState(inv, log, now) {
  const latest = new Map(), out = {worn:[],wash:[],drying:[],due:0}
  for (const {e} of ordered(log)) {
    if (e.kind !== 'cloth.set' || inv.voided.has(e.id) || !['worn','wash','clean'].includes(e.state)) continue
    latest.set(e.item,e)
  }
  for (const [id,e] of latest) {
    const item = inv.items.get(id)
    if (!item || item.retired || e.state === 'clean') continue
    const stage = e.state === 'wash' && e.drying ? 'drying' : e.state
    const due = stage === 'wash' && Number.isFinite(e.checkAt) && now >= e.checkAt
    if (due) out.due++
    out[stage].push({item,e,due})
  }
  return out
}

export function nextBatch(rows, selected, action, now, minutes) {
  if (action === 'start' && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)) return []
  const changes = []
  for (const {item,e} of rows) {
    if (!selected.includes(e.id)) continue
    const base = {kind:'cloth.set', item:item.id}
    const n = e.n > 0 ? { n:e.n } : {}
    if (action === 'start' && e.state === 'worn') changes.push({...base,...n,state:'wash',checkAt:now + minutes*60000})
    if (action === 'unload' && e.state === 'wash' && !e.drying) changes.push({...base,...n,state:'wash',drying:true})
    if (action === 'clean' && e.state === 'wash' && e.drying) changes.push({...base,state:'clean'})
  }
  return changes
}
