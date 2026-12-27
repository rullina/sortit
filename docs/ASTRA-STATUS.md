# Astra integration status

**Hold for regression fixes and independent review.** Integration tracker for [PR 7](https://github.com/rullina/sortit/pull/7) at `b02ad84e156ed08c2378ecfe03654754c925d2fa`. Synthetic examples only. Evidence and topic coverage as of the second checkpoint.

## Second hourly checkpoint · 27 Dec 2026

HQ confirmed the docs-only [draft PR 8](https://github.com/rullina/sortit/pull/8) checkpoint `5aa4769` against PR 7. HQ verified 19 Astra High desktop worker chats across four sections. From 190 confirmed native starts at 14:52 UTC, the minimum reached 230 at 15:03 UTC, with 152 observed nested completion events. Thirteen chats reached at least ten launches. Restarts are excluded. Recovered workers resumed from saved evidence. No product change has entered integration. The following evidence supersedes earlier results only for the listed revisions.

| Area | Observed result | Remaining gate |
| --- | --- | --- |
| Browser QA | At 14:57 UTC the latest stock run completed all 22 scenarios on a busy machine. Nine passed, including the round trip and final flat plan. Ten selector timeouts, one navigation timeout and two scenarios with resource errors accounted for 13 failures. | Retest under controlled load and capture failing requests. Resource pressure alone cannot establish the cause. The separate fefeb7f runner preserves all 22 scenario bodies and 184 assertion sites. Confirm the renderer and require a full serial pass. |
| Recovery | `6395500` with `f0278e3` passed 25/25 synthetic cases but only 6/12 extended cases. Provider `c621bb0` with the same store improved to 11/12. With store `0775dd1` it passed 25/25 original, 12/12 extended and 23/23 peer cases. The extended harness needed the error-message constant it had omitted when extracting the app code. Desk 08 independently verified the three result sets. | Suites overlap. Under interrupted migration, the pair passed 3/6 cases. Startup follow-up 166e248 passed 6/6 with the same store, pending independent verification. Verify real UI feedback, photos and old backups. No live service was involved. |
| Concurrent tabs | On `b6c150a`, two acknowledged writes left one after immediate closure before notification. Both survived when notifications were delivered. Factory rehearsal `4a06be6` passed six Node lock controls, refusing a second write while the first writer held the lock. | Keep the failed trace. Retest in real tabs with explicit guarded startup, immediate closure and unavailable locks. The old tabs patch conflicts with `0775dd1`. |
| Trip evidence | `753ce1e` failed 5/79 checks against 42/79 on base. All 78 replay comparisons agreed, including some wrong outcomes. Two failures concern missing warnings about a container and two concern legacy direct sightings after loss or loan. The 06 and 05 pairing with inventory 1aaf600 passed 76/79 in a separate replay. The early-close expectation omits an unchecked stand. A later ordinary move also reopened confirmed obligations in a separate replay. | 06 confirmed the additive departure contract with pendingVersion 1, a stable origin per skipped item and no implied loss. Reconcile the different evidence formats in `358385e` and `753ce1e`. Test explicit findings, multiple active trips, later moves, undo and the actual Leave button. Preserve unresolved items and genuine losses. |
| Offline | `81240e8` opened as a single offline file in Chrome 160 with both fonts and no additional requests. The exact synthetic log survived reload and browser restart in the same temporary profile at the same path. The stand left the head outstanding. An explicit head check survived reload in flat mode. | Two disabled-WebGL bag mounts logged 14 renderer errors. The strict test failed. File storage may vary by path, profile and browser. The HTML is not a backup. |
| Packing rehearsal | In a separate lab, `c34e3a3` pairs the offline generator with bag revision `4414b29`. All 23 targeted Node tests and the v1 fixture passed. The static directory linked 73 modules vs 70 on base, with both fonts and three packing scripts. | Require a real worker, 3D bag, zero disabled-WebGL errors and restart persistence on the same build. Rebuild both distributions after any dependency change. |
| Engines and 3D | 11E completed 64 matched runs and eight separate fault cases without timing. 11R joined the research effort. | Review the fault evidence and practical trial separately. Keep the current viewer. |
| Visual review | Scene revisions 2155444 and a8bdf0a corrected the stale marker in the 1440 × 900 replay. Hush rendered but timed out on a later sample. Folio and Loom have separate pins. The portable review packet covers four earlier pins, three non-author judgments each and seven baseline captures. | Missing paired evidence stays unscored. All three judges preferred Lantern for another test only. 10D prepares illustrated choices separately. No visual selection or owner acceptance. |

The generator and the served directory are separate trials. Use a clean synthetic export, a new empty destination outside the checkout and no optional home input. Inventory copied files and preserve notices. The packer can copy unrelated files present under source directories. Verify dynamic resources separately, including the solver worker and the viewer. Fallback can hide a missing file.

## First hourly checkpoint · historical snapshot at 14:13 UTC

**Keep the release on hold.** Integration remains documentation only. The first four candidate revisions each received three independent reviews. All four remain on hold. A successful isolated test does not clear inherited failures.

| Area | Evidence | Remaining check |
| --- | --- | --- |
| Matched engine trial | 64 valid runs from two balanced blocks of 32. Each block included eight runs per engine. For Three.js 0.160.1, Babylon.js 7.54.3, PlayCanvas 2.8.0 and OGL 1.0.11, the median across runs was 13.3 ms for frame p50 and 13.5 ms for frame p95 in both blocks. All 192 captures matched within each pose. | Pre-lit rendering on a shared RTX 3060 desktop, with 90–100% CPU samples around the blocks. Startup varied. No product speed winner. Keep the current viewer. |
| Practical engine trial | 11G prepared an independent studio and four isolated adapters. | Pending. Measure live materials, camera interruption, picking through transparent surfaces, resize, context recovery and disabled WebGL independently. No practical ranking yet. |
| Packing | 08 reproduced null gene in 2 of 3 baseline bag checks and found ten controlled crashes and six omissions. Candidate `8c1ba14` passed 11 tests, 19 conservation cases and cancellation. | Module gate only. Hold on cached timeout, unmeasured sizes and zero-step playback. |
| Data safety | Isolated `d93611d` passed 19 store and cloud tests plus five synthetic provider controls. It forwards the storage event value. Guarded foreign replacement requires `f0278e3` or a compatible store. | Browser checks pending. The two-tab candidate `b6c150a` passes 14 cases, including a case that demonstrates loss when both tabs close immediately. Retest quota, fresh reopen, generation changes and photo isolation. |
| Travel | The 12-item joint journey survived four reloads per mode. With WebGL truly disabled the bag emitted 28 renderer errors. The panel reproduced unchecked loss and credited a contradicted head on both legs. | Require an explicit finding, preserve pending obligations, retest final unpack and keep the console clean. |
| Input and equipment | The panel found a same-destination retraction that still produced a move proposal and a cable match based on unknown signals. | Test both consumers and reject ambiguous writes or unverified compatibility. Preserve unknown charge readings through preparation. |

03D has three native design authors covering ten topics through shared variants. 04 has two scene trials under review. Geometry counts alone cannot establish runtime speed. 04P adds three object authors. 08 retains broad browser retests and 08R covers extended QA. Integration launched eleven distinct native workers, including a separate server-free file launch experiment. File-origin persistence and fallback remain unverified. No change to production packaging.

## Blocking evidence

| Baseline finding | Required follow-up |
| --- | --- |
| HQ saw an intermittent null gene in [the bag test](../web/bags.test.js). The full suite also passed on repeat. A deterministic probe of [search and finish](../packing/solver.js) exposed two exceptions and an incomplete result. | 06 must cover elapsed budgets, yields, cancellation and no initial candidate. 08 must reproduce before and retest after the fix. Keep test budgets and assertions intact. |
| With storage full, 08 observed a successful backup-load message despite a failed write. The head was in the cabinet until reopen, then back on the old shelf. In a separate concurrent-tab test an acknowledged event was missing after reopen. Sequential writes survived. At quota, clean start could discard the previous log without a recovery copy. Desk 01 also found a prior synthetic photo in a clean backup with no items. | Coordinate [store](../web/store.js) and [UI](../web/app.js) changes through 10.2. Test failed replacement, malformed startup, old backups, clean start, photos, undo, concurrent writes and generation changes. Require recoverable state and accurate save feedback. |

Reproduce the solver cases in separate synthetic runs. Use the first three resolved catalogue items with the backpack, seed 1 and a 1,500 ms budget. Return 0 on the first clock read, then 180, 300 or 1,550 ms respectively. Baseline throws at lines 432 and 429 respectively. The last run leaves three main items with no placements or leftovers. [Compare](../web/bag.js) can treat empty leftovers as a fit. Require every copy accounted for exactly once or an explicit incomplete result. Keep the legitimate empty-bag case. These clock jumps isolate control flow. They provide no timing benchmark.

## Decisions and next steps

- Keep the [provisional Three.js viewer](../scene/DECISION.md) and offline desktop app. Engine comparisons remain research. A full port is deferred and any switch requires owner approval. The four packing comparison tips are ancestors of this base. The site loads the core solver, and standalone pile and transport experiments need separate evidence before reuse.
- Keep one event log per home, stable IDs and separate projections. A proposed layout, model or packing plan cannot confirm a move. Preserve the Russian UI, keyboard, reduced motion and flat fallback. Use evening light for work and distinguish selection from urgency. Baseline [home](../web/views/home.js) lights every room equally before selection.
- Replay the [joint case](../contracts/v1/room-trip.json) in 3D and flat mode. After obs2 retain only cabinet certainty. The stand leaves the head missing at obs3 and obs5. Require independent head checks at obs4 and obs6. Reload and recover both legs. Test narrow desktop, 1280×760, 1366×768 and 1440×900. Reject clipped controls and false precision.
- Follow [workstream boundaries](WORKSTREAMS.md). Compare runnable branches at fixed commits with paired captures, limitations and a reversal test. Require three independent non-author judgments on utility, simplicity, beauty, reliability, speed and integration. Keep the baseline when no gain is demonstrated.
- HQ selects. Only 10.2 integrates, one module at a time, after selection and the start of the integration phase. Repeat all checks after each change. Stop on failure or missing critical evidence, preserve failed work and return to the last verified state without rewriting history. Remote delivery stays with HQ.

## Baseline checks

Run from the repository root with Python 3.12.2 and Node 24.24.0 as tested. The browser runner requires Playwright and a compatible browser. Use an isolated profile and loopback.

```sh
python contracts/v1/check.py
node --test '{inventory,trips,capture,equipment,care,scene,web}/*.test.js'
node packing/verify.js
node web/check.cjs
git diff --check
```

The fixture, 118 module tests and three packing presets passed locally. These checks do not clear the blockers. On Windows the stock runner checks for a trailing slash after path normalization and can return 404 for the site directory. Browser evidence must disclose any runner adaptation. The stock flat test checks an initial lookup and tab switch only.

The isolated staging baseline passed 19 store and cloud tests. In a full desktop Chrome 160 run with software rendering, a Windows adapter resolved the directory to its index file and selected installed Chrome. Fourteen of 22 scenarios passed. Eight timed out under memory pressure, including return-trip reload and both bag calculations. Root causes remain open. Desk 08 independently passed the joint journey in 3D and forced flat mode. With WebGL disabled, the final return state was correct but the clean-console assertion failed on renderer errors. QA must rerun without contention.

### Recovery boundaries at the first checkpoint

05 owns the store, files, menus and photos. Its isolated candidate at `f0278e3` introduces synchronous `replaceSafely(events, aside, next)`. Require a positive receipt before claiming success. Existing `replace` returns no receipt. The 10 reliability candidate owns startup rescue, backup and foreign-generation wiring in the app and optional storage adapter. Preserve unreadable originals and recovery copies. Prevent failed replacement from advancing the generation. Verify photo isolation across resets and reused IDs. Keep 03 presentation changes separate.

## Department 11 · Engine research at the first checkpoint

This additional track shares 02's engine measurements without duplicating its topic IDs. Keep the production engine unchanged while evidence is incomplete.

| Group | Assignment | State at this checkpoint |
| --- | --- | --- |
| 11A | Source and release evidence | Desktop research active. A room-only port still leaves the bag dependent on Three.js. |
| 11B | Port map | 04 mapped dependencies and fallback boundaries. |
| 11C | Independent methodology | 09 challenged pre-lit scenes and host-side picking. |
| 11D | Visual and accessibility parity | Assigned to 03. |
| 11E | Matched measurements | 64 valid matched runs. No engine selection. |
| 11F | Primary-source challenge | 01 launched a separate picking and live-path review. |
| 11G | Supplemental lab | Isolated studio prepared. Practical evidence pending. |

Test opaque and transparent picking, live light and shadow costs, resize, camera interruption, context recovery and disabled WebGL. Record engine and host behavior separately. Require at least five matched trials and a gain of at least 20% clear of noise before claiming a speed win. Equal pictures alone leave the choice open.

## Release gates added after the initial checkpoint

**Unchecked departures.** On intermediate and return legs, [Leave](../web/views/trips.js) currently writes a loss settlement for each unchecked item. [Trip replay](../trips/index.js) can then report ready. In a three-leg replay, simply removing those settlements omitted the head at the next stop. An unrecognized settlement reason also let readiness pass. Neither change is sufficient.

06 owns a backward-compatible trip change. Keep the frozen outbound snapshot and distinguish an unchecked departure from an explicit loss. Preserve outstanding units through the next stop, home, reload and backup. Require an explicit resolution for each item. Cancel writes nothing. Undo restores the previous obligation. Keep prior records intact, including explicit losses, and avoid guessing historical intent. 05 checks journal wording and contradictory location evidence. 08 must test G01 separately from the stand, including a failed search in the last pocket or bag and an unrelated cabinet control.

**Solver and adapters.** A synthetic clock matrix covered 13 deadline points with 0, 3 and 31 items. The base failed 22 of 39 cases. Isolated candidate `8c1ba14` passed all 39, including item accounting, nested hosts and exhausted budgets. The independent panel reproduced a cached timeout in the web adapter. Require fresh attempts, cancellation and honest incomplete results before selection.

**Storage and photos.** Independent store probes on `f0278e3` confirmed rejection of failed recovery writes, failed replacement and stale generation or contents. A disappeared primary log and a synthetic future version still need review. Verify the storage event payload reaches the same-generation union repair. Reject stale actions after another tab replaces the active generation. Test simultaneous closure separately.

**Other consumers.** Check charge estimates across equipment, preparation and the UI. Elapsed time cannot establish measured full charge. Require one explicit choice among ambiguous purchases or spare cables. Candidate evidence and reviews remain separate from owner acceptance.

## Topic coverage · 27 Dec 2026 at 15:05 UTC

The ten original departments began with seven desktop chats and three native desk workers. The table tracks **topics**. 78 topics map to native workers, 1 to a desktop worker, 20 have a team assignment without an individually confirmed topic launch and the queue contains 1. A worker can cover several topics. An interrupted start still counts once. Dispatch does not imply a running process, a completed test or approval.

Supplemental teams share the original scope. 02R covers experiments, 03D design, 04P objects, 05U inventory interactions, 06E evidence, 06L packing trials, 08R extended QA and 09P independent review. 10G owns the final gallery and 10H the separate one-page report. Engine groups 11A–G remain separate. Desk 10 recorded 15 distinct native starts, including cross-cutting reliability, packaging, dispatch review, trip conflict and writer-lock work. Resuming a worker adds no new start.

### 01 · Research · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 01.1 | Household inventory apps | Native |  |
| 01.2 | Professional warehouse practices | Native |  |
| 01.3 | Travel and field checklists | Native |  |
| 01.4 | Abandonment | Native |  |
| 01.5 | Game and city-builder interfaces | Native |  |
| 01.6 | Packing and fragility | Native |  |
| 01.7 | Official care manuals | Native |  |
| 01.8 | Cables and charging | Native |  |
| 01.9 | User complaints | Native |  |
| 01.10 | Independent fact-checking | Native |  |

### 02 · Engines and experiments · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 02.1 | Three.js | Native |  |
| 02.2 | Babylon.js | Native |  |
| 02.3 | PlayCanvas | Native |  |
| 02.4 | Fourth engine | Native | OGL trial pinned |
| 02.5 | Fair measurements | Assigned | 64 matched runs and eight fault cases, review pending |
| 02.6 | Soft items | Native | 02R trial |
| 02.7 | Local photo recognition | Native | 02R trial |
| 02.8 | Offline phrase intent | Native | 02R trial |
| 02.9 | Rapid floorplan creation | Native | 02R trial |
| 02.10 | Twenty tiny prototypes | Native | 02R trial |

### 03 · Design studio · native worker

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 03.1 | Evening light | Assigned | Shared Hush, Folio and Loom trials |
| 03.2 | Finishes | Assigned | 03D shared design trials |
| 03.3 | Home | Assigned | 03D shared design trials |
| 03.4 | Navigation and search | Assigned | 03D shared design trials |
| 03.5 | Item card | Assigned | 03D shared design trials |
| 03.6 | Packing screens | Assigned | 03D shared design trials |
| 03.7 | Type, colors and icons | Assigned | 03D shared design trials |
| 03.8 | Motion | Assigned | 03D shared design trials |
| 03.9 | Empty and error states | Assigned | 03D shared design trials |
| 03.10 | Visual system | Assigned | 03D shared design trials |

### 04 · 3D studio · native worker

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 04.1 | Furniture | Assigned | Lantern and Atelier, browser review pending |
| 04.2 | Kitchen and bath | Assigned | Lantern and Atelier, browser review pending |
| 04.3 | Clothing | Native | Lantern and Atelier, browser review pending |
| 04.4 | Bags | Native | Lantern and Atelier, browser review pending |
| 04.5 | Photography gear | Native | Camera placement probe |
| 04.6 | Computers and cables | Native | Signal candidate |
| 04.7 | Small objects | Native | Daily props, geometry checks only |
| 04.8 | Camera controls | Assigned | Lantern and Atelier, browser review pending |
| 04.9 | Picking and moving | Assigned | Lantern and Atelier, browser review pending |
| 04.10 | Weak hardware | Assigned | Lantern and Atelier, browser review pending |

### 05 · Inventory and recovery · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 05.1 | Single phrase | Native | Phrase candidate for QA |
| 05.2 | Paste list | Native | 05U paste trials |
| 05.3 | Shelf walk | Native | 05U shelf pass |
| 05.4 | Local photos | Native |  |
| 05.5 | Search | Native | Explicit choice candidate held for QA |
| 05.6 | Corrections and undo | Native | Correction and undo review |
| 05.7 | Uncertain and stale locations | Native | Check host warnings with 06 |
| 05.8 | Loans | Native | Loan return must not invent a shelf |
| 05.9 | Journal and past state | Native | Journal review |
| 05.10 | Place labels | Queued | 05U assignment |

### 06 · Travel and packing · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 06.1 | Trip from a phrase | Native | Editable phrase proposal 06529b5 |
| 06.2 | Kits and lists | Native | Check proposed kits without automatic packing |
| 06.3 | Route by room | Assigned |  |
| 06.4 | Quick exit | Assigned |  |
| 06.5 | Departure gate | Native | Pending evidence contract confirmed, UI and conflict hold |
| 06.6 | Return and unpack | Native | Early return, legacy sighting and undo checks |
| 06.7 | Five solvers | Native | Five 06L trials, no production ranking |
| 06.8 | Folding and compression | Assigned |  |
| 06.9 | Mass, balance and protection | Native | 44cc663 needs independent load checks |
| 06.10 | Stepwise 3D | Native | 4414b29 retry and fallback under test |

### 07 · Home and equipment · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 07.1 | Cable diagram | Native | Diagram work resumed |
| 07.2 | Compatibility | Native | Cable candidate needs browser retest |
| 07.3 | Charge deadline | Native | Separate observed and predicted charge |
| 07.4 | After a break | Native |  |
| 07.5 | Cleaning | Native | Cleaning preview timed out |
| 07.6 | Laundry | Native | Laundry work launched |
| 07.7 | Outfits | Native | Outfit images retained, process result missing |
| 07.8 | Stock and purchases | Native |  |
| 07.9 | Furniture layouts | Native | Layout trial needs browser retest |
| 07.10 | Home shoot plan | Native | Shoot planning must preserve uncertainty |

### 08 · Independent QA · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 08.1 | Logic and data | Native | 118 module tests passed |
| 08.2 | Browser journeys | Native | Latest 9/22 under contention, rerun required |
| 08.3 | Loss and recovery | Native | Immediate tab closure lost one write |
| 08.4 | Old records and backups | Native |  |
| 08.5 | 600 items and one year | Native |  |
| 08.6 | Speed and memory | Native |  |
| 08.7 | Browsers and sizes | Native |  |
| 08.8 | Accessibility | Native | Keyboard and modal isolation runner prepared |
| 08.9 | Interrupted and malformed input | Native |  |
| 08.10 | Retest fixes | Native | Recheck provider and guarded store |

### 09 · Independent jury · native worker

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 09.1 | First use | Native | Panel role, vote requires evidence |
| 09.2 | Late for a flight | Native | Panel role, vote requires evidence |
| 09.3 | Low energy | Native | Panel role, vote requires evidence |
| 09.4 | Film day | Native | Panel role, vote requires evidence |
| 09.5 | Month away | Native | Panel role, vote requires evidence |
| 09.6 | Similar cables | Native | Panel role, vote requires evidence |
| 09.7 | Critical designer | Native | Panel role, vote requires evidence |
| 09.8 | Skeptical user | Native | Panel role, vote requires evidence |
| 09.9 | Alternative comparison | Native | Panel role, vote requires evidence |
| 09.10 | Independent panel | Assigned | Three judgments per initial pin, all held |

### 10 · Integration · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 10.1 | Contracts | Native | Interface map and failure probe |
| 10.2 | Sole integration | Desktop | Checkpoint, recovery and isolated packaging trials |
| 10.3 | Code review | Native | Solver consumer review |
| 10.4 | Simplification | Native | Minimal change review |
| 10.5 | Privacy | Native | Storage and photo risk audit |
| 10.6 | Visual consistency | Native | Visual hold and parity checks |
| 10.7 | Documentation | Native | Independent review of all 100 labels at 5aa4769 |
| 10.8 | Gallery | Native | Portable technical packet, separate final gallery |
| 10.9 | Status and decisions | Native | Refresh dispatch from dated reports |
| 10.10 | Final acceptance | Native | Independent hold on release evidence |
