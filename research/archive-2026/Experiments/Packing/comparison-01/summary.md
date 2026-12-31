# 06L matched comparison

2026-12-27T15:25:19.734Z to 2026-12-27T15:25:48.444Z · seed 7 · 5 passes · 4200 rows · 0 failed checks · verified pins

Candidate counts require clean replay. Timeouts do not establish impossibility. Timing includes solve and internal validation. Shared host, no speed verdict.

## All outcomes

| Method | ms | Calls | Candidate | Partial | Unresolved | Timeout | Invalid | Error rows | Wall median ms | Over budget |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production | 50 | 200 | 37 | 82 | 38 | 43 | 0 | 0 | 46.047 | 35 |
| repair | 50 | 200 | 33 | 71 | 38 | 58 | 0 | 0 | 46.620 | 39 |
| shelf | 50 | 200 | 45 | 115 | 40 | 0 | 0 | 0 | 0.080 | 0 |
| cut | 50 | 200 | 85 | 75 | 40 | 0 | 0 | 0 | 0.112 | 0 |
| corner | 50 | 200 | 85 | 75 | 40 | 0 | 0 | 0 | 0.087 | 0 |
| beam | 50 | 200 | 100 | 60 | 40 | 0 | 0 | 0 | 0.207 | 0 |
| backtrack | 50 | 200 | 90 | 70 | 40 | 0 | 0 | 0 | 0.089 | 0 |
| production | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.004 | 200 |
| repair | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.034 | 200 |
| shelf | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.004 | 200 |
| cut | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.004 | 200 |
| corner | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.005 | 200 |
| beam | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.004 | 200 |
| backtrack | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.003 | 200 |
| production | 1 | 200 | 0 | 20 | 26 | 154 | 0 | 0 | 1.137 | 143 |
| repair | 1 | 200 | 0 | 0 | 23 | 177 | 0 | 0 | 1.147 | 178 |
| shelf | 1 | 200 | 45 | 115 | 40 | 0 | 0 | 0 | 0.040 | 0 |
| cut | 1 | 200 | 85 | 70 | 40 | 5 | 0 | 0 | 0.072 | 5 |
| corner | 1 | 200 | 85 | 73 | 40 | 2 | 0 | 0 | 0.053 | 2 |
| beam | 1 | 200 | 69 | 77 | 40 | 14 | 0 | 0 | 0.092 | 15 |
| backtrack | 1 | 200 | 87 | 68 | 40 | 5 | 0 | 0 | 0.049 | 5 |

## Complete suggestions at 50 ms

Each cell gives clean completions out of 5 attempts.

| Suite | Case | production | repair | shelf | cut | corner | beam | backtrack |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| core | v1-clear | 0 | 0 | 5 | 5 | 5 | 5 | 5 |
| core | v1-narrow | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| core | v1-exact | 4 | 5 | 5 | 5 | 5 | 5 | 5 |
| core | v1-minus-one | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| core | v1-unknown | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| core | photo | 0 | 0 | 0 | 5 | 5 | 5 | 5 |
| core | clothing | 0 | 0 | 0 | 5 | 5 | 5 | 5 |
| core | identical | 0 | 0 | 5 | 5 | 5 | 5 | 5 |
| core | adversarial | 3 | 1 | 0 | 5 | 5 | 5 | 5 |
| core | novel | 0 | 0 | 0 | 5 | 5 | 5 | 5 |
| core | nested | 4 | 3 | 5 | 5 | 5 | 5 | 5 |
| core | unknown | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| core | overload | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| core | fixed-turn | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| core | no-compression | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| core | deadline | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-tiles-83 | 0 | 0 | 0 | 0 | 0 | 5 | 5 |
| held | held-tiles-521 | 0 | 0 | 0 | 0 | 0 | 5 | 0 |
| held | held-tiles-1741 | 0 | 0 | 0 | 0 | 0 | 5 | 0 |
| held | held-tiles-2579 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-half-gap | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-half-gap-plus-one | 4 | 3 | 5 | 5 | 5 | 5 | 5 |
| held | held-opaque-ids | 0 | 0 | 5 | 5 | 5 | 5 | 5 |
| held | held-nested-gear | 4 | 5 | 0 | 5 | 5 | 5 | 5 |
| held | held-nested-plus-one | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-fractured | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-unmeasured | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-overfilled-host | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-soft-height | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-missing-strip | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-cross-seam | 0 | 0 | 0 | 5 | 5 | 5 | 5 |
| held | held-rotated-column | 0 | 0 | 0 | 5 | 5 | 5 | 5 |
| held | held-unknown-rating | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-first-child | 4 | 3 | 0 | 5 | 5 | 5 | 5 |
| held | held-row-50 | 4 | 5 | 5 | 5 | 5 | 5 | 5 |
| held | held-row-51 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-child-turn | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| held | held-child-fixed | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| held | held-grandchild-turn | 5 | 3 | 5 | 5 | 5 | 5 | 5 |
| held | held-grandchild-fixed | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## Process samples at 50 ms

Medians except peak. Cold means first solve (v1-clear). Later cases differ, so the difference cannot isolate warm-up. Memory in MiB. Peak is the largest process high-water sample. Host busy spans all budgets.

| Method | First ms | Later ms | CPU ms | RSS in/out | Heap used in/out | Peak RSS | Host busy % |
| --- | --- | --- | --- | --- | --- | --- | --- |
| production | 9.779 | 46.064 | 62.000 | 62.975 / 63.164 | 9.336 / 9.469 | 81.30 | 100.000 |
| repair | 48.176 | 46.528 | 62.000 | 62.061 / 62.344 | 9.553 / 9.724 | 79.74 | 100.000 |
| shelf | 2.270 | 0.078 | 0.000 | 44.066 / 44.145 | 6.777 / 6.811 | 47.84 | 100.000 |
| cut | 2.689 | 0.111 | 0.000 | 48.139 / 48.260 | 6.658 / 6.793 | 52.41 | 100.000 |
| corner | 2.717 | 0.085 | 0.000 | 46.781 / 46.840 | 6.805 / 6.844 | 50.77 | 100.000 |
| beam | 3.079 | 0.199 | 0.000 | 52.844 / 52.846 | 6.763 / 6.795 | 61.05 | 100.000 |
| backtrack | 2.810 | 0.085 | 0.000 | 47.342 / 47.418 | 6.543 / 6.588 | 52.32 | 100.000 |

## Raw baseline diagnostics

Counts are calls, not items. Categories can overlap. Raw issues are separate from final replay errors.

| Method | ms | Crash | Cutoff | Timeout | Missing / duplicate | Rejected | Raster delta | Filtered diagnostic |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production | 50 | 21 | 42 | 0 | 0 | 37 | 28 | 21 |
| production | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| production | 1 | 52 | 121 | 0 | 0 | 0 | 0 | 52 |
| repair | 50 | 0 | 58 | 0 | 0 | 53 | 50 | 0 |
| repair | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| repair | 1 | 0 | 174 | 1 | 0 | 8 | 43 | 0 |

## Photo and clothing at 50 ms

Median estimated coordinates from the lower corner for complete suggestions only. Nested grams use the host center. Horizontal offsets use the internal floor center. These estimates do not establish stability or transport safety.

| Case | Method | Complete | Mass g | Center XYZ mm | Horizontal offset mm |
| --- | --- | --- | --- | --- | --- |
| photo | production | 0 | – | –, –, – | – |
| photo | repair | 0 | – | –, –, – | – |
| photo | shelf | 0 | – | –, –, – | – |
| photo | cut | 5 | 2780.000 | 158.777, 132.266, 58.435 | 54.206 |
| photo | corner | 5 | 2780.000 | 209.281, 113.489, 50.594 | 36.518 |
| photo | beam | 5 | 2780.000 | 199.838, 149.550, 51.025 | 10.172 |
| photo | backtrack | 5 | 2780.000 | 158.507, 109.730, 61.205 | 65.369 |
| clothing | production | 0 | – | –, –, – | – |
| clothing | repair | 0 | – | –, –, – | – |
| clothing | shelf | 0 | – | –, –, – | – |
| clothing | cut | 5 | 2205.000 | 193.073, 143.537, 71.293 | 53.874 |
| clothing | corner | 5 | 2205.000 | 219.649, 142.880, 65.578 | 33.907 |
| clothing | beam | 5 | 2205.000 | 265.816, 165.669, 64.218 | 26.177 |
| clothing | backtrack | 5 | 2205.000 | 182.778, 154.104, 73.345 | 59.389 |
