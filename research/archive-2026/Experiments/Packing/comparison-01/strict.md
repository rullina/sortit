# 06L deadline audit

Seed 7 · five matched passes · 4200 rows · results SHA-256 2faed71cdbede39f03f0b5febca0d3ad5cf495ddc1cb43a22beaa6dcd6ee54b9

Full counts replay-clean candidates. Strict requires full, no diagnostic or raw identity failure, no timeout, and external solve time strictly below budget before rounding. Late counts full candidates at or above budget. Original results stay unchanged.

## Outcomes and external timing

P95 uses nearest rank over all measured calls. Excess is max(0, elapsed − budget) in ms. Worst case gives the case and pass of the largest excess. Diagnostic counts include raw crashes and identity errors.

| Method | ms | Runs | Full | Strict | Late | Timeout | Diagnostic | Failed checks | P95 ms | P95 excess | Max excess | Worst case |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production | 50 | 200 | 37 | 37 | 0 | 43 | 21 | 0 | 62.757 | 12.757 | 41.988 | clothing #2 |
| repair | 50 | 200 | 33 | 33 | 0 | 58 | 0 | 0 | 62.714 | 12.714 | 31.097 | held-child-fixed #5 |
| shelf | 50 | 200 | 45 | 45 | 0 | 0 | 0 | 0 | 0.563 | 0 | 0 | – |
| cut | 50 | 200 | 85 | 85 | 0 | 0 | 0 | 0 | 1.691 | 0 | 0 | – |
| corner | 50 | 200 | 85 | 85 | 0 | 0 | 0 | 0 | 1.033 | 0 | 0 | – |
| beam | 50 | 200 | 100 | 100 | 0 | 0 | 0 | 0 | 31.109 | 0 | 0 | – |
| backtrack | 50 | 200 | 90 | 90 | 0 | 0 | 0 | 0 | 29.512 | 0 | 0 | – |
| production | 1 | 200 | 0 | 0 | 0 | 154 | 52 | 0 | 10.942 | 9.942 | 23.246 | held-tiles-2579 #2 |
| repair | 1 | 200 | 0 | 0 | 0 | 177 | 0 | 0 | 10.175 | 9.175 | 22.566 | clothing #3 |
| shelf | 1 | 200 | 45 | 45 | 0 | 0 | 0 | 0 | 0.190 | 0 | 0 | – |
| cut | 1 | 200 | 85 | 85 | 0 | 5 | 0 | 0 | 0.601 | 0 | 19.721 | deadline #3 |
| corner | 1 | 200 | 85 | 85 | 0 | 2 | 0 | 0 | 0.501 | 0 | 12.513 | held-tiles-521 #4 |
| beam | 1 | 200 | 69 | 69 | 0 | 14 | 0 | 0 | 1.134 | 0.134 | 16.009 | clothing #3 |
| backtrack | 1 | 200 | 87 | 87 | 0 | 5 | 0 | 0 | 0.954 | 0 | 1.390 | held-tiles-1741 #4 |
| production | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.024 | 0.024 | 0.056 | v1-clear #5 |
| repair | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.145 | 0.145 | 0.669 | held-fractured #4 |
| shelf | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.016 | 0.016 | 0.022 | photo #1 |
| cut | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.015 | 0.015 | 0.032 | held-unknown-rating #4 |
| corner | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.019 | 0.019 | 0.054 | clothing #1 |
| beam | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.015 | 0.015 | 0.301 | novel #5 |
| backtrack | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.012 | 0.012 | 0.214 | held-rotated-column #3 |

## Coverage at 50 ms

Counts are item occurrences over five passes. Placed includes nested descendants once. Coverage includes replay-clean partial and late plans, including timeout prefixes. Unchecked counts all inputs from failed rows. Model checks cannot establish transport safety.

| Method | Suite | Calls | Full / strict | Late | Placed | Of which nested | Left | Unchecked |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production | core | 80 | 11 / 11 | 0 | 38 | 8 | 432 | 0 |
| production | held | 120 | 26 / 26 | 0 | 170 | 36 | 305 | 0 |
| repair | core | 80 | 9 / 9 | 0 | 50 | 9 | 420 | 0 |
| repair | held | 120 | 24 / 24 | 0 | 221 | 35 | 254 | 0 |
| shelf | core | 80 | 20 / 20 | 0 | 245 | 15 | 225 | 0 |
| shelf | held | 120 | 25 / 25 | 0 | 270 | 50 | 205 | 0 |
| cut | core | 80 | 40 / 40 | 0 | 380 | 15 | 90 | 0 |
| cut | held | 120 | 45 / 45 | 0 | 315 | 50 | 160 | 0 |
| corner | core | 80 | 40 / 40 | 0 | 380 | 15 | 90 | 0 |
| corner | held | 120 | 45 / 45 | 0 | 295 | 40 | 180 | 0 |
| beam | core | 80 | 40 / 40 | 0 | 309 | 15 | 161 | 0 |
| beam | held | 120 | 60 / 60 | 0 | 345 | 50 | 130 | 0 |
| backtrack | core | 80 | 40 / 40 | 0 | 388 | 15 | 82 | 0 |
| backtrack | held | 120 | 50 / 50 | 0 | 320 | 40 | 155 | 0 |

## Stability at 50 ms

Each pass column counts strict completions. The next columns count cases by number of strict passes. Identical counts 5/5 cases with the same ordered placements and nested links every time.

| Method | P1 | P2 | P3 | P4 | P5 | 5/5 | 1–4/5 | 0/5 | Identical |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production | 8 | 7 | 8 | 5 | 9 | 2 | 7 | 31 | 2 |
| repair | 7 | 7 | 7 | 6 | 6 | 4 | 5 | 31 | 4 |
| shelf | 9 | 9 | 9 | 9 | 9 | 9 | 0 | 31 | 9 |
| cut | 17 | 17 | 17 | 17 | 17 | 17 | 0 | 23 | 17 |
| corner | 17 | 17 | 17 | 17 | 17 | 17 | 0 | 23 | 17 |
| beam | 20 | 20 | 20 | 20 | 20 | 20 | 0 | 20 | 20 |
| backtrack | 18 | 18 | 18 | 18 | 18 | 18 | 0 | 22 | 18 |

## Cases at 50 ms

Each cell gives full / strict out of five.

| Suite | Case | production | repair | shelf | cut | corner | beam | backtrack |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| core | v1-clear | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | v1-narrow | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | v1-exact | 4 / 4 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | v1-minus-one | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | v1-unknown | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | photo | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | clothing | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | identical | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | adversarial | 3 / 3 | 1 / 1 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | novel | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | nested | 4 / 4 | 3 / 3 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | unknown | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | overload | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | fixed-turn | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | no-compression | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | deadline | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-tiles-83 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 |
| held | held-tiles-521 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | held-tiles-1741 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | held-tiles-2579 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-half-gap | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-half-gap-plus-one | 4 / 4 | 3 / 3 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-opaque-ids | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-nested-gear | 4 / 4 | 5 / 5 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-nested-plus-one | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-fractured | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-unmeasured | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-overfilled-host | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-soft-height | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-missing-strip | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-cross-seam | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-rotated-column | 0 / 0 | 0 / 0 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-unknown-rating | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-first-child | 4 / 4 | 3 / 3 | 0 / 0 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-row-50 | 4 / 4 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-row-51 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-child-turn | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-child-fixed | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-grandchild-turn | 5 / 5 | 3 / 3 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-grandchild-fixed | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
