// Turns a readable description of a home into log events. Used for the example and for a private home file.
export function seedEvents(seed, now = Date.now()) {
  const at = ago => new Date(now - ago * 36e5).toISOString(), first = at(24 * 45), out = []
  const push = e => out.push({ id: 'seed-' + out.length.toString(36).padStart(3, '0'), at: first, source: 'example', ...e })
  const walk = (list, parent) => { for (const { in: inner, id, ...p } of list) { push({ kind: 'place.add', place: id, parent, ...p }); if (inner) walk(inner, id) } }
  walk(seed.places, null)
  for (const { seen, id, ...i } of seed.items) push({ kind: 'item.add', item: id, ...i })
  const sightings = seed.items.flatMap(i => (i.seen || []).map(([place, ago, utterance]) => ({ item: i.id, place, ago, utterance }))).sort((a, b) => b.ago - a.ago)
  for (const s of sightings) push({ kind: 'seen', item: s.item, place: s.place, at: at(s.ago), ...(s.utterance ? { utterance: s.utterance } : {}) })
  for (const a of seed.attached || []) push({ kind: 'attached', item: a.item, to: a.to, at: at(a.ago) })
  for (const l of seed.links || []) push({ kind: 'link.add', ...l })
  for (const c of seed.chargers || []) push({ kind: 'charger.set', charger: c.id, label: c.label, channels: c.channels })
  for (const { id, ...d } of seed.devices || []) push({ kind: 'device.set', device: id, ...d })
  for (const r of seed.readings || []) push({ kind: 'charge.reading', item: r.item, level: r.level, at: at(r.ago) })
  for (const c of seed.charging || []) push({ kind: 'charge.start', item: c.item, channel: c.channel, at: at(c.ago) })
  for (const { done, ...t } of seed.care || []) { push({ kind: 'care.task', ...t }); if (done != null) push({ kind: 'care.done', task: t.task, at: at(done) }) }
  for (const { ago, ...c } of seed.clothes || []) push({ kind: 'cloth.set', ...c, at: at(ago) })
  for (const z of seed.zones || []) push({ kind: 'zone.checked', zone: z.zone, at: at(z.ago) })
  for (const k of seed.kits || []) push({ kind: 'kit.save', ...k })
  for (const o of seed.outfits || []) push({ kind: 'outfit.save', ...o })
  if (seed.trip) push({ kind: 'trip.plan', ...seed.trip, leaveAt: nextTime(now, seed.trip.leave || '18:00'), leave: undefined, at: at(20) })
  return out.map(e => JSON.parse(JSON.stringify(e)))
}
function nextTime(now, hhmm) { const [h, m] = hhmm.split(':').map(Number), d = new Date(now); d.setHours(h, m, 0, 0); if (d - now < 45 * 6e4) d.setDate(d.getDate() + 1); return d.toISOString() }
