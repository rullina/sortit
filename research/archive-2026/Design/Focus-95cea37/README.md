# Focus · Find the missing part

This is a presentation prototype at `95cea37`, based on the Lantern scene at `2155444`. The apartment and checklist stay visible beside each other. In Chrome on a 1366 × 768 desktop, the measured horizontal distance between the outer room anchors grew from 314 to 385 pixels relative to PR 7. Both the camera and the scene changed. No conclusion about human search speed follows from that distance.

| Step | Apartment | Flat plan |
|---|---|---|
| See the day’s work | [Overview](../../Choices/images/focus-1366.png) | [Overview](flat-home-1366.png) |
| Check an exact location | [Shelf](3d-shelf-1366.png) | [Shelf](flat-shelf-1366.png) |
| Record only the cabinet, then reload | [Cabinet](3d-cabinet-1366.png) | [Cabinet](flat-cabinet-1366.png) |
| Check the stand alone | Outward list | Outward list |
| Cancel early departure | [Warning](3d-out-warning-1366.png) | [Warning](flat-out-warning-1366.png) |
| Verify the head separately | Ready | Ready |
| Check the stand on the return leg | Return list | Return list |
| Inspect the outstanding obligation | [Warning](3d-back-warning-1366.png) | [Warning](flat-back-warning-1366.png) |
| Finish the checks | Return ready | Return ready |
| Simulate storage exhaustion | Save feedback | Save feedback |

Chrome 160, RTX 3060, pixel ratio 1, reduced motion, synthetic data. Both modes completed the main journey with no reported page, console or HTTP errors. The home view and keyboard path were also exercised at 1280 × 760 and 1440 × 900. The 58 PNGs in this folder are original captures. The forced flat view leaves the graphics API available to other components. It cannot prove behavior when the browser denies WebGL.

**Open questions.** The uncombined prototype passed 20 of 21 location edge cases. An isolated pairing with inventory `1aaf600` passed 21. A separate dispute test identified a precise pointer surviving uncertainty about a parent container. Search and menu repairs, full keyboard review, cross-tab recovery and approval are still open. No version was selected by this trial.
