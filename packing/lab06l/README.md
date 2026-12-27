# Bounded depth-first packing trial

Run from the checkout root with Node 24.

```sh
node packing/lab06l/smoke.cjs
node packing/lab06l/backtrack.test.cjs
```

Call `solve(input,{ms:50,seed:7})` in `solver.cjs`. The seed is accepted for comparison. Search order is deterministic, elapsed time is machine-dependent. Shared validation and fixtures come from 7e7e749fd6ae9b3a986a606121af25b2e0b04799.

The objective is the count of eligible outer boxes. Try full-span supports and broad footprints early, leaving first-use and fragile surfaces clear. Enumerate permitted orientations at aperture edges and existing footprint edges. Drop to the highest overlapping top. The common validator checks every extension and replays the final prefix.

Depth-first search undoes the last choice and explores alternatives in item order, position and orientation. Each path has a budget for deviations from preferred moves. Start at zero and increase to eight. Prune equal shapes with identical constraints at the same node. Count the lightest and smallest remaining boxes that could fit separately. The tighter count bounds the branch. Subtract the entire column above fragile and first-use footprints when computing remaining volume.

Search considers up to 128 individually feasible outer boxes in input order and 60,000 position probes. It stops early at 85% of the requested time to leave room for replay. These are cooperative limits. The shared wrapper lists leftovers and suppresses completion at expiry. A partial result cannot prove infeasibility. Neither balance nor total nested IDs is optimized. No folding, restraint, transport or physical packing claim.

## Counterexample and checks

At 50 ms and seed 7, the rotation trap required turning the first item. The one-ring layout required changing the first item. Both completed. Two rings placed eight of nine despite a legal nine-box witness replayed by the test. Keep the witness for future comparisons. The stress fixture placed 32 of 36 in five local passes. Photo, clothing, identical, adversarial, novel, nested and both passable v1 openings completed in all five. Deadline results can vary. Reject any change that loses an ID, mutates a manifest, fails replay or claims completion on timeout. This branch has no production caller.
