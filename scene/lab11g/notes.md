# 11G · Babylon.js 9.40.0

Use the sibling 11g-00-studio server and open `/?engine=babylon`. Run `node --experimental-vm-modules --test adapter.test.mjs` here with Node 24 and the shared offline pins. The test uses isolated VM modules, a synthetic storage key and a temporary loopback listener. Without the VM flag the smoke test uses strict scripts and cannot establish module scoping.

## Offline delivery

The [pinned UMD](https://cdn.jsdelivr.net/npm/babylonjs@9.40.0/babylon.js) has 9,118,086 bytes. Keep the original, [Apache 2.0 terms](https://cdn.jsdelivr.net/npm/babylonjs@9.40.0/license.md) and [NOTICE](https://cdn.jsdelivr.net/npm/babylonjs@9.40.0/NOTICE.md) in `evidence/11G/vendor/babylon/`. The studio manifest pins each file. This trial uses procedural geometry without loaders, codecs or external assets. Desk 02 tested Babylon 7.54.3 with prelit batches. Neither speed nor version effects can be inferred across these trials.

The raw UMD calls `localStorage.setItem("test","")` and `removeItem("test")` during initialization. A VM negative control proves that an existing synthetic value disappears. Require the server to prepend exactly this string to the JS response only, preserving the pinned file on disk.

```js
"// Sortit 11G modified module scope to disable storage probe\nconst localStorage=undefined;\n"
```

Import as an ES module. The lexical binding triggers Babylon's in-memory fallback. No changes to window properties, storage methods or test instrumentation are needed. Expected response 9,118,177 bytes, SHA-256 `0d0b7e4177388b0100bafb9d08ed0a8f5382c1ee64f1e403689f52f3a4637470`. The test rejects any different response, checks both global and window paths against the same synthetic storage, and verifies zero writes and the surviving value. Recheck on every pin change.

## Renderer and checks

The host owns the camera path, trip state and decision to pass through a transparent panel. Babylon projects with its right-handed FreeCamera and returns near-first triangle hits via createPickingRay and multiPickWithRay. Each part has a native mesh, stable metadata and PBR material. Disabled head and stand meshes cannot enter the hit list. The only transparent mesh disables depth writes. A cabinet-only report hides the head while leaving the physical shelf selectable.

Exact sRGB conversions are requested in WebGL2. Equal sky and ground hemispheric fill 0.86, directional 1.65, 5 cd spot with glTF falloff, 3.5 m range, 52° outer half-angle and 0.55 inner fraction. A 1024² task-light shadow requests high-quality PCF. Native attenuation, tessellation and shading can differ from other engines. The host recreates a fresh canvas after loss. Babylon automatic restoration is disabled.

NullEngine checks each viewport with a fresh engine. Across 11 rays per size, maximum analytical projection error was below 0.000219 px at 960 × 600 and 0.000093 px at 720 × 540. Tests cover interruptions, coarse location, return state, cabinet preview and cancel, window and rear occlusion, lamp settings, cast and receive flags, unchanged fixture and teardown. NullEngine reports Poisson fallback (2), without GPU rasterization. Browser capture must verify actual PCF, visual quality, pointer coordinates, same-canvas resize, zero writes, network isolation, WebGL loss and blocked WebGL.
