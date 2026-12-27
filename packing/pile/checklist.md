# W07 · Replay evidence

Run in this folder with Node.js 24. No downloads or build dependencies. Open index.html in a desktop WebGL 2 browser. Run node build.cjs to refresh the embedded meshes and planner layouts from the adjacent transport folder.

1. Run node collapse.cjs for the independent checker and its deliberate failures. See [the original handoff](control.md) for its scope.
2. Run node probe.cjs for actual single-shirt trajectories at three rotation speeds. The standard 1.2 s right turn on regular grip moved the marker average 17.81 cm toward the wall. The folded pile spanned 9.96 cm vertically. Bend was 7.01 cm, transverse spread 12.64 cm, 35 markers contacted the wall, and maximum final grid-edge strain was 7.45%. The 0.6 s run also passed. At 1.8 s the shirt spread nearly flat and missed the 2 cm bend criterion. The fixture tests one specific bunched configuration. A flat landing is possible.
3. Run node pile.test.cjs for the six-piece release, eight-piece handoff, wrapped camera and single-shirt fixtures. The test covers 120 combinations including release, opposite 90° turns, inversion, duration and grip. In the standard stationary release, the shirt centre fell from 12.00 to 2.63 cm. The vertical component of its normalized length axis ended at 0.14. Repeating this simulation produced identical snapshots on the same runtime.
4. Run python -B contracts/v1/check.py from repository root. The shared fixture remains read-only.

In 19,920 saved frames no particle escaped the container above numerical tolerance. The maximum measured incursion of a particle envelope into a fixed case was below 0.001 cm. In the 16 regular-grip, standard-duration endpoint checks the largest overlap between particles of different items was about 0.75 cm. These checks do not bound all contacts between samples or prove mesh clearance.

## How it works

A worker runs the solver locally at 100 steps per simulated second, with five position constraint passes per step. Replay stores every second step for 3.3 s. The user controls bag orientation, turn duration and friction. Gravity and inertia act in world space. Particle contacts, restraints and boundaries are solved in the rotating bag frame. The bag is a closed 54 × 24 × 34 cm box with its centre held in place. Release starts at rest. The edge-standing shirt has a prescribed lean and a small initial gap to the support.

The thin folded shirt uses a 9 × 7 material grid with stretch, shear, bending and a small residual curl. Thicker bundles use volumetric lattices with signed tetrahedral volume constraints. Nearby particles resist penetration and tangential slip. A rigid best-fit rotation keeps the bottle and pouch together. The restrained case is a fixed obstacle. Particle mode displays the actual collision samples. The garment surface follows material coordinates. Contacts use simplified proxies and the skin is clipped to the box.

The toppling test is deliberately separate from the packing optimizer. It consumes two read-only examples, never records a real move and cannot establish protection or damage. The folded shirt can bend and bunch. Separate sleeves and individual fabric layers cannot unwind independently. Contact residuals, the friction settings, the rectangular shell, and unmeasured stiffness limit accuracy.

## Next decision

Compare marker trajectories to repeated recordings of a real garment and an inert dummy. Check multiple grip settings and double the grid resolution before using these arrangements to rank placements. Keep the current comparative transport scores independent until that check passes.
