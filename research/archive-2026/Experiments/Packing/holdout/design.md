# 06L independent holdout

Frozen on 2026-12-27 at 16:02:06 UTC, before evaluation. The designer used the shared trial contract and its 15:13 safety revision without inspecting solver implementations, prior fixtures or outcomes. No solver was run during design.

The 32 synthetic cases include 22 constructive witnesses, 10 impossibility proofs and no indeterminate cases.

- H01-H07 use irregular exact tilings, including interlocking layouts.
- H08-H10 use identical grids of 6, 15 and 20 pieces.
- H11-H14 leave slack or require rotation.
- H15-H18 use multiple layers, including support across a seam.
- H19-H22 include declared children, siblings and inherited restrictions.
- H23-H32 fail aperture, geometric separation, access, volume, weight or inherited orientation constraints.

All dimensions are integer millimetres and all loads are grams. Lower each rigid exterior vertically through the centred opening. Only permitted XY swaps are allowed. Require full support and keep first-use and fragile groups clear above. Protected exteriors include their declared contents, whose masses count separately. Any fixed descendant locks its host. Siblings must fit in one aligned row. Use measured soft dimensions unchanged. This model cannot establish transport safety, actual interior fit or access inside a host.

Verify both files against SHA256SUMS.txt before scoring. Pass only cases.json to each solver. Use identical inputs, seed 7 and a 50 ms budget. Check every returned ID, including nested items and leftovers. Score independent validity and elapsed time separately. A complete result must be valid and finish strictly below the budget without timing out. Keep any contradictory candidate for investigation. Do not tune to the holdout. A missed witness alone never proves impossibility.

proof.json contains one entry per case. Constructive examples are loading orders, not required solutions. The designer replayed all 132 root placements and 9 nested records with Python and reviewed each negative proof against its input. Run python check.py to repeat the constructive checks and print the negative cases for inspection.
