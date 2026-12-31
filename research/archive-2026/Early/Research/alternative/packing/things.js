// Bags, things and folds. All sizes in cm, weights in kg. Sample data: typical sizes, nobody's real inventory.
(function (root) {
  // axis: 0 = cylinder along x, 1 = along y, 2 = upright, none = box. c = centre, h = half sizes
  const box = (x, y, z, w, d, h) => ({ c: [x, y, z + h / 2], h: [w / 2, d / 2, h / 2] })
  const cyl = (x, y, z, r, len, axis) => {
    const h = [r, r, r]; h[axis] = len / 2
    return { c: [x, y, axis === 2 ? z + len / 2 : z], h, axis }
  }

  const BAGS = {
    backpack: {
      id: 'backpack', name: 'Рюкзак', w: 34, d: 22, h: 53, rtx: 11, rbx: 4, rty: 3, rby: 2, corner: 4, heavy: 'back', shell: 1.25,
      pockets: [
        { id: 'sleeve', name: 'отсек у спины', w: 34, h: 42, t: 2.6 },
        { id: 'front', name: 'передний карман', w: 26, h: 18, t: 3.4 },
        { id: 'side', name: 'боковой карман', w: 9, h: 27, t: 9 },
        { id: 'straps', name: 'стяжки сбоку', w: 10, h: 60, t: 10 }]
    },
    suitcase: {
      id: 'suitcase', name: 'Чемодан', w: 52, d: 36, h: 23, rtx: 2.5, rbx: 2.5, rty: 2.5, rby: 2.5, corner: 4, heavy: 'wheels', shell: 2.6,
      pockets: [{ id: 'front', name: 'карман в крышке', w: 40, h: 26, t: 2.2 }]
    },
    duffel: {
      id: 'duffel', name: 'Спортивная сумка', w: 58, d: 30, h: 29, rtx: 2, rbx: 2, rty: 9, rby: 4, corner: 2, heavy: 'centre', shell: 0.9,
      pockets: [{ id: 'front', name: 'карман спереди', w: 34, h: 17, t: 3.4 }]
    }
  }

  const shoe = side => {
    const p = []
    for (let k = 0; k < 7; k++) { // slices from heel to toe; same profile the drawn shoe follows
      const u = (k + 0.5) / 7, w = shoeWidth(u), x = -14.5 + 29 * u
      p.push(box(x, side * shoeBend(u), 0, 29 / 7 + 0.02, w, shoeHeight(u)))
    }
    return p
  }
  function shoeWidth(u) { return 10.2 * Math.min(1, (0.72 + 0.32 * Math.sin(Math.min(1, u / 0.72) * Math.PI / 2) ** 2) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (u - 0.7) / 0.3) ** 2.4 * 0.75)) * Math.sqrt(Math.min(1, 0.45 + u * 6))) }
  function shoeHeight(u) { return u < 0.36 ? 10.3 : u < 0.62 ? 10.3 - (u - 0.36) / 0.26 * 3.6 : 6.7 - (u - 0.62) / 0.38 * 2.6 }
  function shoeBend(u) { return 0.35 * Math.sin(u * Math.PI) }

  const TEE = [
    { w: 28, d: 20, layers: 4, how: 'flat', name: 'стопкой', text: 'Рукава и бока внутрь, затем втрое.' },
    { w: 20, d: 14, layers: 7, how: 'half', name: 'компактно', text: 'Рукава и бока внутрь, втрое и ещё раз пополам.' },
    { w: 28, d: 9, layers: 3, how: 'roll', name: 'рулоном', text: 'Рукава внутрь, скатать снизу вверх. Воздух выгоняй ладонями.' }]
  const HOODIE = [
    { w: 32, d: 19, layers: 4, how: 'flat', name: 'стопкой', text: 'Рукава крест-накрест на спину, капюшон вниз, затем пополам.' },
    { w: 24, d: 16, layers: 5, how: 'half', name: 'компактно', text: 'Рукава на спину, втрое, капюшон сверху.', max: 13 },
    { w: 30, d: 13, layers: 3, how: 'roll', name: 'рулоном', text: 'Рукава на спину, туго скатать к капюшону.', max: 12 }]
  const PANTS = [
    { w: 30, d: 19, layers: 4, how: 'flat', name: 'стопкой', text: 'Штанина на штанину, затем втрое.' },
    { w: 24, d: 14, layers: 6, how: 'half', name: 'компактно', text: 'Штанина на штанину, вчетверо.' },
    { w: 31, d: 11, layers: 3, how: 'roll', name: 'рулоном', text: 'Штанина на штанину, скатать от низа к поясу.', max: 11 }]
  const SMALL = [
    { w: 14, d: 10, layers: 3, how: 'flat', name: 'плоско', text: 'Сложить втрое, резинкой наружу.' },
    { w: 10, d: 6, layers: 2, how: 'roll', name: 'рулончиком', text: 'Скатать к резинке.' }]
  const SOCK = [
    { w: 11, d: 8, layers: 3, how: 'half', name: 'парой', text: 'Носок на носок, пополам, резинку вывернуть.' },
    { w: 9, d: 6, layers: 2, how: 'roll', name: 'рулончиком', text: 'Носок на носок, скатать от мыска.' }]
  const TOWEL = [
    { w: 28, d: 18, layers: 4, how: 'flat', name: 'плоско', text: 'Вдоль пополам, затем втрое.' },
    { w: 26, d: 8, layers: 3, how: 'roll', name: 'рулоном', text: 'Вдоль пополам, скатать.' }]
  const JACKET = [
    { w: 30, d: 19, layers: 3, how: 'flat', name: 'стопкой', text: 'Застегнуть, рукава на спину, втрое. Выпустить воздух.' },
    { w: 23, d: 15, layers: 4, how: 'half', name: 'компактно', text: 'Рукава на спину, вчетверо, прижать коленом.', max: 13 },
    { w: 29, d: 12, layers: 3, how: 'roll', name: 'рулоном', text: 'Рукава на спину, скатать от низа к вороту.', max: 12 }]

  // size of a soft thing = its first fold, lying loose. min = share of that volume left when pressed hard by hand
  const soft = (id, name, kind, color, size, min, kg, forms, more) => ({ id, name, kind, color, size, minShare: min, kg, forms, soft: true, group: 'Одежда', ...more })
  const hard = (id, name, kind, color, size, kg, prims, more) => ({ id, name, kind, color, size, kg, prims, group: 'Техника', ...more })
  const ALL = ['up', 'side', 'end']
  const THINGS = [
    soft('tee1', 'Футболка белая', 'tee', '#efe9dc', [28, 20, 1.9], 0.5, 0.18, TEE),
    soft('tee2', 'Футболка коралловая', 'tee', '#ef8f74', [28, 20, 1.9], 0.5, 0.18, TEE),
    soft('tee3', 'Футболка синяя', 'tee', '#4c6fe0', [28, 20, 1.9], 0.5, 0.18, TEE),
    soft('tee4', 'Футболка в полоску', 'tee', '#d8dcea', [28, 20, 1.9], 0.5, 0.18, TEE, { stripe: '#2c3a66' }),
    soft('hoodie', 'Худи', 'hoodie', '#2f8f83', [32, 19, 6.2], 0.5, 0.62, HOODIE),
    soft('jeans', 'Джинсы', 'pants', '#35518c', [30, 19, 4.2], 0.66, 0.65, PANTS),
    soft('shorts', 'Шорты', 'pants', '#b59a6a', [26, 17, 2.9], 0.6, 0.28, [
      { w: 26, d: 17, layers: 3, how: 'flat', name: 'стопкой', text: 'Штанина на штанину, пополам.' },
      { w: 25, d: 8, layers: 3, how: 'roll', name: 'рулоном', text: 'Штанина на штанину, скатать к поясу.' }]),
    soft('jacket', 'Лёгкий пуховик', 'jacket', '#7f6bd6', [30, 19, 7], 0.38, 0.34, JACKET, { last: true, soon: true }),
    soft('towel', 'Полотенце', 'towel', '#e8c15a', [28, 18, 1.7], 0.6, 0.2, TOWEL),
    soft('und1', 'Бельё, 2 шт.', 'under', '#8b93b8', [14, 10, 2], 0.55, 0.12, SMALL),
    soft('und2', 'Бельё, ещё 2 шт.', 'under', '#5c6794', [14, 10, 2], 0.55, 0.12, SMALL),
    soft('sock1', 'Носки серые', 'sock', '#9aa3bd', [11, 8, 3], 0.55, 0.06, SOCK, { nests: true }),
    soft('sock2', 'Носки чёрные', 'sock', '#343a52', [11, 8, 3], 0.55, 0.06, SOCK, { nests: true }),
    soft('sock3', 'Носки красные', 'sock', '#d9543f', [11, 8, 3], 0.55, 0.06, SOCK, { nests: true }),
    hard('shoeL', 'Кроссовок левый', 'shoe', '#e9edf6', [29, 10.4, 10.3], 0.36, shoe(1), { group: 'Обувь и уход', lay: ['up', 'flip', 'side'], holds: 170, side: 1, first: true }),
    hard('shoeR', 'Кроссовок правый', 'shoe', '#e9edf6', [29, 10.4, 10.3], 0.36, shoe(-1), { group: 'Обувь и уход', lay: ['up', 'flip', 'side'], holds: 170, side: -1, first: true }),
    hard('wash', 'Косметичка', 'pouch', '#c96f8f', [20, 9, 11], 0.6, [box(0, 0, 0, 20, 9, 11)], { group: 'Обувь и уход', lay: ['up', 'side'] }),
    hard('cam', 'Камера А с объективом', 'camera', '#20232e', [14, 15.5, 10.5], 1.35, [box(0, 3.4, 0, 14, 8, 9.2), box(0, 3.4, 9.2, 6, 5, 1.3), cyl(0, -4.2, 4.6, 4.1, 7.2, 1)], { fragile: true, must: true, lay: ['up', 'side'] }),
    hard('lens', 'Второй объектив', 'lens', '#262a36', [8.4, 8.4, 12], 0.78, [cyl(0, 0, 0, 4.2, 12, 2)], { fragile: true, lay: ALL }),
    hard('light', 'Свет Ф02', 'light', '#1c1f2b', [19, 13, 3.2], 0.62, [box(0, 0, 0, 19, 13, 3.2)], { fragile: true, lay: ALL }),
    hard('mic', 'Петлички в кейсе', 'case', '#3f9c90', [15, 10, 5.8], 0.38, [box(0, 0, 0, 15, 10, 5.8)], { lay: ALL }),
    hard('head', 'Головка Г01', 'head', '#2a2d38', [6.8, 6.8, 10], 0.44, [cyl(0, 0, 0, 3.4, 3, 2), cyl(0, 0, 3, 2.7, 4.2, 2), box(0, 0, 7.2, 6.4, 4.6, 2.8)], { must: true, lay: ALL }),
    hard('batt', 'Аккумуляторы, 4 шт.', 'batts', '#1d2029', [15.2, 4.2, 7.2], 0.52, [box(0, 0, 0, 15.2, 4.2, 7.2)], { must: true, lay: ALL }),
    hard('phones', 'Наушники в чехле', 'phones', '#444b66', [18, 16, 6.5], 0.36, [cyl(0, 0.6, 0, 8, 6.5, 2), box(0, -3, 0, 17, 9, 6.5)], { soon: true, last: true, lay: ALL }),
    hard('lap', 'Ноутбук 14″', 'laptop', '#aeb7c8', [31, 22, 1.7], 1.45, [box(0, 0, 0, 31, 22, 1.7)], { fragile: true, must: true, lay: ['up', 'side'], pocket: ['sleeve'], pocketSize: [31, 22, 1.7] }),
    hard('charger', 'Зарядка и кабели', 'pouch', '#ff7a45', [16, 9, 5], 0.42, [box(0, 0, 0, 16, 9, 5)], { lay: ALL }),
    hard('bank', 'Павербанк', 'bank', '#39405a', [14, 7, 1.8], 0.3, [box(0, 0, 0, 14, 7, 1.8)], { lay: ALL, soon: true, pocket: ['front'], pocketSize: [7, 14, 1.8] }),
    hard('pass', 'Паспорт', 'pass', '#a63a44', [12.5, 8.8, 0.5], 0.04, [box(0, 0, 0, 12.5, 8.8, 0.5)], { group: 'Важное', must: true, lay: ['up'], soon: true, pocket: ['front'], pocketSize: [8.8, 12.5, 0.5] }),
    hard('keys', 'Ключи', 'keys', '#d9b45a', [7, 5, 1.2], 0.08, [box(0, 0, 0, 7, 5, 1.2)], { group: 'Важное', must: true, lay: ['up'], soon: true, pocket: ['front'], pocketSize: [5, 7, 1.2] }),
    hard('bottle', 'Бутылка воды', 'bottle', '#7fc4e8', [7.4, 7.4, 24], 0.74, [cyl(0, 0, 0, 3.7, 20, 2), cyl(0, 0, 20, 2, 4, 2)], { group: 'Важное', lay: ALL, pocket: ['side'], pocketSize: [7.4, 24, 7.4] }),
    hard('stand', 'Стойка С01', 'stand', '#171a24', [7, 7, 48], 1.1, [cyl(0, 0, 0, 3.5, 48, 2)], { lay: ['side', 'end'], pocket: ['straps'], pocketSize: [7, 48, 7] })
  ]

  // apply edited sizes and turn a catalogue entry into what the solver needs
  function resolve(thing, edit) {
    const t = { ...thing, ...(edit || {}), baseSize: thing.size }, k = [0, 1, 2].map(a => t.size[a] / thing.size[a])
    if (t.soft) {
      t.volume = t.size[0] * t.size[1] * t.size[2]; t.min = t.volume * t.minShare
      t.forms = thing.forms.map(f => ({ ...f, w: Math.max(3, Math.round(f.w * k[0])), d: Math.max(3, Math.round(f.d * k[1])), max: f.max ? f.max * Math.max(1, k[2]) : undefined }))
    } else {
      t.scale = k
      t.prims = thing.prims.map(p => ({ ...p, c: p.c.map((v, a) => v * k[a]), h: p.h.map((v, a) => v * k[a]) }))
      if (thing.pocketSize) { const s = [...t.size].sort((a, b) => a - b); t.pocketSize = thing.kind === 'laptop' ? [s[2], s[1], s[0]] : [s[1], s[2], s[0]] }
    }
    return t
  }
  function custom(o) { // a thing the person typed in
    const [a, b, c] = o.size, base = { id: o.id, name: o.name, size: o.size, baseSize: o.size, kg: o.kg, color: o.color, own: true, group: 'Свои вещи' }
    if (!o.soft) return { ...base, kind: 'box', prims: [box(0, 0, 0, a, b, c)], fragile: !!o.fragile, lay: ALL }
    const w = Math.round(a), d = Math.round(b)
    const forms = [{ w, d, layers: 4, how: 'flat', name: 'стопкой', text: 'Сложить стопкой.' }]
    if (w >= 12) forms.push({ w: Math.round(w / 2), d, layers: 6, how: 'half', name: 'компактно', text: 'Сложить ещё раз пополам.' })
    if (d >= 12) forms.push({ w, d: Math.max(5, Math.round(d / 2)), layers: 3, how: 'roll', name: 'рулоном', text: 'Скатать рулоном.' })
    return { ...base, kind: 'towel', soft: true, minShare: 0.55, forms }
  }

  // ---- how to fold: little drawings, one per move
  const OUT = {
    tee: 'M22 10 32 6Q40 13 48 6L58 10 72 24 63 33 57 28V72H23V28L17 33 8 24Z',
    hoodie: 'M24 14Q26 4 40 3 54 4 56 14L70 40 74 62 65 64 57 38V72H23V38L15 64 6 62 10 40Z',
    pants: 'M24 6H56L62 74H45L40 28 35 74H18Z',
    shorts: 'M22 18H58L66 58H44L40 38 36 58H14Z',
    rect: 'M18 8H62V72H18Z', sock: 'M28 8H46V42L64 56Q70 66 58 70 50 72 40 62L28 50Z', under: 'M12 22H68L64 40Q48 42 44 60H36Q32 42 16 40Z'
  }
  function foldSteps(t, f) {
    const k = t.kind, c = t.color
    const out = k === 'tee' ? OUT.tee : k === 'hoodie' || k === 'jacket' ? OUT.hoodie : k === 'pants' ? (t.id === 'shorts' ? OUT.shorts : OUT.pants) : k === 'sock' ? OUT.sock : k === 'under' ? OUT.under : OUT.rect
    const S = 'stroke="#eef1ff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"'
    const dash = 'stroke="#ffb454" stroke-width="1.8" stroke-dasharray="3 3" fill="none"', arr = 'stroke="#ffb454" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"'
    const top = k === 'tee' || k === 'hoodie' || k === 'jacket', frames = []
    const strip = (x, w) => `<rect x="${x}" y="8" width="${w}" height="64" rx="3" fill="${c}" ${S}/>`
    if (top) {
      frames.push(`<path d="${out}" fill="${c}" ${S}/><path d="M30 8V72M50 8V72" ${dash}/><path d="M12 48Q18 54 26 50M22 46L27 50 22 55M68 48Q62 54 54 50M58 46L53 50 58 55" ${arr}/>`)
      frames.push(strip(28, 24) + `<path d="M40 9V71" ${S} opacity=".45"/><path d="M34 8Q40 15 46 8" fill="#0c1230" ${S}/>` + (f.how === 'roll' ? `<path d="M40 82V62M34 67L40 60 46 67" ${arr}/>` : `<path d="M26 30H54M26 51H54" ${dash}/><path d="M58 62Q68 52 58 42M63 40L57 41 59 48" ${arr}/>`))
    } else if (k === 'pants') {
      frames.push(`<path d="${out}" fill="${c}" ${S}/><path d="M40 4V76" ${dash}/><path d="M60 40Q48 30 34 40M39 33L33 41 42 43" ${arr}/>`)
      frames.push(strip(29, 22) + `<path d="M29 14H51" ${S}/>` + (f.how === 'roll' ? `<path d="M40 82V62M34 67L40 60 46 67" ${arr}/>` : `<path d="M27 30H53M27 51H53" ${dash}/><path d="M57 62Q67 52 57 42M62 40L56 41 58 48" ${arr}/>`))
    } else frames.push(`<path d="${out}" fill="${c}" ${S}/><path d="${k === 'sock' ? 'M26 40H50' : 'M16 40H64'}" ${dash}/><path d="M70 60Q78 46 70 34M75 33L69 33 70 40" ${arr}/>`)
    const layers = n => Array.from({ length: n }, (_, i) => `<rect x="12" y="${58 - i * 8 - 8 * (4 - n) / 2}" width="56" height="8.6" rx="4.3" fill="${c}" ${S}/>`).join('')
    if (f.how === 'roll') frames.push(`<rect x="10" y="30" width="54" height="24" rx="12" fill="${c}" ${S}/><circle cx="62" cy="42" r="12" fill="${c}" ${S}/><path d="M62 42a3 3 0 0 1 4 3 6 6 0 0 1-10 0 8 8 0 0 1 14-5" fill="none" ${S}/>`)
    else if (f.how === 'half') { frames.push(layers(3) + `<path d="M40 18V74" ${dash}/>`); frames.push(`<rect x="20" y="24" width="40" height="36" rx="6" fill="${c}" ${S}/><path d="M22 33H58M22 42H58M22 51H58" ${S} opacity=".6"/>`) }
    else frames.push(layers(4))
    return frames.map(b => `<svg viewBox="0 0 80 84" aria-hidden="true">${b}</svg>`)
  }

  const api = { BAGS, THINGS, resolve, custom, foldSteps, shoeWidth, shoeHeight, shoeBend }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.Catalog = api
})(typeof self !== 'undefined' ? self : this)
