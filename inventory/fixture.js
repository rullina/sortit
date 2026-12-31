// Reads the shared v1 example (contracts/v1/room-trip.json) as log events.
// There "at" names a place and file order is the time order.
export function fromFixture(d) {
  return [
    ...d.places.map(p => ({ id: 'p-' + p.id, kind: 'place.add', place: p.id, parent: p.parent, label: p.label })),
    ...d.items.map(({ id, ...i }) => ({ id: 'i-' + id, kind: 'item.add', item: id, ...i })),
    ...d.events.map(({ at, ...e }) => ({ ...e, place: at }))
  ]
}
