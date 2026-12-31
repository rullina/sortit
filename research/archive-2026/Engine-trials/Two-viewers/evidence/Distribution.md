# Offline distribution review · 27 December 2026

**Keep one local engine for both viewers.** At `b02ad84`, [`web/pack.mjs:9–12`](Source.html#web-pack-mjs-9) recursively copies `scene/` and `web/` with exclusions. It copies only `things.js`, `solver.js` and `view.js` from `packing/`. A bag-only vendor directory, separate license or new worker there would disappear from the packed site. Put shared files in `scene/vendor/` or explicitly extend the packer. The standalone CDN import at [`packing/index.html:52`](Source.html#packing-index-html-52) stays outside that site. The demo also loads [remote font CSS](Source.html#packing-index-html-8). An offline demo must localize both dependencies.

## Files inspected

[Local file names, hashes and notice headers](Vendor-files.json) use paths under each trial’s vendor folder. Compare [five archive pins](pins.json) and [CPU results](results.json). High confidence in file presence. These are source checks, without a release build or legal clearance.

- **Three 0.160.1 and 0.188.0.** The product includes core, four addons and scene/vendor/THREE-LICENSE.txt. The 02 adapter imports the core alone. 11G has `three/THREE-LICENSE.txt` and `current/LICENSE` respectively. The newer module also needs adjacent `three.core.js`. Both 11G sets omit the product addons.
- **PlayCanvas 2.8.0 and 2.25.0.** Both contain `playcanvas/LICENSE`. In 02 its copyright ends in 2024 while `playcanvas/playcanvas.min.mjs:4` ends in 2025. Preserve both and verify the discrepancy before repackaging. In 11G both end in 2026. For Three and PlayCanvas, `MIT inclusion condition` requires copyright and permission notices with copies or substantial portions. Keep each complete license.
- **Babylon 7.54.3 and 9.40.0.** Both `babylon/` folders contain identical license texts and identical `NOTICE.md` files. `LICENSE.md` in 02 becomes `license.md` in 11G. Under `Apache-2.0 §4(a–d), lines 43–49`, give recipients the license, mark modified files prominently, retain pertinent notices in distributed derivative source and reproduce applicable NOTICE attribution readably in distributed derivatives. Keep both files even for unchanged bundles.
- **OGL 1.0.11.** 02 includes `ogl/LICENSE.txt` and 16 source modules. The Unlicense text permits redistribution without an express notice condition. Preserve it for provenance.

## Before shipping

The sampled distributions omit Three's GLTFLoader and Babylon's separate glTF plugin. Neither fixture proves compressed asset delivery. Inventory selected loaders, external textures, workers, decoder scripts and WASM with their own hashes and terms. Check optional PlayCanvas textmesh notices for earcut and opentype under scripts/textmesh in the full upstream package. Reject a packed cold start if either viewer requests external resources, misses local dependencies or loses required notices.
