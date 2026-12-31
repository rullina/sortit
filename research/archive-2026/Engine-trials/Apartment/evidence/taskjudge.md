# Apartment at dusk · independent task review

**Pass for paired snapshot inspection.** Both engines show which room has work and how precisely G01 is located when read with the controls. No product decision.

| Engine | Utility | Simplicity | Beauty | Reliability | Speed | Integration |
|---|---|---|---|---|---|---|
| Three.js 0.160.1 | 2 | 2 | 2 | ? | ? | ? |
| Babylon.js 9.40.0 | 2 | 2 | 2 | ? | ? | ? |

Reviewed captures and run.json from 2026-12-27 16:10:07.602 UTC. Chrome 160.0.8195.44, SwiftShader WebGL 2, DPR 1. All ten runtime file hashes match the capture. Lantern 2155444, export 7d50804, host 71c22de, Three 3d69e80, Babylon eecc77d.

- At 1366×768, overview-1366.png and exact-1366.png show both targets and labels unclipped. Three retains blue highlights on the head. Babylon renders it nearly black against stepped shelf shadows, but the G01 label and silhouette remain clear.
- At 1440×900, choose G01 on shelf, click the object, then choose Cabinet only. Three activations cover both panes. Picks from either side and the Three-focused keyboard pick return `head` in both (run.json, pick-babylon.png, pick-key.png). Cabinet clears the head, pin, hit and shelf claim. Only `cab` remains with a null point through Apartment and Studio (coarse.png, overview-coarse.png, run.json). The same clearing is visible at 1280×720 in coarse-small.png. Reset restores overview, One and Shelf 03 with no hit (reset.png).
- **Strongest counterexample** for both is the glowing lamp even at None (reset.png versus zero.png). The warm pool on the studio rug fades, and the footer changes from studio 1.15 to all rooms 0.16. Use the task selector to confirm the count. The Camera group also changes simulated certainty in its last two modes, which is easiest to understand from the guide.
- no-webgl.png and no-webgl-coarse.png show an explicit failure and working text settings without picking. Reload starts fresh. No evidence for persistent recovery, integrated fallback, a matched speed baseline, keyboard picking from Babylon focus or arrow-key precision.

**Reversal test.** Pick the head, switch to Cabinet only, toggle light twice, then visit Apartment and Studio before restoring shelf mode. Reject if either pane revives the head, point, shelf claim or hit before restoration, or if the stable center pick disagrees afterward.

