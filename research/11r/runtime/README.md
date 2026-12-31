# Offline engine scripts for the six-room study

Run these local tools with Node 24 and synthetic inputs. They need no packages or browser. Keep the input and output folders separate.

    node stage.mjs <11G-vendor-dir> <output-dir>
    node pack-data.mjs <fixture-dir> <output-dir>
    node verify.mjs <11G-vendor-dir> <fixture-dir> <output-dir>

Copy both output directories intact, including the manifests and all three license and notice files. Load external classic scripts in this order.

| Script | Global | Adaptation |
|---|---|---|
| vendor/three.js | THREE | Wrap the [0.160.1 module](https://registry.npmjs.org/three/0.160.1) from scene/vendor in strict mode. Expose its 416 named exports as properties. |
| vendor/babylon.js | BABYLON | Shadow localStorage in the [9.40.0 UMD](https://registry.npmjs.org/babylonjs/9.40.0). Its native memory fallback handles the failed probe. Remove the source map directive. |
| fixture/data.js | apartmentScene, apartmentBinary | Decode version 1 JSON and an ArrayBuffer of indexed geometry from local script data. |
| fixture/maps.js | buildMaps | Copy the exported procedural canvas commands unchanged. |

Use the host page's content security policy to block network access. Use local scripts and styles and canvas textures. Exclude remote loaders, external maps, analytics and inspection tools. The full vendor bundles contain unused network features. The localStorage wrapper addresses the pinned probe and leaves the page's own storage binding unchanged.

The staging tool checks the exact local bytes before writing. A different build or line ending fails the check. Review a new source and its notices before changing a pin. Three remains under MIT. Babylon includes Apache 2.0 terms and the package NOTICE. Both generated scripts identify modifications.

The verifier loads the original UMD only inside a Node VM with synthetic storage. It must remove the seeded key. The packaged scripts must leave that key untouched with zero storage reads or writes and perform an isolated Babylon memory round trip. The verifier also checks startup network traps, file hashes, license bytes, engine versions, export names and decoded fixture identity. Browser CSP enforcement, rendering, interactions and later network activity require separate browser checks.
