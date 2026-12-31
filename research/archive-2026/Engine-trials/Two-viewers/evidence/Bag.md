# Packing viewer | b02ad84 | 27 December 2026

**Split solver readiness from graphics first.** High confidence from source and the [isolated Compare check](BagFailure.json). The site caches one promise for the catalog, solver, viewer and canvas initialization. If renderer creation throws, the list remains available but even the nonvisual bag comparison reuses that rejected promise until reload. Switching engines alone preserves this failure. See [`web/bag.js:8–15,44–58,81–91`](Source.html#web-bag-js-8).

## What a Babylon port would change

- Replace the site's Three import and global bridge, keeping script and worker resolution for packaged files. The site maps a local module. The separate packing demo loads Three 0.160.1 from a CDN and shares the viewer. Preserve its API or migrate that caller separately. See [`web/index.html:10`](Source.html#web-index-html-10), [`web/bag.js:2–14`](Source.html#web-bag-js-2), [`packing/index.html:52`](Source.html#packing-index-html-52), [`packing/view.js:506`](Source.html#packing-view-js-506).
- ArcRotateCamera and native picking could replace orbit calculations and ray construction. Keep aspect and lid fitting, keyboard scope, drag threshold, reduced motion, zoom limits and label projection. Site initialization passes empty hooks, so hover and click picking never run there. The viewer raycasts registered visible item groups, excluding the shell. A translucent-window pick with an opaque rear blocker would introduce a different policy. See [`web/bag.js:13`](Source.html#web-bag-js-13), [`packing/view.js:6–8,423–486`](Source.html#packing-view-js-6).
- Rebuild geometry and materials for procedural rigid items, cloth, three shell shapes, seams, hinged lid, reflection environment, ACES and 2048² key shadows. Preserve per-item focus and visibility when sharing materials. Verify pocket transforms, nested items and cloth updates after each replay. See [`packing/view.js:12–204,271–335,339–419,489–504`](Source.html#packing-view-js-12).

## What stays

Keep catalog matching, millimetres to centimetres, grams to kilograms, copy IDs, worker fallback, search, replay, balance, warnings and the distinction between confirmed contents and proposed steps. The bag uses centimetres with Z up under a −90° X rotation. The room uses metres with Y up. Preserve independent clipping and scale. See [`web/bag.js:16–74`](Source.html#web-bag-js-16), [`packing/view.js:1–5,327–328,452–456,494`](Source.html#packing-view-js-1), `scene/README.md:5`, [`scene/viewer.js:106`](Source.html#scene-viewer-js-106).

## Reversal test

The room stage can coexist with the trip bag. Room loss has explicit handlers. Bag unmount detaches its singleton canvas while the animation callback and resize observer persist. Dirty frames limit draws. Resource growth remains unmeasured. See [`web/app.js:109`](Source.html#web-app-js-109), [`web/views/trips.js:90`](Source.html#web-views-trips-js-90), [`web/stage.js:21–24`](Source.html#web-stage-js-21), [`web/bag.js:58`](Source.html#web-bag-js-58), [`packing/view.js:441–450,504–506`](Source.html#packing-view-js-441).

Reconsider Babylon if repeated bag switches and independent canvas loss show fewer custom recovery paths with both viewers intact, correct IDs, unchanged trip checks, working comparison without graphics and bounded resources. No runtime tests here.
