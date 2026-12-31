# 06L independent holdout

2026-12-27T16:03:53.572Z to 2026-12-27T16:04:08.485Z · seed 7 · 5 passes · 1920 rows · 0 failed checks · verified pins

Candidate counts require clean replay. Timeouts do not establish impossibility. Timing includes solve and internal validation. Shared host, no speed verdict.

## All outcomes

| Method | ms | Calls | Candidate | Partial | Unresolved | Timeout | Invalid | Error rows | Wall median ms | Over budget |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| beam | 50 | 160 | 85 | 75 | 0 | 0 | 0 | 0 | 0.456 | 0 |
| tile | 50 | 160 | 85 | 75 | 0 | 0 | 0 | 0 | 0.143 | 0 |
| minimal | 50 | 160 | 80 | 80 | 0 | 0 | 0 | 0 | 0.138 | 0 |
| repair | 50 | 160 | 4 | 60 | 0 | 96 | 0 | 0 | 48.781 | 50 |
| beam | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.005 | 160 |
| tile | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.004 | 160 |
| minimal | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.004 | 160 |
| repair | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.030 | 160 |
| beam | 1 | 160 | 61 | 93 | 0 | 6 | 0 | 0 | 0.381 | 6 |
| tile | 1 | 160 | 77 | 81 | 0 | 2 | 0 | 0 | 0.096 | 2 |
| minimal | 1 | 160 | 79 | 76 | 0 | 5 | 0 | 0 | 0.087 | 5 |
| repair | 1 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 2.405 | 160 |

## Complete suggestions at 50 ms

Each cell gives clean completions out of 5 attempts.

| Suite | Case | beam | tile | minimal | repair |
| --- | --- | --- | --- | --- | --- |
| held | H01 | 5 | 5 | 5 | 0 |
| held | H02 | 5 | 5 | 0 | 0 |
| held | H03 | 0 | 5 | 0 | 0 |
| held | H04 | 5 | 5 | 0 | 0 |
| held | H05 | 0 | 0 | 0 | 0 |
| held | H06 | 5 | 5 | 5 | 0 |
| held | H07 | 0 | 5 | 0 | 0 |
| held | H08 | 5 | 5 | 5 | 0 |
| held | H09 | 0 | 5 | 5 | 0 |
| held | H10 | 0 | 5 | 5 | 0 |
| held | H11 | 5 | 5 | 5 | 0 |
| held | H12 | 5 | 5 | 5 | 4 |
| held | H13 | 5 | 5 | 5 | 0 |
| held | H14 | 5 | 0 | 0 | 0 |
| held | H15 | 5 | 0 | 5 | 0 |
| held | H16 | 5 | 5 | 5 | 0 |
| held | H17 | 5 | 5 | 5 | 0 |
| held | H18 | 5 | 0 | 5 | 0 |
| held | H19 | 5 | 5 | 5 | 0 |
| held | H20 | 5 | 5 | 5 | 0 |
| held | H21 | 5 | 0 | 5 | 0 |
| held | H22 | 5 | 5 | 5 | 0 |
| held | H23 | 0 | 0 | 0 | 0 |
| held | H24 | 0 | 0 | 0 | 0 |
| held | H25 | 0 | 0 | 0 | 0 |
| held | H26 | 0 | 0 | 0 | 0 |
| held | H27 | 0 | 0 | 0 | 0 |
| held | H28 | 0 | 0 | 0 | 0 |
| held | H29 | 0 | 0 | 0 | 0 |
| held | H30 | 0 | 0 | 0 | 0 |
| held | H31 | 0 | 0 | 0 | 0 |
| held | H32 | 0 | 0 | 0 | 0 |

## Process samples at 50 ms

Medians except peak. Cold means first solve (H01). Later cases differ, so the difference cannot isolate warm-up. Memory in MiB. Peak is the largest process high-water sample. Host busy spans all budgets.

| Method | First ms | Later ms | CPU ms | RSS in/out | Heap used in/out | Peak RSS | Host busy % |
| --- | --- | --- | --- | --- | --- | --- | --- |
| beam | 4.113 | 0.436 | 0.000 | 50.023 / 50.365 | 6.935 / 6.937 | 66.75 | 100.000 |
| tile | 2.920 | 0.139 | 0.000 | 48.570 / 48.596 | 6.785 / 6.832 | 51.33 | 100.000 |
| minimal | 3.300 | 0.126 | 0.000 | 46.734 / 46.900 | 6.313 / 6.347 | 48.75 | 100.000 |
| repair | 51.351 | 48.751 | 62.000 | 64.332 / 65.115 | 9.608 / 9.704 | 91.62 | 100.000 |

## Raw baseline diagnostics

Counts are calls, not items. Categories can overlap. Raw issues are separate from final replay errors.

| Method | ms | Crash | Cutoff | Timeout | Missing / duplicate | Rejected | Raster delta | Filtered diagnostic |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| repair | 50 | 0 | 95 | 0 | 0 | 51 | 140 | 0 |
| repair | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| repair | 1 | 0 | 157 | 0 | 0 | 0 | 136 | 0 |

## Photo and clothing at 50 ms

Median estimated coordinates from the lower corner for complete suggestions only. Nested grams use the host center. Horizontal offsets use the internal floor center. These estimates do not establish stability or transport safety.

| Case | Method | Complete | Mass g | Center XYZ mm | Horizontal offset mm |
| --- | --- | --- | --- | --- | --- |
