# Space · 11–15

Synthetic, standalone [gallery](README.md) decisions. Each row links to a primary PR7 source at b02ad84 and the local calculation. [Counterexamples](space.test.mjs) exercise all 28 states. No inventory, location or setup changes.

| Exhibit | PR7 comparison and proposed benefit | Failure case and reversal test |
| --- | --- | --- |
| 11 · The detour | [Grid walk](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/plan.js#L80) already routes around walls. [Two crossings](space.mjs#L16) expose the added walk when a door closes. | Close north, then south. Reject unless 8 m becomes 14 m then disconnected. Point paths ignore narrow doors. |
| 12 · Blind wedge | [Shoot checks](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/shoot.js#L39) sample specific sightlines in 3D. [Projected area](space.mjs#L47) asks how much floor a screen hides in plan. | Move farther, then widen. Expect 44%, 70%, 51% visible after clipping to walls. Reject a shadow counted beyond the floor. Height can reverse the result. |
| 13 · Swing room | [Static furniture collision](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/plan.js#L26) checks a pose. [Arc distance](space.mjs#L77) catches a stool between clear endpoints. | Move the stool twice. Expect 12 cm overlap, contact, then 14 cm gap. Reject missed contact or a handle clearance claim. |
| 14 · Spare length | [Setup routes](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/setups.js#L23) already include height and percentage allowances. [Wall runs](space.mjs#L110) separate a chosen service loop from reaching the endpoint. | A 450 cm cable reaches along 400 cm but misses a 60 cm loop by 10 cm. Reject if that equals failure to reach. Vertical runs could erase the margin. |
| 15 · Divider pitch | [Shelf creation](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/arrange.js#L36) records places. [Modular bays](space.mjs#L141) distinguish inaccessible gaps from a usable end strip. | Change pitch to 15 cm. Three boxes and dividers total 76 cm yet require 105 cm. Reject if a 90 cm shelf appears sufficient. Depth and access remain unknown. |

Run `node --test --test-concurrency=1 research/02r/10-gallery/space.test.mjs research/02r/10-gallery/gallery.test.mjs` and `python contracts/v1/check.py` from the repository root. The fixture checks coherence only. Keep PR7 unless keyboard trials show clearer decisions without masking these failures.
