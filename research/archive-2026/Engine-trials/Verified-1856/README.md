# Does the light still show where to work?

**Yes in both overview captures. The full trial stopped early.** Three.js is on the left and Babylon.js on the right. Compare the studio desk by the left window, then the rug and lamp below it. Both renderers show the studio becoming brighter as work appears. The island in front of the kitchen is easier to distinguish on the left. This is a visual observation from the synthetic scene.

## One task

The studio light is set to 1.15. The other rooms stay at 0.16.

![The desk and rug stand out in both rooms](control-overview-one.png)

## No tasks

All six rooms return to 0.16. Furniture positions stay fixed.

![The studio returns to ambient light](control-overview-zero.png)

## Scope

Chrome 160.0.8195.44 used SwiftShader at 1366 × 768, DPR 1, with two equal 560 × 560 drawing buffers. Both overview checks passed. The 18:56 UTC run on 27 December 2026 exited 1 after 16.5 seconds. Available commit memory dropped to 2,857,320,448 bytes, below the 4 GiB guard. The browser closed cleanly. The new trial did not finish the close-up, occlusion, lighting variants, boundary selection or denied graphics checks. It supplies no hardware speed comparison.

| Evidence | SHA-256 |
|---|---|
| Verified fixture manifest | `e399fa243f196eb14953f2d2ff5b34a389a31556f40b41e681fb7f9e06ac093f` |
| One task, 18:56:24 UTC | `c322f62772ed62830ebbe3c11201eb17c44c9c9d47742d9cd4c118678dd368c2` |
| No tasks, 18:56:26 UTC | `5d3a99fce1161c04053a0ef6f4481d6794ad1978eb325500f97d898dd6e975fd` |

[Engine decision](../Decision.md) · [Earlier interactive comparison](../Apartment/index.html)
