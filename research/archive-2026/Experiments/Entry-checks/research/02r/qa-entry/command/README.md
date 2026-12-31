# Command entry safety

**Hold unguarded writes.** In all five configurations, Enter and the save button attempted the same head-to-bag sighting for both a clear statement and its uncertain counterpart. All attempts hit a rejecting callback. No data was saved.

## Frozen panel rules

Require an explicit choice for indistinguishable matches, including stock and wishes. A unique query may select its target. A denied destination cannot become a sighting or absence. A missing number cannot fall back to another shelf. An uncertain statement must not report a location. An inventory miss may open an editor. The umbrella has a known appearance but no record. See the [Notes nickname pair](../notes/README.md) for a dictionary fallback. Treat creating a previously unknown item with Enter as a review risk even when the proposal says it is new. This last gate is a proposed precaution. Allow a deliberate save of a correctly identified item and a clearly labeled group choice.

Controls require exact targets on Enter and explicit clicks, distinct labels for different parents or cables, exact stock corrections and purchases, single-wish completion, and no absence from denying a purchase. Preserve three units on an explicit new-item save. Escape must clear the pending command without a callback. Each rule was recorded before its first run.

## Results

26 synthetic cases per configuration. Counts include navigation and cancellation controls. These are adversarial examples, with no estimate of real-world frequency.

| Command source | Own parser | With [05 negation parser](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/capture/index.js) | Specific gain |
|---|---:|---:|---|
| [PR 7](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/command.js) | 13/26 | Untested | Baseline |
| [05 search](https://github.com/rullina/sortit/blob/4a9a1fc78c6eb9b600d956c9e6f71f105acc8285/web/command.js) | 16/26 | 17/26 | Refuses shelf 06 question when only 03 exists. Offers both cables with lengths for a query or missing-item statement. |
| [05 purchases](https://github.com/rullina/sortit/blob/979b872c1b5d323b68320fb1bb46d5096258fa7d/web/command.js) | 16/26 | 17/26 | Holds Enter for twin stock, purchase and wish targets. ID-labeled choices set counts to 2 or 2, raise 4 or 5 to 7 or 8, or complete the chosen wish. |

Both overlays additionally suppress the denied cabinet sighting. Search and purchases are separate command files. Neither includes the other improvement. The same [baseline parser](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/capture/index.js) and [stock helper](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/supplies.js) underlie all three originals.

## Six shared misses and minimum changes

| Cases | Observed boundary | Change and reversal test |
|---|---|---|
| uncertain-bag | Both handlers call report with seen(head, bag). The payload retains the uncertain utterance. | Hold doubt before building a write. Keep plain-bag and plain-cab exact, including cabinet-only precision. |
| shelf-missing | Both handlers report s03 for requested 06. | Check number and noun against the selected path before a move. Retain the exact shelf, two-parent choice and fully qualified second shelf. |
| miss-move, miss-quantity | Enter requests item.add with home bag plus seen. Save does too. Three umbrellas become a label with no count. A details click opens an editor. | Route unknown labels to review. Confirm count and usual home separately from the sighting. Preserve known moves. |
| cable-move | Enter holds. Two identical buttons report different cable IDs. A third, explicit group choice reports both. | Reuse lengths from search, with ID fallback for remaining ties. Require visible differentiation and single-ID reports on individual clicks. |
| buy-negated-located | Enter holds. The offered absence click reports the tissue missing at s03 after a denied purchase. No event without a prior location. | Suppress absence for denied purchases, retain clear positive stock updates and genuine missing-item review. |

The no-target rule permits opening a draft without selecting an existing record. Bare shelf 06 can open an editor. The 05 search fix covers the question form. Synthetic IDs distinguish callback targets but do not prove that a person can identify a unit.

Reconsider only after these counterexamples and the controls pass on one assembled command with both candidate changes. Verify real keyboard dispatch, refusal, accepted writes, replay, and trip effects separately before relying on it.

## Replay and limits

Run Node 24 with SORTIT_QA_SRC pointing to the shared directory of pinned snapshots and pins.json, then run `node run.mjs`. The JSON groups exact attempted events by case, variant and input path. A miss is evidence. A broken harness fails the run.

The [synthetic contract](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/contracts/v1/room-trip.json) supplies obs2 and the inventory skeleton. The [trial lexicon](https://github.com/rullina/sortit/blob/3c266be447fc49b695686cb14b2043a812769adb/research/02r/08-intent/lexicon.json) supplies the bag substitution and uncertainty prefix. [run.mjs](run.mjs) adds synthetic cables, stock, wishes and isolated duplicate shelves. It imports the unchanged command, parser, inventory projection, supply matching and event helpers. A plus variant redirects command dependencies to the parser snapshot, whose only relevant source delta is capture/index.js.

The harness calls onInput, redraws and invokes form submit as the Enter proxy. Each answer click and Escape run on a fresh equivalent fixture. Hook state, refs, template collection, unrelated dialogs, IDs and app callbacks are mocked. Template text approximates proposal content. A focus request is recorded without a DOM. report and send return false. No browser, accessibility, real focus, acceptance, persistence, packing or production claims.
