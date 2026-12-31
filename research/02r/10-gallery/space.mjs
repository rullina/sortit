const gold = '#ffbe72', mint = '#7cdac4', coral = '#ff9184'
const ink = '#192837', pale = '#fff4dd', muted = '#c1cfda', line = '#496275'
const text = (x, y, label, color = pale, size = 17, anchor = 'middle') =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${anchor}" font-weight="600">${label}</text>`
const path = (d, color, width = 2, fill = 'none', dash = '') =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${dash || 'none'}"/>`
const rect = (x, y, w, h, fill, edge = 'none', r = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${edge}" stroke-width="2" rx="${r}"/>`
const dot = (x, y, r, fill, edge = 'none') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="3"/>`
const action = (id, label) => ({ id, label })
const flip = (s, id) => ({ ...s, [id]: !s[id] })
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')

const walk = {
  id: '11', title: 'The detour',
  question: 'Which doorway gives the shortest walk from the desk to the bag?',
  limit: 'Right-angle paths for a point walker ignore body width and turning space.',
  initial: { north: true, south: true }, step: flip,
  view(s) {
    // A single partition. Walk along the two aisles and cross at an open door.
    const doors = [['north', 90], ['south', 210]]
    const choices = doors.filter(([key]) => s[key]).map(([name, y]) =>
      ({ name, y, metres: (320 + 2 * Math.abs(y - 90)) / 40 }))
    const best = choices.sort((a, b) => a.metres - b.metres)[0]
    const art = rect(40, 38, 440, 214, '#223849', line, 10)
      + repeat(10, i => path(`M${60 + i * 40} 46v198`, '#2b4356', 1))
      + path('M260 39V68 M260 112V188 M260 232V251', muted, 9)
      + doors.map(([key, y]) => s[key]
        ? path(`M260 ${y - 16}v32`, mint, 3, 'none', '3 6')
        : path(`M260 ${y - 22}v44`, coral, 8) + dot(260, y, 14, coral)
          + path(`M254 ${y - 6}l12 12m0 -12l-12 12`, ink, 3)).join('')
      + (best ? path(`M100 90V${best.y}H420V90`, gold, 5)
        + path(`M316 ${best.y - 7}l9 7-9 7`, gold, 4) : '')
      + dot(100, 90, 10, ink, gold) + rect(410, 80, 20, 20, mint)
      + text(100, 68, 'Desk') + text(420, 68, 'Bag')
      + text(260, 25, s.north ? 'North open' : 'North shut', s.north ? mint : coral)
      + text(260, 278, s.south ? 'South open' : 'South shut', s.south ? mint : coral)
    return {
      art,
      result: best ? `${best.metres} m via ${best.name} · ${choices.length} open` : 'Both routes blocked',
      detail: best ? (best.metres === 8 ? 'The north door lines up with both stops.' : 'The south door adds 3 m down and 3 m back up.') : 'The partition cuts the floor in two. Reopen a door to reconnect the aisles.',
      actions: doors.map(([key]) => action(key, `${s[key] ? 'Close' : 'Open'} ${key}`))
    }
  }
}

const sight = {
  id: '12', title: 'Blind wedge',
  question: 'How much floor can a single viewpoint see past a screen?',
  limit: 'A flat, 180° view assumes one opaque screen and ignores height.',
  initial: { far: false, wide: false }, step: flip,
  view({ far, wide }) {
    const distance = far ? 5 : 3, width = wide ? 4 : 2
    // The shadow widens linearly until the rays meet the side walls.
    const end = Math.min(10, distance * 5 / width)
    const span = width * end / distance
    const hidden = (end - distance) * (width + span) / 2 + (10 - end) * 5
    const x = 60 + distance * 40, edge = 60 + end * 40
    const h = width * 20, t = span * 20
    const art = rect(60, 45, 400, 200, '#255052', mint, 0)
      + path(`M${x} ${145 - h}L${edge} ${145 - t}H460V${145 + t}H${edge}L${x} ${145 + h}Z`, ink, 1, ink)
      + repeat(9, i => path(`M${100 + i * 40} 46v198`, '#41616a', 1, 'none', '2 6'))
      + path(`M${edge} ${145 - t}L60 145L${edge} ${145 + t}`, gold, 2, 'none', '6 6')
      + path(`M${x} ${145 - h}v${2 * h}`, coral, 9)
      + dot(60, 145, 13, ink, gold) + dot(60, 145, 5, gold)
      + text(260, 28, `10 × 5 m   ·   ${width} m screen`)
      + text(370, 151, 'Hidden', muted) + text((60 + x) / 2, 273, `${distance} m`, mint)
      + path(`M60 253v7m0 -4H${x}m0 -3v7`, mint)
    return {
      art, result: `About ${Math.round(100 - 2 * hidden)}% visible`,
      detail: `The screen hides about ${Math.round(hidden)} of 50 m². ${end < 10 ? 'The shadow fills the far end.' : 'The rays stop at the far wall.'}`,
      actions: [action('far', far ? 'Move closer' : 'Move farther'), action('wide', wide ? 'Narrow screen' : 'Widen screen')]
    }
  }
}

const sweep = {
  id: '13', title: 'Swing room',
  question: 'Does a round stool intersect the door at any point in its swing?',
  limit: 'A thin door and circular footprint omit handles, trims and hinges.',
  initial: { position: 0, half: false },
  step: (s, id) => id === 'move' ? { ...s, position: (s.position + 1) % 3 } : flip(s, id),
  view({ position, half }) {
    const angle = half ? 30 : 90, distance = [96, 108, 122][position]
    const rad = deg => deg * Math.PI / 180
    const polar = (r, a) => [76 + 2 * r * Math.cos(rad(a)), 234 - 2 * r * Math.sin(rad(a))]
    const [cx, cy] = polar(distance, 45)
    const nearest = Math.min(45, angle)
    const [px, py] = polar(Math.min(90, distance * Math.cos(rad(45 - nearest))), nearest)
    const gap = Math.hypot(cx - px, cy - py) / 2 - 18
    const touch = Math.abs(gap) < 1e-8, color = touch ? gold : gap > 0 ? mint : coral
    const end = polar(90, angle)
    const art = path(`M76 234H256A180 180 0 0 0 ${end}Z`, gold, 2, '#4d4439')
      + path('M30 240H72 M260 240H481', line, 9)
      + path(`M76 234L${end}`, gold, 7)
      + dot(76, 234, 9, ink, gold)
      + dot(cx, cy, 36, ink, color) + dot(cx, cy, 28, '#27394b', color)
      + path(`M${cx} ${cy}L${px} ${py}`, color, 2, 'none', '3 4') + dot(px, py, 5, color)
      + text(76, 269, 'Hinge') + text(245, 269, '90 cm door', gold)
      + text(396, 88, `${angle}°`, gold, 38) + text(396, 118, 'Sweep', muted)
      + text(396, 164, 'Stool centre') + text(396, 190, `${distance} cm out`, color, 21)
    return {
      art, result: touch ? 'Exact contact at 45°' : `${Math.abs(gap).toFixed(1).replace(/\.0$/, '')} cm ${gap > 0 ? 'gap' : 'overlap'}`,
      detail: `Closest approach at ${nearest}°. The stool radius is 18 cm. A clear final position can hide a mid-swing collision.`,
      actions: [action('move', 'Move stool'), action('half', half ? 'Open to 90°' : 'Stop at 30°')]
    }
  }
}

const cable = {
  id: '14', title: 'Spare length',
  question: 'Which wall route leaves enough cable for a service loop?',
  limit: 'Plan lengths omit vertical runs, bend radius and connector clearance.',
  initial: { south: false, long: false, extra: false }, step: flip,
  view({ south, long, extra }) {
    const wall = south ? 150 : 0, lead = long ? 520 : 450, reserve = extra ? 60 : 20
    const run = Math.abs(40 - wall) + 300 + Math.abs(60 - wall)
    const spare = lead - run - reserve, color = spare < 0 ? coral : mint
    // Both leads reach the final corner. A short lead stops on the last wall.
    const gap = Math.max(0, run - lead)
    const endY = 111 + (south ? 1 : -1) * gap * 1.2
    const art = rect(80, 39, 360, 180, '#243b4c', line, 2)
      + path(`M80 87V${39 + wall * 1.2}H440V${endY}`, color, 6)
      + (gap ? path(`M440 ${endY}V111`, coral, 4, 'none', '5 8')
        + dot(440, endY, 6, coral) + text(421, 141, `${gap} cm`, coral, 16, 'end') : '')
      + dot(80, 87, 10, ink, gold) + dot(440, 111, 10, ink, gold)
      + text(44, 94, 'A', gold, 22) + text(477, 118, 'B', gold, 22)
      + text(260, 26, '300 cm wall', muted)
      + text(260, 148, `${run} cm run`, pale, 26) + text(260, 176, `${reserve} cm loop`, gold)
      + rect(80, 243, 360, 10, line)
      + rect(80, 243, Math.min(lead, run) * 0.64, 10, color)
      + rect(80 + run * 0.64, 243, Math.max(0, Math.min(lead - run, reserve)) * 0.64, 10, gold, 'none', 0)
      + (spare < 0 ? path(`M${80 + lead * 0.64} 248h${-spare * 0.64}`, coral, 3, 'none', '2 4') : '')
      + path(`M${80 + lead * 0.64} 237v22`, pale, 3)
      + text(260, 280, `${lead} cm cable`)
    return {
      art, result: spare < 0 ? `${-spare} cm short` : spare === 0 ? 'Exactly enough for the loop' : `${spare} cm beyond the loop`,
      detail: `${south ? 'South' : 'North'} wall plus loop needs ${run + reserve} cm. ${gap ? `The cable ends before B. The dashed gap is ${gap} cm plus another ${reserve} cm for the loop.` : spare < 0 ? 'It reaches B but loses loop length.' : 'The requested loop is included.'}`,
      actions: [action('south', south ? 'North wall' : 'South wall'), action('long', long ? '450 cm lead' : '520 cm lead'), action('extra', extra ? '20 cm loop' : '60 cm loop')]
    }
  }
}

const shelf = {
  id: '15', title: 'Divider pitch',
  question: 'How much shelf width gets trapped between fixed mounting slots?',
  limit: 'Width alone ignores depth, weight and room to grip each box.',
  initial: { grid: 0, thick: false },
  step: (s, id) => id === 'pitch' ? { ...s, grid: (s.grid + 1) % 3 } : flip(s, id),
  view({ grid, thick }) {
    const pitch = [10, 15, 5][grid], divider = thick ? 4 : 2
    const boxes = [22, 31, 17]
    let used = 0, trapped = 0
    const bays = boxes.map((width, i) => {
      const x = 45 + used * 4
      const bay = Math.ceil((width + divider) / pitch) * pitch
      const waste = bay - width - divider
      used += bay
      trapped += waste
      const h = [90, 123, 72][i]
      return rect(x, 202 - h, width * 4, h, '#275356', mint, 5)
        + rect(x + width * 2 - 15, 214 - h, 30, 6, mint)
        + text(x + width * 2, 208 - h / 2, String(width), pale, 20)
        + rect(x + width * 4, 74, waste * 4, 128, '#674e35', 'none', 0)
        + rect(x + (bay - divider) * 4, 62, divider * 4, 140, muted, 'none', 1)
        + text(x + 2 * bay, 52, `${bay} cm`, gold)
    }).join('')
    const left = 90 - used
    const art = rect(45, 62, 360, 144, '#243b4c', line, 0) + bays
      + path('M45 205H405', muted, 6)
      + repeat(90 / pitch + 1, i => dot(45 + 4 * i * pitch, 222, 3.5, gold))
      + path('M405 62V234', left < 0 ? coral : line, 2, 'none', '5 5')
      + text(225, 257, `90 cm shelf   ·   ${pitch} cm pitch`)
      + text(225, 280, `${divider} cm divider after each box`, muted, 16)
    return {
      art, result: left < 0 ? `${-left} cm over · ${trapped} cm trapped` : `${trapped} cm trapped · ${left} cm free`,
      detail: `${used} cm required. Boxes use 70 cm and three dividers use ${3 * divider} cm. Rounding each bay adds ${trapped} cm in amber.`,
      actions: [action('pitch', 'Change pitch'), action('thick', thick ? 'Thin dividers' : 'Thick dividers')]
    }
  }
}

export default [walk, sight, sweep, cable, shelf]
