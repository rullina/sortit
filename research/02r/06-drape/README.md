# When a fold lets go · 02.6

Keep this standalone comparison for explaining fold release. Leave the planner unchanged. Opposite half-turns moved the light knit's centre by nearly the same distance but left its loose edges 16.42 cm further apart in the positive turn. Centre drift alone hides that difference.

## Run from the checkout root

    node --test --test-concurrency=1 research/02r/06-drape/study.test.cjs
    node --check research/02r/06-drape/view.js
    python -B contracts/v1/check.py
    python -m http.server 8296 --bind 127.0.0.1

Open [the trial](http://127.0.0.1:8296/research/02r/06-drape/). Serve the repository root so the local worker and stylesheet can load PR7 sources and the [licensed font](../../../packing/transport/OFL.txt). No packages, WebGL, remote requests, storage, product events or private data. One worker computes eight runs and exits. A failed run disables the controls.

Start at +180°. Select −180°, compare A's final gap and drift, press Replay, then Pause. Use Home, arrow keys and End on the slider or click a position. Reset restores the +180° end pose. Tab and Enter activate buttons. White dots mark edge particles projected into the bag frame. The plot shows A solid and B dashed. Bare-site counts always refer to the end.

## What runs

At b02ad84 the [product adapter](../../../web/bag.js) loads things, solver and view. Its [height map](../../../packing/README.md) models drape and compression. It does not run this trial. The separate [pile solver](../../../packing/pile/pile.js) and [transport ranking](../../../packing/transport/ranking.js) already share replay coordinates. This page calls both directly and adds a paired shape measurement, synchronized scrubber and independent bounds checks. It never runs planner selection, the six-face transport model, opening checks or packing confirmation. The v1 command checks fixture coherence alone.

Compared with this pin, origin/w08/shake-lab has the same pile, fold and ranking files. origin/w07/loose-pile differs in pile.js. origin/simulation/cloth-turnover and origin/research/packing-transport lack those three paths. The [primary position-based dynamics paper](https://diglib.eg.org/items/deb0a7a1-2ddf-496f-889a-fe0df1feeb73) describes projecting positions to handle collisions in a cloth simulator. That precedent supports inspecting residuals. It cannot validate these materials.

## Controlled comparison

- Closed 29 × 19 × 14 cm box, fixed 220 g block at (6,0,2) spanning 8 × 6 × 10 cm. PR7's cam identifier selects its fixed obstacle. No camera specification is implied.
- Both 100 g swatches start at (9,6,2) spanning 14 × 4 × 10 cm. Two 6 × 4 panels, radius 1 cm. The [fold presets](../../../packing/pile/fold.js) change shear, bend, hinge and curl together. A uses tee (0.25, 0.044, 0.025, 1.28), B uses sweat (0.34, 0.095, 0.04, 1.23). These are dimensionless settings. Each turn changes loading direction from the same start. No randomness or seed.
- [PR7 protocol](../../../packing/transport/INTEGRATION.md) uses grip 0.55, 1.2 s turns starting at 0.24 s and 100 steps/s for 3.30 s. Retain 166 frames at 50 Hz. For each row measure 3D centre-to-centre distance between its first and last markers, then average the four distances. The initial 2 cm gap includes particle radii. Drift is 3D displacement of the sole mobile body's mean marker position. Bare sites are downward 1 cm samples missing all cloth. Hits can be distant.
- Node 24.24.0 gave the following final values. Each pair is A / B.

| Turn | Gap, cm | Drift, cm | Bare sites | Samples per block |
|---|---|---|---|---|
| +90° | 6.21 / 4.04 | 11.36 / 11.26 | 9 / 5 | 60 |
| −90° | 2.04 / 4.02 | 4.81 / 14.15 | 60 / 51 | 60 |
| +180° | 18.42 / 2.00 | 10.04 / 10.80 | 53 / 80 | 80 |
| −180° | 2.00 / 2.15 | 10.12 / 9.71 | 6 / 15 | 80 |

## Failure criteria

PR7 allows neighbouring particles to overlap. This trial separately rejects row, column and diagonal neighbours at or below 0.001 cm apart. The threshold catches numerical collapse, without validating stretch or material strain. An injected coincidence at frame 2 escaped the original check on non-neighbours. The regression replaces that frame with a separated grid, then collapses a pair.

All eight full replays matched unmodified final-only pileMeasure scores exactly. The Node classic-worker harness matched all frame values in the same runtime. Snapshots use ±0.005 cm for the rounded table. Independent mean drift and recomputed transport penalty must agree within 1e-8 in their respective units. Check finite coordinates, walls, block and non-neighbour separation every saved frame. Maximum PR7 residual was 0.00000761 cm against its 0.001 cm limit. Negative tests alter contacts, intermediate positions, frame count and scores. The tests do not guarantee cross-engine bit equality, continuous collision resolution or mesh accuracy.

The stiffer preset opens **more** on −90°. B at +180° ends almost closed with all 80 sample rays bare. One setting cannot explain a change across four simultaneous weights. No inference about real fit, protection, damage or safety. Reject the comparison if a replay changes unpredictably, an invalid frame passes or an observer mistakes the proxies for real measurements. Before considering physical predictions, compare repeated filmed dummy turns with tracked edges and vary mesh resolution. Discard directional conclusions if they reverse.
