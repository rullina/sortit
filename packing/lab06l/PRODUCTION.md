# Production solver control

Run from this checkout. Keep both production modules unchanged. The first command prints one JSON record per synthetic case with raw observations and the validated result. The optional path pins the sibling budget repair by checkout. Verify its SHA before use.

~~~powershell
git -C ../06-01-budget rev-parse HEAD
node packing/lab06l/solver.cjs
node packing/lab06l/solver.cjs ../06-01-budget/packing/solver.js
node packing/lab06l/production-test.cjs
node packing/lab06l/production-test.cjs ../06-01-budget/packing/solver.js
node packing/lab06l/smoke.cjs
~~~

- Default [b02ad84](https://github.com/rullina/sortit/blob/b02ad84/packing/solver.js) calls the real search generator and finish. The optional solver is 8c1ba1417c25b2ffcee308632e3ed79c91c3c38b. The common contract and fixtures are from 7e7e749fd6ae9b3a986a606121af25b2e0b04799. No browser, UI, trip or persistence path is exercised.
- Call solve(input,{ms:50,seed:7,modulePath,onRaw}) with the last two options optional. onRaw receives one record after core replay. modulePath resolves from the working directory. Errors and omissions are separate from physical rejections. A crash returns no placements and a diagnostic. Missing IDs count only when there is a result to audit. An interrupted startup without a best result is a cutoff.
- The core groups pre-contained descendants and propagates mass, fragility and first use. Only measured eligible exterior boxes enter production. Convert mm to cm, grams to kg, first to soon. Rigid single boxes include garments at measured size. No invented folds, shrink, pockets, padding or restraint. Seed 7 is shared. Production itself treats seed 0 as 1.
- Straight insertion restricts the working prism to the centered aperture. Its integer-mm origin is the first legal point. Discard any fractional centimeter at the far edge of the usable floor and report the loss. The solver uses its own 1 cm height map, raster rounding and upright XY turns. Reconstruct the emitted orientation and original mm extents, scale XY by ten and round float Z to mm. Report raster minus measured width, depth and Z residuals. All returned geometry must pass exact replay.
- The raw solver lacks hard fixed-turn, total mass, full support, first-use access and no-overhead fragility checks. Filter its single best result in order with core.canPlace. Record rejected attempts against the retained prefix, then use the common independent replay and leftover accounting. Do not resettle, reorder, retry or search past results. Applied pressure has no effect on these boxes.
- Reserve 10% up to 5 ms for finishing. The generator starts its own clock after preparation. Stop between yields at the shared deadline minus one third of the reserve or 50,000 yields. A cutoff is a timeout even with a usable best-so-far. A normal generator return within budget is eligible. One synchronous yield can overrun. Cap at 64 eligible roots, 4,096 grid cells per floor or item, and 10,000 mm per item dimension or bag height. A floor under one cell on either axis or a cap violation is a grid-limit diagnostic.
- The controlled test changes only the production clock in one isolated process. A simulated pause after nine random trials at 53, 90 or 600 ms under a roughly 495 ms internal budget reproduces the original null gene, null score and silent missing head respectively. The paired budget repair conserves the head. Both still attempt a 201 mm item in 200 mm and allow light loads on fragile and first-use items. The adapter rejects these. The shared real-time smoke test can fail the required clear or exact candidate due to startup, timeout or a forbidden turn. Keep that failure visible. A passing controlled regression run validates the observations only.
