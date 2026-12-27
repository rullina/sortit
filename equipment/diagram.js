import { impact, trace } from './index.js'

const device = port => port.split('.')[0]

// Show the unambiguous stretch around the selected cable. Stop at forks and loops.
// A physical bypass is only a recorded route. It cannot establish signal continuity.
export function diagram(links, id) {
  const cut = links.find(l => l.id === id)
  if (!cut) return null
  const from = device(cut.from), to = device(cut.to)
  const seen = new Set([from, to])
  function extend(at, input, output) {
    const path = []
    while (true) {
      const next = links.filter(l => device(l[input]) === at)
      if (next.length !== 1) break
      at = device(next[0][output])
      if (seen.has(at)) break
      seen.add(at)
      path.push(next[0])
    }
    return path
  }
  const path = [...extend(from, 'to', 'from').reverse(), cut, ...extend(to, 'from', 'to')]
  const { lost } = impact(links, id)
  const alternate = from === to ? null : trace(links.filter(l => l.id !== id), from, to)
  return { path, lost, alternate }
}
