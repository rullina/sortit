# 06L deadline audit

Seed 7 · five matched passes · 1920 rows · results SHA-256 af43ce33d21d50bc3c1407538f14b7119ad34786d59d69726ab2b089966753ca

Full counts replay-clean candidates. Strict requires full, no diagnostic or raw identity failure, no timeout, and external solve time strictly below budget before rounding. Late counts full candidates at or above budget. Original results stay unchanged.

## Outcomes and external timing

P95 uses nearest rank over all measured calls. Excess is max(0, elapsed − budget) in ms. Worst case gives the case and pass of the largest excess. Diagnostic counts include raw crashes and identity errors.

| Method | ms | Runs | Full | Strict | Late | Timeout | Diagnostic | Failed checks | P95 ms | P95 excess | Max excess | Worst case |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| beam | 50 | 160 | 85 | 85 | 0 | 0 | 0 | 0 | 35.691 | 0 | 0 | – |
| tile | 50 | 160 | 85 | 85 | 0 | 0 | 0 | 0 | 3.239 | 0 | 0 | – |
| minimal | 50 | 160 | 80 | 80 | 0 | 0 | 0 | 0 | 1.920 | 0 | 0 | – |
| repair | 50 | 160 | 4 | 4 | 0 | 96 | 0 | 0 | 59.988 | 9.988 | 33.818 | H07 #1 |
| beam | 1 | 160 | 61 | 61 | 0 | 6 | 0 | 0 | 0.924 | 0 | 2.887 | H28 #3 |
| tile | 1 | 160 | 77 | 77 | 0 | 2 | 0 | 0 | 0.837 | 0 | 18.998 | H24 #5 |
| minimal | 1 | 160 | 79 | 79 | 0 | 5 | 0 | 0 | 0.442 | 0 | 0.237 | H05 #1 |
| repair | 1 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 6.439 | 5.439 | 19.774 | H25 #5 |
| beam | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.023 | 0.023 | 0.352 | H01 #4 |
| tile | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.020 | 0.020 | 0.473 | H01 #3 |
| minimal | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.022 | 0.022 | 0.183 | H01 #4 |
| repair | 0 | 160 | 0 | 0 | 0 | 160 | 0 | 0 | 0.220 | 0.220 | 5.736 | H01 #5 |

## Coverage at 50 ms

Counts are item occurrences over five passes. Placed includes nested descendants once. Coverage includes replay-clean partial and late plans, including timeout prefixes. Unchecked counts all inputs from failed rows. Model checks cannot establish transport safety.

| Method | Suite | Calls | Full / strict | Late | Placed | Of which nested | Left | Unchecked |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| beam | held | 160 | 85 / 85 | 0 | 733 | 45 | 107 | 0 |
| tile | held | 160 | 85 / 85 | 0 | 730 | 35 | 110 | 0 |
| minimal | held | 160 | 80 / 80 | 0 | 730 | 50 | 110 | 0 |
| repair | held | 160 | 4 / 4 | 0 | 271 | 10 | 569 | 0 |

## Stability at 50 ms

Each pass column counts strict completions. The next columns count cases by number of strict passes. Identical counts 5/5 cases with the same ordered placements and nested links every time.

| Method | P1 | P2 | P3 | P4 | P5 | 5/5 | 1–4/5 | 0/5 | Identical |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| beam | 17 | 17 | 17 | 17 | 17 | 17 | 0 | 15 | 17 |
| tile | 17 | 17 | 17 | 17 | 17 | 17 | 0 | 15 | 17 |
| minimal | 16 | 16 | 16 | 16 | 16 | 16 | 0 | 16 | 16 |
| repair | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 31 | 0 |

## Cases at 50 ms

Each cell gives full / strict out of five.

| Suite | Case | beam | tile | minimal | repair |
| --- | --- | --- | --- | --- | --- |
| held | H01 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H02 | 5 / 5 | 5 / 5 | 0 / 0 | 0 / 0 |
| held | H03 | 0 / 0 | 5 / 5 | 0 / 0 | 0 / 0 |
| held | H04 | 5 / 5 | 5 / 5 | 0 / 0 | 0 / 0 |
| held | H05 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H06 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H07 | 0 / 0 | 5 / 5 | 0 / 0 | 0 / 0 |
| held | H08 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H09 | 0 / 0 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H10 | 0 / 0 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H11 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H12 | 5 / 5 | 5 / 5 | 5 / 5 | 4 / 4 |
| held | H13 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H14 | 5 / 5 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H15 | 5 / 5 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | H16 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H17 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H18 | 5 / 5 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | H19 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H20 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H21 | 5 / 5 | 0 / 0 | 5 / 5 | 0 / 0 |
| held | H22 | 5 / 5 | 5 / 5 | 5 / 5 | 0 / 0 |
| held | H23 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H24 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H25 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H26 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H27 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H28 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H29 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H30 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H31 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| held | H32 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
