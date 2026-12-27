# W04 · 3D home

`createViewer(host, { layout, onPick, onFrame, onDraft })` draws an evening home from a layout file. Three.js 0.160.1 is vendored. The viewer knows nothing about the log: views pass it positions, lights, routes and cables.

- **Layout.** Metres, x east, y south. Rooms are rectangles, walls have openings, furniture has a kind, a size and `rot` (0 faces south, 90 east). `shelves` lists place IDs from the bottom up. See [the invented example](layouts/demo.json).
- **Known only as precisely as reported.** An item with a shelf gets a spot on it. An item known by cabinet gets a frame around the whole cabinet and no point.
- **Light.** `setLights` takes a level per room. The rest of the home stays dim.
- **Soft shadows.** While something moves, one plain frame is drawn. At rest, samples with shifted lights accumulate. A slow card gets longer pauses and fewer pixels.
- **Drafts.** Furniture moves in a draft with collision and passage checks. Leaving the draft restores the home. Item locations never change.
- **Routes.** `plan.js` finds a walk through doors on a grid and orders the rooms.

`demo.html` shows the scene alone. URL options for tests: `?n=` shadow samples, `?pr=` pixel ratio, `?flat` plan without 3D. The engine choice is recorded in [DECISION.md](DECISION.md).
