// Standalone synthetic diagrams. Dimensions and identifiers in 06 and 09 mirror v1.
const amber = '#ffbe72', mint = '#7cdac4', coral = '#ff9184', cream = '#fff4dd'
const dim = '#c1cfda', ink = '#192837', edge = '#50677a', slate = '#273e52'
const label = (x, y, value, color = cream, size = 17, anchor = 'middle') =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="600" text-anchor="${anchor}">${value}</text>`
const stroke = (d, color = edge, width = 2, dash = '') =>
  `<path d="${d}" stroke="${color}" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="${width}" stroke-dasharray="${dash || 'none'}"/>`
const box = (x, y, w, h, fill, r = 0, outline = 'none') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${outline}" stroke-width="2"/>`
const button = (id, label, disabled = false) => ({ id, label, disabled })
const cycle = (values, value) => values[(values.indexOf(value) + 1) % values.length]

const widths = [70, 80, 100]
const opening = {
  id: '06', title: 'Through the zip',
  question: 'Will the padded head clear the front pocket opening?',
  limit: 'Fixed orientation only. Zipper shape, seams and hand clearance remain unknown.',
  initial: { width: 70 },
  step: (s, id) => ({ width: widths.find(w => String(w) === id) ?? s.width }),
  view({ width }) {
    const envelope = [80, 90, 80], inner = [150, 140, 100]
    const gaps = [width - envelope[0], 100 - envelope[1]]
    const margin = Math.min(...gaps, ...inner.map((v, i) => v - envelope[i]))
    const signal = margin < 0 ? coral : margin === 0 ? amber : mint
    const lo = 150 - width, hi = 150 + width // centred front projection, 2 units/mm
    const art = [
      label(150, 26, `${width} × 100 mm opening`, mint),
      box(25, 37, 250, 216, slate, 14),
      box(lo, 45, width * 2, 200, ink, 0, mint),
      box(70, 55, 160, 180, '#ffbe7225', 0, amber),
      box(95, 80, 110, 130, ink, 5, dim),
      stroke('M116 96H184M150 96V114M122 162V182H178V162M115 193H185M177 141H192', dim, 6),
      '<circle cx="150" cy="141" r="28" fill="#385266" stroke="#fff4dd" stroke-width="3"/>',
      stroke('M136 138Q138 129 147 127', cream, 4),
      margin < 0 ? box(70, 55, lo - 70, 180, coral) + box(hi, 55, 230 - hi, 180, coral) : '',
      label(150, 278, 'Front view', dim, 16),
      label(303, 61, 'Padded face', amber, 17, 'start'),
      label(303, 94, '80 × 90 mm', cream, 26, 'start'),
      label(303, 132, 'Visual proxy', dim, 17, 'start'),
      label(303, 161, '55 × 65 mm', cream, 22, 'start'),
      stroke('M303 185H484'),
      label(303, 218, 'Width remaining', dim, 17, 'start'),
      label(303, 253, `${gaps[0] > 0 ? '+' : ''}${gaps[0]} mm`, signal, 28, 'start')
    ].join('')
    return {
      art,
      result: margin < 0 ? `Blocked by ${-margin} mm` : margin === 0 ? 'Candidate with no width to spare' : `Candidate with ${margin} mm to spare on the tightest axis`,
      detail: `The 80 × 90 × 80 mm padded head fits the 150 × 140 × 100 mm box model. ${width === 70 ? 'The 55 mm proxy clears the zip, but the padding catches on both sides.' : 'The opening leaves ' + gaps[0] + ' mm across and ' + gaps[1] + ' mm vertically in total.'}`,
      actions: [100, 80, 70].map(w => button(String(w), `${w} mm wide`, width === w))
    }
  }
}

const layers = ['Jacket', 'Lamp', 'Head', 'Pouch']
const stack = {
  id: '07', title: 'First out',
  question: 'Which layers would you lift to reach the next item?',
  limit: 'One top opening and full-width layers. A side zip can change the answer.',
  initial: { topFirst: [...layers], target: 'Head' },
  step({ topFirst, target }, id) {
    const order = [...topFirst]
    const i = order.indexOf(target)
    const j = i + (id === 'raise' ? -1 : id === 'lower' ? 1 : 0)
    if (order[j]) [order[i], order[j]] = [order[j], order[i]]
    return { topFirst: order, target: id === 'next' ? cycle(layers, target) : target }
  },
  view({ topFirst, target }) {
    const n = topFirst.indexOf(target)
    const blockers = topFirst.slice(0, n)
    const art = [
      label(169, 33, 'Top opening', dim),
      stroke('M26 49L42 66V236Q42 260 66 260H272Q296 260 296 236V66L312 49', edge, 6),
      ...topFirst.map((name, i) => {
        const y = 55 + i * 49
        const c = i === n ? mint : i < n ? amber : slate
        const t = i > n ? dim : ink
        return box(54, y, 230, 42, c, 9) +
          stroke(`M66 ${y + 12}h16m-16 8h16m-16 8h16`, t, 2) +
          label(169, y + 28, name, t, 19) +
          stroke(`M260 ${y + 12}v18`, t, 5) +
          (i <= n ? stroke(`M290 ${y + 21}h38`, c, 2, '4 5') +
            label(343, y + 27, i === n ? 'Take ' + target : `${i + 1}  Lift aside`, c, 17, 'start') : '')
      }),
      stroke('M461 59V29M452 38L461 29L470 38', mint, 3)
    ].join('')
    return {
      art,
      result: n ? `${n} ${n === 1 ? 'layer' : 'layers'} above the ${target.toLowerCase()}` : `${target} comes out first`,
      detail: n ? `Lift in order — ${blockers.join(' → ')}. Putting them back adds ${n} more ${n === 1 ? 'move' : 'moves'}.` : 'No other layers need moving. Switch targets to see what this order costs.',
      actions: [button('raise', 'Move up', n === 0), button('lower', 'Move down', n === topFirst.length - 1), button('next', 'Find ' + cycle(layers, target).toLowerCase())]
    }
  }
}

const arms = [150, 100, 200]
const moments = {
  id: '08', title: 'Find the balance',
  question: 'Can you centre two unequal loads without removing anything?',
  limit: 'Static point masses only. This omits bag weight, movement and strap forces.',
  initial: { left: 150, right: 150, swapped: false },
  step: (s, id) => ({
    left: id === 'left' ? cycle(arms, s.left) : s.left,
    right: id === 'right' ? cycle(arms, s.right) : s.right,
    swapped: id === 'swap' ? !s.swapped : s.swapped
  }),
  view({ left, right, swapped }) {
    const [a, b] = swapped ? [800, 1200] : [1200, 800]
    const offset = (b * right - a * left) / (a + b)
    const color = offset ? amber : mint
    const weight = (x, grams, arm) => {
      const y = 181 - 0.075 * grams
      return stroke(`M${x - 16} ${y}v-10q0-8 8-8h16q8 0 8 8v10`, dim, 4) +
        box(x - 48, y, 96, 181 - y, grams === 1200 ? amber : mint, 8) +
        label(x, (y + 181) / 2 + 6, `${grams / 1000} kg`, ink, 20) +
        label(x, 214, arm + ' mm', dim)
    }
    const art = [
      label(260, 28, 'Centre of mass', color),
      stroke('M260 43V239', edge, 2, '4 5'),
      stroke('M32 184H488', dim, 6),
      ...Array.from({ length: 17 }, (_, i) => stroke(`M${60 + 25 * i} 176v${i % 2 ? -6 : -10}`)),
      weight(260 - left, a, left), weight(260 + right, b, right),
      stroke(`M${260 + offset} 48V181`, color, 3),
      `<circle cx="${260 + offset}" cy="48" r="7" fill="${color}"/>`,
      stroke('M235 222L260 188L285 222Z', cream, 3),
      label(260, 256, 'Centre line', dim)
    ].join('')
    return {
      art,
      result: offset ? `${Math.abs(offset)} mm ${offset < 0 ? 'left' : 'right'} of centre` : 'Equal moments centre the load',
      detail: `Mass × distance gives ${a * left / 1000} kg·mm on the left and ${b * right / 1000} kg·mm on the right. Total mass stays at 2 kg.`,
      actions: [button('left', `Left ${cycle(arms, left)} mm`), button('right', `Right ${cycle(arms, right)} mm`), button('swap', 'Swap loads')]
    }
  }
}

const required = ['stand', 'head']
const reports = {
  out: { stand: 'obs3', head: 'obs4' },
  back: { stand: 'obs5', head: 'obs6' }
}
const headPlaces = { obs2: 'Cabinet 01', obs4: 'Front pocket', obs6: 'Front pocket' }
const checks = {
  id: '09', title: 'Both ways',
  question: 'Does checking the stand also account for its detachable head?',
  limit: 'Synthetic rehearsal. No trip, location or inventory record changes.',
  initial: { out: [], back: [], took: null, lastHead: 'obs2' },
  step(s, id) {
    const leg = s.took ? 'back' : 'out'
    if (id === 'turn' && !s.took && required.every(item => s.out.includes(item))) {
      return { ...s, took: [...s.out] }
    }
    if (!required.includes(id)) return { ...s }
    const list = s[leg]
    if (list.includes(id)) return { ...s, [leg]: list.filter(x => x !== id) }
    return { ...s, [leg]: [...list, id], lastHead: id === 'head' ? reports[leg].head : s.lastHead }
  },
  view({ out, back, took, lastHead }) {
    const current = took ? back : out
    const missing = (took ?? required).filter(x => !current.includes(x))
    const leg = took ? 'Return' : 'Outbound'
    const focus = headPlaces[lastHead]
    const examples = reports[took ? 'back' : 'out']
    const column = (x, title, items, active) => [
      box(x, 30, 142, 170, active ? slate : ink, 12, active ? amber : edge),
      label(x + 71, 58, title, active ? amber : dim),
      ...required.map((item, i) => {
        const y = 100 + i * 60
        const checked = items.includes(item)
        return box(x + 55, y - 16, 32, 32, checked ? mint : ink, 8, checked ? mint : edge) +
          (checked ? stroke(`M${x + 63} ${y}l6 6 11-13`, ink, 4)
            : stroke(`M${x + 65} ${y}h12`, active ? coral : dim, 3))
      })
    ].join('')
    const art = [
      column(180, 'Outbound', out, !took), column(338, 'Return', back, Boolean(took)),
      label(73, 106, 'Stand', cream, 19, 'start'), label(73, 166, 'Head', cream, 19, 'start'),
      stroke('M44 80V116M32 116L44 91L56 116M38 80H50', dim, 3),
      '<circle cx="44" cy="155" r="11" fill="none" stroke="#ffbe72" stroke-width="3"/>',
      stroke('M34 173H54M44 166V173M55 155H61', amber, 3),
      stroke('M34 220H480'),
      label(36, 254, `Head last seen · ${lastHead}`, dim, 17, 'start'),
      label(476, 254, focus, amber, 21, 'end')
    ].join('')
    return {
      art,
      result: missing.length ? `${leg} needs ${missing.join(' and ')}` : `${leg} checks complete`,
      detail: `Last head report (${lastHead}) · ${focus}. ${took ? 'Return needs fresh reports.' : 'Each sample report checks one piece.'} Clearing a check keeps the report.`,
      actions: [
        ...required.map(item => button(item, current.includes(item) ? `Clear ${item} check`
          : `${examples[item]} · ${item === 'head' ? 'Head in pocket' : 'Stand in bag'}`)),
        ...(!took ? [button('turn', 'Start return', Boolean(missing.length))] : [])
      ]
    }
  }
}

const kits = [6, 6, 6, 2]
const total = kits.reduce((sum, n) => sum + n, 0)
const capacities = [12, 10, 20, 5]

// Enumerate partitions of these four kits. Never split or silently drop one.
function minimumBags(capacity) {
  let best = null
  function visit(i, bags) {
    if (best && bags.length >= best.length) return
    if (i === kits.length) {
      best = bags
      return
    }
    const litres = kits[i]
    if (litres > capacity) return
    for (const [j, bag] of bags.entries()) {
      if (bag.used + litres > capacity) continue
      const next = [...bags]
      next[j] = { used: bag.used + litres, items: [...bag.items, litres] }
      visit(i + 1, next)
    }
    visit(i + 1, [...bags, { used: litres, items: [litres] }])
  }
  visit(0, [])
  return best
}

const bags = {
  id: '10', title: 'One bag fewer',
  question: 'How many equal bags do four indivisible kits need?',
  limit: 'Litres alone cannot confirm shape, opening clearance or usable space.',
  initial: { capacity: 10 },
  step: (s, id) => ({ capacity: capacities.find(c => String(c) === id) ?? s.capacity }),
  view({ capacity }) {
    const plan = minimumBags(capacity)
    const lower = Math.ceil(total / capacity)
    const art = [label(260, 31, `Sealed kits   ·   ${kits.join(' + ')} = ${total} L`, dim, 18)]
    if (plan) {
      plan.forEach(({ items, used }, i) => {
        const x = 260 + (i - (plan.length - 1) / 2) * 153
        art.push(stroke(`M${x - 22} 78V65q0-9 9-9h26q9 0 9 9v13`, dim, 4),
          box(x - 60, 75, 120, 160, slate, 15, dim))
        let bottom = 225
        for (const litres of items) {
          const h = 140 * litres / capacity
          bottom -= h
          const color = litres === 2 ? mint : amber
          art.push(box(x - 50, bottom + 1, 100, h - 2, color, 4))
          if (h >= 22) art.push(label(x, bottom + h / 2 + 6, litres + ' L', ink))
          else art.push(stroke(`M${x + 37} ${bottom + h / 2}h43`, color), label(x + 90, bottom + h / 2 + 6, litres + ' L', color, 16, 'start'))
        }
        art.push(label(x, 264, `${used} / ${capacity} L`))
      })
    } else {
      art.push(label(260, 70, 'Above capacity', coral),
        ...kits.map((v, i) => {
          const x = 89 + i * 114
          const c = v > capacity ? coral : mint
          return box(x - 45, 220 - v * 20, 90, v * 20, c, 8) + label(x, 207, v + ' L', ink, 20)
        }),
        stroke(`M25 ${220 - capacity * 20}H495`, cream, 3, '6 5'),
        label(260, 260, `Dashed line   ·   ${capacity} L per bag`, dim))
    }
    return {
      art: art.join(''),
      result: plan ? `Minimum of ${plan.length} ${plan.length === 1 ? 'bag' : 'bags'} at ${capacity} L` : `A 6 L kit exceeds ${capacity} L`,
      detail: !plan ? 'Adding bags cannot help. Three kits each exceed the limit and must stay whole.'
        : plan.length > lower ? `Volume alone suggests ${lower} bags. No two 6 L kits can share one, so the third needs its own bag.`
          : `All four kits stay whole with ${plan.length * capacity - total} L left across the bags. Every assignment with fewer bags fails.`,
      actions: capacities.map(c => button(String(c), c + ' L', c === capacity))
    }
  }
}

export default [opening, stack, moments, checks, bags]
