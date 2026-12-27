# Acceptance cases for the next local build

Read [baseline evidence](BASELINE.md) first. These are proposed checks. No user study or implementation approval is implied. Run the old and candidate builds from isolated, identical synthetic states. Never exercise clean or restore against personal storage. Stop on unintended data loss, cross-inventory images, invented sightings, unverified completion, browser calls outside loopback or mismatched state after replay. Prioritize the same correct decision over fewer clicks.

| Journey | Compare | Deciding failure | Evidence |
|---|---|---|---|
| Pack, then fail to find the head | obs4 or obs6 → absent at front, bag, unrelated cabinet → recheck → undo → JSON reload. Repeat attached with host missing. | Head counted despite relevant doubt, or a search elsewhere triggers a false alarm. | [1.2](1.2.md), [cases A–C](BASELINE.md), doubt.log, attachment.log |
| Leave gear on loan | obs5 → lent, left, lost, gave, used, unaccounted, separately packed. | All-present text when only the stand travels. No exception may imply a sighting. | [1.3](1.3.md), settled.log |
| Move from demo to own inventory | Add synthetic image, reset, reload, export, reuse ID, deliberately recover old log. Test empty photo store, delayed initialization and older backups. | A previous image appears in the clean state, or deliberate recovery becomes impossible. | [B](BASELINE.md), clean.log and clean-*.png |
| Restore a known cabinet | Save shelf, update cabinet, deny one replacement write, reload, successful next edit. Repeat with denied recovery-copy write. | View and durable history diverge without warning. Reject a rollback that destroys the original. | [C](BASELINE.md), replacement.log |
| Pack a delicate pouch | Compare identical dimensions and mass for soft, rigid, catalogue stand and camera. Toggle only fragile, compare warm and fresh, add unknown size. | Dropped protection, stale ranking, omitted unknowns or packing writes. | [1.6](1.6.md), fragility.log |
| Rebuild a camera setup | Same connector, altered carried signal, wrong port, unknown length, short spare, alternate data link and power-only alternative. | A different capability is credited as a verified signal path. | [1.8](1.8.md), gear.log |
| Charge before leaving | No reading at 119 and 120 minutes for a nominal 2 h fixture. Compare explicit reading and incompatible charger. | Timer becomes a measurement, unknown fit becomes a positive recommendation, or scheduling marks an item packed. | [1.8](1.8.md), gear.log |
| Recover one zone | Earlier check, later coarse report, six-day gap. Then reverse order and cross day 14. | Prior check hides new evidence, later check invents a shelf or the user must recount everything. | [1.4](1.4.md), recovery.log |
| Correct a model identifier | A with a tagged manual → B without manual, B with an explicit replacement, undo and replay. | Old instructions remain active for B, or the previous source disappears from history. | [1.7](1.7.md), manual.log |

## Trial discipline

Use the existing functional interface in its original locale and the same viewport. Compare keyboard access and flat fallback before visual preference. Run UI tests serially in disposable contexts. A screenshot establishes displayed state only. Check projected state, event count, downloaded contents and reload independently. Track task completion, false positives, missed exceptions and actions per case. Do not infer frequency from synthetic faults. Future authorized user trials should counterbalance order, report all failures and retain the original if the comparison is inconclusive. QA owns retests. Independent judges assess product candidates. HQ controls integration.
