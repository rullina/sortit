# W07 loose shirt · independent fixture v1

**Checker verified on synthetic data only.** Run `node collapse.cjs` here. Node 24.24.0 passed the control, six counterexamples and missing-marker rejection. The read-only foundation check `python -B contracts/v1/check.py` also passed in the source repository.

## Replay against the solver

Use `const {start,check} = require('./collapse.cjs')`. Roll a 54 × 24 × 34 cm bag from bottom (−Y) to right (+X) and hold until settled. At release the loose 184 g shirt spans 23 × 4 × 17 cm, 10 cm short of the right wall. The restrained 18 × 15 × 12 cm case sits at the origin, clear of the fall.

`start()` gives the exact release frame. Pass `check(frames)` independent snapshots from release through rest in bag-local cm. Preserve the order of all 63 shirt marker centers (9 × 7 along original X and Z, 2 cm radius) and eight case corners. Resample by material location if needed. Accept only a valid trace with empty `failures`. Missing or invalid data cannot pass.

## Proposed gates and observed results

| Measure | Require | Bent control | Rigid standing |
|---|---:|---:|---:|
| Final X thickness including radii | ≤13 cm | 9 | 23 |
| Mean +X travel | ≥8 cm | 17.278 | 10 |
| Y spread of centers | ≥9 cm | 15.382 | 0 |
| Largest mean deviation from straight interpolation at ¼, ½ or ¾ length | ≥2 cm | 5 | 0 |
| Markers within 0.5 cm of right wall after radius | ≥7 | 14 | 7 |
| Maximum final grid edge length change | ≤25% | 0% | 0% |

The flat rigid turn failed bend. A crushed strip lost 100% of its transverse spacing. A floating arch had zero contacts. Across all frames allow 0.01 cm for wall overrun, case overlap and case corner drift. Separate 0.1 cm escape and restraint errors halfway through the 21 samples both failed despite good endpoints.

These thresholds target a visible pile in this one pose. The control is a hand-built arch. No solver, viewer, settling time, continuous collision, self-contact, real cloth behavior or transport safety was verified. Central still needs to replay its particle trace and compare the rendered result. No product state changes.
