# Independent votes

Three reviewers independently checked the nine methods, the original and follow-up evidence and matched viewer screenshots. They had no solver authorship. These judgments were recorded without holdout results. The completed independent holdout is reported separately. Each table preserves the reviewer’s individual interpretation. No score total or product approval follows.

## Independent assessment of nine packing methods

**Trial Corner first. Keep Tile as the challenger for a fresh blind test.** Corner finished both target loads in every 50 ms pass, put every exterior photo item on the floor and tied Cut on complete loads. I changed my initial preference for Cut because its protected head rests on soft cables. The replay makes that uncertainty clear. Corner sacrifices first-use coverage when loads are incomplete. If preserving that priority is essential, retest Minimal alongside it.

The frozen study has 4,200 calls for seven methods. The separate follow-up has 2,400 calls for Tile, Minimal and repeat controls Corner and Cut. Both used 40 synthetic inputs, seed 7 and five passes at each of 50, 1 and 0 ms. Full counts legal proposals under 50 ms for 21 known feasible loads × five passes. First counts assigned first-use items out of 95 across all 50 ms plans, including nested items, partial plans and timeout prefixes. A first-use item inside a host counts when the host is accessible from above. Internal retrieval is untested.

|Method|Full /105|First /95|U|S|B|R|Speed|I|Failure and reversal test|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
|Production|37|22|0|2|2|0|?|?|Raw single-item crash. Require clean repeated fixed-item runs.|
|Repair|33|35|0|2|2|?|?|?|Raw solver turned a fixed head. Require five unturned completions.|
|Shelf|45|60|1|2|2|?|?|?|Leaves cables and rain shell out of their loads. Try one supported layer.|
|Cut|85|75|2|2|2|?|?|?|Head rests on cables. Repeat without soft support for fragile gear.|
|Corner|85|60|2|2|2|?|?|?|At 999 g it keeps only the stand. Retry with the 275 g first-use group first.|
|Beam|100|70|2|2|2|?|?|?|Misses two pieces of a feasible 12-piece layout. Try another order within budget.|
|Backtrack|90|61|2|2|2|?|?|?|Leaves only the first-use tile out on one feasible load. Branch on it first.|
|Tile, follow-up|105|80|2|2|2|?|?|?|Also omits the first-use glass group at 999 g. Test new tilings, near misses and first-use ties blind.|
|Minimal, follow-up|80|75|2|2|2|?|?|?|Lid blocks a feasible rotated column. Retest pad first, lid last.|

U measures utility for the photographer and clothing loads. S and B measure simplicity and visual clarity of the shared 1366×768 offline replay. R measures reliability, Speed compares matched action counts and waits, and I measures integration. Scores use 0 for blocked, 1 for workaround, 2 for meeting the criterion, 3 for demonstrated improvement over a passing baseline and ? for missing evidence. No totals.

- All six methods scoring U2 finished the 2,780 g photo load and 2,205 g clothing load five times each. The camera stayed nested. The case, wallet and rain shell remained clear from above. The wrapped production and repair modules finished neither. The production module crashed 21 times in 200 raw 50 ms calls. Filtered plans retained the identities.
- In the shared replay the current number, highlighted manifest row and label agree. The empty production view clearly shows timeout and nine remaining items. The other eight photo views support the same eight playback actions. Production used a different fixture for playback. No matched speed verdict. Long manifests can scroll an earlier first-use row out of view. Viewer controls and warnings belong to the shared viewer.
- Tile's follow-up used familiar cases. Its exact-fill search supplements the corner strategy. The two gave identical photo placements. Tile completed 100/105 at 1 ms and 105/105 at 50 ms on this set. Fresh blind evidence remains pending. No inference about arbitrary bags, physical safety, compression, shaking or trip readiness.
- No product approval. Recovery after a failed write, event history, migration, fallback equivalence and the real departure workflow remain unverified. Stop on any lost identity, hidden timeout, unsafe access, unsupported fit or implied readiness.


## Packing trials · independent assessment B

**Try Minimal first under lab conditions. Keep Tile as the challenger for tightly tiled floors.** Minimal completed the photographer and clothing loads in all five 50 ms passes. It put the protected camera accessory on the floor. Cut placed it on soft cables in all five passes, with no evidence of support strength. The viewer warned about this. That finding changed my earlier preference for Cut.

Strict counts below use 21 known feasible synthetic loads × five passes at each budget. Each counted proposal passed replay and finished strictly inside the caller's budget. The first seven rows cover the original experiment. The last two come from a separate follow-up on the same inputs, where Cut and Corner each repeated 85/105 at both budgets. Tile's 105/105 is in-sample. Independent holdout evidence is pending.

| Method | 50 ms | 1 ms | U | S | B | R | Speed | I | Failure and cheapest response |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Production | 37 | 0 | 0 | 2 | 2 | ? | ? | ? | Raw solver crashed five times on the clear one-item case. Retest it before any comparison for adoption. |
| Repair | 33 | 0 | 0 | 2 | 2 | ? | ? | ? | Wrapper rejected a forbidden turn five times on that case. Retest orientation at the boundary. |
| Shelf | 45 | 45 | 1 | 2 | 2 | ? | ? | ? | Six garments left, including the rain shell. Retry with Minimal. |
| Cut | 85 | 85 | 2 | 2 | 2 | ? | ? | ? | Fragile gear on cables. Use Minimal for that load. |
| Corner | 85 | 85 | 2 | 2 | 2 | ? | ? | ? | Left the first-use tile in all 20 tiled loads. Test Tile separately. |
| Beam | 100 | 69 | 2 | 2 | 2 | ? | ? | ? | No complete clothing proposal at 1 ms. Compare Minimal under that limit. |
| Backtrack | 90 | 87 | 2 | 2 | 2 | ? | ? | ? | Missed the first-use tile on two of four tiled loads every pass. Test Tile at 50 ms. |
| Tile | 105 | 100 | 2 | 2 | 2 | ? | ? | ? | Placed 9/12 on the hardest tiled load at 1 ms, omitting the first-use item. Retain partial status or retry at 50 ms. |
| Minimal | 80 | 80 | 2 | 2 | 2 | ? | ? | ? | Missed every tiled load. Kept a rotated fragile lid off its only available soft support. Keep that case partial until support is verified. |

U measures usable geometric suggestions for the two assigned loads. Zero means the pair was blocked, one means manual completion, two means both complete. S and B assess the shared viewer only. Clear controls, explicit empty states, numbered highlights and matching manifest labels met the simplicity and beauty anchors at 1366 × 768. The viewer gives these benefits to all methods. Corner and Tile highlighted the rain shell last. Minimal placed it sixth and kept it uncovered. The twelve-item list scrolled, partly hiding an earlier line while keeping the current target visible.

Reliability, Speed and Integration remain unknown. The offline viewer replayed one recorded pass. Production's photo result had no steps, so its eight control actions used a different fixture. No valid matched speed baseline, interrupted write recovery, migration, shared trip history or application fallback test. No approval or product change. Neither geometric completion nor a warning establishes strength, physical fit, transport safety or readiness. Stop on identity loss, invalid placement, unreported overrun or implied readiness.


## Independent judgment C

**Trial Minimal for the two requested loads. Test Tile separately on exact floor tilings. No product approval.** Minimal completed the photographer’s bag and clothing load in all five 50 ms passes each. Its explicit rule against putting fragile gear over soft material avoids the head-on-cables placement seen in every Cut photo pass. That changes my earlier preference for Cut. The rule costs a completion on the rotated column. Keep that case partial unless support strength is established.

The table scores the recorded synthetic task. U means utility, S simplicity, B beauty, R reliability and I integration. Speed grades playback actions only. 0 means blocked, 1 requires a workaround, 2 meets the anchor, 3 improves on an anchor-passing comparator and ? lacks evidence. No totals. Strict counts show complete, verified suggestions below each time limit across 21 witnessed cases × five runs. The first seven rows use the frozen 4,200-run comparison. The last two use a separate 2,400-run follow-up with Cut and Corner controls. No pooling.

| Method | U | S | B | R | Speed | I | Strict 50 ms / 1 ms |
|---|---|---|---|---|---|---|---|
| Production via adapter | 0 | 2 | 2 | ? | ? | ? | 37 / 0 |
| Repair via adapter | 1 | 2 | 2 | ? | 2 | ? | 33 / 0 |
| Shelf | 1 | 2 | 2 | ? | 2 | ? | 45 / 45 |
| Cut | 2 | 2 | 2 | ? | 2 | ? | 85 / 85 |
| Corner | 2 | 2 | 2 | ? | 2 | ? | 85 / 85 |
| Beam | 2 | 2 | 2 | ? | 2 | ? | 100 / 69 |
| Backtrack | 2 | 2 | 2 | ? | 2 | ? | 90 / 87 |
| Tile | 3 | 2 | 2 | ? | 2 | ? | 105 / 100 |
| Minimal | 2 | 2 | 2 | ? | 2 | ? | 80 / 80 |

Tile added 20 strict completions to Corner’s 85 in the same follow-up, across four known tilings at 50 ms. Its **105/105 is in-sample**. Independent holdout results are separate and excluded from this judgment. Tile missed the 12-piece tiling in all five 1 ms runs. It also places a fragile lid on a soft pad in the rotated column. Keep its advantage limited to geometry. Revert to a visible partial plan if a time limit, identity, support, access or load check fails.

At 1366 × 768 the shared offline SVG viewer showed clear status, step number and corresponding highlighted row where a step existed. Production showed a clear empty state with disabled controls after the photo timeout. The raw solver crashed on all five clear single-item trials. On the overload trial the adapter supplied no load limit to raw search, then rejected the second 500 g box against 999 g on replay. The production smoke failure blocks selection. Repair kept a five-step photo prefix and Shelf left cables out. Both need manual completion. All six richer methods completed both requested loads five times each at 50 ms.

The shared viewer accounts for the matching visual and interaction scores. Eight navigation actions per playable photo trace matched the one-item control sequence. Production had no playable photo trace. One playback per method cannot establish faster interaction. Solver timing and process memory are noisy. No verified interruption recovery, failed writes, migration, event history, trip workflow, hardware performance, physical safety or user preference.

