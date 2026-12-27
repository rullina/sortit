# Astra integration status

**Hold for regression fixes and independent review.** Integration tracker for [PR 7](https://github.com/rullina/sortit/pull/7) at `b02ad84e156ed08c2378ecfe03654754c925d2fa`. Synthetic examples only. No integration candidate selected, assembled or accepted at this checkpoint.

HQ reported [draft PR 8](https://github.com/rullina/sortit/pull/8) at checkpoint `2102ce0` against the PR 7 branch. Later local changes require a separate HQ delivery decision.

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

### Recovery boundaries

05 owns the store, files, menus and photos. Its isolated candidate at `f0278e3` introduces synchronous `replaceSafely(events, aside, next)`. Require a positive receipt before claiming success. Existing `replace` returns no receipt. The 10 reliability candidate owns startup rescue, backup and foreign-generation wiring in the app and optional storage adapter. Preserve unreadable originals and recovery copies. Prevent failed replacement from advancing the generation. Verify photo isolation across resets and reused IDs. Keep 03 presentation changes separate.

## Department 11 · Engine research

This additional track shares 02's engine measurements without duplicating its topic IDs. Keep the production engine unchanged while evidence is incomplete.

| Group | Assignment | State at this checkpoint |
| --- | --- | --- |
| 11A | Source and release evidence | Desktop research active. A room-only port still leaves the bag dependent on Three.js. |
| 11B | Port map | 04 mapped dependencies and fallback boundaries. |
| 11C | Independent methodology | 09 challenged pre-lit scenes and host-side picking. |
| 11D | Visual and accessibility parity | Assigned to 03. |
| 11E | Matched measurements | 02 launched four adapters. No validated ranking. |
| 11F | Primary-source challenge | Queued behind 01 household research. |
| 11G | Supplemental lab | Preparing a matched route with live materials and picking. |

Test opaque and transparent picking, live light and shadow costs, resize, camera interruption, context recovery and disabled WebGL. Record engine and host behavior separately. Require at least five matched trials and a gain of at least 20% clear of noise before claiming a speed win. Equal pictures alone leave the choice open.

## Release gates added after the initial checkpoint

**Unchecked departures.** On intermediate and return legs, [Leave](../web/views/trips.js) currently writes a loss settlement for each unchecked item. [Trip replay](../trips/index.js) can then report ready. In a three-leg replay, simply removing those settlements omitted the head at the next stop. An unrecognized settlement reason also let readiness pass. Neither change is sufficient.

06 owns a backward-compatible trip change. Keep the frozen outbound snapshot and distinguish an unchecked departure from an explicit loss. Preserve outstanding units through the next stop, home, reload and backup. Require an explicit resolution for each item. Cancel writes nothing. Undo restores the previous obligation. Keep prior records intact, including explicit losses, and avoid guessing historical intent. 05 checks journal wording and contradictory location evidence. 08 must test G01 separately from the stand, including a failed search in the last pocket or bag and an unrelated cabinet control.

**Solver and adapters.** A synthetic clock matrix covered 13 deadline points with 0, 3 and 31 items. The base failed 22 of 39 cases. Isolated candidate `8c1ba14` passed all 39, including item accounting, nested hosts and exhausted budgets. The independent panel reproduced a cached timeout in the web adapter. Require fresh attempts, cancellation and honest incomplete results before selection.

**Storage and photos.** Independent store probes on `f0278e3` confirmed rejection of failed recovery writes, failed replacement and stale generation or contents. A disappeared primary log and a synthetic future version still need review. Verify the storage event payload reaches the same-generation union repair. Reject stale actions after another tab replaces the active generation. Test simultaneous closure separately.

**Other consumers.** Check charge estimates across equipment, preparation and the UI. Elapsed time cannot establish measured full charge. Require one explicit choice among ambiguous purchases or spare cables. Candidate evidence and reviews remain separate from owner acceptance.

## Dispatch snapshot · 27 Dec 2026 at 14:03 UTC

The ten original departments launched seven desktop chats and three native desk workers. Supplemental teams share existing topics. 02R owns the experiment backlog. 03D covers design alternatives. 08R covers extended QA. 09P recorded six launches across five reviewer topics, including one replacement. 11A and 11G cover engine sources and the supplemental lab. Cross-cutting reliability and review assignments do not add topic IDs.

Launch records and department reports confirm 1 desktop and 45 native topic launches, 23 queued and 31 assigned without a confirmed separate topic launch. Counts describe topic coverage, not total agents. A launch includes interrupted work. Cross-cutting workers may contribute without a dedicated topic launch. Dispatch does not imply completion or approval.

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
| 01.10 | Independent fact-checking | Queued |  |

### 02 · Engines and experiments · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 02.1 | Three.js | Native |  |
| 02.2 | Babylon.js | Native |  |
| 02.3 | PlayCanvas | Native |  |
| 02.4 | Fourth engine | Native | OGL trial pinned |
| 02.5 | Fair measurements | Assigned | Smoke images matched, timing review pending |
| 02.6 | Soft items | Queued | 02R backlog |
| 02.7 | Local photo recognition | Queued | 02R backlog |
| 02.8 | Offline phrase intent | Queued | 02R backlog |
| 02.9 | Rapid floorplan creation | Queued | 02R backlog |
| 02.10 | Twenty tiny prototypes | Queued | 02R backlog |

### 03 · Design studio · native worker

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 03.1 | Evening light | Assigned |  |
| 03.2 | Finishes | Assigned |  |
| 03.3 | Home | Assigned |  |
| 03.4 | Navigation and search | Assigned |  |
| 03.5 | Item card | Assigned |  |
| 03.6 | Packing screens | Assigned |  |
| 03.7 | Type, colors and icons | Assigned |  |
| 03.8 | Motion | Assigned |  |
| 03.9 | Empty and error states | Assigned |  |
| 03.10 | Visual system | Assigned |  |

### 04 · 3D studio · native worker

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 04.1 | Furniture | Assigned |  |
| 04.2 | Kitchen and bath | Assigned |  |
| 04.3 | Clothing | Assigned |  |
| 04.4 | Bags | Assigned |  |
| 04.5 | Photography gear | Assigned |  |
| 04.6 | Computers and cables | Assigned |  |
| 04.7 | Small objects | Assigned |  |
| 04.8 | Camera controls | Assigned |  |
| 04.9 | Picking and moving | Assigned |  |
| 04.10 | Weak hardware | Assigned |  |

### 05 · Inventory and recovery · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 05.1 | Single phrase | Native | Phrase candidate for QA |
| 05.2 | Paste list | Queued |  |
| 05.3 | Shelf walk | Queued |  |
| 05.4 | Local photos | Native |  |
| 05.5 | Search | Native | Explicit choice candidate held for QA |
| 05.6 | Corrections and undo | Queued | Separate recovery work in progress |
| 05.7 | Uncertain and stale locations | Native |  |
| 05.8 | Loans | Queued |  |
| 05.9 | Journal and past state | Queued |  |
| 05.10 | Place labels | Queued |  |

### 06 · Travel and packing · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 06.1 | Trip from a phrase | Assigned |  |
| 06.2 | Kits and lists | Assigned |  |
| 06.3 | Route by room | Assigned |  |
| 06.4 | Quick exit | Assigned |  |
| 06.5 | Departure gate | Native | Unchecked departures and contradictory reports block readiness |
| 06.6 | Return and unpack | Assigned |  |
| 06.7 | Five solvers | Assigned | Budget fix under review, web cache still unsafe |
| 06.8 | Folding and compression | Assigned |  |
| 06.9 | Mass, balance and protection | Assigned |  |
| 06.10 | Stepwise 3D | Assigned |  |

### 07 · Home and equipment · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 07.1 | Cable diagram | Native | Interrupted, follow-up pending |
| 07.2 | Compatibility | Native | Cable candidate needs browser retest |
| 07.3 | Charge deadline | Native | Charge consumer still overstates certainty |
| 07.4 | After a break | Native |  |
| 07.5 | Cleaning | Native |  |
| 07.6 | Laundry | Queued |  |
| 07.7 | Outfits | Queued |  |
| 07.8 | Stock and purchases | Native |  |
| 07.9 | Furniture layouts | Native | Layout trial needs browser retest |
| 07.10 | Home shoot plan | Queued |  |

### 08 · Independent QA · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 08.1 | Logic and data | Native | 118 module tests passed |
| 08.2 | Browser journeys | Native | Joint state passed, disabled WebGL logs errors |
| 08.3 | Loss and recovery | Native | Quota and two-tab failures reproduced |
| 08.4 | Old records and backups | Native |  |
| 08.5 | 600 items and one year | Native |  |
| 08.6 | Speed and memory | Queued |  |
| 08.7 | Browsers and sizes | Queued |  |
| 08.8 | Accessibility | Queued |  |
| 08.9 | Interrupted and malformed input | Queued |  |
| 08.10 | Retest fixes | Native |  |

### 09 · Independent jury · native worker

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 09.1 | First use | Native |  |
| 09.2 | Late for a flight | Native |  |
| 09.3 | Low energy | Native |  |
| 09.4 | Film day | Native |  |
| 09.5 | Month away | Queued |  |
| 09.6 | Similar cables | Queued |  |
| 09.7 | Critical designer | Queued |  |
| 09.8 | Skeptical user | Native |  |
| 09.9 | Alternative comparison | Queued |  |
| 09.10 | Independent panel | Assigned | 09P active, first reviews on hold |

### 10 · Integration · desktop chat

| ID | Topic | Dispatch | Evidence or dependency |
| --- | --- | --- | --- |
| 10.1 | Contracts | Native | Interface map and failure probe |
| 10.2 | Sole integration | Desktop | Initial status and shared rules |
| 10.3 | Code review | Native | Solver consumer review |
| 10.4 | Simplification | Native | Minimal change review |
| 10.5 | Privacy | Native | Storage and photo risk audit |
| 10.6 | Visual consistency | Native | Follow-up needed |
| 10.7 | Documentation | Native | Follow-up needed |
| 10.8 | Gallery | Native | Baseline gallery |
| 10.9 | Status and decisions | Native | Launch audit |
| 10.10 | Final acceptance | Native | Readiness review only, no approval |
