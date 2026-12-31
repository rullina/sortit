# Fresh holdout | 32 previously unseen loads

**Beam and Tile tied at 85/110 known-feasible attempts at 50 ms.** Tile completed more exact tilings. Beam handled every slack, layered and nested case. Minimal finished 80/110 and the repaired control 4/110. No final output marked any of the ten proven impossible cases complete. Search failure alone does not prove impossibility.

A separate designer froze the full set and proofs at 16:02:06 UTC on 27 December 2026. Their design used the trial contract only. Python checked all 22 witnesses. The independent replay checked them again and the evaluator sealed inputs, proofs, code and version identifiers at 16:03:23 UTC. The first evaluation followed that seal. No method changed after the holdout. See design.md, SHA256SUMS.txt, seal.json, cases.json and proof.json here. The 105/105 in the preceding follow-up was in-sample.

| Family | Opportunities | Beam | Tile | Minimal | Repair |
|---|---:|---:|---:|---:|---:|
| Exact tilings and grids, H01–10 | 50 | 25 | 45 | 25 | 0 |
| Slack and rotation, H11–14 | 20 | 20 | 15 | 15 | 4 |
| Layers, H15–18 | 20 | 20 | 10 | 20 | 0 |
| Nested, H19–22 | 20 | 20 | 15 | 20 | 0 |
| **Feasible total** | **110** | **85** | **85** | **80** | **4** |

Five repeats per case used seed 7 and identical ordered inputs. Each of the four methods saw 160 calls per budget. A complete proposal must retain every ID, pass independent replay, avoid a timeout or error and return strictly before the deadline. For H23–32, all 600 attempts across budgets stayed incomplete. The 1,920 recorded calls had 10,080 item occurrences, including nested IDs and leftovers. No replay or mutation failure. The repaired control used the same conservative adapter as the first run. At 50 ms it had 96 timeouts and 51 calls with discarded invalid steps. Categories can overlap.

Tile missed H05, H14, H15, H18 and H21 in every 50 ms pass. Beam missed H03, H05, H07, H09 and H10. H05 is a witnessed eleven-piece arrangement that defeated every method. At 1 ms strict counts were 61, 77, 79 and 0 for Beam, Tile, Minimal and Repair. Every zero-budget call timed out. These deadlines are cooperative. Compare strict.md to summary.md to distinguish an internal timeout from elapsed time. The loaded host cannot support a speed ranking.

Inputs use mm and g. Measured exteriors, aligned sibling containment, full support and unobstructed top access are geometric assumptions. No conclusion about physical restraint, cushioning or damage. Test the recorded witnesses with Python 3 from this directory using `python -B check.py`. See the root decision page to replay every submitted output.
