# 04 | Greedy corners

Offline synthetic comparison only. Run from the checkout root with Node.

```sh
node packing/lab06l/smoke.cjs
node packing/lab06l/corner.test.cjs
```

Use the centered aperture's lower corner first. At each accepted placement, discard covered points and add the adjacent positive-axis corners. Keep fragile and first-use tops clear. Try each allowed orientation in declaration order. The shared validator enforces the straight descent, load limit, full support and clearance on every step and again on replay.

Try up to four independent greedy passes. Place supporting items before exposed ones by decreasing footprint, then try decreasing volume twice and increasing mass once. Prefer low corners except on the second volume pass, which prefers stacking at the same XY. Keep the first plan with the largest count of placed roots. No random choices. Stop searching at 6,000 placement probes or 80% of the budget to leave time for replay. Timing is cooperative. Scheduling delays can still produce a timeout. Preserve every leftover.

**Counterexample.** A 400 x 300 x 100 mm compartment holds a turnable 300 x 200 x 100 mm box and a fixed 200 x 200 x 100 mm box. The lighter, larger box fits unturned first in every pass, leaving no room for the second. The test verifies both this partial result and a complete witness with the first box turned. A partial result cannot prove impossibility.

Use measured external dimensions in mm and grams, including protective cases. No compression, balance, restraint, transport safety, physical packing or trip status follows from a layout. Withdraw the candidate on any invalid placement, lost identity, covered protected or first-use top, or complete status after timeout. Keep the production path unchanged.
