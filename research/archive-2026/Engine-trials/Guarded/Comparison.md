# Sortit | Four local WebGL2 trials
27 December 2026 · Desk 02 / 11E · PR 7 at b02ad84 · Synthetic desktop experiment

**Keep Three.js 0.160.1 provisionally.** No measured frame advantage warrants replacing the room or packing viewer. Keep Babylon.js as the challenger if built-in editing and recovery can simplify both. OGL is a useful control for download size. Revisit PlayCanvas if authored GLB rooms become the normal workflow. The product and its [decision record](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/DECISION.md) remain unchanged. The CEO owns the choice.

![Matched studio with replay controls](Views/01-three-page.png)

[Three.js](Views/01-three-page.png) · [Babylon.js](Views/01-babylon-page.png) · [PlayCanvas](Views/01-playcanvas-page.png) · [OGL](Views/01-ogl-page.png) · Cabinet only · Pocket detail · Local run guide

[Interruption and recovery](Recovery.md) · A follow-up found shared camera and replay defects. A separate test showed that the pinned Babylon.js UMD import can erase a synthetic storage key. Use an isolated profile.

## What changed on screen

Nothing between renderers at the three measured poses. Each set of 64 overview, shelf or front-pocket captures contained a single distinct PNG. An independent projection check against the source geometry predicted a bin label, a book and the head behind the pocket within one level per 8-bit channel. Equal pictures demonstrate the controlled rendering path. The real apartment has six rooms, dynamic lights, cable routes, editing and refinement absent here.

## What the machine measured

Two separate Chrome processes ran eight rounds each, with a fresh cache-disabled context per candidate. The first series opened with Three.js, the second with OGL. Each rotated the order and reversed it after four rounds. All 64 trials passed. Every engine recorded **13.3 ms median frame interval and 13.5 ms median p95 in both series**. None of the 7,680 measured intervals exceeded 33.3 ms. The worst was 17.3 ms. These intervals include display pacing. GPU render duration was not measured.

| Pinned engine | Ready A / B, median ms | Min–max across 16, ms | Local response bytes | JS heap median, MiB | Adapter lines¹ |
|---|---:|---:|---:|---:|---:|
| Three.js 0.160.1 | 218.1 / 230.1 | 206.1–668.1 | 687,861 | 9.97 | 41 |
| Babylon.js 7.54.3 | 508.95 / 529.70 | 462.8–748.7 | 6,812,346 | 23.81 | 76 |
| PlayCanvas 2.8.0 | 280.45 / 292.45 | 197.9–375.4 | 1,952,820 | 14.62 | 78 |
| OGL 1.0.11 | 231.75 / 286.30 | 214.8–590.3 | 139,772 | 8.32 | 55 |

¹ Nonempty lines of adapter code only, excluding the shared host, library and product integration. PlayCanvas calls its graphics device directly while other adapters traverse scene objects. These versions and build choices differ from latest-release comparisons.

Ready measures time from navigation until two animation callbacks after the first draw with controls attached. It does not prove successful keyboard input. Local response bytes include the selected library, host, fixture and adapter. The 16-module OGL graph excludes many services. The Babylon bundle is the full UMD distribution. Chrome heap samples after the camera path omit graphics and native allocations and may reflect garbage collection. See the raw per-run tables for ranges.

The opening run took 668.1 ms for Three.js in A and 590.3 ms for OGL in B. Keep both. Every alternative's range overlaps the incumbent's. Only PlayCanvas versus Babylon.js met the startup threshold in both blocks. Recheck those delivery paths with a modular Babylon build. No engine-wide ranking follows. A timing claim needs at least five matched runs, a 20% median improvement, disjoint ranges, no worse tail and equivalent useful work.

**Machine and controls.** Windows 11 Home 10.0.26300, Core i5-13500, 20 logical processors, about 31.8 GiB RAM. Headless Chrome 160.0.8195.44 reported accelerated WebGL and ANGLE RTX 3060 D3D11, driver 610.88. Screen 1366 × 768, physical canvas 960 × 540, DPR 1. CPU snapshots around A were 100% and 99%, around B 100% and 90%. GPU samples were 9% and 16%, then 28% and 15%. Other work, including Node analysis, continued. Reserved browser time did not isolate the machine.

**Scene.** One shared original evening studio, 4,848 opaque and 24 translucent triangles, identical baked display colors, two unindexed draw calls and one set of projection matrices. Depth LEQUAL, no culling, AA, shadows, post effects or adaptive resolution. 30 warmup frames, then 120 intervals per trial across overview, shelf and pocket. One extra frame checked draw state outside timing. Loopback only. The preliminary smoke had a PlayCanvas high-performance hint. The measured revision set all four to default and retained the same GPU. No live product update, private images or actual inventory.

## Failure checks

- After obs2, the host removes 120 triangles belonging to the precise head marker. The last observation is cabinet only. After obs3 the stand cannot clear the head. After obs5 the pocket remains the last sighting and the return check is pending. The host reads synthetic expected states without writing inventory.
- The separate opaque/transparent color-ID pass and display images matched all 12,441,600 checked pixels across four adapters, three frames including a shifted view and a return to origin, and two passes. It tests a custom selection policy. Native picking remains unmeasured. An independent OGL smoke returned Unknown ID for a miss, restored cabinet-only state on reload and kept a pending return when WebGL2 was denied.
- Babylon.js 7.54.3 missed the engine restoration notification for five seconds when supplied a pre-created WebGL context. Passing the canvas restored the synthetic image on the first checked frame. [The constructor installs listeners on this path](https://github.com/BabylonJS/Babylon.js/blob/12e9a85ebbc9435a3e8c46ceee4c595f4975b3a3/packages/dev/core/src/Engines/thinEngine.ts#L285-L406). A one-canvas check cannot prove host recovery.


- The [recovery experiment](Recovery.md) found a shared host defect in all four cases. Escape changed the label while motion continued. On forced WebGL loss, the loop tried to draw through a cleared renderer. Three libraries received restoration events. None redrew in place. All four reloaded to the correct pocket and pending return. Simulated WebGL denial preserved usable text.
- Unknown observations such as obs9 and obs2 with a trailing space silently reconstructed Shelf 03. This is a veto on adopting the experimental page. A separate validation patch passed eight source tests while preserving all six valid observations and all 120 camera matrices. The original measured files remain unchanged.

## The actual apartment

Compare the existing apartment, flat plan and cabinet-only report. HQ and independent QA captured these 1440 × 900 references on unchanged PR 7. They are outside the timing sample.

QA at 9d53a12 checked the full G01 journey on b02ad84 in 3D, forced flat and disabled-WebGL modes. All three retained the event log on reload. With WebGL disabled, four bag mounts emitted 28 Three.js errors, failing the strict console check. The [bag viewer](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/bag.js#L13) needs its own availability handling. The cabinet outline correctly spans the unit, yet its floating label aligns with a single shelf. Mark the usual home explicitly and place the uncertainty cue at the cabinet boundary.

The three reviewers independently recommended keeping the existing renderer. All rated the lab variants equally on utility (2), simplicity (1) and beauty (1) on the 0–3 rubric. The two numbered control groups mean different things. Light still emphasizes an empty shelf after the head moves to the pocket. The reliability reviewer assigned 0 to all four due to false precision. Two reviewers left reliability unscored. Task speed and integration remain unscored. No adoption or product release follows.

## Strongest objection and reversal

The existing viewer requires custom code for framing, editing, light refinement, transparency and recovery. A fuller engine might remove enough work to justify switching. The fixed shader and scripted camera hide most of those differences. The [apartment](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/viewer.js) and [bag](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/packing/view.js) both depend on Three.js. A room-only migration would leave two engines to maintain.

| Candidate | Strongest case | Smallest useful next test |
|---|---|---|
| Three.js | Lowest migration risk. | Profile a real flight with task lights and side panels. Reopen if motion stays below 30 fps after automatic quality reduction on the target computer. |
| Babylon.js | Built-in editing, loading and context handling could replace handwritten work. | Compare a cabinet edit, translucent bag pick and recovery using a modular offline build. Count maintained code and time an edit, including loader setup. |
| PlayCanvas | Authored models could simplify repeated changes. | Re-export a named cabinet from Blender. Verify scale, pivot, stable IDs and stale picks during camera motion. |
| OGL | The selected graph saved 548,089 response bytes versus Three.js. | Restore task lighting, shadows, picking and recovery. Compare total delivered bytes and input response again. |

For the next comparison, use an uncompressed GLB head at 55 × 65 × 55 mm, with a named pivot and asymmetric marker. Treat the 80 × 90 × 80 mm protective envelope separately. Pin and license any required local decoders and workers before adding compression. [Three.js loader hooks](https://github.com/mrdoob/three.js/blob/r160/examples/jsm/loaders/GLTFLoader.js#L257-L290), [Babylon.js Draco defaults](https://github.com/BabylonJS/Babylon.js/blob/12e9a85ebbc9435a3e8c46ceee4c595f4975b3a3/packages/dev/core/src/Meshes/Compression/dracoCompression.ts#L38-L74), [PlayCanvas Draco configuration](https://github.com/playcanvas/engine/blob/dbce3417a65c8e00df3643da086ab8697e4221ba/src/framework/parsers/draco-decoder.js#L150-L201) and [OGL GLB reader](https://github.com/oframe/ogl/blob/b9e653ccac8e08211ce0678695d0a01f722e1fc2/src/extras/GLTFLoader.js) describe the separate dependencies. No Blender round trip, decoder, WebGPU or product migration was tested here.

[Guarded replay experiment](Guarded.md) · All four adapters restored the requested picture on the original canvas after an explicit restoration request. The new host passed 92 cases. These separate checks leave the comparison unchanged.
