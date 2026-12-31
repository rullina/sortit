# 06L supplementary comparison

2026-12-27T15:38:30.239Z to 2026-12-27T15:38:32.264Z · seed 7 · 5 passes · 2400 rows · 0 failed checks · verified pins

Candidate counts require clean replay. Timeouts do not establish impossibility. Timing includes solve and internal validation. Shared host, no speed verdict.

## All outcomes

| Method | ms | Calls | Candidate | Partial | Unresolved | Timeout | Invalid | Error rows | Wall median ms | Over budget |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cut | 50 | 200 | 85 | 75 | 40 | 0 | 0 | 0 | 0.059 | 0 |
| corner | 50 | 200 | 85 | 75 | 40 | 0 | 0 | 0 | 0.044 | 0 |
| tile | 50 | 200 | 105 | 55 | 40 | 0 | 0 | 0 | 0.050 | 0 |
| minimal | 50 | 200 | 80 | 80 | 40 | 0 | 0 | 0 | 0.049 | 0 |
| cut | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.002 | 200 |
| corner | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.002 | 200 |
| tile | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.002 | 200 |
| minimal | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.002 | 200 |
| cut | 1 | 200 | 85 | 74 | 40 | 1 | 0 | 0 | 0.031 | 1 |
| corner | 1 | 200 | 85 | 74 | 40 | 1 | 0 | 0 | 0.028 | 1 |
| tile | 1 | 200 | 100 | 60 | 40 | 0 | 0 | 0 | 0.028 | 0 |
| minimal | 1 | 200 | 80 | 79 | 40 | 1 | 0 | 0 | 0.030 | 2 |

## Complete suggestions at 50 ms

Each cell gives clean completions out of 5 attempts.

| Suite | Case | cut | corner | tile | minimal |
| --- | --- | --- | --- | --- | --- |
| core | v1-clear | 5 | 5 | 5 | 5 |
| core | v1-narrow | 0 | 0 | 0 | 0 |
| core | v1-exact | 5 | 5 | 5 | 5 |
| core | v1-minus-one | 0 | 0 | 0 | 0 |
| core | v1-unknown | 0 | 0 | 0 | 0 |
| core | photo | 5 | 5 | 5 | 5 |
| core | clothing | 5 | 5 | 5 | 5 |
| core | identical | 5 | 5 | 5 | 5 |
| core | adversarial | 5 | 5 | 5 | 5 |
| core | novel | 5 | 5 | 5 | 5 |
| core | nested | 5 | 5 | 5 | 5 |
| core | unknown | 0 | 0 | 0 | 0 |
| core | overload | 0 | 0 | 0 | 0 |
| core | fixed-turn | 0 | 0 | 0 | 0 |
| core | no-compression | 0 | 0 | 0 | 0 |
| core | deadline | 0 | 0 | 0 | 0 |
| held | held-tiles-83 | 0 | 0 | 5 | 0 |
| held | held-tiles-521 | 0 | 0 | 5 | 0 |
| held | held-tiles-1741 | 0 | 0 | 5 | 0 |
| held | held-tiles-2579 | 0 | 0 | 5 | 0 |
| held | held-half-gap | 0 | 0 | 0 | 0 |
| held | held-half-gap-plus-one | 5 | 5 | 5 | 5 |
| held | held-opaque-ids | 5 | 5 | 5 | 5 |
| held | held-nested-gear | 5 | 5 | 5 | 5 |
| held | held-nested-plus-one | 0 | 0 | 0 | 0 |
| held | held-fractured | 0 | 0 | 0 | 0 |
| held | held-unmeasured | 0 | 0 | 0 | 0 |
| held | held-overfilled-host | 0 | 0 | 0 | 0 |
| held | held-soft-height | 0 | 0 | 0 | 0 |
| held | held-missing-strip | 0 | 0 | 0 | 0 |
| held | held-cross-seam | 5 | 5 | 5 | 5 |
| held | held-rotated-column | 5 | 5 | 5 | 0 |
| held | held-unknown-rating | 0 | 0 | 0 | 0 |
| held | held-first-child | 5 | 5 | 5 | 5 |
| held | held-row-50 | 5 | 5 | 5 | 5 |
| held | held-row-51 | 0 | 0 | 0 | 0 |
| held | held-child-turn | 5 | 5 | 5 | 5 |
| held | held-child-fixed | 0 | 0 | 0 | 0 |
| held | held-grandchild-turn | 5 | 5 | 5 | 5 |
| held | held-grandchild-fixed | 0 | 0 | 0 | 0 |

## Process samples at 50 ms

Medians except peak. Cold means first solve (v1-clear). Later cases differ, so the difference cannot isolate warm-up. Memory in MiB. Peak is the largest process high-water sample. Host busy spans all budgets.

| Method | First ms | Later ms | CPU ms | RSS in/out | Heap used in/out | Peak RSS | Host busy % |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cut | 1.433 | 0.056 | 0.000 | 49.010 / 49.102 | 6.497 / 6.553 | 50.66 | 47.147 |
| corner | 1.501 | 0.043 | 0.000 | 47.871 / 47.979 | 6.804 / 6.835 | 49.03 | 41.226 |
| tile | 0.786 | 0.049 | 0.000 | 49.238 / 49.918 | 7.207 / 7.235 | 52.56 | 53.128 |
| minimal | 1.328 | 0.048 | 0.000 | 46.416 / 46.443 | 6.650 / 6.788 | 48.72 | 50.188 |

## Raw baseline diagnostics

Counts are calls, not items. Categories can overlap. Raw issues are separate from final replay errors.

| Method | ms | Crash | Cutoff | Timeout | Missing / duplicate | Rejected | Raster delta | Filtered diagnostic |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Photo and clothing at 50 ms

Median estimated coordinates from the lower corner for complete suggestions only. Nested grams use the host center. Horizontal offsets use the internal floor center. These estimates do not establish stability or transport safety.

| Case | Method | Complete | Mass g | Center XYZ mm | Horizontal offset mm |
| --- | --- | --- | --- | --- | --- |
| photo | cut | 5 | 2780.000 | 158.777, 132.266, 58.435 | 54.206 |
| photo | corner | 5 | 2780.000 | 209.281, 113.489, 50.594 | 36.518 |
| photo | tile | 5 | 2780.000 | 209.281, 113.489, 50.594 | 36.518 |
| photo | minimal | 5 | 2780.000 | 208.004, 98.363, 59.335 | 51.675 |
| clothing | cut | 5 | 2205.000 | 193.073, 143.537, 71.293 | 53.874 |
| clothing | corner | 5 | 2205.000 | 219.649, 142.880, 65.578 | 33.907 |
| clothing | tile | 5 | 2205.000 | 219.649, 142.880, 65.578 | 33.907 |
| clothing | minimal | 5 | 2205.000 | 193.073, 154.422, 67.664 | 49.446 |
