# 06L deadline audit

Seed 7 · five matched passes · 2400 rows · results SHA-256 25a498efa43734d2b5b1852fab66f6be27573e4d2bc8b8264a165ccd07d7f836

Full counts replay-clean candidates. Strict requires full, no diagnostic or raw identity failure, no timeout, and external solve time strictly below budget before rounding. Late counts full candidates at or above budget. Original results stay unchanged.

## Outcomes and external timing

P95 uses nearest rank over all measured calls. Excess is max(0, elapsed − budget) in ms. Worst case gives the case and pass of the largest excess. Diagnostic counts include raw crashes and identity errors.

| Method | ms | Runs | Full | Strict | Late | Timeout | Diagnostic | Failed checks | P95 ms | P95 excess | Max excess | Worst case |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cut | 50 | 200 | 85 | 85 | 0 | 0 | 0 | 0 | 1.012 | 0 | 0 | – |
| corner | 50 | 200 | 85 | 85 | 0 | 0 | 0 | 0 | 0.860 | 0 | 0 | – |
| tile | 50 | 200 | 105 | 105 | 0 | 0 | 0 | 0 | 1.098 | 0 | 0 | – |
| minimal | 50 | 200 | 80 | 80 | 0 | 0 | 0 | 0 | 0.588 | 0 | 0 | – |
| cut | 1 | 200 | 85 | 85 | 0 | 1 | 0 | 0 | 0.264 | 0 | 0.006 | deadline #2 |
| corner | 1 | 200 | 85 | 85 | 0 | 1 | 0 | 0 | 0.234 | 0 | 0.026 | deadline #4 |
| tile | 1 | 200 | 100 | 100 | 0 | 0 | 0 | 0 | 0.495 | 0 | 0 | – |
| minimal | 1 | 200 | 80 | 80 | 0 | 1 | 0 | 0 | 0.225 | 0 | 0.078 | deadline #4 |
| cut | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.008 | 0.008 | 0.012 | photo #5 |
| corner | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.007 | 0.007 | 0.103 | held-row-50 #3 |
| tile | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.008 | 0.008 | 0.014 | clothing #3 |
| minimal | 0 | 200 | 0 | 0 | 0 | 200 | 0 | 0 | 0.008 | 0.008 | 0.181 | held-row-51 #3 |

## Coverage at 50 ms

Counts are item occurrences over five passes. Placed includes nested descendants once. Coverage includes replay-clean partial and late plans, including timeout prefixes. Unchecked counts all inputs from failed rows. Model checks cannot establish transport safety.

| Method | Suite | Calls | Full / strict | Late | Placed | Of which nested | Left | Unchecked |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cut | core | 80 | 40 / 40 | 0 | 380 | 15 | 90 | 0 |
| cut | held | 120 | 45 / 45 | 0 | 315 | 50 | 160 | 0 |
| corner | core | 80 | 40 / 40 | 0 | 380 | 15 | 90 | 0 |
| corner | held | 120 | 45 / 45 | 0 | 295 | 40 | 180 | 0 |
| tile | core | 80 | 40 / 40 | 0 | 380 | 15 | 90 | 0 |
| tile | held | 120 | 65 / 65 | 0 | 345 | 40 | 130 | 0 |
| minimal | core | 80 | 40 / 40 | 0 | 380 | 15 | 90 | 0 |
| minimal | held | 120 | 40 / 40 | 0 | 310 | 50 | 165 | 0 |

## Stability at 50 ms

Each pass column counts strict completions. The next columns count cases by number of strict passes. Identical counts 5/5 cases with the same ordered placements and nested links every time.

| Method | P1 | P2 | P3 | P4 | P5 | 5/5 | 1–4/5 | 0/5 | Identical |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cut | 17 | 17 | 17 | 17 | 17 | 17 | 0 | 23 | 17 |
| corner | 17 | 17 | 17 | 17 | 17 | 17 | 0 | 23 | 17 |
| tile | 21 | 21 | 21 | 21 | 21 | 21 | 0 | 19 | 21 |
| minimal | 16 | 16 | 16 | 16 | 16 | 16 | 0 | 24 | 16 |

## Cases at 50 ms

Each cell gives full / strict out of five.

| Suite | Case | cut | corner | tile | minimal |
| --- | --- | --- | --- | --- | --- |
| core | v1-clear | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | v1-narrow | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | v1-exact | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | v1-minus-one | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | v1-unknown | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | photo | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | clothing | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | identical | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | adversarial | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | novel | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | nested | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| core | unknown | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | overload | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | fixed-turn | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | no-compression | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| core | deadline | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-tiles-83 | 0 / 0 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | held-tiles-521 | 0 / 0 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | held-tiles-1741 | 0 / 0 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | held-tiles-2579 | 0 / 0 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | held-half-gap | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-half-gap-plus-one | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-opaque-ids | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-nested-gear | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-nested-plus-one | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-fractured | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-unmeasured | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-overfilled-host | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-soft-height | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-missing-strip | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-cross-seam | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-rotated-column | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | held-unknown-rating | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-first-child | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-row-50 | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-row-51 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-child-turn | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-child-fixed | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | held-grandchild-turn | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 |
| held | held-grandchild-fixed | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
