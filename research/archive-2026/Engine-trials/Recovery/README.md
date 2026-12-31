# What happens if graphics stop mid-move?

**The warning survived in all eight trials. The picture needed a reload in the four interrupted trials.** Keep the return checklist usable even when the apartment is unavailable. Render it from the event log, cancel pending camera callbacks on loss and offer a retry that rebuilds the view. Never infer a packed item from a successful redraw.

The small shared scene ran in Chrome 160.0.8195.44 on 27 Dec 2026, 15:03:54–15:04:30 UTC. Four tests used a forced WebGL context loss during camera motion on the RTX 3060. Four simulated a browser denying WebGL before startup. Each renderer ran one trial per condition. The scene used a 960 × 540 canvas at a pixel ratio of 1. All 52 image hashes match the [capture log](results.json), which contains the code revisions and observations.

| Viewer | Head still pending | After restore request | After reload | Graphics denied at startup |
|---|---|---|---|---|
| Three.js | [Before](three-pending.png) | [Text, event received](three-restore.png) | [Picture returned](three-pending.png) | [Text](three-disabled-fallback-head.png) |
| Babylon.js | [Before](babylon-pending.png) | Text, event received | Picture returned | Text |
| PlayCanvas | Before | Text, event received | Picture returned | Text |
| OGL | Before | Text, no restore event recorded | Picture returned | Text |

All four motion paths tried to draw after the shared host had cleared the renderer. The harness caught the null access. It therefore appears in the step record even though the uncaught-error lists are empty. In OGL's case the recorded loss event also lacked cancellation. The text still asked for the detachable head on the return trip.

Each reload reproduced that viewer's earlier pending image byte for byte. The fixture was replayed. These captures cannot establish that a real draft, a changed event log or a camera position survives a crash. The common host fault prevents attributing the result to engine quality. Test a guarded host and an unsaved edit in the actual apartment before judging recovery.
