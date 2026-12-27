# 02.3 · PlayCanvas matched trial

Experimental ES module for the 02.1 host. Product unchanged. Use Node 24 from the sibling 02-01-three tree to run `node scene/lab02/serve.mjs`. Open its printed loopback URL ending in `/?engine=playcanvas`. Add `&obs=obs2` for cabinet-only focus or `&flat&obs=obs5` for pending return without 3D. The host owns IDs, event replay, keyboard, camera matrices, geometry, colors and fallback.

## Offline dependency

Keep both files under `D:\Sortit-Astra-1227\evidence\02\vendor\playcanvas\`. The shared host exposes them at `/vendor/playcanvas/`. Restore only from these pinned npm distribution links and check SHA-256 with PowerShell `Get-FileHash` before running. The runtime fetches only local files.

- [playcanvas.min.mjs](https://cdn.jsdelivr.net/npm/playcanvas@2.8.0/build/playcanvas.min.mjs) · 1,934,549 bytes · `4469956544F8AAEB033244370C2F6F6C92AF424609C8C48295E437966FDBF2AD`
- [LICENSE](https://cdn.jsdelivr.net/npm/playcanvas@2.8.0/LICENSE) · MIT · 1,064 bytes · `0013F39523F1719669C31907F06CA42EFC1BB582AFE2A4FC2439F6635416B648`

[PlayCanvas 2.8.0](https://github.com/playcanvas/engine/releases/tag/v2.8.0), revision dbce3417a65c8e00df3643da086ab8697e4221ba. This [standalone](https://developer.playcanvas.com/user-manual/engine/standalone/) test uses WebglGraphicsDevice, Shader and separate float VertexBuffers. One direct engine draw per batch, unchanged uVP, no scene graph, engine camera, Editor, extra loop or package installation. Submission timings include less high-level work than adapters traversing scene graphs. Never infer a full application ranking from them.

## What remains outside this trial

- [Device](https://github.com/playcanvas/engine/blob/v2.8.0/src/platform/graphics/webgl/webgl-graphics-device.js) supports loss/restoration events. Verify state recovery in the host separately. Keep text or plan fallback without WebGL2. WebGPU, GPU memory and production hardware performance are untested.
- [Picker](https://github.com/playcanvas/engine/blob/v2.8.0/src/framework/graphics/picker.js) returns mesh instances. A port would need selectable geometry, ID mapping, camera controls, editable drafts and log-free cancellation. The two batched meshes alone cannot identify the head.
- [GLB parser](https://github.com/playcanvas/engine/blob/v2.8.0/src/framework/parsers/glb-parser.js) includes compressed asset paths. Start with embedded uncompressed GLB. For compressed assets review and vendor [Draco JS/WASM](https://github.com/playcanvas/engine/blob/v2.8.0/src/framework/parsers/draco-decoder.js) and [Basis glue/WASM or fallback](https://github.com/playcanvas/engine/blob/v2.8.0/src/framework/handlers/basis.js) as needed. Recheck worker permissions, MIME, offline requests and licenses. The trial uses no models, decoders, textures or external art.
- Fixed-order alpha with depth writes disabled and baked display RGB test the shared bag and room. [VSM blur](https://github.com/playcanvas/engine/blob/v2.8.0/src/scene/renderer/shadow-renderer.js) does not establish parity with the current viewer's idle accumulation, adaptive resolution or color pipeline. Test crossing translucent layers, cable paths, lens previews, room and packing renderers separately.

A reason to revisit Three.js is a switch to authored GLB rooms where PlayCanvas tooling might reduce editing effort. Test one locally edited shelf and removable head at actual scale, preserving IDs across re-export, cabinet-only focus and independent checks on return. Require equal visual and fallback behavior plus repeatable workflow or owner-device benefit before seeking owner approval. No current product or engine decision changes.
