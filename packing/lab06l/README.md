# 07 | Corner with a single-layer tiling fallback

Offline lab only. Run from the checkout root in Node 24.24.

```sh
node packing/lab06l/smoke.cjs
node packing/lab06l/corner.test.cjs
node packing/lab06l/tile.test.cjs
```

Corner (48ad5469df05f3c5da65a10c3e143255b9e52502) runs first with its four
greedy orders and 6,000-probe cap. Keep a complete plan. After an incomplete
search with budget left, try to cover the centered aperture's entire integer
floor in one layer. Require equal footprint area, allowed orientations, total
mass within the limit and at most 24 eligible roots. Keep the original plan
unless the fallback places every eligible root. The shared validator
(254fa3ae03965cdd7be2546b432f87dce3284f33) checks each placement and replays
the result. Unknown contents can still leave the manifest unresolved.

Track the first free Y along runs of X. Cover the leftmost lowest cell, try
remaining distinct shape options by decreasing area, then backtrack. Check
whether remaining widths can span each lowest gap and remaining depths can
span every open column. These subset-sum filters skip spans over 8,192 mm.
No raster or coordinate scan is required. The fallback stops after 8,192
orientation probes. Both searches share the original 80% cutoff within one
50 ms call, leaving time for replay. Timing is cooperative. Count any external
elapsed time of 50 ms or more as late, even on internal success.

Tests include a five-piece windmill, fixed turns, same-area traps, nested
fragile contents, overweight loads, odd opening margins and large coordinates.
A separate occupancy grid checks all 179 equal-area multisets of up to five
pieces from a ten-entry catalog on a 5 x 4 floor. This covers a small domain.

**Known miss.** A 400 x 300 floor can hold a turnable 300 x 200 box beside
a fixed 200 x 200 box after turning the first. Corner leaves one out and
their footprints leave slack, so the fallback skips it. See corner.test.cjs.
Partial results cannot prove impossibility. The trial uses measured protective
envelopes in mm and mass in grams. No compression, restraint, transport
safety, or physical loading is inferred. Reject on invalid replay, missing
identity, covered fragile or first-use item, or timeout counted as a fit.
