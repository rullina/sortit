import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const [vendors, fixture, out] = process.argv.slice(2);
assert(vendors && fixture && out, 'node verify.mjs <11G-vendor-dir> <fixture-dir> <output-dir>');
const read = (base, path) => readFileSync(join(base, path));
const hash = value => createHash('sha256').update(value).digest('hex');
const engineFiles = JSON.parse(read(out, 'vendor/manifest.json'));
const dataFiles = JSON.parse(read(out, 'fixture/manifest.json'));
function verifyHashes(base, records) {
  for (const [path, expected] of Object.entries(records)) {
    const bytes = read(base, path);
    assert.equal(hash(bytes), expected.sha256 ?? expected, path);
    if (expected.bytes) assert.equal(bytes.length, expected.bytes, path);
  }
}
verifyHashes(vendors, engineFiles.inputSha256);
verifyHashes(join(out, 'vendor'), engineFiles.outputs);
verifyHashes(fixture, dataFiles.inputSha256);
verifyHashes(join(out, 'fixture'), dataFiles.outputSha256);
const licenses = {
  'three/THREE-LICENSE.txt': 'THREE-LICENSE.txt',
  'babylon/license.md': 'babylon-license.md',
  'babylon/NOTICE.md': 'babylon-NOTICE.md'
};
for (const [input, name] of Object.entries(licenses)) {
  assert(read(vendors, input).equals(read(out, 'vendor/licenses/' + name)), input);
}

function sandbox() {
  const data = new Map([['test', 'keep']]);
  const writes = [], network = [];
  const storage = {
    setItem(k, v) { writes.push(['set', k, v]); data.set(k, v); },
    removeItem(k) { writes.push(['remove', k]); data.delete(k); },
    getItem(k) { return data.get(k) ?? null; },
  };
  const ctx = {atob};
  ctx.window = ctx;
  let reads = 0;
  Object.defineProperty(ctx, 'localStorage', {get() { reads++; return storage; }});
  for (const api of ['fetch','XMLHttpRequest','WebSocket','EventSource','Worker','importScripts']) {
    ctx[api] = function () { network.push(api); throw Error('Blocked ' + api); };
  }
  vm.createContext(ctx, {codeGeneration: {strings:false, wasm:false}});
  return {
    ctx, data, writes, network,
    reads: () => reads,
    run(base, path) {
      vm.runInContext(read(base, path).toString(), ctx, {filename:path, displayErrors:false});
    }
  };
}

// Confirm the trap observes the unmodified UMD overwriting and deleting an existing key.
const raw = sandbox();
raw.run(vendors, 'babylon/babylon.js');
assert.deepEqual(raw.writes, [['set','test',''],['remove','test']]);
assert.equal(raw.data.has('test'), false);
assert.deepEqual(raw.network, []);

const trial = sandbox();
for (const path of ['vendor/three.js', 'vendor/babylon.js', 'fixture/data.js', 'fixture/maps.js']) {
  trial.run(out, path);
}
const {THREE, BABYLON, buildMaps, apartmentScene, apartmentBinary} = trial.ctx;
assert.equal(THREE.REVISION, '160');
assert.equal(BABYLON.Engine.Version, '9.40.0');
const exported = read(vendors, 'three/three.module.min.js').toString().split('export{')[1]
  .split('}')[0].split(',').map(pair => pair.split(' as ')[1]).sort();
assert.deepEqual(Object.keys(THREE).sort(), exported);
assert.equal(typeof buildMaps, 'function');
assert.equal(JSON.stringify(apartmentScene), JSON.stringify(JSON.parse(read(fixture, 'scene.json'))));
assert(read(fixture, 'scene.bin').equals(Buffer.from(apartmentBinary)));
assert.equal(BABYLON.DataStorage.ReadString('test', 'missing'), 'missing');
BABYLON.DataStorage.WriteString('test', 'isolated');
assert.equal(BABYLON.DataStorage.ReadString('test', 'missing'), 'isolated');
assert.equal(trial.reads(), 0);
assert.deepEqual(trial.writes, []);
assert.equal(trial.data.get('test'), 'keep');
assert.deepEqual(trial.network, []);
console.log(JSON.stringify({
  utc: new Date().toISOString(), node:process.version, result:'pass',
  scope:'CPU script startup, synthetic storage and fixture decoding only',
  originalUMD:{writes:raw.writes, sentinelRemoved:!raw.data.has('test')},
  classicScripts:{
    threeRevision:THREE.REVISION, threeExports:exported.length, babylonVersion:BABYLON.Engine.Version,
    storageReadCount:trial.reads(), writes:trial.writes, sentinel:trial.data.get('test'),
    memoryValue:BABYLON.DataStorage.ReadString('test'), networkApiCalls:trial.network,
    rooms:apartmentScene.rooms.length, geometryBytes:apartmentBinary.byteLength,
    matched:'All manifest hashes, JSON values, binary contents and map script bytes',
    matchedLicenseBytes:Object.keys(licenses)
  }
}, null, 2));
