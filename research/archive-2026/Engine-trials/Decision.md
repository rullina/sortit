# Sortit · Desktop rendering decision

**Keep Three.js 0.160.1. Test Babylon.js 9.40.0 again if editing becomes the main task.** The owner decides any switch. Evidence through 27 December 2026, 18:56 UTC. The six-room comparison covers inspection. Editing, travel and packing still need a joint acceptance run.

## The strongest case for switching

Babylon can take responsibility for tracking which pointer owns a drag. In a [synthetic two-pointer replay](Appendix/Pointer.md), releasing the second pointer stranded a cabinet and a camera rig at 5 cm instead of the intended 20 cm. Babylon’s native drag observer rejected that release. This matters if Sortit grows into an editor with many overlapping gestures.

The [same intervention on the current viewer](Appendix/data/guard.csv) also worked. On 6738984, a small input guard rejected the second pointer’s moves and releases. A real browser must still confirm capture, cancellation, saving and reopening. An engine change would leave those checks in place.

There is a third dependency in the item editor. [Tracing 17 revisions](Appendix/index.html) showed that removing the room and bag imports would still leave **707,212 of 739,048 bytes** of Three.js and its helpers reachable through the appearance picker. These are static source bytes. They do not measure load time. First isolate appearance choices and try the bag alone. Reconsider Babylon if it then simplifies real edits without adding a second runtime, losing item identity or weakening offline recovery.

[Study and measurements](Appendix/index.html) · Portable evidence

## Same apartment, two renderers

[Open both rooms side by side](Apartment/index.html) · [Download the offline viewer](Apartment/README.md) · [See all 23 captures and the three reviews](Apartment/evidence/README.md)

Press **1** to see six rooms. Toggle **L** to show one task or none. Press **3** to inspect the detachable head on Shelf 03, then **4** when the only reliable information is Cabinet 01. The previous pin must disappear in both views. The comparison uses a synthetic home. It never saves an edit.

| Question | Result | Consequence |
|---|---|---|
| Can each engine direct attention and find the part? | Both passed the paired browser sequence, 113 checks in total. The cabinet view cleared the old shelf. | Both qualify for inspection. Test selection across the whole moving camera route before choosing. |
| Does a click mean the same thing? | Primary hits agreed on 10,006 sampled points away from exact projected vertices. At vertices they differed on 142 of 3,580 probes. | These are constructed geometric probes. They cannot predict a user error rate. Always distinguish a surface under the pointer from the last confirmed location. |
| Is the same work equally visible? | Babylon shows darker metals and stepped shadows. Both views retain some lamp glow with no tasks. | [Lighting and material differences](Apartment/README.md) include missing prefiltered reflections and a different light falloff in the Babylon trial. Match the environment before attributing those differences to the engine. |
| Can someone save an arrangement after a graphics interruption? | [PR 7 lost the move](Draft-recovery/Decision.md) while reporting success. The [Three.js recovery candidate](Restored-edit/Decision.md) passed all seven Chrome cases. The moved cabinet and shelf persisted through reload. | Verify the correction on the final application. This is evidence about the editor's state handling. Babylon did not run this edit. |

All three independent reviewers accepted the paired viewer for inspection. Reliability, speed and integration remain unscored there. The pair uses fixed views and a common host. A visually convincing snapshot cannot answer how long a real editor takes to load or what happens to a trip when the second viewer fails.

### Follow-up on lighting and selection

The latest [paired control](Verified-1856/README.md) shows what task lighting does in each engine. With one task, the studio desk, rug and lamp stand out. Clear it and the studio dims. The kitchen island is harder to distinguish from the surrounding floor on the Babylon side. Both scenes ran in software. A low-memory stop left the new reflection, shadow and click comparisons open. No speed or migration decision follows from this pair.

[One studio task](Verified-1856/control-overview-one.png) · [No studio tasks](Verified-1856/control-overview-zero.png)

## A desk lamp, a translucent pocket and a return trip

Open the [side-by-side studio report](Studio/Comparison.html) locally. Its [eight run records](Studio/runs.csv) cover four live WebGL2 trials with 52 checks each and four graphics-denied trials with nine checks each. The 244 checks passed. The shared scene lets you switch between six recorded observations and see what changes when the camera moves. It cannot establish how a real inventory editor behaves.

| Build | Engine JavaScript served per live load | Same 1366 × 768 camera |
|---|---:|---|
| Three.js 0.160.1 | 670,687 bytes | [Existing version](Studio/evidence/three-room-1366.png) |
| Three.js 0.188.0 | 2,176,000 bytes | [Upgrade trial](Studio/evidence/current-room-1366.png) |
| Babylon.js 9.40.0 | 9,118,177 bytes | [Babylon trial](Studio/evidence/babylon-room-1366.png) |
| PlayCanvas 2.25.0 | 2,982,314 bytes | [PlayCanvas trial](Studio/evidence/playcanvas-room-1366.png) |

The four trials selected the small head through the front window and respected the opaque rear of the bag. The rear view partly crops the bag and keeps a hint about the front. A cabinet control returned before testing the engine's own ray. The Babylon trial needed a guarded import to preserve a seeded browser-storage value. Its shelf and cabinet look brighter than the Three.js versions in the captures. Exposure, bundle choices and anti-aliasing differ. These file sizes do not predict start time, GPU cost or optimized production size. A full switch would also have to replace the bag renderer.

[Download the offline comparison lab](Studio/README.md). Extract the folder, run `node start.mjs` with Node.js 22 or later, and open the printed loopback URL. Stop it with Ctrl+C. The [readme](Studio/README.md) describes the route. Only the interactive lab needs this launcher. The evidence report opens as a file.

## Interruption control

In [eight interruption trials](Recovery/README.md), all four viewers kept the missing-head warning visible. During forced context loss the shared camera code attempted to draw through a cleared renderer. All four still showed text at the restore check. Reloading reproduced the earlier view in each trial. The shared failure leaves no basis for ranking the engines on recovery. The [two-viewer investigation](Two-viewers/Decision.md) covers the additional work needed for the bag.

**A later correction to the shared viewer let all four recover.** A single controlled run under Chrome passed [92/92 scripted cases](Guarded/Guarded.md) with Three.js, Babylon.js, PlayCanvas and OGL. The test explicitly requested context restoration. Each adapter rebuilt its renderer on the original canvas. Escape stopped camera motion, the return warning remained visible and the test storage value survived. An independent review checked 240 screenshots. Of 140 ready views, 88 crops matched earlier references and 52 were checked inside this trial only.

This result applies to a lab viewer at revision `92d3a2a`. It used different waits and fault scripts from the earlier run. Five image buffers retained 10,368,000 bytes before other costs. Spontaneous recovery, a physical driver reset and continuity of the actual trip record remain unverified. The pocket picture looked the same during and after return checks. Keep the last known location and the unresolved check visible together.

How to reproduce · Original evidence · Corrected viewer evidence · Portable notes

## What changed the decision

The same synthetic room reached the same frame interval on all four tested builds. Switching the apartment alone would still load Three.js for the [separate bag renderer](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/packing/view.js#L1-L9) via the [bag adapter](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/bag.js#L1-L16). The [home screen](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/home.js#L13-L18) sends the same brightness to every room until one is selected. Changing that rule has a clearer connection to finding the next action.

**Strongest challenge.** The current code owns camera insets, picking, draft edits, lighting refinement and recovery. An engine with built-in editing and scene management could reduce future maintenance. Count the code and failure cases that a real cabinet edit and a separate pocket view can retire. A one-room render leaves most of that question open.

## 64 measured runs

[Download the 64 measurements](Matched-64.csv). Each row below covers 16 fresh browser contexts, eight per block. The links show the initial smoke scene. The measured PlayCanvas adapter subsequently matched its power preference to the other engines.

| Build | Ready proxy, median [range], ms | Frame median / p95, ms | JS heap, MiB | Local response bytes | Trial commit |
|---|---:|---:|---:|---:|---|
| Three.js 0.160.1 | 225.05 [206.1–668.1] | 13.3 / 13.5 | 9.97 | 687,861 | `1d5b9f0` |
| OGL 1.0.11 | 236.85 [214.8–590.3] | 13.3 / 13.5 | 8.32 | 139,772 | `6afbc27` |
| PlayCanvas 2.8.0 | 286.45 [197.9–375.4] | 13.3 / 13.5 | 14.62 | 1,952,820 | `ef6db78` |
| Babylon.js 7.54.3 | 527.55 [462.8–748.7] | 13.3 / 13.5 | 23.81 | 6,812,346 | `02586c9` |

- Windows 11, Intel Core i5-13500, 32 GiB installed, Chrome 160.0.8195.44, ANGLE Direct3D 11 on NVIDIA RTX 3060. Shared host. CPU samples around the blocks reached 90–100%. Start ranges overlap Three's. No start ranking.
- Same WebGL2 canvas at 960 × 540, DPR 1, 4,848 opaque and 24 translucent triangles in two batches. Same 120 camera matrices, 30 warm-up draws and 120 timed intervals per run. The second block changed the opening order. All 7,680 measured frame intervals stayed below 33.3 ms. Per-run medians and 95th percentiles were aggregated by median. Zero recorded page errors, GL errors or blocked requests in these runs.
- Ready time ends two animation callbacks after the first submitted draw. First visible frame and first accepted user input need separate measurements. Presented intervals include browser pacing. CPU submission and actual GPU execution differ. JS heap is a post-path sample. Graphics memory remains unmeasured. Byte totals use the actual selected library files, host and fixture without transport compression. A different build changes those totals.
- All 192 canvas captures matched byte-for-byte within each pose. See room, shelf and pocket. Common baked lighting and fixed geometry leave native shadows, material systems, editing and full-product rendering costs untested.

## What each alternative would need to prove

| Option | Useful capability and evidence | Decisive test |
|---|---|---|
| Keep Three | Both viewers share the current local distribution. The [viewer](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/viewer.js#L336-L405) refines shadows at rest. The [upgrade guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide) identifies separate compatibility work for newer releases. | Measure a moving and a settled room under the same visual quality. Check VRAM pressure, light cues, both viewers, browser fallback and photo export before an upgrade. |
| Babylon | Built-in cameras, picking and asset workflows warrant a closer look. A local forced-loss test recovered when the engine received a canvas. Passing an existing context yielded no restore notification within five seconds. [Engine source](https://github.com/BabylonJS/Babylon.js/blob/12e9a85ebbc9435a3e8c46ceee4c595f4975b3a3/packages/dev/core/src/Engines/thinEngine.ts#L285-L406). | Demonstrate fewer custom failure paths for a cabinet drag, cancel, pocket selection and loss/recovery. Pin all optional [Draco resources](https://github.com/BabylonJS/Babylon.js/blob/12e9a85ebbc9435a3e8c46ceee4c595f4975b3a3/packages/dev/core/src/Meshes/Compression/dracoCompression.ts#L38-L74) locally. |
| PlayCanvas | The [standalone engine](https://developer.playcanvas.com/user-manual/engine/standalone/) runs without the hosted editor. Authored GLBs and many lights could favor it. The [picker](https://github.com/playcanvas/engine/blob/dbce3417a65c8e00df3643da086ab8697e4221ba/src/framework/graphics/picker.js#L88-L145) still needs stable identity mapping. | Re-export a cabinet from Blender, retain two distinct identical-looking parts, interrupt a pick during motion, and verify the translucent pocket never hides the intended target. |
| OGL | A small [WebGL library](https://github.com/oframe/ogl) with [orbit, raycast, shadow and GLTF helpers](https://github.com/oframe/ogl/blob/b9e653ccac8e08211ce0678695d0a01f722e1fc2/src/index.js). The application must supply more material and recovery behavior. | Include original wood, lamp and cloth shaders, two entry points and recovery in both the size and performance comparison. A tiny control scene cannot establish the total saving. |

**Decision rule.** Preserve cabinet-only uncertainty and require an explicit separate check on each leg. Reject lost IDs, fabricated actions, incompatible backups, a broken flat fallback or remote runtime dependencies. Reconsider for a reproducible task or maintenance gain, sustained motion below 30 fps after adaptation on the actual target, or a change to authored rooms. A speed claim needs at least five comparable runs and a ≥20% difference outside noise with no worse tail or visible quality. These thresholds guide review. The [existing engine decision](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/DECISION.md) remains provisional.

Separate source review identified [Three 0.188.0](https://registry.npmjs.org/three/0.188.0), [Babylon 9.40.0](https://registry.npmjs.org/babylonjs/9.40.0) and [PlayCanvas 2.25.0](https://registry.npmjs.org/playcanvas/2.25.0) as newer packages. The measurements above apply only to the versions in the table.
