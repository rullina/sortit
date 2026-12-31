# Reading the interruption evidence

27 December 2026 · Synthetic Sortit home · Three.js 0.160.1

## What the controls isolate

| Revision | Purpose |
|---|---|
| b02ad84 | Original room and Trips, including the original solver |
| cf1b67c | Same application with the solver change and its budget test |
| 4414b29 | Adds five bag files on top of cf1b67c. The room renderer, packing renderer, store and seed stay identical |

The source excerpts link [room setup](Source.html#b02ad84-web-stage-js-19), [draft handoff](Source.html#b02ad84-web-app-js-109), [save input](Source.html#b02ad84-web-app-js-84), [original bag setup](Source.html#b02ad84-web-bag-js-10), [original comparison](Source.html#b02ad84-web-bag-js-85), [revised bag handling](Source.html#4414b29-web-bag-js-86) and [revised comparison](Source.html#4414b29-web-bag-js-138).

A fresh Chrome context opens the pinned app on loopback. It has an empty browser store, a 1440×900 viewport, reduced motion, DPR 1, zero extra room samples and room pixel ratio 0.55. Headless Chrome selects its graphics backend. No private home or cloud copy is supplied. Each run uses one browser and serial cases. Context loss uses the browser extension on the target canvas. A separate test refuses WebGL on the bag canvas from startup through reload. The apartment capability check deliberately loses a temporary canvas and is excluded.

### 04 · Arrangement

Open the furniture editor and drag the cabinet from [4.50, 0.24] to [4.30, 0.25] m. The 5 cm grid accounts for the one centimetre change on Z. Require a selected cabinet, no clash, one changed row and the corresponding shift of shelf s03. In each fault case release the mouse first, lose the apartment context before saving, observe the plan and restore graphics. Check the panel, new viewer, shelf and selection. Save once in one fresh case, cancel in another. Repeat both without a loss. Compare against the original edit again after reload.

### 06 · Trips

Open Trips. Verify the apartment and bag draw on different canvases. In the loss case keep the bag interrupted while checking the list, step controls and comparison. Request a fresh apartment redraw, then check for additional calls on the same apartment canvas. Restore the bag and check automatic redraw separately from a zoom-triggered draw. Repeat the interaction after reloading. The denial case tests creation failure before a working bag ever exists. The normal control has neither fault.

Enter advances the preview. A pointer click reverses it. Enter opens comparison and Escape closes it without choosing a bag. The expected three distinct rows can each be ready or partial. A timeout, error or missing row fails the comparison check. Row counts cannot establish physical fit.

### 10 · Persistence

Start from 164 generated records. Save should append one variant containing the intended cabinet move and no material edits. Cancel, preview, comparison and recovery should leave the original records unchanged. The audit compares exact raw strings, generation, original event prefix, added records, writes and active variant within each case. A byte-identical reload can preserve a wrong save. Generated times and IDs vary across fresh cases.

### Evidence limits

A trusted event confirms browser delivery. A draw count records submitted calls. Review screenshots separately for visible recovery. The extension does not simulate a complete operating system or GPU restart. This exercise cannot rank engines, measure hardware reliability or establish release acceptance.
