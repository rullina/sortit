# Sortit bag planner · 12 small cases

**All 12 generated plans passed. The exported validator disagreed on 3 supplied placements.** The independent checker matched all 12 expected reasons. A fixed baseline checking only the interior, lid clearance and final collisions accepted all seven invalid placements.

The read-only solver already checks fit, stability and camera loads. No matching fixture suite surfaced in the related workspace. These cases isolate boundaries. The solver stayed unchanged.

| Supplied placement | Expected | Observed in `checkPlan` |
|---|---|---|
| 20 × 14 cm book at x = 7.99 through a centered 20 × 14 opening starting at x = 8 | Reject vertical insertion | Accepted. Line 159 checks size only. Line 189 centers generated plans. |
| 20 cm book overhangs jeans by exactly 5.10 cm (25.5%) | Accept | Rejected. Line 49 compares 5.100000000000001 with 5.1. A separate probe passed at 5.09 and failed at 5.11. |
| Compact shirt on camera with supplied `topOnly: false` | Reject | Accepted. Line 40 trusts the flag. The same stack with the normal flag failed as expected. |

Other checks include a book too wide by 0.01 cm in a roomy bag, an exact fit, a rotated fit, an unsupported center, and camera support at 94% versus 93.9375%. A rejected placement can still have a valid alternative. Each `packed` value specifies the expected count after replanning.

## Reproduce

Run in this folder with Node 18+ and no packages. The first command runs independently. The second loads the related solver read-only. It exited 1 on both runs because of the three disagreements. Baseline misses never affect exit status.

```powershell
node .\check.cjs
node .\check.cjs ..\..\..\2026-12-26\sorted\work\pack\solver.js
```

Evidence and solver hash · [Expected results](cases.json) · [Checker](check.cjs)

**Limits.** Each row uses `[id,x,y,z,optional quarter-turn]` in cm, with y up. The checker assumes the solver's centered vertical path, a 36 × 24 × 22 cm interior, 1.5 cm lid clearance, a 0.01 cm coordinate grid and at most two rigid boxes from four locked forms. All loads are below 6 kg. No multi-support stacks, deformation, tilted insertion, UI or physical safety tests. Repeated configurations exercise different supplied placements.

**Next integration step.** The planner developer can add the comparison to regression tests, confirm the centered-path contract, derive camera protection from the catalog and handle equality at the overhang limit. Require exit 0 with all 12 supplied verdicts and all 12 generated plans passing.
