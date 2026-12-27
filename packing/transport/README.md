# Sortit · Packing and transport

Open [the illustrated report](report.html) or [the planner](Sortit%20Pack.html) from a downloaded checkout in a WebGL 2 browser. Both work offline. Open the planner's second tab to compare the current load. Select a test cell to play an impact or a compression. The bench in the header uses a fixed demonstration stack with a wheel. It does not change the ranking.

The handoff example excludes the camera. Personal carry needs a closed, restrained case, a single reserved wrap and an unloaded top. Testing overload never grants permission to stack baggage on the kit. These synthetic examples do not predict damage, prove optimality or record an item as actually packed.

Open [the cloth close-up](Sortit%20Pack.html#cloth) to scrub the two stages of garment deformation. Select another textile in the results or return to the whole bag. See [the next experiments](NEXT.md) and [the turnover rules](tumble.md). Open [the inversion replay](Sortit%20Pack.html#roll) to scrub from the original arrangement through settling to impact.

The report embeds stills from the sample scene. Run `node refresh.cjs` to replace its 3D code after a planner update. Recheck the stills and captions if the fixture changes.

## Reproduce with Node.js 24

Run in this directory. No packages or network required.

```sh
node ../pile/build.cjs
node make.cjs
node ranking.test.cjs
node refresh.cjs
node cloth.test.cjs
node tumble.test.cjs
node speed.test.cjs
node transport.test.cjs
node pressure.test.cjs
node boundaries.test.cjs
node guard.test.cjs
node manifest/test.mjs
```

- [Model and assumptions](transport.md) covers projected stacks, force balance, drop energy and scoring. Geometry, mass and hard constraints remain mandatory. The browser applies [four additional pile simulations per finalist](INTEGRATION.md) before recommending a layout. Use Replay pile to open the exact proposed layout.
- [Packing requirements](notes/Packing%20requirements.md), [camera references](notes/Camera%20research.md), [case calibration](notes/Case%20compression.md) and [textile calibration](notes/Textile%20compression.md) distinguish evidence from chosen constants.
- [Arrival trade-off](notes/arrival.md) and the manifest round trip are independent experiments. The manifest is not connected to real inventory. The fixed opening fixture checks 100 mm and 70 mm openings using a synthetic protected part.
- Historical audits found a misplaced opening check, a floating-point edge rejection and trust in supplied shape metadata. The current tests cover those cases under the newer camera profile. Old claims about camera orientation and old dimensions do not carry over.

Three.js 0.160.1 matches the study pin and ships with its MIT notice. Manrope ships with its OFL notice. The builder embeds both notices. The scene, geometry and sample items are synthetic. No personal media, floor plans or location history are included.
