# Settling inside a reoriented bag

Rebuild the contact stacks **after** movement for every candidate. Keep the hand-packed starting layout and hard placement checks unchanged. A drop lands on the requested face. A press pushes from the requested face towards an opposing support. Both use gravity towards the support. This gives six independent poses for twelve tests. Tests start from the same layout and never accumulate previous test damage.

## Motion model

1. Use centimetres and the original rectangular envelopes in bag coordinates. The camera case stays fixed because the example requires restraint. The entire wrapped block moves with the bag. A placement can also set `restrained: true`. Other items are treated as loose.
2. Process the nearest envelope to the new lower wall first. A full inversion always rolls through the right wall before reaching the top. Moving straight to the new wall stops at the first overlapping footprint. This changes the available space for later items.
3. Allow a lateral slip past a support if the needed sideways motion is at most half the moving item's span on that axis and the subsequent descent exceeds 0.1 cm. Choose the greatest available descent. Check the entire translation path for clearance.
4. For sideways and inverted poses, try one quarter turn per item per stage when height exceeds 1.15 times a transverse dimension. Pivot about a lower edge. Prefer the lowest resulting height. Reject even a fitting end pose if the swept bounding box, including the diagonal corner rise, could leave the bag or intersect a neighbor. Repeat settling until unchanged or after one more pass than the item count.
5. After each change of gravity, compact loose textiles once and repeat settling into the freed space. The original bottom pose is already seated. Keep the camera and its reserved wrap fixed together.
6. Rebuild projected cells from final item positions and extents. The comparative force and energy calculations use that arrangement. Geometry cache entries can be reused after load or drop height changes. Never use the settled state as packing instructions.

The 1.15 ratio, slip criteria, perturbation sufficient to tip a loose object, right-first path and iteration cap are illustrative rules. A valid turn under these rules is one possible outcome. The model does not solve continuous contact dynamics, friction, material tearing, impacts between moving items, strap failure or arbitrary rotation. The settling sequence approximates reorientation before a drop. There is no relative gravitational settling during unimpeded free fall. Intermediate animation timing is schematic. No estimates establish safety or damage thresholds.

## Crumpling during a turn

A garment has a single changing rectangular envelope. Split supported weight by contact area from top to bottom. Restraints absorb their loads. With supported mass m in grams including the garment and footprint A in square centimetres, use p = 0.0981 m / A kPa. Let h be the current span along gravity and s the accumulated descent of the centre during this stage. Use drive = p / 0.16 + min(2, s / h). The proposed shortening fraction is compliance × drive / (1 + drive). This remains independent of any later drop height or platen weight.

The compliance table in tumble.js distinguishes garment and fold. A folded shirt yields more than rolled cotton or denim. Keep the contact face fixed. Recover up to 65% of the lost volume by expanding into free space along one transverse axis. Reject blocked swept volumes and cap total air loss at 72% of the compliance fraction of the original volume across both stages. Keep garment mass unchanged. Rebuild projected contacts from the new sizes. Run with crumple: false to compare against rigid turnover with subsequent impact compression still enabled.

All constants are illustrative. The envelope changes both the arrangement and the ranking inputs. The crease pattern inside it is visual detail only. No individual fibres, trapped layers, snagging or fabric recovery are solved. Use the [textile protocol](notes/Textile%20compression.md) to replace assumptions with measurements.

## Replay and tests

Each test supplies `motion.final`, `moves`, counts of distinct moved and tipped items, and maximum accumulated centre travel in cm. Each move stores a centre path, signed unit rotation axis, pivot and radian angle. Apply rotations in fixed bag axes. Timing weights use square roots of travelled lengths for readability. `midpoint` separates the two full-inversion stages. Initial folding and rotation metadata identify the original mesh. Use the motion path and final extents for its new pose.

Open [a garment close-up](Sortit%20Pack.html#cloth). The close-up holds orientation fixed and gives each compression event equal time. Its scale and creases follow the same events as the full replay. X, Y and Z refer to bag axes. Use `node cloth.test.cjs` to check load sensitivity, clearance and camera scores. Run `node tumble.test.cjs` to replay paths, sample intermediate bounds, check unchanged inventory and compare the final stresses against independently re-evaluated settled poses. `settle: false` disables movement for analytic reference fixtures.
