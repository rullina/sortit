# Babylon.js matched renderer

Experimental only. Run the desk 02 host with `?engine=babylon`. Serve this folder at
`/babylon/` and the local runtime folder at `/vendor/babylon/` on the same loopback origin.
The host supplies the 960 × 540 canvas, baked scene, view-projection matrices, input and fallback.
No animation loop, scene data, log writes, decoder downloads or product changes here.

## Pinned files

[Package metadata](https://registry.npmjs.org/babylonjs/7.54.3) identifies Babylon.js 7.54.3,
Apache-2.0. Retain [upstream attribution](https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/NOTICE.md)
and [license](https://github.com/BabylonJS/Babylon.js/blob/7.54.3/license.md).
The unmodified [UMD build](https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/babylon.js) sits outside Git.
The [file manifest](https://data.jsdelivr.com/v1/package/npm/babylonjs@7.54.3/flat) matches all three SHA-256 values.
Keep one shared copy in `D:\Sortit-Astra-1227\evidence\02\vendor\babylon`.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| babylon.js | 6794120 | 420088fc4c31c22591703ce207c7736f15419faa556b0678d28f71dbf7ea523a |
| LICENSE.md | 9226 | 9362ea9ea17cb221a20cbbd63f404710834cc273d2a9a7b60314fd68ab702cd6 |
| NOTICE.md | 46 | 225463efd81558f120a6e0cdd7f4c1007ed486006d1228c4849fee0c49715823 |

Manual recovery only, from an empty runtime folder with network access. Verify hashes before use.

```powershell
curl.exe -fsSL https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/babylon.js -o babylon.js
curl.exe -fsSL https://raw.githubusercontent.com/BabylonJS/Babylon.js/7.54.3/license.md -o LICENSE.md
curl.exe -fsSL https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/NOTICE.md -o NOTICE.md
Get-FileHash -Algorithm SHA256 babylon.js,LICENSE.md,NOTICE.md | Format-List
```

## Scope

Each batch uses a Babylon mesh with unindexed GPU buffers and a ShaderMaterial.
The active FreeCamera satisfies Scene.render. Only the supplied uVP transforms vertices.
Alpha index preserves translucent order. Compilation finishes before create resolves.
The host must handle rejected WebGL2 creation. Disposing the adapter releases its engine.
No glTF loaders, shadows, editor, inventory selection or real room migration are tested here.
The UMD build includes many unused features. Its byte count cannot predict the size of a
tree-shaken build. Compare this exact build only under the shared protocol.
