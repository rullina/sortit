# Evening studio

Explore one synthetic room with four pinned renderers. The detachable orange ball head is G01. The stand is S01. Six recorded observations control the trip checklist. Moving the camera, inspecting an object or previewing furniture never confirms a check.

## Start

Extract the ZIP. Open a terminal in the folder containing this file and run `node start.mjs` with Node.js 22 or newer. No npm packages, internet connection or account are needed. Open the printed address in a clean desktop browser session. Press Ctrl+C in the terminal to stop.

The launcher checks the files, binds a random port on 127.0.0.1 and waits. It does not open a browser. Opening index.html directly bypasses the server and will fail. Run `node start.mjs --verify` for a file check alone. WebGL 2 enables 3D. The text view keeps the observation and pending checks available if 3D fails.

## Try the same route

1. Start at observation 4. Select **Pocket**. Click the orange joint, then the empty part of the clear panel. Switch to **Rear** and check whether the bag blocks the joint. Toggle **Task light** and compare desk shadows.
2. Select **1**, then **2** before the camera settles. The shelf was known at 1. At 2 only the cabinet is known. At 3 the stand alone leaves G01 pending.
3. Return to **1**. Choose **Preview move +20 cm**, then press Esc. Check whether the shelf and G01 return together.
4. Compare **4**, **5** and **6**. The return requires a fresh check for G01. Use the engine links at the top to compare one view at a time. The links carry replay parameters. Reopen the original printed address to reset.

The four options are Three.js 0.160.1, Three.js 0.188.0, Babylon.js 9.40.0 and PlayCanvas 2.25.0. Three.js shares one adapter across the two versions. The exercise compares interaction and lighting in a small room. It provides no performance ranking or production engine decision.

## Files and notices

- [sources.json](sources.json) lists source revisions, delivered file sizes and SHA-256 digests in hex. [Original vendor pins](site/manifest.json) use Base64. Package URLs document provenance only.
- [Three.js r160](site/vendor/three/THREE-LICENSE.txt), [Three.js r188](site/vendor/current/LICENSE), [PlayCanvas](site/vendor/playcanvas/LICENSE), [Babylon.js terms](site/vendor/babylon/license.md), [Babylon.js NOTICE](site/vendor/babylon/NOTICE.md) and [Manrope](site/OFL.txt) are included locally.
- The packaged Babylon.js module begins with two extra lines. These disable the original import-time storage probe by setting a module-local `localStorage` binding to `undefined`. Its remaining bytes match the pinned package. The guard only addresses that probe. The launcher checks both the delivered module and its original body.
