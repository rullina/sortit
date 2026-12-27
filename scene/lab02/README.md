# Evening studio • isolated engine lab

Run from this directory on Node 24 in the assigned Sortit-Astra-1227 tree layout. No installs, CDN or real records. The loopback server reads the base fixture, pinned Three.js and sibling adapters. No product entry point changes.

```powershell
node serve.mjs
# Stop with Ctrl+C. Use one printed URL per engine.
node run.mjs --engines three --rounds 1 --out D:\Sortit-Astra-1227\evidence\02\three-smoke
node run.mjs --rounds 8 --out D:\Sortit-Astra-1227\evidence\02\matched
```

Choose a new output folder per invocation. Use installed Chrome and Playwright from the Node installation's @playwright/cli dependency or set PLAYWRIGHT_PATH to a local Playwright package. Use --software only for a separate SwiftShader run. Never combine it with hardware timings. Read the selected adapter's README for its own pinned vendor path. All four use the same serve.mjs, index.html, host.js, common.js and room-trip.json. Keep this tree alongside 02-02-babylon, 02-03-playcanvas and 02-04-ogl under trees. Shared vendor files live under evidence/02/vendor/{id}/, except Three.js in base/scene/vendor.

## Exercise

The default scene is synthetic obs4. Keys 1–5 select overview, cabinet, shelf, pocket and bag. Escape returns to overview. Search head for the last known location. Replay steps 1–6 via links. At step 2 the exact proxy disappears, step 3 lacks a head check, step 4 shows the head independently checked, step 5 requires it again and step 6 clears return. Append &flat to force text. The host reads example checks and draws visual proxies only. No event writes, actual placement proof, GLB, engine-native picking or full product workflow.

## Read the evidence

- One Chrome process with fresh, routed, cache-disabled contexts, 1366 × 768 viewport, 960 × 540 WebGL2 buffer. A rotation per round, reversed after four. Inspect environment.json for browser command, platform and GPU feature status. External load and OS caches remain uncontrolled. Record contention separately.
- Usable time in milliseconds starts at navigation and ends two animation callbacks after the first draw with controls attached. This is a readiness proxy. Frame intervals span 120 consecutive animation callbacks after 30 warmup draws. Submit time measures only the synchronous draw call. Both can be noisy or timer-limited. Neither measures GPU duration. JS heap is Chrome's coarse, potentially shared estimate. Bytes sum uncompressed local response bodies, excluding HTTP headers.
- Per-run JSON contains raw values, statuses, errors, hashes and an extra GL audit draw after timing. PNG captures show fixed camera poses. Check geometry and matrix hashes, GL attributes and draw calls, renderer, errors and pixel differences before comparing. Exclude failed or unequal scenes. Do not rank timing differences under 20%, within spread or with fewer than five runs. One smoke test proves no ranking.
- Baked light, two unindexed batches and a supplied projection deliberately isolate submission and startup. This may hide differences in authoring, picking, material systems, complex scenes, recovery, shadows or many-object performance. Reopen only with a matching product workload and user approval. Preserve the existing engine decision.

The original lab uses no external art. Three.js 0.160.1 is reused from [the pinned base](https://github.com/rullina/sortit/tree/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/vendor), [MIT license](../vendor/THREE-LICENSE.txt). SHA-256 of three.module.min.js is 8ACD07F8038B419C68744D1A94D24B26E3A203479B59640B08E557864CE928D6. See [engine decision](../DECISION.md), [workflow](../../docs/W04-ENGINE.md) and [synthetic fixture](../../contracts/v1/room-trip.json).
