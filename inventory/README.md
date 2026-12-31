# W02 · Inventory

Append-only event log. `append(events, event)` returns a receipt: `accepted`, `duplicate`, `conflict` or `rejected` with a reason. Only the first two mean the report is stored. `project(events)` rebuilds places, items, sightings and attachments. `locate(state, id)` gives the last known focus, whether it is exact, and the previous different place.

- `place` in an event names where. `at` is when it happened. Late reports are ordered by `at`, so an old message never overrides a newer one.
- A cabinet-only report never inherits the old shelf. `refines` narrows one named report.
- `absent` records a search that found nothing. The last place stays, marked with `doubt`.
- An attached part follows its host until it is seen on its own.
- Other streams keep events with a dotted kind (`trip.*`, `care.*`, `link.*`, `charge.*`) in the same log. This module stores them unread.

`fixture.js` adapts [room-trip.json](../contracts/v1/room-trip.json), where `at` names a place. Run `node --test 'inventory/*.test.js'` (Node 22).
