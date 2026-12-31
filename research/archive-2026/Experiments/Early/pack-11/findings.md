# Weekend bag planner verification

Node v24.24.0 ran 23 checks. **16 passed, 7 failed** across two search cases and four validator gaps. All generated layouts tested passed independent geometry checks. The default packed all nine items at 3,643 g with a 16 cm peak. Only the solver was inspected. UI behavior is unverified.

Run `node outputs/verify.cjs` from this workspace. An optional argument selects another solver path. Failures return exit code 1. Tested SHA-256 `df01e1229fa73f7dd7db7d7e566349157fc835992c64782e74da7c0ae30a1b39`.

The suite replays insertion on a 5 mm grid, checking the centered opening, overlap, support, protected surfaces, 1.5 cm clearance, mass, locks, missing IDs and blocker counts. It covers empty and full kits, rotation, precise limits and repeatability.

## Search misses

Apply each override to `initial`. Both witness layouts passed the independent replay and `checkPlan`. Coordinates are (x, y, z) in cm with form 0 and turn 0.

1. `{active:['book','stripe','cam'],opening:24,mouth:18}` omits the camera at widths 21 and 100. All three fit at 1,322 g with stripe (14, 0, 7.5), book (15, 4, 8.5), cam (17, 6, 9). Every default order puts the book before the shirt. Try placing the flat shirt before the book so the book can support the camera.
2. `{active:['cam','bottle','pouch','socks'],limit:1,first:'bottle'}` packs only the 925 g camera. Bottle (0, 0, 0), pouch (0, 0, 8) and socks (0, 0, 19) fit at 860 g. All orders start with the camera. Sequence deduplication discards the branch allowing an early skip. Include the skip policy in the deduplication key and retain a skip candidate.

## Validator gaps

`checkPlan` accepts four deliberately invalid inputs. It checks footprint size without centered bounds, ignores a conflicting form lock, accepts an unrelated missing ID and allows socks on a camera after setting its `topOnly` to false. Check centered coordinates and locks, reconcile IDs exactly, and derive protection from the catalog. No tested generated plan exhibited these defects.
