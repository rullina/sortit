# Sortit v2 — independent study

Historical benchmark with synthetic data. Evidence is in results/. Reproduce in a separate copy because runs overwrite results. npm dependencies are pinned in package-lock.json. No node_modules bundled. Use Node 24.24.0 and installed Chrome (observed 160.0.8195.44). The reference machine used Windows on i5-13500, RTX 3060 12288 MiB, 32 GiB. No GPU timing claim. No model weights. No product edits.

## Reproduction

Run in this directory in PowerShell. Dependency installation requires access to the npm registry. The browser tests use disposable contexts and synthetic inputs only.

```
npm.cmd ci --ignore-scripts --no-audit --no-fund
node drop.mjs
node edges.mjs
node rest.mjs
node screen.cjs
node warm.cjs
node steady.cjs
node mobile.mjs ../../../inventory/index.js
node check.cjs
```

The mobile harness now reads the repository module by default. To reproduce the recorded mobile benchmark, give it the path to inventory/index.js from rullina/sortit e2aa9553a622c2154d2e4853866c7b3222993e78. Later revisions can differ. Use that revision for the original repository checks as well. From its root run the following commands.

```
node --test inventory/index.test.js scene/arrange.test.js scene/variants.test.js scene/shoot.test.js
node packing/pile/shake.test.cjs
node packing/transport/ranking.test.cjs
```

## Scope

- drop.mjs uses Jolt convex radius 1 mm. Samples every fourth step. edges.mjs is the main controlled series with sharp boxes and sampling at 60 Hz at either step rate. Production candidates require separate calibration. Rest control uses only the lower cube. In rest.json x is initial centre height in mm. Elsewhere x is top horizontal offset in mm. rep indexes five repeats per combination after an excluded 120 Hz warmup per engine. Solver order alternates per repeat.
- Each moving body is 200 mm cubed at density 125 kg/m³. Initial vertical centres 102 and 650 mm. Fixed floor. peak is largest sampled horizontal displacement of the bottom centre in mm. ms includes sampling and the two-second step loop, excluding snapshots, world construction and disposal. undo/redo are maximum absolute differences in the 13 exposed components per body (position, quaternion, linear and angular velocity in engine units), not full memory comparisons. Jolt restores into the same world. Rapier restores a new world. Defaults beyond explicitly assigned properties can differ. The 210 mm offset is a sensitivity case. No solver is a ground truth.
- screen.cjs is the cold run. warm.cjs adds 450 ms and one redraw. steady.cjs adds eight animation-frame redraws per pose except during the pointer interference check. Fixed target area, common event logic and data. No native gizmo benchmark. Raw pixel checks use PNG decoding in check.cjs for undo. Do not compare absolute materials across engines. Render timing and frame output can vary across machines.
- mobile.mjs binds only to loopback on a temporary port. Simulated client, foreground retry, a tiny placeholder PNG in localStorage, synthetic event. First POST commits then returns 503. No real photo storage, lock/resume or native phone was tested. Chronology tests use the actual project module directly. No UI exploit or confirmed real-world data loss.
- check.cjs counts pixels, aggregates dynamics, enumerates identical visible feature vectors with different histories, and generates artificial orthographic measurements. No accuracy claim for computer vision. Synthetic history distribution is deliberately balanced. No trained recognizer, depth camera, physical sample or cloud service was evaluated.
- The report is frozen at first measurement. Re-running tests changes timings, not the original report. Use the archived HTML report for the bibliography. Run node build.cjs to rebuild the report from the fixtures. Output charts round displayed numbers only.
