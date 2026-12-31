# Find · 01–05

Five local, synthetic decisions. PR7 comparisons use source at `b02ad84`. The examples share no state with the product. Sources below motivate the methods. The proposed household benefits remain unmeasured.

| Trial and precedent | PR7 comparator and proposed benefit | Strongest miss and reversal test |
| --- | --- | --- |
| 01 · Last seen. [Event replay](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing) reconstructs a selected point. | [Journal](../../../web/journal.js#L64) already includes later corrections. Compare this one-item view against the journal on [v1](../../../contracts/v1/room-trip.json). Test whether users spot lost shelf precision sooner. | A six-report prefix cannot handle later corrections. Keep the journal if a correction disappears, obs3 suggests the shelf, or no one spots the change sooner. |
| 02 · Cable twins. [Binary split scoring](https://developers.google.com/machine-learning/decision-forests/binary-classification) motivates balancing yes and no counts under equal candidate weights. | [Capture](../../../capture/index.js#L144) leaves ambiguous matches pending. Compare label inspection alone with the most even clue first, then break ties by field order. | One mistaken answer can hide the target. Revert if ID checks take longer, any skip eliminates a candidate or identical C05 and C06 get separated. |
| 03 · Tray runs. [Batch picking](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/shipping_receiving/picking_methods/batch.html) groups work by location. | [Trip route and unpacking](../../../trips/index.js#L102) group missing items by room and show return homes. Count contiguous tray runs inside one room, separately for pick and return. | Sorting can cost more than reopening. Compare the full task including sorting. Drop grouping if time or missed items increase, or if it breaks a required order. |
| 04 · Search sweep. [Location counts](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/warehouses_storage/inventory_management/cycle_counts.html) motivate tracking coverage. | [Shelf walk](../../../web/views/round.js#L11) uses recent zone checks in traversal order. Try the most unchecked drawers first after an interruption. Compare duplicate checks and gaps. | A large zone can be slow and a checked drawer can hide the target. Keep the old order if gaps or repeats do not improve. Reject any claim of presence or absence. |
| 05 · Split sightings. [CouchDB conflicts](https://docs.couchdb.org/en/stable/replication/conflicts.html) illustrate retaining independent versions. | [Event order](../../../inventory/index.js#L13) breaks equal times by input order. [Location](../../../inventory/index.js#L148) uses the latest sighting. Show competing paths together before a choice. | Clock ties can mask real moves. This example explicitly assumes simultaneity or known order and a bag separate from the desk. Reject the rule if ordered moves or nested places trigger conflicts, or if either report vanishes. |

## Reproduce

From this folder run `node --test --test-concurrency=1 find.test.mjs`. The tests traverse 106 reachable states, check deterministic visual and text changes and cover these decisions. Use [gallery instructions](README.md) for the full suite. Reset before each sequence.

1. **#01** Next report twice. Expect cabinet only at obs2 and obs3. Earlier from the start of the sequence shows no sighting.
2. **#02** No twice leaves C05 and C06. Reset and skip three clues to retain six candidates.
3. **#03** Group pick, then group return. Expect 12 → 9 → 6 openings for the same six items per phase.
4. **#04** Check Closet once to tie with Desk. Desk wins the tie. Finish all drawers and verify the location stays unknown.
5. **#05** Change B twice. Expect conflict → agreement → compatible ancestor. Make B later and verify desk only.
