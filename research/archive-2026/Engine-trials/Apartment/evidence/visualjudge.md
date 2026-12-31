# Visual review · 2026-12-27 UTC

**Pass for paired inspection.** Both views convey dusk, studio work and the loss of shelf certainty. Three looks closer to the original overview. Neither reproduces the original selection lighting. This snapshot cannot decide product adoption.

| Engine | Utility | Simplicity | Beauty | Reliability | Speed | Integration |
|---|---|---|---|---|---|---|
| Three.js 0.160.1 | 2 | 2 | 2 | ? | ? | ? |
| Babylon.js 9.40.0 | 2 | 2 | 2 | ? | ? | ? |

Reviewed saved PNGs and run.json from 16:10:07.602 UTC. All ten recorded runtime hashes match. Source 2155444, viewer 71c22deb, Three 3d69e809, Babylon eecc77d4. Chrome 160.0.8195.44, SwiftShader WebGL 2, DPR 1. Square panes measured 560 px at 1366×768 and 686 px at 1440×900. Maximum logged landmark difference was under 0.001 CSS px.

- **Work cue.** In overview-1366 and exact-1366 the controls, G01 label and footer fit. In overview → zero → one-again, the amber rug and desk cool and recover against blue windows. The studio moves between 1.15 and 0.16 while five lamps stay at 0.16. Sampled One minus None luma was +21.74 / +26.13 in the studio and +2.75 / +3.07 in the kitchen. The sky and moon also change. The studio lamp still looks lit in both panes at None, so read the task control.
- **Location.** From overview, select G01 on shelf, pick the head once in each pane, then select Cabinet only. Four activations. Both pick-three and pick-babylon show paired head hits. In coarse and coarse-small the head, pin, hit and Shelf 03 disappear. Cabinet 01 only remains. Exact-restored shows the pin again. Camera controls double as observation switches.
- **Strongest discrepancies.** Against reference.png (fe28fcb), Three keeps the dark surround and softer glow. Babylon has a brighter purple surround and almost black fridge in studio. Against reference-exact and reference-coarse (2155444), both lose the bright selection fill and cabinet outline. Three still shows a blue reflective head in exact, while Babylon gives a near-black silhouette and stepped shelf shadows. Its label and silhouette remain distinct. Original framing differs.
- **Limits.** Wood grain, rug and skyline align. The 20 shared canvas inputs do not guarantee material parity. Babylon converts cloth height to normals, approximates reflections with ambient light and applies tone mapping before blending. It uses PCF moon and Poisson room shadows versus Three’s PCFSoft. Both cache 1024 px moon and 256 px room faces until visibility changes. Matching glass picks cannot establish alpha blending equivalence.

I did not operate the viewer. No matched action baseline, wait measurements, recovery or integration verdict. **Reverse the pass** if a repeat at 1366×768 loses the studio contrast, clips G01, disagrees on a center hit or retains any shelf claim after Cabinet only. The recorded None and cabinet comparisons used other viewport sizes.
