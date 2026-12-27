# Settling inside a reoriented bag

Rebuild the contact stacks **after** movement for every candidate. Keep the hand-packed starting layout and hard placement checks unchanged. A drop lands on the requested face. A press pushes from the requested face towards an opposing support. Both use gravity towards the support. This gives six independent poses for twelve tests. Tests start from the same layout and never accumulate previous test damage.

## Motion model

1. Use centimetres and the original rectangular envelopes in bag coordinates. The camera case stays fixed because the example requires restraint. The entire wrapped block moves with the bag. A placement can also set `restrained: true`. Other items are treated as loose.
2. Process the nearest envelope to the new lower wall first. A full inversion always rolls through the right wall before reaching the top. Moving straight to the new wall stops at the first overlapping footprint. This changes the available space for later items.
3. Allow a lateral slip past a support if the needed sideways motion is at most half the moving item's span on that axis and the subsequent descent exceeds 0.1 cm. Choose the greatest available descent. Check the entire translation path for clearance.
4. For sideways and inverted poses, try one quarter turn per item per stage when height exceeds 1.15 times a transverse dimension. Pivot about a lower edge. Prefer the lowest resulting height. Reject even a fitting end pose if the swept bounding box, including the diagonal corner rise, could leave the bag or intersect a neighbor. Repeat settling until unchanged or after one more pass than the item count.
5. Rebuild projected cells from final item positions and extents. The comparative force and energy calculations use that arrangement. Geometry cache entries can be reused after load or drop height changes. Never use the settled state as packing instructions.

The 1.15 ratio, slip criteria, perturbation sufficient to tip a loose object, right-first path and iteration cap are illustrative rules. A valid turn under these rules is one possible outcome. The model does not solve continuous contact dynamics, friction, material tearing, impacts between moving items, strap failure or arbitrary rotation. The settling sequence approximates reorientation before a drop. There is no relative gravitational settling during unimpeded free fall. Intermediate animation timing is schematic. No estimates establish safety or damage thresholds.

## Replay and tests

Each test supplies `motion.final`, `moves`, counts of distinct moved and tipped items, and maximum accumulated centre travel in cm. Each move stores a centre path, signed unit rotation axis, pivot and radian angle. Apply rotations in fixed bag axes. Timing weights use square roots of travelled lengths for readability. `midpoint` separates the two full-inversion stages. Initial folding and rotation metadata identify the original mesh. Use the motion path and final extents for its new pose.

Run `node tumble.test.cjs` to replay paths, sample intermediate bounds, check unchanged inventory and compare the final stresses against independently re-evaluated settled poses. `settle: false` disables movement for analytic reference fixtures.
