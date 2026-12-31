# What a two-viewer port actually replaces

27 December 2026 UTC · Sortit PR 7 · `b02ad84e156ed08c2378ecfe03654754c925d2fa`

[CEO decision](../Decision.md) · [Pinned source reader](Source.html) · [Machine-readable index](Inventory.json) · [Reproduction](Reproduce.md)

## Cost in observable work

The review counts source boundaries, behavior and physical files. The six directly exposed files have 1,319 lines, 135 matching explicit renderer references. One line can contain an entire handler. Matching lines neither bound rewrite effort nor measure possible savings. The [return objects](Contracts.json) expose 37 room keys and 18 bag keys, including getters and data. The integrated bag calls eight distinct operations at eleven sites. These are API boundaries, not a claim that all 55 keys must be implemented from scratch.

| Scope at the pinned commit | File lines / matched | What changes and what survives |
|---|---:|---|
| [scene/viewer.js](Source.html#scene-viewer-js-19) | 430 / 49 | Replace the renderer, scene graph, projection, ray traversal, lights, capture and render targets. Keep [whereIs and spotOf](Source.html#scene-viewer-js-181), [cable priority and nearest shelf](Source.html#scene-viewer-js-288), [draft checks](Source.html#scene-viewer-js-321), [panel offsets](Source.html#scene-viewer-js-364), [adaptive motion](Source.html#scene-viewer-js-340) and [idle accumulation](Source.html#scene-viewer-js-384). |
| [scene/kit.js](Source.html#scene-kit-js-25) | 138 / 24 | Replace material allocation, matrix composition, rounded boxes, tubes, UVs and merging. Retain units, room-lamp ownership, omitted faces, procedural recipes and slots. |
| [scene/textures.js](Source.html#scene-textures-js-106) | 118 / 5 | Preserve canvas drawing recipes. Adapt texture upload, repeated sampling and sRGB declarations. |
| [scene/rigs.js](Source.html#scene-rigs-js-2) | 30 / 4 | Port lathed meshes and hierarchical transforms. Preserve shoot parameters, person and rig semantics, [secondary camera and preview](Source.html#scene-viewer-js-371). |
| [packing/view.js](Source.html#packing-view-js-489) | 507 / 51 | Port independent camera, render loop, materials, environment, input and projection. Keep [cloth deformation](Source.html#packing-view-js-204), [pockets and nesting](Source.html#packing-view-js-353), [drop sequence](Source.html#packing-view-js-424) and centimetre coordinates. |
| [web/bag.js](Source.html#web-bag-js-9) | 96 / 2 | Remove the Three global bridge only after replacing the bag implementation. Preserve worker handling, replay, busy and unknown states, and [visibility versus packing proposals](Source.html#web-bag-js-62). |

**One page, two owners.** [Stage stays mounted](Source.html#web-app-js-109) alongside the active view. A cached bag canvas has another renderer. [Unmount](Source.html#web-bag-js-58) detaches it, while [frame](Source.html#packing-view-js-441) schedules another callback even when clean. [Initialization](Source.html#packing-view-js-504) registers a resize observer. No permanent bag teardown appears on its [public object](Source.html#packing-view-js-506). A singleton can be deliberate. This is lifecycle exposure, not evidence of a leak. On the [Trips screen](Source.html#web-views-trips-js-90) test repeated opens, loss of only one canvas, one active event handler per owner and continuation of the other scene. [Arrange replaces the tab content](Source.html#web-app-js-116). Run draft-loss tests separately, without assuming a visible bag.

**Indirect consumers.** The six-file total excludes [event-to-view mapping](Source.html#web-stage-js-8), [layout panel and saves](Source.html#web-app-js-82), [image export](Source.html#web-files-js-7), [shoot controls](Source.html#web-views-shoot-js-31), [cable planning](Source.html#web-views-setups-js-21) and [home lighting policy](Source.html#web-views-home-js-14). The flat plan is a context fallback. Even the [dialogs import of LOOKS](Source.html#web-views-dialogs-js-14) reaches [things](Source.html#scene-things-js-2) and [Kit](Source.html#scene-kit-js-3). Removing two direct imports does not by itself isolate startup. The static pack [copies the whole scene directory](Source.html#web-pack-mjs-9). Keep [standalone bag calls](Source.html#packing-app-js-264) working separately from the eight integrated operations.

## What each choice can retire

These are candidate substitutions. No renderer code has been removed. The comparable tests cover selected mechanisms only.

| Choice | Plausible retirement | Remaining application work and strongest failure |
|---|---|---|
| Three 0.160.1 | Keep both viewers and four room addons. A shared draft snapshot could remove reliance on a live viewer at save time. | Two lifecycle policies remain. [Custom color conversion](Source.html#scene-viewer-js-355), [bag ACES](Source.html#packing-view-js-492), adaptive resolution and cleanup remain local work. |
| Three 0.188.0 | A release upgrade preserves the public model, without proving any application function obsolete. | New module plus core, matched addons, WebGL2 floor, revised shadow and lighting output. Recheck the bag independently. |
| Babylon 9.40.0 | Native orbit and drag helpers could replace control plumbing. Mesh builders, camera projection, ray queries and PBR replace equivalent engine calls. Canvas-based recovery could avoid full remount for a recoverable loss. | Only a successful in-place recovery can retire that rebuild branch. Retain a permanent-loss route. Recreate the [inset-aware flight](Source.html#scene-viewer-js-260), cabinet-only framing, 5 cm snapping, [point lights](Source.html#scene-viewer-js-39), filtering, shifted samples and undisturbed bag. Gizmos do not own collision and saving rules. |
| PlayCanvas 2.25.0 | Standalone application, camera and mesh components, materials and picking support could replace low-level setup. A hosted editor is optional. | An ID selection alone does not enumerate hits behind the shell. Preserve an explicit query policy and cancel stale results. The 11G option uses camera rays. Keep separate teardown, per-room illumination, bag geometry and host state. |
| OGL 1.0.11 | Orbit, triangle queries, geometry and render targets could replace primitive operations with a smaller core. | The 02 opaque and alpha proof used a custom ID pass. Implement material response, color, shadows, stable instance mapping and resource recovery before comparing size. No 11G OGL adapter was specified. |

**Keep domain code unchanged.** The event log, trip receipts, solver, [layout facts](Source.html#scene-arrange-js), [collision rules](Source.html#scene-plan-js), [shoot geometry](Source.html#scene-shoot-js) and dimensions remain authoritative. An 80 × 90 × 80 mm protected envelope is separate from a 55 × 65 × 55 mm visual proxy. The [room shape](Source.html#scene-things-js-43) maps millimetres to metres and reorders dimensions. The [bag adapter](Source.html#web-bag-js-18) uses centimetres and the [bag root](Source.html#packing-view-js-494) rotates local Z up. Validate with an asymmetric object, a marker on its front and a 90° rotation.

## Where the strongest Babylon argument survives

The narrow question is whether reliable in-place restoration or built-in interaction eliminates durable custom code across both viewers. Credit a deletion only after the replacement passes the same selection, loss and retry cases. Count adapter glue, asset registration, worker and decoder paths, notices and new build steps in the comparison.

1. [Remount experiment](Draft.json) used the original [draft functions](Source.html#scene-viewer-js-321), [Stage effects](Source.html#web-stage-js-26) and [save reader](Source.html#web-app-js-84). A 0.20 m edit appeared in both the retained panel and the initial save input. On a new viewer, the save input contained no moves. An existing saved variant loaded correctly. Explicit draft replay restored the move. Cancel restored the original coordinates. Geometry, collisions and effect scheduling were stubs. This isolates a divergence under the specified lifecycle. It cannot establish a browser data-loss incident.
2. [Batching experiment](Boundary.json) used PR7's [bundle](Source.html#scene-viewer-js-158) and [hit](Source.html#scene-viewer-js-288) on one-material box groups. At 120 entries the original group was visible. At 121 one merged mesh appeared, and the hidden original group remained ray-selectable. In draft mode it was visible again. All three returned head. Babylon hid the proxy mesh itself, a deliberately different representation. The default missed it, an explicit predicate found it, and a predicate checking identity alone still selected a disabled proxy. Guard enabled, pickable and active revision before resolving IDs. This tests a migration trap, not a Babylon defect.
3. [Dual-scene experiment](results.json) used the 11G camera poses and head dimensions with simplified boxes. Each engine resolved eight queries, including a twin, a clear section, the opaque back, one surviving scene and reconstruction. Projected coordinates agreed within 0.01 pixel. The application chooses whether a window passes the hit. The [integrated bag](Source.html#web-bag-js-13) sets no pick callback. The [standalone viewer](Source.html#packing-view-js-464) raycasts registered item groups, omitting the shell. The opaque rear blocker is a proposed policy, not a regression in the existing shell. Distinct instance colors were stored on shared geometry. Pixel output, shader support and visual parity were not tested. The coarse case checks that a removed head cannot be picked. It does not test the inventory UI.

4. [Bag initialization failure](BagFailure.json) ran the original [cached loader](Source.html#web-bag-js-9) and [Compare effect](Source.html#web-bag-js-83). A healthy start issued one solver call. An injected canvas-initialization exception followed by a healthy retry issued zero because Compare reused the rejected promise. A new module state restored one call. Script loads, solver, DOM and effects were simulated. Split catalog and solver readiness from graphics. Clear only failed graphics initialization, without duplicating scripts, workers or callbacks.

## Distribution cost

[File receipts](Footprint.json) are the physical inputs at the inspection time, including applicable engine notices. Each gzip total sums individually compressed files at level 9. This is a packaging comparison only. A user may never download all of these files at startup. Neither compressed nor raw bytes measure GPU or live memory.

| Engine files included | Raw bytes | gzip bytes |
|---|---:|---:|
| PR 7 Three, four addons and license | 743,192 | 183,254 |
| Babylon room plus Three core for bag, four old addons removed | 9,799,147 | 2,153,046 |
| Babylon room plus unchanged Three directory | 9,870,550 | 2,168,581 |
| Both viewers on full Babylon 9.40.0 with license and notice | 9,127,358 | 1,985,327 |

The last three rows sum actual local files for hypothetical product packaging. They omit application code, loaders, content, a possible storage guard and optional codecs. A tailored Babylon ES build might cut this gap. No local modular Babylon source tree was available in the checked distribution, so there is no measured lower bound or tree-shaking claim. This review installed nothing.

**A closer workload.** 11G uses one active canvas with a native camera, lit materials, a spotlight, a transparent front and an opaque rear. Its native [80 CPU checks](Native-rays.json) returned the expected IDs at 960 × 600 and 720 × 540. The newer Three case used the common factory. At 14:23 UTC the per-engine file subsets in [Footprint.json](Footprint.json) were Three 0.160.1 730,845 bytes, Babylon 9.40.0 9,186,979 and PlayCanvas 2.25.0 3,046,528. They include the common page, fixture, projection, state UI, styles, trip, font, notices, adapter and selected vendor. The r188 wrapper was missing at inspection. The studio server verifies the full manifest. These selected subsets measure neither a runnable standalone export nor network traffic. Adapter snapshots can change before a browser run. No visual, speed or two-canvas inference follows.

**A separate control.** [64 observations](../../Matched-64.csv) from 02 used 16 runs per engine across two blocks. Chrome 160, RTX 3060 D3D11, 960 × 540, fixed DPR 1, baked light, 30 warm-up draws, 120 frame intervals, high shared CPU load. All four yielded 13.3 ms median and 13.5 ms median run p95. The selected response bodies were Three 0.160.1 687,861 bytes, Babylon 7.54.3 6,812,346, PlayCanvas 2.8.0 1,952,820 and OGL 1.0.11 139,772. Ready ranges overlap Three over both blocks. Ready ends two callbacks after the first draw. Actual first accepted input remains unknown. JS heap excludes graphics memory. The shared ID-pass excluded transparent geometry by design. Its success cannot validate product picking.

**One-page storage trap.** The [two pinned Babylon UMD artifacts](Storage.json) both contain an initialization probe that sets and removes the generic key `test`. PR 7 stores its log at `sortit.log.v1`. The keys differ. A pre-existing same-origin value under `test` is at risk. Before a browser port, seed an isolated synthetic sentinel and require zero mutations through load, loss and retry. Test the exact served wrapper and retain its hash and change notice. The raw Node archive has no browser host. The recorded 11G assertions describe the intended check, not a release clearance.

## Independent reviews

[Room](Room.md) · [Bag](Bag.md) · [Offline distribution](Distribution.md) · [Evidence challenge](Skeptic.md)

