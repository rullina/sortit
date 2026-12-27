# W04 · 3D home

`createViewer(host, { layout, onPick, onFrame, onDraft })` draws an evening home from a layout file. Three.js 0.160.1 is vendored. The viewer knows nothing about the log: views pass it positions, lights, routes and cables.

- **Layout.** Metres, x east, y south. Rooms are rectangles, walls have openings, furniture has a kind, a size and `rot` (0 faces south, 90 east). `shelves` lists place IDs from the bottom up. See [the invented example](layouts/demo.json).
- **Known only as precisely as reported.** An item with a shelf gets a spot on it. An item known by cabinet gets a frame around the whole cabinet and no point.
- **Light.** `setLights` takes a level per room. The rest of the home stays dim.
- **Soft shadows.** While something moves, one plain frame is drawn. At rest, samples with shifted lights accumulate. A slow card gets longer pauses, and fewer pixels while something moves. If that is not enough, the scene switches itself to simple shadows (`setQuality('lite')`), about 2.5 times cheaper in motion and the same at rest.
- **Drafts.** Furniture moves in a draft with a collision check. Leaving the draft restores the home. `variants.js` keeps any number of named variants, a variant is only a picture.
- **Facts.** `arrange.js` adds, moves, resizes and removes real pieces from `furn.*` events, which only the button «Так и стоит дома» or an explicit add writes. Things ride along with their shelf. A piece that holds something cannot be removed.
- **Finish.** `finish.js` holds the looks of walls and floors. A room paints only its own side of a wall, so one long wall may change along its length. `finish.set` is a fact, a look to try stays outside the log. `setFinish(layout)` rebuilds only what changed.
- **Pictures.** `picture()` waits for the soft shadows and returns a PNG of the free middle, or of the planned frame.
- **Shoot plans.** `shoot.js` counts what a lens sees, says what spoils the picture and suggests a first arrangement. `setShoot(plan)` draws the person, camera and lights from `rigs.js`, `setPreview(canvas)` keeps a small live picture through the lens, `setThrough(true)` opens it large with full walls and a ceiling. Brightness is relative: it shows direction and balance, not lux.
- **Start.** Shaders compile in the background (`compileAsync`), the canvas fades in when they are ready.
- **Routes.** `plan.js` finds a walk through doors on a grid and orders the rooms.

`demo.html` shows the scene alone. URL options for tests: `?n=` shadow samples, `?pr=` pixel ratio, `?flat` plan without 3D. The engine choice is recorded in [DECISION.md](DECISION.md).
