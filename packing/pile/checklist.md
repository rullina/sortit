# W07 · Replay evidence

Run in this folder with Node.js 24. No downloads or build dependencies. Open index.html in a desktop WebGL 2 browser. Run node build.cjs to refresh the embedded meshes and planner layouts from the adjacent transport folder.

1. Run node collapse.cjs for the independent checker and its deliberate failures. See [the original handoff](control.md) for its scope.
2. Run node probe.cjs for the single-shirt trajectory at three speeds. At 1.2 s, the regular-grip right turn moved the marker average 18.15 cm toward the wall. The pile measured 7.99 cm high. Bend was 6.51 cm, lateral spread 12.10 cm, 37 markers touched the support and peak final edge strain was 6.49%. The 0.6 s and 1.8 s runs also passed. This bare-block probe keeps its original 63 markers for compatibility.
3. Run node pile.test.cjs for synthetic release, handoff, personal and control layouts. In the stationary edge release, shirt centre height fell from 12.00 to 1.98 cm. The vertical component of its normalized length axis fell to 0.07.
4. Run node contact.test.cjs for 123 combinations, including 3 resized thin-book controls. In 20,418 saved frames, peak cross-item particle penetration was 0.000084 cm, nonadjacent self-contact error 0.000087 cm, case penetration below 0.000001 cm and wall penetration below 0.000002 cm. A deliberately blocked layout separately confirms detection of infeasible geometry.
5. Run node fold.test.cjs --all for 36,284,280 moving mesh vertex samples in 498 saved poses. The test compares vertices to other particle clouds and the fixed obstacle. It cannot exclude intersection between triangles or between simulation samples.
6. Run python -B contracts/v1/check.py from the repository root and node ../transport/ranking.test.cjs for ranking and replay equivalence.

## How it works

The worker integrates world-space inertia and gravity at 100 steps per simulated second in a rotating, closed rectangular bag. It runs five constraint passes per step. At every 50 Hz output position, an additional projection separates particle contacts and resolves fixed obstacles. Apply the correction to position history as well to avoid adding impulse. Both full replay and ranking use those positions.

Where the measured dimensions support the panel model, folded cotton and sweatshirts have two panels. Compact cotton, denim and folded towels have three. Alternating hinges allow panels to separate and drape. Rolled garments remain bundled. Other shapes use a sheet or a volume lattice. The viewer clips deformed mesh samples against local contact planes. The rigid pouch and bottle use shape matching. A restrained camera remains fixed.

The stiffness and grip settings are assumptions. Compare the tracked paths against filmed dummy trials and vary mesh resolution before relying on the model. The folded garment is not a full sewing pattern. Individual sleeves, fasteners and fabric recovery remain open work.
