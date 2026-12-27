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

## Evening study · Practical

- Keep the host in charge of work and selection. The warm point lights follow `setLights` with a continuous curve. Equal input means no priority. The synthetic example has different wattage proxies, lamp positions and room finishes. Neither brightness nor a click establishes inventory state. In shooting mode room intensity still follows the host linearly. Light is relative, never a lux measurement.
- Full quality adds up to six unshadowed spotlights at the first eligible fixtures in furniture order. They move with the furniture and aim inside the room. Their cones can pass through obstacles. The room fill casts shadows and scales with floor area. Lite and shoot views omit the cones. Shooting also bypasses the area gain.
- The pleated shades, brass trim, skyline, screen art, cut edges, rug motifs, cuffs, straps, fittings and connectors are original procedural additions to this repository's kit. No third-party model, image, font or network dependency was added. Existing Three.js 0.160.1 and helpers keep [their license](vendor/THREE-LICENSE.txt).
- Metres, +Y up, +Z front, center of footprint at base. `sizeMm` uses width, depth and height. Appearance is illustrative. The detachable head's default visual footprint is 80 × 80 × 130 mm. The separate v1 fixture has its own visual proxy and protected envelope. A shelf may scale a model down to display it. Never derive packed size or clearance from the scene.
- One 512-pixel maximum contact map follows furniture edits. Its soft floor shading approximates contact and casts no light. Surface textures cap at 512 pixels. Small spheres, rings and cylinders use fewer segments. The accumulation targets need no depth attachments. Without float filtering use the plain frame. Without WebGL2 or float color attachments use the host's flat plan.
- Click to select. Arrow keys pan, Shift + horizontal arrows orbit, + and − zoom. Right-button orbit does not select on release. Reduced motion disables camera flights, object arcs and light fades. A shared shelf ID resolves at cabinet level. A coarser report backs out of a previous item close-up. `at.item` returns no pin for a non-modelled or coarse position. Use `focus({ item })` for the known container. If a pocket has no model, focus the whole bag. Cable endpoints require exact visible locations. Camera and draft changes never write events.
- Run `node --test "scene/*.test.js"` and `python contracts/v1/check.py` from the root. In the desktop host check the head on shelf 03, a cabinet-only report, reload, one-room lighting, overhead view, a canceled desk move and fallback. Check the same path with the operating system's reduced motion setting. Compare 3D pictures only with matching pixel ratio and sample settings.
