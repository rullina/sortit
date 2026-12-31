import { fold } from './valuation.js'

const color = /^(бел|черн|красн|зелен|син|голуб|желт|сер|розов|бежев|коричнев|фиолетов|оранжев|серебрист|золотист)(?:ый|ой|ий|ая|яя|ое|ее|ые|ие)$/
const key = words => words.sort().join(' ')

function describe(label) {
  const words = fold(label.normalize('NFC')).match(/[\p{L}\p{N}]+/gu) ?? []
  const names = [], colors = [], details = []
  const cable = words.includes('кабель') || words.includes('кабели')
  const headphones = words.includes('наушники')
  // Only known modifiers may be absent from a less detailed description.
  // Keep model numbers, accessories and other nouns in the required name.
  for (let i = 0; i < words.length; i++) {
    const word = words[i], shade = color.exec(word)
    if (shade) colors.push(shade[1])
    else if (cable && word === 'usb') {
      const port = /^[abcас]$/.test(words[i + 1]) ? words[++i] : ''
      details.push('usb' + port.replace('с', 'c').replace('а', 'a'))
    } else if (headphones && /^(проводные|беспроводные|bluetooth)$/.test(word)) {
      details.push(word)
    } else names.push(word === 'кабели' ? 'кабель' : word)
  }
  return { name: key(names), color: key(colors), detail: key(details) }
}

const compatible = (a, b) => !a || !b || a === b
// Match a less specific cable description to one endpoint or both, but
// keep two fully specified cables with different connector pairs separate.
function sameDetail(a,b) {
  if (compatible(a,b)) return true
  if (![a,b].every(text => /^usb[abc]?( usb[abc]?)?$/.test(text))) return false
  if (a==='usb'||b==='usb') return true
  const [short,long]=a.length<=b.length?[a,b]:[b,a]
  return !short.includes(' ') && long.split(' ').includes(short)
}

export function lensProposals(_app, rows, found) {
  const current = rows.map(row => describe(row.label))
  return found.map(({ label, count, uncertain }) => {
    const row = { label, count, uncertain, selected: false }
    const next = describe(label)
    let index = -1
    for (const [i, item] of current.entries()) {
      if (!next.name || next.name !== item.name || !compatible(next.color, item.color) ||
          !sameDetail(next.detail, item.detail)) continue
      if (index >= 0) return { row, index: -1, reason: 'Подходят несколько строк. Сверь список.' }
      index = i
    }
    if (index < 0) return { row, index, reason: '' }
    const reason = Number(rows[index].count) !== Number(count)
      ? 'Количество отличается. Проверь по снимку.'
      : 'В списке есть похожая вещь.'
    return { row, index, reason }
  })
}
