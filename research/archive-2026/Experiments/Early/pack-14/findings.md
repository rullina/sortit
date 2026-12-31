# Weekend bag | Default layout stress test

**Keep the base layer. Swap the bottle and cotton roll, then rotate the striped roll and wash bag.** This hand-built alternative passes the original validator. It keeps all nine items, the 16 cm peak and 5 cm rim clearance. Estimated horizontal imbalance drops from 1.82 to 1.56 cm. It removes the direct bottle roll path to the camera and preserves a side grip in the tested displacement.

## What the planner packed

`plan(initial)` uses a 50 × 31 × 21 cm bag, full-size opening, low-height goal, camera first for retrieval, no locks and no notebook. Positions below are minimum corners in **x, z, y** order, in cm. Height y starts at the lining. Read down for default insertion order.

| Item | Default corner | Width × depth × height | Support | Revised corner and size if rotated |
|---|---|---|---|---|
| Jeans | 0, 0, 0 | 25 × 18 × 7 | Floor | Same |
| Towel roll | 25, 0, 0 | 24 × 10 × 10 | Floor | Same |
| Sweatshirt | 25, 11, 0 | 25 × 20 × 8 | Floor | Same |
| Socks | 1, 18, 0 | 8 × 13 × 7 | Floor | Same |
| Wrapped camera | 9, 18, 0 | 16 × 13 × 11 | Floor | Same |
| Cotton roll | 0, 0, 7 | 21 × 8 × 8 | Jeans | 4, 8, 7 |
| Empty capped bottle | 0, 8, 7 | 23 × 8 × 8 | Jeans | 2, 0, 7, insert before cotton |
| Striped roll | 31, 11, 8 | 8 × 19 × 8 | Sweatshirt | 31, 11, 8 · 19 × 8 × 8 |
| Zipped wash bag | 39, 14, 8 | 11 × 17 × 8 | Sweatshirt | 33, 20, 8 · 17 × 11 × 8 |

**Balance and load.** Contents weigh 3,643 g against a 6,000 g limit. Mass-weighted box centers give (23.73, 16.81, 6.68) cm, revised to (23.97, 16.67, 6.68). The bag and handles are excluded. Both stacks have full footprint support. Jeans carry 496 g above them, the sweatshirt 624 g and the camera zero. A round bottle bears on a narrow strip. Full footprint support cannot predict uneven sinking or tilt.

## Two corrections

1. **Check rolling toward fragile items before ranking by height.** The 312 g bottle lies across x, with its axis at camera-top height (11 cm). It can move 2 cm toward +z on the jeans until its cylindrical envelope meets the wrapped camera across 14 cm of shared x span. Score the nearest obstacle in each rolling direction. Prefer a cloth stop ahead of a fragile item. With the revised order the cotton roll spans the camera width. Even moving both rolls 2 cm toward the camera leaves 8 cm between bottle and wrap in the uncompressed model.
2. **Check the first item's grip after nearby rolls shift.** The camera top is 10 cm below the rim with zero overhead blockers. Socks and sweatshirt leave 4 and 3 cm of exposed side height. Two hypothetical finger paths, each 2 cm thick and 4 cm wide, centered on opposite x sides and reaching 3 cm below the top, just fit. Moving the striped roll 6 cm left on the sweatshirt blocks the right path while leaving the overhead count at zero. Rotate it to roll along z and rotate the pouch to fit. The grip survives the 1 cm roll toward the pouch. Keep the grip dimensions configurable. Axial sliding remains possible.

**Residual risk.** The 925 g wrapped camera still touches the lining and the z = 31 wall. Its lower sides fit flush against clothing. A wall folding inward, loose strap or raised seam could catch during removal. The wash bag also touches two walls, so a protruding zipper pull has no modeled allowance. Neither padding effectiveness nor snag probability follows from these dimensions.

## Reproduce

Run `node stress.cjs` from this folder with Node 24. The test reads the original solver by absolute path. An optional first argument selects another copy. No dependencies or server required.

- From separate default copies, set `bottle.z = 10` and then `10.1`. Expect contact accepted, then overlap rejected. Set `stripe.x` to 27, 26.9 and 25. All pass `checkPlan`. Only 27 preserves the specified grip.
- Apply the revised corners and turns above. Expect `checkPlan` to pass and a 0.1 cm bottle-only move toward the tee to fail. Move bottle and tee together by +2 cm in z and the striped roll by +1 cm in z. Expect a valid stack and clear grip.
- **Physical check pending.** Use a padded dummy matching the camera's dimensions and mass. Repeat both layouts with the same bag and folds. Tilt toward +z and then −x, return level and attempt camera-first removal. Record bottle contact, displaced rolls, snags and any need to move another item. No real carry test was performed.

Verified with Node 24.24.0 and one independent review of the default stack. Project sources under `packing/transport/` were `solver.js` lines 3–20, 33–50, 129–134 and 155–194, and `studio.html` lines 19–26, 47–64. The HTML is a template with a code placeholder. The test uses the exported planner defaults and makes no claim about a running UI.
