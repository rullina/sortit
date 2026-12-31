# Packing without 3D

**Offline rehearsal · 27 December 2026 · 19:51 UTC.** In Chrome 160 with WebGL deliberately disabled, the original file produced 14 console errors across entry and reload. Its [comparison](failure.png) showed no bags. The correction displayed [text steps](witness-preview.png) and removed an obsolete estimate [after a rename](witness-renamed.png).

[Compare after the correction](witness-compare.png) lists 40, 43 and 50 L bags. Each reports missing dimensions. None claims a fit, recommends a winner or marks anything packed. The corrected file passed all five additional checks with no console errors. Setup and rename were the only two writes. The earlier log, explicit head check and restart survived in both builds.

| Rehearsal | Standalone SHA-256 |
|---|---|
| Control 77b294e | `497df7c9276de0ed64b5f3afcb0112fc02f7391057206c46e161007b0e1c1cbe` |
| Candidate 3030d75 | `8cb815da850336dc0393149c5aab09b69228141794d522d0931d114aab03fb4e` |

This covers one synthetic item and deliberate graphics denial. The control timed out before its final write check. The result does not establish real fit, graphics recovery on other hardware or safe storage in the integrated build. [Limits](../../Limitations.md).
