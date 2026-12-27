# Room sketch · 02.9

Standalone synthetic floorplan editor. Keep the existing product path. This trial connects the browser controls to the real PR7 geometry module, including its walker. It never opens the product home, writes an event or acknowledges a location. Browser interaction and screenshots need a separate run.

## Try it

From the checkout root, run `python -m http.server 0 --bind 127.0.0.1` and append `/research/02r/09-sketch/` to the printed loopback URL. No build, network service, WebGL or installation. The page uses the existing vendored Manrope font.

1. The example has 3 rooms, 33.75 m² of clear floor and 2 doors. Toggle **Show paths** to inspect routes from room 01. Toggle back to restore labels.
2. **New plan** starts one studio. Choose **East**, then **South**. Two direction activations add the kitchen and study with a shared doorway each. Including New plan makes three activations from the initial screen. No dimensions typed. This counts actions for these defaults, with no timing or relative speed inference.
3. Click room 02 or use the keyboard-accessible list. Change width to 3.5 m and apply. Expect 35.5 m². Undo returns 33.75 m². Try 6.1 m, then Apply. Expect **Applied 10.5 m²**, an unchanged draft warning and no export until correction or Escape.
4. Test an actual collision. Reset the example, select 03, add West, then select 02 and set its depth to 2 m. Apply must reject the reflow because the west branch would overlap the studio. Check **Applied 10.5 m²** even while the depth field shows 2 m. Cancel to restore 3.5 m or correct to 4.3 m. Dashed × directions explain blocked additions on activation.
5. Export the draft. Expect a download request for `synthetic-room-draft.json`, with `synthetic: true`, `verified: false`, metre units and geometry under `draft`. The product importer rejects this envelope. Keep it separate. There is no reimport, durable save or restoration after reload.

All controls support Tab and native activation. Enter submits the dimension form. Escape discards pending changes. Undo covers the last 32 successful changes including New plan and Reset. Use invented dimensions only. The page has no upload, file input, telemetry or storage. Its [content security policy](https://www.w3.org/TR/CSP3/) limits scripts, fonts and styles to local resources, blocks script connections and prevents form submission. A local JSON download is optional.

## Rationale and comparison

- [Floorplanner manual, p. 20](https://cdn.floorplanner.com/static/brochures/FloorplannerManualEN.pdf#page=20) distinguishes drawing a room with editable inside dimensions from tracing individual walls for unusual shapes. [Sweet Home 3D, Drawing rooms](https://www.sweethome3d.com/users-guide/) supports explicit corners. This trial trades both free positioning and irregular outlines for one directional attachment and a generated opening. The approach cannot model every example in the existing app.
- At b02ad84, [web/home.js](../../../web/home.js) imports a layout or wrapped home, generates an optional seed and attempts to persist it. [The furniture editor](../../../web/views/arrange.js) changes furnishings. The sketch creates room geometry without touching either workflow. An existing ready file remains useful for arbitrary shapes. No general comparison of user effort was measured.
- [scene/plan.js](../../../scene/plan.js) accepts structurally plausible but overlapping, isolated and sealed examples in `problems`. The sketch first builds a tree of rectangles and rejects overlap or insufficient wall space. It then runs `problems`, a duplicate room ID check, `roomAt` on each centre, and `walker` from room 01 to every centre. Centres alone cannot detect partial overlaps. The independent rectangle checks are essential.
- Pointer drawing is optional. The list and direction buttons provide [single-pointer controls without dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). A [status region](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) announces feedback. No accessibility certification.

## Model and counterexample

Coordinates increase east and south. Clear spans are 2–6 m in 0.1 m steps. The 18 × 18 m bounding limit includes walls and caps the trial wall raster at 180 × 180 cells. At most eight rectangles form a tree. New rooms align at the upper or left edge of their parent. Resizing recomputes descendants. A union of 0.2 m wall rings is cut once per attachment for a 0.9 m doorway near the centre of the shared span. Door swings are symbols. The 10 cm walker checks empty room centres only. It cannot establish access, safe passage, exact clearances, construction validity or feasibility with furniture.

**Strongest miss.** The existing [demo hall](../../../scene/layouts/demo.json) has two floor rectangles under one identity. This editor cannot reproduce that L shape as one room or add a second link to close a loop. The simple alignment also rejects some plausible neighbours that a manual offset could fit. No windows, exterior entry, scene lighting metadata, furniture or item locations are generated. Keep the product importer for full layouts. Revisit adjustable offsets or compound rooms if a required synthetic shape fails.

Drop or revise the trial if the three-room case requires extra input, invalid operations alter the last valid geometry, an accepted centre is unreachable, a sealed connection remains traversable, dimensions exceed the bounds, or export can be mistaken for an approved home. Browser tests must confirm keyboard visibility, error recovery, download contents and absence of external requests before considering integration.

## Reproduce

Run serially from the checkout root with Node 24 and Python 3.10+.

```sh
node --check research/02r/09-sketch/ui.mjs
node --test --test-concurrency=1 research/02r/09-sketch/sketch.test.mjs
node --test --test-concurrency=1 "scene/*.test.js"
python contracts/v1/check.py
git diff --check b02ad84..HEAD
```

Node covers model actions and generated SVG strings. The importer test intercepts storage with a throwing spy. It observes zero calls for the envelope and one attempted write for its unwrapped geometry. Never strip the wrapper for product use. In all 64 ordered triples of default direction choices from one studio, 34 reach four rooms, 16 stop at the second choice and 14 at the third for overlap or inadequate separation. These are exhaustive combinations for this short sequence, not a user success rate. Every blocked preview matched the operation. Closing each opening individually in the eight-room chain cut off its downstream rooms. The v1 check verifies fixture coherence only.
