import { money, stats, dimensions, fold, check } from './core.mjs'

const $ = s => document.querySelector(s)
const form = $('#form'), field = key => form.elements.namedItem(key), modal = $('#editor')
const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const rub = k => k == null ? '—' : fmt.format(Math.floor(k / 100)) + (k % 100 ? ',' + String(k % 100).padStart(2,'0') : '') + ' ₽'
const decimal = k => k == null ? '' : String(Math.floor(k / 100)) + (k % 100 ? ',' + String(k % 100).padStart(2,'0') : '')
const create = (tag, text, cls) => {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (cls) el.className = cls
  return el
}
const $text = (sel, value) => { $(sel).textContent = value }
const axes = ['w','h','d']
const inputs = ['label','place','count','purchased','category','note','model','productUrl','modelUrl','sizeSource']
const ideas = ['Купил бы снова?', 'Как часто пользуюсь?', 'Гарантия до', 'Состояние', 'Для чего', 'Кому одолжил', 'Где купил', 'С чем совместимо', 'Что с этим сделать?']
let view, current, key = 'purchaseKop', busy = false, timer, draftRevision
function toast(message) {
  clearTimeout(timer)
  $text('#toast', message)
  $('#toast').hidden = false
  timer = setTimeout(() => { $('#toast').hidden = true }, 2800)
}

function paint() {
  const all = view.rows.filter(r => !r.retired)
  const hasItems = view.rows.length > 0
  const mode = $('#filter').value
  const paid = key === 'purchaseKop'
  $('#paid').setAttribute('aria-pressed', paid)
  $('#now').setAttribute('aria-pressed', !paid)
  $('.tools').hidden = !hasItems
  $('.switch').hidden = !all.length
  $('#analyse').hidden = !all.length
  const analyse = all.length > 0 && $('#analyse').getAttribute('aria-expanded') === 'true'
  $('.breakdown').hidden = !analyse
  const group = $('#group')
  const by = group.value
  while (group.options.length > 3) group.remove(3)
  const names = new Map()
  for (const r of all) for (const [name] of r.traits) names.set(fold(name), name)
  for (const [id, name] of names) group.add(new Option(name, 'trait/' + id))
  group.value = by.startsWith('trait/') && !names.has(by.slice(6)) ? 'place' : by
  const trait = group.value.startsWith('trait/')
  const selected = trait ? all.map(r => ({ ...r, trait: r.traits.find(([n]) => fold(n) === by.slice(6))?.[1] })).filter(r => r.trait) : all
  const total = stats(all, key, 'place')
  const summary = $('#summary')
  summary.replaceChildren()
  if (!all.length) {
    summary.append(create('strong', 'Начните с одной вещи'), create('span', 'Достаточно названия. Остальное можно добавить позже.'))
  } else {
    summary.append(create('span', paid ? 'Потрачено на вещи в списке' : 'По вашей оценке'),
      create('strong', total.priced ? rub(total.total) : 'Нет данных'),
      create('span', 'Всего вещей — ' + total.units + ' · ' + (paid ? 'С ценой' : 'С оценкой') + ' — ' + total.priced + ' из ' + all.length + ' карточек'))
  }
  const bars = $('#bars')
  bars.replaceChildren()
  const groups = stats(selected, key, trait ? 'trait' : group.value).groups
  if (!groups.length) bars.append(create('p', 'Пока нет данных для этой группы.', 'empty muted'))
  for (const g of groups) {
    const el = create('div', null, 'bar'), line = create('div', null, 'line')
    line.append(create('span', g.label + ' · ' + g.cards), create('b', g.priced ? rub(g.amount) : '—'))
    const meter = create('meter')
    meter.max = groups[0].amount || 1
    meter.value = g.amount
    el.append(line, meter)
    if (g.priced && g.priced < g.cards) el.append(create('small', 'Сумма известна для ' + g.priced + ' из ' + g.cards + ' карточек'))
    bars.append(el)
  }
  const q = fold($('#search').value)
  const filtered = view.rows.filter(r => (mode === 'archived' ? r.retired : !r.retired) &&
    (mode !== 'unknown' || r[key] == null) && (mode !== 'missing' || !r.place) &&
    fold([r.label,r.model,r.place,r.category,r.note,r.purchased,...r.traits.flat()].join(' ')).includes(q))
  if ($('#sort').value === 'price') filtered.sort((a,b) => (b[key] ?? -1) - (a[key] ?? -1))
  if ($('#sort').value === 'name') filtered.sort((a,b) => a.label.localeCompare(b.label, 'ru'))
  const list = $('#list')
  list.replaceChildren()
  for (const r of filtered) {
    const row = create('button', null, 'row')
    const title = create('div'), price = create('span', rub(r[key]), 'price')
    title.append(create('b', r.label + (r.count > 1 ? ' × ' + r.count : ''), 'name'))
    if (r.model || r.category) title.append(create('small', [r.model,r.category].filter(Boolean).join(' · '), 'name'))
    if (paid && r.purchased) price.append(create('small', r.purchased))
    row.append(create('span', [...r.label][0].toUpperCase(), 'tile'), title, create('span', r.place || 'Место не указано', 'name where'), price,
      create('span', r.retired ? '↺' : '›', 'arrow'))
    row.onclick = () => r.retired ? restore(r) : edit(r)
    list.append(row)
  }
  if (!filtered.length && hasItems) list.append(create('p', 'В этой выборке нет вещей.', 'empty muted'))
  $text('#foot', hasItems ? (mode === 'archived' ? 'Архив не входит в итог. Нажмите на вещь, чтобы вернуть её.' :
    'Показано карточек — ' + filtered.length + ' из ' + all.length + '. Сводка учитывает весь список без архива.') : '')
}

function addTrait(name = '', value = '') {
  const row = create('div', null, 'trait')
  const a = create('input'), b = create('input'), remove = create('button', '✕', 'plain')
  a.value = name
  b.value = value
  a.placeholder = 'Название'
  b.placeholder = 'Значение'
  a.setAttribute('aria-label','Название характеристики')
  b.setAttribute('aria-label','Значение характеристики')
  a.maxLength = b.maxLength = 180
  remove.type = 'button'
  remove.setAttribute('aria-label','Убрать характеристику')
  remove.onclick = () => row.remove()
  row.append(a,b,remove)
  $('#traits').append(row)
  return name ? b : a
}

function edit(r, place = '') {
  current = r
  draftRevision = view.revision
  form.reset()
  $('#traits').replaceChildren()
  $('#more').open = !!r && !!(r.count > 1 || r.valueKop != null || r.traits.length || r.note || r.category || r.purchased || r.model || r.sizeMm || r.productUrl || r.modelUrl)
  $('#spec').open = false
  $('#ideas').hidden = true
  $text('#advice','Проверьте порядок осей и комплектацию. Размеры упаковки не подходят.')
  $text('#error','')
  $text('#title',r ? 'Карточка вещи' : 'Новая вещь')
  $('#archive').hidden = !r
  $('#next').hidden = !!r
  for (const [id, k] of [['places','place'],['categories','category']])
    $('#' + id).replaceChildren(...[...new Set(view.rows.map(v => v[k]).filter(Boolean))].map(v => new Option(v,v)))
  if (r) {
    for (const k of inputs) field(k).value = r[k]
    field('paid').value = decimal(r.purchaseKop)
    field('now').value = decimal(r.valueKop)
    axes.forEach((k,i) => field(k).value = r.sizeMm?.[i] ?? '')
    for (const entry of r.traits) addTrait(...entry)
  } else field('place').value = place
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  field('label').focus()
}

function values() {
  const data = Object.fromEntries(inputs.map(k => [k,field(k).value.trim()]))
  data.count = Number(data.count)
  data.purchaseKop = money(field('paid').value)
  data.valueKop = money(field('now').value)
  data.traits = [...document.querySelectorAll('.trait')].map(row => [...row.querySelectorAll('input')].map(i => i.value.trim())).filter(t => t.some(Boolean))
  const sizes = axes.map(k => field(k).value.trim().replace(',', '.'))
  if (sizes.some(Boolean)) check(sizes.every(n => /^\d+(\.\d+)?$/.test(n) && Number(n) > 0), 'Укажите все три размера в миллиметрах или очистите их.')
  data.sizeMm = sizes.some(Boolean) ? sizes.map(Number) : null
  return data
}

async function submit(cmd, next = false) {
  if (busy) return
  busy = true
  for (const b of form.querySelectorAll('button')) b.disabled = true
  $('#add').disabled = true
  $text('#error','')
  try {
    const post = () => fetch('/api', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify(cmd) })
    let response = await post()
    if (response.status === 422) {
      if (!confirm((await response.json()).error)) return
      cmd.allowDuplicate = true
      response = await post()
    }
    const result = await response.json()
    if (!response.ok) throw Error(result.error)
    view = result
    if (cmd.action !== 'archive') {
      $('#filter').value = 'all'
      $('#search').value = ''
    }
    paint()
    if (next) edit(null,cmd.data.place)
    else {
      if (modal.open) modal.close()
      toast(cmd.action === 'archive' ? 'Вещь в архиве' : cmd.action === 'restore' ? 'Вещь снова в списке' : 'Сохранено')
    }
  } catch (e) {
    const msg = e instanceof TypeError ? 'Нет связи. Проверьте список перед повтором.' : e.message
    if (modal.open) {
      $text('#error',msg)
      modal.scrollTop = modal.scrollHeight
    } else toast(msg)
  } finally {
    busy = false
    $('#add').disabled = false
    for (const b of form.querySelectorAll('button')) b.disabled = false
  }
}
function restore(r) {
  if (confirm('Вернуть «' + r.label + '» в список?')) submit({action:'restore', id:r.id, revision:view.revision})
}
form.onsubmit = e => {
  e.preventDefault()
  try {
    submit({ action:'save', revision:draftRevision, id:current?.id, data:values() }, !current && e.submitter === $('#next'))
  } catch (error) {
    $text('#error',error.message)
    modal.scrollTop = modal.scrollHeight
  }
}
$('#archive').onclick = () => {
  if (confirm('Убрать вещь из итогов? Её можно вернуть из архива.')) submit({action:'archive', revision:draftRevision, id:current.id})
}
$('#trait').onclick = () => {
  const holder = $('#ideas')
  holder.replaceChildren()
  const options = new Set([...ideas,...view.rows.flatMap(r => r.traits.map(t => t[0]))])
  for (const name of [...options, '']) {
    const b = create('button', name || 'Свой вариант')
    b.type = 'button'
    b.onclick = () => { holder.hidden = true; addTrait(name).focus() }
    holder.append(b)
  }
  holder.hidden = !holder.hidden
  if (!holder.hidden) holder.scrollIntoView({block:'center'})
}
$('#extract').onclick = () => {
  const dims = dimensions($('#snippet').value)
  if (!dims) return $text('#advice','Выделите одну тройку размеров самого предмета с единицей мм или см.')
  if (axes.some(k => field(k).value) && !confirm('Заменить размеры в форме?')) return
  axes.forEach((k,i) => field(k).value = dims[i])
  field('sizeSource').value = field('productUrl').value || 'Строка из карточки товара'
  $text('#advice','Подставлено в миллиметрах. Сверьте порядок ширины, высоты и глубины до сохранения.')
}
$('#add').onclick = () => edit()
$('#close').onclick = () => modal.close()
modal.oncancel = event => { if (busy) event.preventDefault() }
$('#analyse').onclick = e => {
  e.target.setAttribute('aria-expanded',e.target.getAttribute('aria-expanded') !== 'true')
  paint()
}
$('#search').oninput = $('#filter').onchange = $('#sort').onchange = $('#group').onchange = () => { if (view) paint() }
$('#paid').onclick = () => { key = 'purchaseKop'; if (view) paint() }
$('#now').onclick = () => { key = 'valueKop'; if (view) paint() }
async function refresh() {
  if (busy || modal.open) return
  try {
    const res = await fetch('/api')
    if (!res.ok) throw Error()
    const data = await res.json()
    if (busy || modal.open || data.revision < (view?.revision ?? 0)) return
    view = data
    paint()
    $('#add').disabled = false
    $text('#status','На этом компьютере')
  } catch {
    $text('#status','Нет связи с базой')
    $('#add').disabled = true
  }
}
window.addEventListener('focus',refresh)
refresh()
