import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [source, out] = process.argv.slice(2);
assert(source && out, 'node stage.mjs <11G-vendor-dir> <output-dir>');
const pins = {
  'three/three.module.min.js': '8acd07f8038b419c68744d1a94d24b26e3a203479b59640b08e557864ce928d6',
  'three/THREE-LICENSE.txt': 'a70d6dc2d2a6464ee9ee503b1881d5aa884abdec63b4c7064f0c5ad827a7d2b4',
  'babylon/babylon.js': 'd252dd1d16e568d1194273179c227341c602e5be3536eb84e118b160d72883a0',
  'babylon/license.md': '9362ea9ea17cb221a20cbbd63f404710834cc273d2a9a7b60314fd68ab702cd6',
  'babylon/NOTICE.md': '225463efd81558f120a6e0cdd7f4c1007ed486006d1228c4849fee0c49715823',
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const inputs = {};
for (const [path, expected] of Object.entries(pins)) {
  const bytes = readFileSync(join(source, path));
  assert.equal(sha(bytes), expected, 'Pin mismatch for ' + path);
  inputs[path] = bytes;
}

// Three 0.160.1 is a single ES module. Keep strict mode and expose all named exports.
const three = inputs['three/three.module.min.js'].toString();
const parts = three.match(/^([\s\S]*)export\{([^{}]+)\};\s*$/);
assert(parts, 'Expected one Three export list');
const fields = parts[2].split(',').map(item => {
  const alias = item.match(/^([$\w]+) as ([$\w]+)$/);
  assert(alias, 'Unexpected export ' + item);
  return alias[2] + ':' + alias[1];
});
const classic = [
  '// Sortit research adaptation of Three.js 0.160.1. Named exports exposed as THREE for local classic scripts.',
  '(() => { "use strict";',
  parts[1],
  'globalThis.THREE = {' + fields.join(',') + '};',
  '})();', ''
].join('\n');

// The UMD probe tries localStorage.setItem("test","") then removeItem("test").
// Shadow only the library binding. Its own catch path supplies transient storage.
const raw = inputs['babylon/babylon.js'].toString();
assert.equal(raw.match(/\blocalStorage\b/g)?.length, 3);
const body = raw.replace(/\n\/\/# sourceMappingURL=babylon\.js\.map\s*$/, '');
assert(body.length < raw.length);
const guarded = [
  '// Modified for Sortit research. Babylon.js 9.40.0 UMD. Local storage is lexically disabled. Source map link removed.',
  '(function(localStorage){',
  body,
  '}).call(globalThis, void 0);', ''
].join('\n');

const files = {
  'three.js': Buffer.from(classic),
  'babylon.js': Buffer.from(guarded),
  'licenses/THREE-LICENSE.txt': inputs['three/THREE-LICENSE.txt'],
  'licenses/babylon-license.md': inputs['babylon/license.md'],
  'licenses/babylon-NOTICE.md': inputs['babylon/NOTICE.md'],
};
const manifest = {
  engines: {
    THREE: { version: '0.160.1', license: 'MIT', origin: 'https://registry.npmjs.org/three/0.160.1',
      source: 'scene/vendor/three.module.min.js at 2155444f6d7597b64202627a297b8b1f1c65eeb1',
      changes: 'Convert named ES exports to a strict classic script namespace.' },
    BABYLON: { version: '9.40.0', license: 'Apache-2.0', origin: 'https://registry.npmjs.org/babylonjs/9.40.0',
      source: '11G local Babylon UMD',
      changes: 'Shadow localStorage within the library to use its own memory fallback. Remove source map directive.' }
  },
  inputSha256: pins,
  outputs: Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, {bytes: bytes.length, sha256: sha(bytes)}])),
};
const target = join(out, 'vendor');
mkdirSync(join(target, 'licenses'), { recursive: true });
for (const [path, bytes] of Object.entries(files)) writeFileSync(join(target, path), bytes);
writeFileSync(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest.outputs, null, 2));
