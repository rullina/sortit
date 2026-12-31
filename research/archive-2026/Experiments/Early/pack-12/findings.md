# Weekend bag fold tests

Start at **50 × 31 × 21 cm**. Shorten the bag by 1 cm to show compact folds, or reduce depth by 1 cm to show flat folds. All five layouts fit the nine default items (3.643 kg). The camera has no blockers in any of them.

| Interior L × D × H (cm) | Goal | Cotton / striped tee | Peak by cotton fold, flat / roll / compact (cm) | Chosen peak (cm) | Same cotton fold after ±1 cm |
|---|---|---|---|---:|---:|
| 50 × 31 × 21 | low | Roll / roll | 19 / 16 / 18 | 16 | 3/6 |
| 49 × 31 × 21 | low | Compact / compact | 19 / 19 / 18 | 18 | 3/6 |
| 50 × 30 × 21 | low | Flat / flat | 18 / 19 / 19 | 18 | 5/6 |
| 49 × 32 × 21 | low | Compact / compact | 18 / tee omitted / 16 | 16 | 3/6 |
| 50 × 31 × 21 | reach | Flat / roll | 19 / 19 / 19 | 19 | 5/6 |

**Camera access.** At the starting size, switching to `reach` lifts the camera onto the sweatshirt. Its top moves from 10 cm to 2 cm below the rim. The stack rises 3 cm, leaving 2 cm of clearance against the 1.5 cm minimum. The benefit is a shorter reach, with no change in blocker count.

**Robustness.** All 30 one-axis variations fit all nine items after replanning (27 distinct configurations including baselines). Height changes alone preserved every cotton fold. At the starting size, 1 cm more depth selects flat at the same 16 cm peak. The solver minimizes omissions first, then a weighted score. Each trial repacks the entire kit. An omission means this search missed a complete layout.

**Reproduce.** Run `node work/check.cjs` here. Add `--details` for placements. The script calls `plan(c, 21)` with the full opening matching length and depth, camera first, 6 kg limit and no locks. Neighbor order is L−, L+, D−, D+, H−, H+. F, R and C mean flat, roll and compact. Each complete plan passed `checkPlan` and an independent box overlap check. Tested with Node v24.24.0 and solver.js SHA-256 `df01e1229fa73f7dd7db7d7e566349157fc835992c64782e74da7c0ae30a1b39`.
