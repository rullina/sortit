// Invented scenarios only. The shell owns navigation, history and reset.
const paper = '#fff4dd', muted = '#c1cfda', gold = '#ffbe72', mint = '#7cdac4'
const coral = '#ff9184', ink = '#192837', grid = '#415565', panel = '#263a4b'
const text = (x, y, value, fill = paper, size = 17, anchor = 'middle', weight = 500) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}">${value}</text>`
const rect = (x, y, width, height, fill, r = 8) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="${fill}"/>`
const path = (d, stroke, width = 2, fill = 'none', dash = 'none') =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${dash}"/>`
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const action = (id, label, disabled = false) => ({ id, label, disabled })
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')

// 16. Two endpoint schedules preserve a missing reading even when the queue fits.
function schedule(ports, spare) {
  const free = Array(ports).fill(0)
  const queue = [['A', 40], ['B', 30], ['C', spare]].sort((a, b) => b[1] - a[1])
  const jobs = queue.filter(([, duration]) => duration).map(([name, duration]) => {
    const start = Math.min(...free)
    const lane = free.indexOf(start)
    free[lane] += duration
    return { name, lane, start, duration }
  })
  return { jobs, end: Math.max(...free) }
}

const charge = {
  id: '16', title: 'Shared charger',
  question: 'Could all three batteries finish within an hour?',
  limit: 'Assumes identical compatible ports and fixed rates. Verify each battery separately.',
  initial: { ports: 1, spare: null },
  step(s, id) {
    if (id === 'ports') return { ...s, ports: 3 - s.ports }
    if (id === 'reading') return { ...s, spare: s.spare === null ? 20 : null }
    return { ...s }
  },
  view({ ports, spare }) {
    const unknown = spare === null
    const early = schedule(ports, spare ?? 0).end
    const { jobs, end } = schedule(ports, spare ?? 60)
    const x = minute => 88 + 3 * minute
    const art = text(26, 38, unknown ? 'Full reserve for C' : 'Partial charge for C', paper, 20, 'start', 600)
      + text(491, 38, '60 min target', gold, 17, 'end')
      + repeat(7, i => path(`M${x(i * 20)} 64v134`, grid, 1)
        + text(x(i * 20), 220, i * 20, muted, 16))
      + repeat(2, i => {
        const y = 73 + i * 66
        return rect(85, y, 396, 46, panel) + text(47, y + 29, 'P' + (i + 1), muted, 18)
          + (i < ports ? '' : text(283, y + 29, 'No second port', muted))
      })
      + jobs.map(({ name, lane, start, duration }) => {
        const y = 76 + lane * 66, w = 3 * duration
        const label = name === 'C' && unknown ? 'C ?  ·  60' : name + ' ' + duration
        return rect(x(start) + 1, y, w - 2, 40, name === 'A' ? mint : name === 'B' ? gold : unknown ? coral : paper, 6)
          + text(x(start) + w / 2, y + 26, label, ink, 17, 'middle', 700)
      }).join('')
      + path(`M${x(60)} 58v141`, gold, 2, 'none', '4 5')
      + path(`M${x(60) - 5} 56h10l-5 6Z`, gold, 1, gold)
      + text(26, 261, 'Finish', muted, 17, 'start')
      + path(`M${x(early)} 255H${x(end)}`, end > 60 ? coral : mint, 6)
      + dot(x(early), 255, 6, paper) + dot(x(end), 255, 6, end > 60 ? coral : mint)
    const span = unknown ? early + '–' + end : end
    const status = early > 60 ? 'past target' : end > 60 ? 'could run late' : 'within target'
    return {
      art, result: `${span} min · ${status}`,
      detail: unknown
        ? 'C is unknown. The bars reserve its full 60 minutes. The range also tests C needing no time.'
        : 'C now needs an estimated 20 minutes. A needs 40 and B needs 30. The longest job gets the first free port.',
      actions: [action('ports', ports === 1 ? 'Add a port' : 'Remove a port'),
        action('reading', unknown ? 'Set C to 20 min' : 'Clear C reading')]
    }
  }
}

// 17. Two independent chains meet at a common packing step.
const clock = minutes => Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0')
const departure = {
  id: '17', title: 'Last start',
  question: 'Which task sets the latest start for departure?',
  limit: 'Both branches can run in parallel. One busy person could need longer.',
  initial: { exportTime: 20, chargeTime: 40, leave: 1080 },
  step(s, id) {
    if (id === 'export') return { ...s, exportTime: 60 - s.exportTime }
    if (id === 'charge') return { ...s, chargeTime: 60 - s.chargeTime }
    if (id === 'leave') return { ...s, leave: s.leave === 1080 ? 1065 : 1080 }
    return { ...s }
  },
  view({ exportTime, chargeTime, leave }) {
    const packing = leave - 10
    const starts = [exportTime, chargeTime].map(minutes => packing - 10 - minutes)
    const first = Math.min(...starts)
    const both = starts[0] === starts[1]
    const critical = both ? 'Both paths' : first === starts[0] ? 'Export' : 'Charge'
    function card(x, y, title, minutes, at, color) {
      return rect(x, y, 120, 77, panel, 10) + rect(x, y + 10, 4, 57, color, 2)
        + text(x + 60, y + 27, title + ' · ' + minutes, paper, 16)
        + text(x + 60, y + 58, clock(at), color, 23, 'middle', 600)
    }
    const art = text(26, 32, 'Task · minutes', muted, 16, 'start')
      + text(492, 32, 'Latest start times', muted, 16, 'end')
      + starts.map((start, i) => {
        const color = start === first ? gold : mint
        const y = i ? 165 : 55
        return path(`M148 ${y + 38}h27m120 0h17Q325 ${y + 38} 325 ${y + (i ? 25 : 51)}V148h41`, color, 3)
          + path(`M159 ${y + 33}l6 5-6 5`, color)
          + card(28, y, i ? 'Charge' : 'Export', i ? chargeTime : exportTime, start, color)
          + card(175, y, i ? 'Test' : 'Copy', 10, packing - 10, color)
      }).join('')
      + path('M325 148H366m-10-6 6 6-6 6', gold, 3) + dot(325, 148, 6, gold)
      + card(366, 110, 'Pack', 10, packing, gold)
      + path('M426 187v17m-5-5 5 5 5-5', gold)
      + text(426, 227, 'Leave ' + clock(leave), paper, 18)
      + text(28, 270, 'Critical path', gold, 16, 'start') + text(175, 270, 'Slack ' + Math.abs(starts[0] - starts[1]) + ' min', both ? gold : mint, 16, 'start')
    return {
      art, result: `${critical} by ${clock(first)}`,
      detail: `Packing starts by ${clock(packing)} for a ${clock(leave)} departure. ` + (both
        ? 'Both branches have zero slack. Delaying either pushes departure back.'
        : `${first === starts[0] ? 'Charge' : 'Export'} can start ${Math.abs(starts[0] - starts[1])} minutes later than ${critical.toLowerCase()}.`),
      actions: [action('export', 'Export ' + (60 - exportTime) + ' min'),
        action('charge', 'Charge ' + (60 - chargeTime) + ' min'), action('leave', 'Leave ' + clock(leave === 1080 ? 1065 : 1080))]
    }
  }
}

// 18. Six interchangeable shirts circulate through three exclusive states.
function shirt(x, y, color) {
  return `<g transform="translate(${x} ${y})">`
    + path('M-7-12Q0-5 7-12L19-6 15 2 11 0V14H-11V0L-15 2-19-6Z', color, 2, color)
    + path('M-6-11Q0-2 6-11M-8 10H8', ink, 1.5) + '</g>'
}
const laundry = {
  id: '18', title: 'Laundry loop',
  question: 'Can you keep a clean shirt back during a wash?',
  limit: 'Six interchangeable shirts. Finishing a batch includes drying.',
  initial: { clean: 3, worn: 3, washing: 0 },
  step(s, id) {
    const { clean, worn, washing } = s
    if (id === 'wear' && clean) return { ...s, clean: clean - 1, worn: worn + 1 }
    if (id === 'load' && worn && !washing) {
      const count = Math.min(worn, 2)
      return { ...s, worn: worn - count, washing: count }
    }
    if (id === 'dry' && washing) return { ...s, clean: clean + washing, washing: 0 }
    return { ...s }
  },
  view({ clean, worn, washing }) {
    const art = path('M423 67V50Q423 28 401 28H119Q97 28 97 50V67m-6-7 6 7 6-7', mint, 2)
      + rect(189, 14, 142, 29, ink)
      + text(260, 34, 'Dry and fold', mint)
      + path('M165 147h25m-6-6 6 6-6 6M330 147h25m-6-6 6 6-6 6', muted)
      + [clean, worn, washing].map((count, i) => {
        const x = 97 + 163 * i, color = [mint, gold, coral][i]
        const contents = repeat(i === 2 ? 2 : 6, n => {
          const cx = x + (n % 2 ? 24 : -24), cy = i === 2 ? 154 : 109 + 39 * Math.floor(n / 2)
          return n < count ? shirt(cx, cy, color) : dot(cx, cy, 4, grid)
        })
        const frame = i === 2
          ? rect(x - 67, 76, 134, 144, panel, 12) + dot(x, 154, 54, grid) + dot(x, 154, 48, ink)
            + rect(x - 50, 86, 39, 5, muted, 2) + dot(x + 47, 89, 5, washing ? coral : grid)
          : path(`M${x - 66} 87l8 120q1 10 12 10h92q11 0 12-10l8-120Z`, grid, 2, panel)
            + rect(x - 69, 78, 138, 9, grid, 4)
        return frame + contents + text(x, 252, ['Clean', 'Worn', 'In wash'][i] + ' · ' + count, color, 20, 'middle', 600)
      }).join('')
    return {
      art, result: `${clean} clean · ${worn} worn · ${washing} in wash`,
      detail: (clean ? 'One wear uses one clean shirt. ' : 'The clean drawer is empty. ')
        + (washing ? 'Finish washing and drying before counting this batch as clean.' : 'A batch takes up to two worn shirts.'),
      actions: [action('wear', 'Wear one', !clean), action('load', 'Start wash', !!washing || !worn),
        action('dry', 'Finish and dry', !washing)]
    }
  }
}

// 19. Steps represent whole days. The last demand can consume a partial day's stock.
const stock = {
  id: '19', title: 'Last sheet',
  question: 'When could the last cleaning sheet run out?',
  limit: 'Scenario bounds assume no restock and daily use within the selected range.',
  initial: { sheets: 12, low: 2, high: 4 },
  step(s, id) {
    if (id === 'stock') return { ...s, sheets: 30 - s.sheets }
    if (id === 'high') return { ...s, high: 10 - s.high }
    if (id === 'low') return { ...s, low: 2 - s.low }
    return { ...s }
  },
  view({ sheets, low, high }) {
    const first = Math.ceil(sheets / high)
    const last = low ? Math.ceil(sheets / low) : null
    const x = d => 56 + d * 43, y = n => 207 - n * 8
    function line(rate) {
      return repeat(rate ? Math.ceil(sheets / rate) : 10, i => `H${x(i + 1)}V${y(Math.max(0, sheets - (i + 1) * rate))}`)
    }
    const art = text(28, 32, sheets + ' sheets', paper, 20, 'start', 600)
      + text(345, 32, high + ' / day', coral, 17) + text(451, 32, low + ' / day', mint, 17)
      + repeat(4, i => path(`M56 ${y(i * 6)}H486`, grid, 1) + text(36, y(i * 6) + 5, i * 6, muted, 16))
      + repeat(11, i => text(x(i), 234, i, muted, 16))
      + path(`M56 ${y(sheets)}${line(low)}`, mint, 3)
      + path(`M56 ${y(sheets)}${line(high)}`, coral, 3)
      + dot(56, y(sheets), 5, paper)
      + dot(x(first), 207, 6, coral) + dot(x(last ?? 10), last ? 207 : y(sheets), 6, mint)
      + text(26, 265, 'Day', muted, 16, 'start')
      + path(`M${x(first)} 252v10H${x(last ?? 10)}`, gold)
      + path(last ? `M${x(last)} 252v10` : 'M480 256l6 6-6 6', gold)
    return {
      art, result: last ? `Empty on day ${first}–${last}` : `Day ${first} at earliest · no upper bound`,
      detail: `${sheets} sheets at ${low}–${high} per day. ` + (last
        ? 'The bracket spans the fastest and slowest depletion days, including a partial final day.'
        : 'With no minimum use, the supply could last indefinitely. The chart stops at day 10.'),
      actions: [action('high', 'Peak ' + (10 - high) + ' / day'), action('low', low ? 'Allow idle days' : 'Min 2 / day'),
        action('stock', 'Try ' + (30 - sheets) + ' sheets')]
    }
  }
}

// 20. Each task can be selected at most once. Maximize benefit, then conserve effort and time.
const chores = [
  { name: 'Clear floor', minutes: 8, effort: 3, value: 7 },
  { name: 'Fold towels', minutes: 5, effort: 1, value: 5 },
  { name: 'Sort mail', minutes: 3, effort: 1, value: 4 },
  { name: 'Wipe desk', minutes: 4, effort: 2, value: 5 }
]
function choose(minutes, effort) {
  let best = { picks: [], time: 0, cost: 0, score: 0 }
  for (let mask = 1; mask < 2 ** chores.length; mask++) {
    const picks = chores.filter((_, i) => mask & (1 << i))
    const sum = key => picks.reduce((total, task) => total + task[key], 0)
    const time = sum('minutes'), cost = sum('effort'), score = sum('value')
    if (time > minutes || cost > effort) continue
    if (score > best.score || (score === best.score && (cost < best.cost || (cost === best.cost && time < best.time)))) {
      best = { picks, time, cost, score }
    }
  }
  return best
}

const nextMinutes = { 8: 12, 12: 5, 5: 8 }
const choresPlan = {
  id: '20', title: 'Small wins',
  question: 'Which whole chores fit your time and energy?',
  limit: 'All scores are invented. A high score can leave the oldest task undone.',
  initial: { minutes: 8, effort: 4 },
  step(s, id) {
    if (id === 'time') return { ...s, minutes: nextMinutes[s.minutes] }
    if (id === 'effort') return { ...s, effort: 6 - s.effort }
    return { ...s }
  },
  view({ minutes, effort }) {
    const { picks, time, cost, score } = choose(minutes, effort)
    const next = nextMinutes[minutes]
    const art = text(64, 33, 'Chore', muted, 16, 'start') + text(250, 33, 'Minutes', muted, 16)
      + text(355, 33, 'Effort', muted, 16) + text(452, 33, 'Points', muted, 16)
      + chores.map((task, i) => {
        const picked = picks.includes(task), y = 63 + 44 * i
        const color = picked ? mint : muted
        return rect(23, y - 18, 474, 38, picked ? '#224748' : panel, 7)
          + dot(44, y, 10, picked ? mint : grid)
          + (picked ? path(`M39 ${y}l4 4 6-8`, ink, 2.5) : '')
          + text(64, y + 6, task.name, color, 17, 'start')
          + text(250, y + 6, task.minutes, color)
          + repeat(3, n => dot(337 + 18 * n, y, 5, n < task.effort ? color : grid))
          + text(452, y + 6, task.value, picked ? gold : muted, 18, 'middle', 700)
      }).join('')
      + text(25, 255, time + ' / ' + minutes + ' min', paper, 17, 'start')
      + repeat(minutes, n => rect(139 + 13 * n, 240, 9, 19, n < time ? gold : grid, 2))
      + text(317, 255, cost + ' / ' + effort + ' effort', paper, 17, 'start')
      + repeat(effort, n => rect(420 + 18 * n, 240, 13, 19, n < cost ? mint : grid, 3))
    return {
      art, result: `${score} points · ${time}/${minutes} min · ${cost}/${effort} effort`,
      detail: picks.map(task => task.name).join(' + ') + '. Ties favor less effort, then less time.',
      actions: [action('time', 'Try ' + next + ' min'), action('effort', 'Cap effort at ' + (6 - effort))]
    }
  }
}

export default [charge, departure, laundry, stock, choresPlan]
