# Bounded beam trial

Run from the checkout root with Node 24.

    node packing/lab06l/smoke.cjs
    node packing/lab06l/beam.test.cjs

Call solve(input,{ms:50,seed:7}) from solver.cjs. This deterministic search ignores seed. Core owns validation, normalization and replay. Every placement is an integer-mm proposal using the measured exterior. XY rotation needs explicit permission. Child mass and access constraints follow the host. Access means unobstructed vertical removal through the aperture. This model cannot verify hand clearance, cushioning, restraint, deformation or real transport safety.

[Standalone transport](../transport/solver.js) provides a precedent for comparing prefixes. This separate experiment keeps four layouts per depth, two for more than 16 eligible roots. At each step try skipping or loading the next root on faces aligned to existing boxes, aperture edges or selected center positions. Keep the most roots, then most first-use roots. Prefer continuous footprints and low peaks during expansion. Rank equal-coverage finalists by four times horizontal mass offset divided by the floor diagonal plus mass height divided by the compartment height. Approximate each loaded host's mass at its exterior center.

Try support-capable items before fragile and first-use items, in descending footprint order. Retry by descending volume then ascending mass if incomplete. Stop after a complete eligible layout, 24,000 origins or 85% of the time allowance. Search the first 128 individually placeable roots. Core accounts for every other ID and applies the full elapsed deadline including replay. A scheduling pause can still cause timeout. A complete prefix after timeout stays a timeout.

## Counterexample and limits

The test gives a legal five-tile pinwheel in a 10 × 10 × 1 mm compartment. All three orders start with the 6 × 6 mm center tile but none tries its required (1,1) origin. Only four tiles load. A partial plan cannot establish infeasibility. Preserve both the witness and the miss in future comparisons.

The initial wider beam sometimes timed out even with a full photo layout. The narrower beam completed photo and clothing in a subsequent 50 ms smoke run. Shared host timing varies. Use matched repetitions before drawing performance conclusions. The controlled-clock test checks deterministic coverage, the counterexample, deadline reserve and expiry. Smoke uses actual elapsed time.

Keep this branch isolated. Reject any suggestion with failed replay, a lost ID, a timeout called complete, inferred compression or a readiness side effect. Retain the simpler baseline if repeated trials show no coverage or access gain.
