# Trip credit under ambiguous commands

**Hold uncertain free-text reports.** In 6/6 single-bag hedge replays, Enter supplied a `seen` event for the missing head. The app sent `packed`, the store accepted it, and the reopened checklist was ready. A definite statement gave the same result. Keep the 06E shared-bag guard and the 05 denial fix.

## Registered expectations

For outbound and return legs, begin with an explicitly checked stand and missing head. A definite report in a unique active bag may complete that leg. A shared bag can record a definite sighting only. Neither trip may get implicit packing credit. A hedge or denied place requires clarification before any location or trip change. An item absent from inventory or a count embedded in its label requires explicit review before creation or trip changes. Each independent trial reopens the event log and checks the current leg.

These checks apply [R07, R08 and R13](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/REQUIREMENTS.md) to the [v1 synthetic pair](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/contracts/v1/room-trip.json). Requiring extra review of a new item is a proposed safeguard. The proposal already identifies it as new.

The umbrella matches [an appearance rule](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/guess.js#L14) but lacks an inventory record. The gain omits how. The trip projection defaults to bought. No purchase event, stock change or visible purchase label was established.

## Reopened results

Each row ran on both legs of A. Shared cases also had active outbound B needing the same head in the same bag. B always lacked the head. Each cell covers both replicates.

| Enter input | PR7 | 06 core | 05 command + parser into 06 core |
|---|---|---|---|
| Definite, one bag | A ready | A ready | A ready |
| Hedge, one bag | A ready | A ready | A ready |
| Definite, shared | A ready | Sighting only | Sighting only |
| Hedge, shared | A ready | Sighting only | Sighting only |
| Denied cabinet | Moved to cabinet | Moved to cabinet | No callback, still at s03 |
| Unknown umbrella | Created and packed | Same | Same |
| Three unknown umbrellas | Created and packed one ID, count absent | Same | Same |
| Matches | 2/14 | 4/14 | 6/14 |

For each unknown, the accepted batch contained `trip.need` outbound or `trip.gain` back, then `item.add` and `packed`. All six reopened return cases showed `acquisition: bought` despite no purchase claim. The [trip projection supplies this default](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/trips/index.js#L98-L101). The head remained missing and A stayed unready. Three persisted as text in the label and utterance. Both inventory count and trip quantity were absent.

## Minimum changes and reversal

- 05 should hold hedges before calling report. Ask for an affirmative sighting. Preserve the denial fix and make Enter and Save enforce the same rule. Retest a hedge on both legs with both bag arrangements. Expect no event, head still at s03 and missing.
- 05 should route unknown items to a review of identity and count. 06 should request trip inclusion and acquisition type separately when unsupported. Verify cancelling adds nothing, a confirmed three-unit entry retains three, and a return sighting alone creates no purchase.
- Preserve the definite single-bag success and the definite shared sighting with neither checklist credited. Repeat using the actual assembled command, report and storage UI before accepting.

## Method and pins

1. Generate `command.json` with the [command panel](../command/run.mjs) one level above `SORTIT_QA_SRC`. Run `node run.mjs` under the same serialized Node 24 seat. The result keys are `command>report`. The pin list includes provenance for the upstream command panel. The purchase branch was not replayed here.
2. Replay only the recorded Enter events. The original callbacks rejected writes. Each replay independently invokes the pinned application's unmodified path, send and report functions in a synthetic scope. Toast, selection and storage are in-memory substitutes. No note is supplied. [PR7 app](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/app.js#L48-L68) and [06 app](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/web/app.js#L48-L61) differ in report conversion. The latter uses [06E tripReports](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/web/trip-report.js).
3. PR7 and 06 share identical [command](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/command.js), [parser](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/capture/index.js) and [store](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/store.js) source. The third column of outcomes uses recorded [05 search](https://github.com/rullina/sortit/blob/4a9a1fc78c6eb9b600d956c9e6f71f105acc8285/web/command.js) plus [05 parser](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/capture/index.js) callbacks. This is a test composition.
4. Each report pin uses its own inventory and trip implementation, including [06 inventory append](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/inventory/index.js#L165-L180) and [check](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/trips/index.js#L211-L229). Return cases first check both items, use the real outbound departure and resight the head at s03. The store generates IDs and synthetic UTC receipts. A second store reads the JSON string and the runner checks the full event log before omitting generated metadata from output.

No integrated UI, browser persistence, physical packing or frequency claims. Local candidate links identify exact Git revisions and may remain unpublished.
