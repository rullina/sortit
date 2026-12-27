# Three version control

Keep the production pin pending browser evidence and owner review. The shared scene produced identical ordered hits at all 14,528 sampled rays across both releases. This isolates CPU interaction behavior on one fixture. It provides no speed, visual or migration advantage.

Run from the 11g-04-current tree with Node 24.24.0 and the sibling studio, Three and evidence directories in place.

```sh
node --test scene/lab11g/versions.test.mjs
```

The test verifies the studio manifest, maps the exact browser imports to local files, rejects a null WebGL2 context and checks that the current entry resolves only r188. It then loads both real modules and calls the same build function. No server or renderer starts. The browser route is /?engine=current on the shared studio.

| Physical pixels | Paired ray queries | Max target projection error against host math |
|---|---:|---:|
| 960 × 600 | 8,706 | 2.28 × 10⁻¹³ px or less |
| 720 × 540 | 5,822 | 1.71 × 10⁻¹³ px or less |

Both tests passed. Each size covers 14 frames with a regular pixel grid and precise and rounded target probes. Checks include native perspective cameras, interrupted flight, cabinet-only visibility, packed stand, a single transparent window, an opaque rear, lamp state, stable IDs, a +0.20 m draft and cancellation. The host resolves selection from native triangle hits. The fixture and synthetic trip stayed unchanged.

## Release differences

- [0.160.1](https://registry.npmjs.org/three/0.160.1) uses the base minified file (670,687 local bytes). [0.188.0](https://registry.npmjs.org/three/0.188.0) uses [module](https://github.com/mrdoob/three.js/blob/r188/build/three.module.js) and adjacent [core](https://github.com/mrdoob/three.js/blob/r188/build/three.core.js) (2,176,000 unminified bytes). These different build formats confound size or loading comparisons. Keep both MIT notices from evidence/11G/vendor/three/THREE-LICENSE.txt and evidence/11G/vendor/current/LICENSE.
- The common factory requests a 1024² spotlight map with PCFSoft on r160 and PCF on r188. The [r188 shadow implementation](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgl/WebGLShadowMap.js) falls back from PCFSoft to PCF. Compare rendered softness, light and artifacts in browser captures before drawing conclusions. Neither the prelit trial nor these CPU checks establish rendered parity.
- WebGL2 fallback UI, forced loss and retry on a fresh canvas remain browser checks. The trial excludes production controls, addons, accumulated shadows and the backpack viewer. Reconsider an upgrade only after demonstrating a specific benefit and exercising both viewers offline.
