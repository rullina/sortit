# A restored room can silently save an empty edit

**Hold arrangement recovery on b02ad84.** Chrome restored graphics and the room drew again. The panel still identified the cabinet as moved. The live viewer had already discarded the move. Save reported success and wrote an empty variant. Both the healthy control and the interrupted save reloaded exactly what they wrote.

**Keep Three.js provisional.** The evidence points to application state lost while rebuilding the room. The same engine also ran a revised Trips flow that kept working through two bag failures. This test gives no basis for a renderer ranking.

## 04R and 10 · Room

All four runs started from the same 164-record demo. The pointer moved from [378,259] to [367,263] px. All four edited screens had identical PNG hashes. The cabinet and shelf s03 shifted from [4.50,0.24] to [4.30,0.25] m. Both interruptions produced trusted loss and restore events on canvas 2, a temporary plan, then a newly drawing room on canvas 3.

| Run | Immediately before action | After reload | Result |
|---|---|---|---|
| Save control | Selected cabinet and moved shelf | [165 records, correct move](1-b02ad84-draft-save-control-after-reload.png) | Pass |
| Save interrupted | Panel lists change, live move empty and selection cleared | [165 records, original position](1-b02ad84-draft-save-loss-after-reload.png) | Fail |
| Cancel control | Edit intact | Original 164 records and geometry | Pass |
| Cancel interrupted | Edit already gone, stale panel | Original 164 records and geometry | Fail before Cancel |

Edited cabinet → [restored room with stale panel](../../Reports/images/4218bf7c13291f2dd0a0.png) → success message. The outline disappears before Save. The new event `e-my625c8y3z0qi` at 16:23:34.978 UTC selected `v-my625c8y2wfpm` with `moves: {}` and `looks: {}`. The control appended `e-my62572r3oh2n` with the correct cabinet coordinates and zero rotation. No factual furniture record changed.

[Stage recreation](Source.html#b02ad84-web-stage-js-19), [the draft branch](Source.html#b02ad84-web-app-js-109) and [the save input](Source.html#b02ad84-web-app-js-84) explain why visible controls and the new viewer can disagree. **04R owns the correction.** Recheck all four actions against its committed pin. Require the original move, selection and shelf position before either action, then the intended event and geometry after reload. A success message or a matching log hash alone cannot pass this gate.

## 06 · Trips

| Pin | Healthy | Bag lost during use | Bag denied at startup |
|---|---|---|---|
| b02ad84 | Pass | Fail. [Blank view and stale zoom](1-b02ad84-trips-loss-lost-step.png). Steps and comparison still work. | Fail. Unavailable message, zoom remains, no steps and zero comparison rows. |
| cf1b67c | Pass | Same failure | Same failure |
| 4414b29 | Pass | Pass. Explicit fallback, steps and three results. | Pass. List, steps and three results before and after reload. |

Under loss the older bag received restore but stayed at 403 draw calls through the 5.5-second check. Zoom prompted a new draw. The revised bag went from 139 to 243 before user zoom, then 295 after it. See the restored bag and [first step](1-4414b29-trips-loss-restored-step.png). The apartment stayed live on its original canvas. During the revised fallback comparison, an explicit redraw raised its draw count from 4,628 to 4,970. All nine Trips logs remained byte-identical to their initial 164 records.

The solver-only parent reproduces both older failures. The [revised comparison](Source.html#4414b29-web-bag-js-138) can run independently of [viewer creation](Source.html#4414b29-web-bag-view-js-19). Prefer this separation in the next integration check. Choosing a bag, pressing Retry and actual physical fit were outside the test.

## Evidence

27 Dec 2026, 16:23:20–16:28:11 UTC. One headless Chrome 160.0.8195.44 session, ANGLE D3D11, NVIDIA RTX 3060. **13 cases, 7 passed, 6 failed.** All 125 checkpoint PNGs verified against their recorded hashes. Zero uncaught page errors or failed requests. Older startup denial produced expected WebGL creation console errors, one per page load. All original event prefixes, generations and exact pre/post reload strings survived, including the empty save.

One attempt per case, one synthetic home and one hardware configuration. Browser-induced context loss cannot measure physical driver fault rates. No production change or acceptance decision. [Method](Method.md) · [Per-case records and event deltas](Audit.json) · [Source excerpts](Source.html) · File hashes
