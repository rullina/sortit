import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vm from 'node:vm';

const [source, out] = process.argv.slice(2);
assert(source && out, 'node pack-data.mjs <fixture-dir> <output-dir>');
const target = resolve(out, 'fixture');
assert.notEqual(resolve(source), target, 'Keep source and destination separate');
const json = readFileSync(join(source, 'scene.json'), 'utf8');
const scene = JSON.parse(json);
const binary = readFileSync(join(source, 'scene.bin'));
const maps = readFileSync(join(source, 'maps.js'));
assert.equal(scene.version, 1);
assert.equal(scene.source, '2155444f6d7597b64202627a297b8b1f1c65eeb1');
assert.equal(scene.rooms.length, 6);
assert(scene.geometries.length);
for (const g of scene.geometries) {
  for (const name of ['position', 'normal', 'uv', 'index']) {
    const [offset, count] = g[name];
    assert(Number.isSafeInteger(offset) && offset >= 0 && offset % 4 === 0);
    assert(Number.isSafeInteger(count) && count >= 0 && offset + 4 * count <= binary.length);
  }
}

// No fetch, module import, or server. Limit temporary decoded strings to 48 KiB.
const lines = [
  '(() => { "use strict";',
  'const bytes = new Uint8Array(' + binary.length + ');',
  'let offset = 0;',
  'function append(text) {',
  '  const chunk = atob(text);',
  '  for (let i = 0; i < chunk.length; i++) bytes[offset++] = chunk.charCodeAt(i);',
  '}',
];
const chunk = 48 * 1024;
for (let i = 0; i < binary.length; i += chunk) {
  lines.push('append("' + binary.subarray(i, i + chunk).toString('base64') + '");');
}
lines.push(
  'if (offset !== bytes.length) throw Error("Incomplete scene");',
  'window.apartmentScene = JSON.parse(' + JSON.stringify(json) + ');',
  'window.apartmentBinary = bytes.buffer;',
  '})();', ''
);
const data = Buffer.from(lines.join('\n'));
const ctx = {window:{}, atob};
vm.runInNewContext(data.toString(), ctx, {filename:'data.js'});
assert.equal(JSON.stringify(ctx.window.apartmentScene), JSON.stringify(scene));
assert(binary.equals(Buffer.from(ctx.window.apartmentBinary)));
const hash = value => createHash('sha256').update(value).digest('hex');
const manifest = {
  source: scene.source,
  inputSha256: {'scene.json':hash(json), 'scene.bin':hash(binary), 'maps.js':hash(maps)},
  outputSha256: {'data.js':hash(data), 'maps.js':hash(maps)},
};
mkdirSync(target, {recursive:true});
writeFileSync(join(target, 'data.js'), data);
writeFileSync(join(target, 'maps.js'), maps);
writeFileSync(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
