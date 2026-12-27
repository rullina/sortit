# Babylon runtime modification

Only the response at `/vendor/babylon/babylon.js` changes. The original [9.40.0 UMD package](https://cdn.jsdelivr.net/npm/babylonjs@9.40.0/babylon.js) probes storage on import and can remove an existing `test` key. Serve this file via dynamic import with a two-line prefix ending in LF. It shadows the unqualified storage binding inside this module alone. Keep the original file and [license](https://cdn.jsdelivr.net/npm/babylonjs@9.40.0/license.md) and [NOTICE](https://cdn.jsdelivr.net/npm/babylonjs@9.40.0/NOTICE.md) untouched. Both notices are linked in the local replay.

```js
// Sortit 11G modified module scope to disable storage probe
const localStorage=undefined;
```

| Babylon runtime | Bytes | SHA-256, hex |
| --- | ---: | --- |
| Original on disk | 9,118,086 | d252dd1d16e568d1194273179c227341c602e5be3536eb84e118b160d72883a0 |
| Served module | 9,118,177 | 0d0b7e4177388b0100bafb9d08ed0a8f5382c1ee64f1e403689f52f3a4637470 |

`manifest.json` pins original files using Base64. Capture records both original and served hashes in hex. From the studio directory, run `node --test studio.test.mjs` for response integrity and `node --experimental-vm-modules --test ../../../11g-02-babylon/scene/lab11g/adapter.test.mjs` for the destructive synthetic control and guarded import. Revalidate both on package changes. The guard does not prevent explicit global storage access or other persistence calls.
