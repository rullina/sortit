# Methods review · 2026-12-27 UTC

**Pass for paired snapshot inspection only.** Both renderers show the task change and G01 uncertainty. No basis for product selection, speed ranking or user acceptance.

| Engine | Utility | Simplicity | Beauty | Reliability | Speed | Integration |
|---|---:|---:|---:|---:|---:|---:|
| Three.js 0.160.1 | 2 | 2 | 2 | ? | ? | ? |
| Babylon.js 9.40.0 | 2 | 2 | 2 | ? | ? | ? |

Reviewed the 16:10:07.602Z capture, without rerunning it. Source `2155444`, export `7d50804`, runtime `89ee37c`, viewer `71c22de`, Three `3d69e80`, Babylon `eecc77d`. All ten runtime hashes match `run.json`. Chrome 160.0.8195.44, WebGL 2 SwiftShader, DPR 1, vertical 24°, 1024 moon and 256 cube faces. Equal square CSS and buffer edges of 686, 560 and 512 at 1440×900, 1366×768 and 1280×720. Across 21 rendered frames, 605 repeated landmark pairs diverged by at most 0.000206 CSS px. In the initial overview each engine reports 144,518 triangles and 20 maps.

- **Light.** One activation from `overview.png` to `zero.png` dims the studio from 1.15 to 0.16 in both panes. Other rooms remain at 0.16. Studio luma change exceeds kitchen spill (21.74 vs 2.75 Three, 26.13 vs 3.07 Babylon). Sky and moon also change. Both lamps still look lit at zero, so read the task label.
- **Location.** From overview, shelf → pick → cabinet takes three activations. Controls are clear in `overview-1366.png` and G01 stands out in `exact-1366.png`. Babylon shows stepped shelf shadows and a near-black head where Three shows blue highlights. The shared badge helps both. Different reflection, blending and shadow treatments preclude pixel equivalence.
- **Counterexample.** Matching projections do not guarantee picks. The README reports 142 disagreements at 3,580 exact vertex probes. Here both click origins and the Three keyboard probe return `head` node 410. Compare `pick-babylon.png` with `coarse.png`. Both clear the model, pin and selection, leaving `cab` with null point. Camera buttons also simulate certainty changes.

**Limits.** 113 logged checks, zero unexpected errors, four shader-extension warnings, four readback warnings and two frames recording the expected WebGL failure. Only local files logged, connections blocked by page policy, storage sentinel intact. Reload reproduces the initial PNG byte for byte. Recovery of uncertainty, Babylon keyboard initiation and independent Babylon failure remain unverified. In `no-webgl-coarse.png` text survives but neither pane permits inspection. No matched action baseline, isolated wait timings, equivalent flat path or integrated history.

**Reversal test.** At 1366×768, use Babylon keyboard pick at G01, switch to cabinet, toggle light and return to overview. Withdraw the pass for a stable ID mismatch, stale shelf, point or hit, missing map or drift above 2 CSS px.
