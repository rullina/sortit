# Room port at b02ad84

27 Dec 2026 · Source inspection only. High confidence in dependencies, medium in failure predictions. Paths resolve against Sortit PR 7 at `b02ad84e156ed08c2378ecfe03654754c925d2fa`.

**Keep Three 0.160.1 provisionally. Challenge it on interrupted editing.** A Babylon 9.40.0 canvas that restores resources in place could preserve an unfinished furniture arrangement. Compare against a Three host that [replays draft state](Draft.json). A small lit scene cannot establish this benefit.

## Direct port surface

Four non-vendor room modules import Three. Preserve the viewer API at [`scene/viewer.js:410–430`](Source.html#scene-viewer-js-410).

- [`scene/viewer.js:3–52,54–128`](Source.html#scene-viewer-js-3) creates WebGLRenderer, MapControls, environment reflections, point lights, floors, split walls, doors, furniture slots and incremental finish updates. Replace graphics objects. Retain geometry rules and metre coordinates, Y up, front +Z.
- [`scene/kit.js:1–6,25–54,63–138`](Source.html#scene-kit-js-1) owns materials, per-room lamp clones, UVs, rounded geometry, omitted faces, curves and material merging. Retire RoundedBoxGeometry and BufferGeometryUtils only with equivalent output. Preserve the Kit interface to reuse [`scene/furniture.js:1–18,165`](Source.html#scene-furniture-js-1). Adapt group scaling in [`scene/things.js:42–47`](Source.html#scene-things-js-42). Its static Kit import also reaches dialogs via LOOKS ([`scene/things.js:2`](Source.html#scene-things-js-2), [`web/views/dialogs.js:14`](Source.html#web-views-dialogs-js-14)).
- [`scene/textures.js:106–118`](Source.html#scene-textures-js-106) wraps generated canvases in repeating sRGB textures and sprites. Retain drawing recipes. [`scene/rigs.js:2–30`](Source.html#scene-rigs-js-2) builds lathed bodies, articulated cameras and emissive panels.

The host reads projected labels and world X/Z directly ([`web/stage.js:16–18`](Source.html#web-stage-js-16), [`web/app.js:74,99`](Source.html#web-app-js-74), [`web/views/setups.js:22`](Source.html#web-views-setups-js-22)). Keep that contract. Update both import maps ([`web/index.html:10`](Source.html#web-index-html-10), [`scene/demo.html:3–7`](Source.html#scene-demo-html-3)). The static pack copies the entire scene vendor folder even if imports disappear ([`web/pack.mjs:9–11`](Source.html#web-pack-mjs-9)).

## What Babylon could replace

All following ranges refer to `scene/viewer.js`.

- ArcRotateCamera and native ray queries could replace MapControls, its OrbitControls dependency ([`scene/vendor/MapControls.js:3–12`](Source.html#scene-vendor-MapControls-js-3)) and Raycaster. Retain panel-aware fitting, interrupted flight, reduced motion, keyboard, cable priority, nearest shelf, 5 cm snapping, collisions, rotation and cancellation (`19–28,257–330,361–369`).
- Preserve `setThings`, `bundle`, `spotOf` and `highlight` semantics (`14,130–202,288–299`). Above 120 displayed things, merged render meshes coexist with original pick groups. Test 120→121, two identical items, move, cancel and cabinet-only observation. Require correct IDs and no inferred shelf.
- Port route instances, cable tubes, shoot lens, cutaway, preview, adaptive resolution, shifted-light accumulation, ACES/sRGB output and cropped PNG (`204–255,332–425`). A filtered spotlight cannot establish parity across room point lights.

## Reversal test

Stage remounts and reapplies furniture, finish, inventory and eligible variants after loss ([`web/stage.js:19–32`](Source.html#web-stage-js-19)). During editing the app withholds the variant. The panel reads retained draft changes while save reads the new viewer ([`web/app.js:82–90,109,116`](Source.html#web-app-js-82), [`web/views/arrange.js:72–76`](Source.html#web-views-arrange-js-72)). A stale preview or lost edit is plausible, unverified.

With the bag attached ([`web/bag.js:2–15,47–58`](Source.html#web-bag-js-2)), move a cabinet 0.20 m, force room loss, restore, then separately save a variant and cancel. Require matching panel, geometry and saved moves, no factual writes, working bag and flat fallback. Reopen if Babylon consistently preserves parity with fewer custom recovery paths than repaired Three. Retain one recovery owner.
