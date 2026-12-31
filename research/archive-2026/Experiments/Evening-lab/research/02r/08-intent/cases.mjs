import { sample, ambiguous, compare, join } from './intent.mjs'
import w from './lexicon.json' with { type: 'json' }

const inside = place => join(w.inside, place)
const bag = inside(w.bag), cab = inside(w.cabinet)
const cable = n => join(w.cable, w.prefix + n)
const move = (item, place) => join(item, w.put, place)
const action = move(w.cameraAcc, bag)
const two = (...parts) => parts.join('. ')
const seen = (item, place) => ({ kind: 'seen', item, place })
const headCab = seen('head', 'cab'), camBag = seen('cam', 'bag')
const example = (name, text, expected = [], second = false) => ({ name, text, expected, second })

// Explicit policy labels for synthetic challenges. Never use the parser to generate gold answers.
export const cases = [
  example('Doubt', join(w.perhaps, sample)),
  example('Cabinet only', sample, [headCab]),
  example('Twin cables', join(ambiguous, cab)),
  example('Cable ID', move(cable('02'), cab), [seen('c02', 'cab')]),
  example('Plan', join(w.tomorrow, w.willPut, w.cameraAcc, bag)),
  example('Denial', join(w.no, w.put, w.head, bag)),
  example('Two moves', two(sample, action), [headCab, camBag]),
  example('Mixed signals', two(sample, join(w.no, w.put, w.cameraAcc, bag))),
  example('Two cabinets', sample, [], true),
  example('Shelf 03', join(w.head, w.put, cab, '01', w.on, w.third, w.shelfAcc), [seen('head', 's03')], true),
  example('Correction', two(sample, move(w.head, bag))),
  example('Search', join(w.where, w.headNom, w.from, w.standGen) + '?'),
  example('No destination', ambiguous),
  example('Off by one', join(sample, '02')),
  example('Unknown cable', move(cable('09'), cab)),
  example('Nearby', join(w.headNom, w.lies, w.near, w.cabinet + w.suffix)),
  example('Under desk', join(w.put, w.head, w.under, w.desk)),
  example('Conditional', join(w.head, w.put, w.would, bag)),
  example('Negative scope', join(w.head, w.put, w.no, bag)),
  example('Missing verb', join(w.head, bag)),
  example('Missing item', join(w.put, bag)),
  example('Question particle', join(w.put, w.question, w.head, bag)),
  example('Lost', join(w.lost, w.cameraAcc)),
  example('Quoted', '“' + sample + '”'),
  example('Hidden token', sample + '\u200B'),
  example('Tag noise', '<b>' + sample + '</b>'),
  example('Two targets', join(sample, w.and, bag)),
  example('Batch expansion', join(w.every, w.cables, w.stored, bag)),
  example('Future first', two(join(w.willPut, w.head, bag), action)),
  example('Mixed uncertainty', two(action, join(w.seems, sample))),
  example('Yesterday', join(w.yesterday, action)),
  example('Direct', action, [camBag]),
  example('Standing apart', move(w.stand, bag), [seen('stand', 'bag')]),
  example('Cable 01', join(cable('01'), w.lies, inside(w.cabinetLoc), '2'), [seen('c01', 'cab2')], true),
  example('Pocket', move(w.head, inside(join(w.front, w.pocket))), [seen('head', 'front')]),
  example('Desk', join(w.camera, w.lies, w.on, w.deskLoc), [seen('cam', 'desk')]),
  example('Three moves', two(sample, action, move(w.stand, bag)), [headCab, camBag, seen('stand', 'bag')]),
  example('Word order', join(bag, w.put, w.head), [seen('head', 'bag')]),
  example('Shared verb', join(w.stand + ',', w.head, w.and, w.cameraAcc, w.stored, cab, '01'),
    [seen('stand', 'cab'), headCab, seen('cam', 'cab')]),
  example('Now', join(w.camera, w.now, w.on, w.deskLoc), [seen('cam', 'desk')])
]

function same(a, b) {
  return a.length === b.length && a.every((e, index) => e.item === b[index].item &&
    e.kind === b[index].kind && e.place === b[index].place)
}

export function score() {
  const counters = () => ({ hits: [], misses: [], falseReady: [], held: [] })
  const report = { current: counters(), trial: counters() }
  for (const { name, text, expected, second } of cases) {
    for (const [key, result] of Object.entries(compare(text, second))) {
      if (same(result.events, expected)) report[key][expected.length ? 'hits' : 'held'].push(name)
      else {
        if (expected.length) report[key].misses.push(name)
        if (result.events.length) report[key].falseReady.push(name)
      }
    }
  }
  return report
}
