import { lensProposals } from './lens-merge.js'
import { reviewRows } from './photo-intake.js'

// Preserve the names first seen in this dialog. A manually renamed item may
// appear again in a second region, even when its current label is different.
export function choicesFor(app, rows, original, found) {
  const live = [...app.inv.items.values()].filter(r=>!r.retired)
  const catalog = lensProposals(app,live,found)
  const first = lensProposals(app, original, found)
  return lensProposals(app, rows, found).map((match, i) => {
    const { row } = match
    const prior = first[i]
    let { index, reason } = match
    if (prior.index < 0 && prior.reason) {
      index = -1
      reason = prior.reason
    } else if (prior.index >= 0 && index < 0 && !reason) {
      index = prior.index
      reason = 'Раньше эта строка называлась «' + original[index].label + '».'
    } else if (prior.index >= 0 && index >= 0 && index !== prior.index) {
      index = -1
      reason = 'Подходят несколько строк. Сверь список.'
    } else if (!reason && prior.reason) reason = prior.reason

    // Check known inventory separately, including variants and unchecked rows.
    const known = reviewRows(app, [row])[0]
    if (!known.blocked && (catalog[i].index >= 0 || catalog[i].reason)) {
      known.blocked = true
      known.issue = 'В учёте уже есть похожая вещь.'
    }
    const previous = reviewRows(app, [...original.map(r => ({ ...r,selected:true })), row]).at(-1)
    const old = reviewRows(app, [...rows.map(r => ({ ...r, selected:true })), row]).at(-1)
    const repeated = lensProposals(app, found.slice(0,i), [row])[0]
    const hidden = repeated.index >= 0 || repeated.reason
    const detail = known.blocked ? known.issue : reason ||
      (old.blocked || previous.blocked ? 'В списке уже есть похожая вещь.' : hidden ? 'Возможно, повтор в выделении.' : '')
    return {
      row, index, reason:detail,
      canAdd:!detail && index < 0,
      canRename:index >= 0 && !known.blocked && rows[index].label !== row.label,
    }
  })
}

export function applyChoices(app, rows, original, proposals, actions) {
  if (actions.length !== proposals.length || rows.length !== original.length)
    throw Error('Проверь список ещё раз.')
  const next = rows.slice(), base = original.slice(), renamed = new Set()
  let added = 0
  for (const [i,action] of actions.entries()) {
    if (action === 'skip') continue
    const {row,index,canRename,canAdd} = proposals[i]
    if (action === 'add' && canAdd) {
      if (next.length >= 30) throw Error('В списке помещается 30 строк. Выбери меньше вещей.')
      next.push({...row,selected:!row.uncertain})
      base.push({...row})
      added++
    } else if (action === 'rename' && canRename && rows[index]) {
      if (renamed.has(index)) throw Error('Выбери одно название для строки ' + (index+1) + '.')
      renamed.add(index)
      next[index] = {...rows[index],label:row.label,uncertain:row.uncertain || rows[index].uncertain}
    } else throw Error('Проверь совпадения ещё раз.')
  }
  if (!added && !renamed.size) throw Error('Сначала выбери, что перенести в список.')
  const review = reviewRows(app, next.map(r => ({...r,selected:true})))
  const before = reviewRows(app, rows.map(r => ({...r,selected:true})))
  const conflict = review.findIndex((r,i) => r.blocked && (!before[i]?.blocked || renamed.has(i)))
  if (conflict !== -1) throw Error('Строка ' + (conflict+1) + ' · ' + review[conflict].issue)
  return {rows:next,original:base,added,renamed:renamed.size}
}
