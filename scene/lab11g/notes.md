# 11G · PlayCanvas 2.25.0

Keep the production decision open. This local adapter tests procedural geometry and real engine interactions. The studio owns the authoritative route, stable ID resolution, draft state and failure UI.

## Reproduce

- In this worktree run `python contracts/v1/check.py`, `node --check scene/lab11g/adapter.mjs` and `node --test scene/lab11g/adapter.test.mjs`. The tests load the sibling studio fixture and camera model plus the pinned module from the shared evidence directory. No npm install.
- The studio serves `/?engine=playcanvas`. Keep the [2.25.0 module](https://cdn.jsdelivr.net/npm/playcanvas@2.25.0/build/playcanvas.min.mjs) and [MIT notice](https://cdn.jsdelivr.net/npm/playcanvas@2.25.0/LICENSE) together in `evidence/11G/vendor/playcanvas/`. Runtime imports use the loopback host. Version 2.25.0, revision ef8f7b4, module 2,982,314 bytes. The studio manifest pins both digests.
- Desk 02 used 2.8.0 with prelit batches and a host camera. Here both version and workload change. No speed, memory or version-effect inference.

## Engine boundary

Only camera, render and light systems run. Each host draw calls AppBase.render once. No start loop, input service, editor, external assets, writes or postprocessing. The [WebGL device](https://github.com/playcanvas/engine/blob/v2.25.0/src/platform/graphics/webgl/webgl-graphics-device.js) requests its own multisampled back buffer with an unmultisampled canvas context. Check `info.samples` alongside actual context attributes. The host replaces the canvas after loss.

Each part has one mesh instance and a lit StandardMaterial with GGX, gloss = 1 − roughness and sRGB input/output. A single window has normal alpha blending, opacity 0.25 and depth writes off. The spot alone casts real-time PCF5 shadows into its own 1024² map. The 52° outer and 28.6° inner half angles match the reference cone.

For diffuse calibration the adapter divides the reference ambient and directional weights by π. The [pinned module](https://cdn.jsdelivr.net/npm/playcanvas@2.25.0/build/playcanvas.min.mjs) uses 16/(1+d²) before the range cutoff in getFalloffInvSquared. It raises light intensity below one to 2.2 in _updateLinearColor. Invert that response and match 5/(πd²) at the lamp target distance d in metres. Highlights, off-target falloff and filtered shadow edges may still differ. Judge the pocket with the lamp on and off.

The [camera](https://github.com/playcanvas/engine/blob/v2.25.0/src/scene/camera.js) projects and unprojects in physical pixels. Native Ray and mesh-instance bounding boxes filter candidates. Adapter CPU code tests the same indexed front triangles as rendering, clips at near and far, then returns the nearest hit per part in distance order. This avoids treating a sphere's box corners as solid. Geometry is static apart from transforms and visibility. Deformation, alpha masks and edge coverage under MSAA are outside this test.

## Evidence and remaining gate

Four Node tests passed with the engine's NullGraphicsDevice on the shared synthetic scene. They exercise front, empty and rear picks, an actual bounding-box false positive, cylinder and sphere hits, packed stand and coarse location, draft and undo, light toggling, shadow-map allocation, one frame per draw, disposal and the studio's camera interruption at 960×600 and 630×600. Projected points agreed within 0.001 pixels. These checks have no GPU output. Require the coordinated browser run for shader output, visibility, shadow quality, context loss, blocked WebGL and offline reload. Reject interaction parity if a rear hit reveals the head or cabinet-only state exposes a point.
