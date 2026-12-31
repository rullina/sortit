# Which packing method to try

**Try Minimal first for an ordinary mixed bag with fragile gear.** Two of three independent reviewers chose it. The third chose Corner, which put all exterior photo items on the floor. Both finished the 2,780 g photography load and the 2,205 g clothing load in all five 50 ms passes. Minimal adds a direct protection rule to Cut. It keeps fragile equipment off any soft column below it. Cut placed the protected head on cables in all five runs. Geometric contact cannot establish support strength.

**Use Tile as a separate exact-floor experiment.** On the untouched holdout, Tile and Beam each completed 85/110 witnessed attempts at 50 ms. Tile completed 45/50 exact floor trials against Beam’s 25. Beam completed 60/60 across slack, layered and nested loads against Tile’s 40. Minimal finished 80/110. No method completed an impossible holdout. The repeated 12-piece win was achieved after the example became known. The follow-up therefore does not establish general superiority.

## What would change this decision?

- Minimal refuses even a protected lid on a soft pad. In the follow-up it gave up five geometric completions on that single case. Revisit only with verified support conditions. Reject any unverified load on a fragile item or obstruction over first-use gear.
- Tile uses a bounded search only if exterior footprints exactly cover the usable floor and at most 24 roots are eligible. Otherwise its corner-placement strategy can leave a critical item out. Beam missed five witnessed holdout layouts and Tile missed five others with H05 in common. Never call an incomplete search proof of impossibility.
- Keep the current application separate. A wrong ID, suppressed unknown, stale reading, omitted child, late success, incorrect opening, unsupported placement or inferred trip event disqualifies a method. Fall back to explicit outstanding IDs and manual checks. Require independent application tests before any use in a trip.

## Check the evidence offline

Extract the entire folder and open **index.html** in a desktop browser. JavaScript is needed for the step replay and clothing experiment. The paired diagram and gallery also work without it. No installation is needed to view the evidence. Item IDs are synthetic. The long tile manifest scrolls. The highlighted step, active row and details distinguish the active part. Details also show raw issues hidden by geometric filtering.

The three assessments cover the two displayed batches. Reviewers worked independently without the fresh holdout. Their earlier references to pending evidence are preserved. The independent holdout page supplies the subsequent test. The nine-method gallery uses pass 1, seed 7 and a 50 ms budget. A partial or timed-out plan may contain legal positions. Neither qualifies as a complete suggestion.

Optional audit with Node 24.24 from this folder uses `node records/verify.cjs`. It replays 8,520 saved outputs, checks holdout input and proof hashes, and prints complete counts and 41,265 item occurrences across the three separate runs. It does not rerun the solvers or reproduce elapsed times. The records directory contains sanitized JSON with full input IDs, placements, nested links, leftovers, statuses, measurements and selected raw diagnostics. Errors are shortened to remove local paths. Each sourceSha256 identifies the original private measurement file before sanitization. SHA256SUMS.txt covers the distributed files. versions.txt gives exact source commits.

The two control runs use the original and deadline-repaired modules under a common adapter. The native grid rounds geometry to centimetres, can rotate a fixed object and does not enforce the same aggregate load. The adapter converts to millimetres and rejects illegal steps without searching again. A final replay pass can follow a native failure. On the original 50 ms sample the native solver crashed 21 times and the repair had no crashes. Both missed the requested example loads under this short budget. An isolated 201 mm box in a 200 mm opening exposed a raw grid false fit on both versions. The replay blocked it.

No timing result proves a hardware advantage. Tests ran on a shared Windows host with variable load. One isolated solver process per method and pass used a 128 MiB V8 old-space cap and a 45-second process cutoff. The individual deadlines are cooperative. Reported RSS includes imports, previous calls and allocator behavior. No test establishes real human use, cushioning, transport safety, closure or automatic readiness.
