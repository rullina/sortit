import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { importList, exportList } from "./packing.mjs";

const source = readFileSync(new URL("./shoot.json", import.meta.url), "utf8");
const saved = exportList(importList(source));
const restored = importList(saved);
assert.deepEqual(restored, JSON.parse(source));
assert.equal(exportList(restored), saved);
const contents = bag => restored.items.filter(row => row.place === bag).map(row => row.id);
assert.deepEqual(contents("bag"), ["camera", "pouch", "spare-2", "battery"]);
assert.deepEqual(contents("pouch"), ["spare", "tape"]);
const cables = restored.items.filter(row => row.name === "USB-C cable");
assert.deepEqual(cables.map(row => [row.id, row.place]), [["spare", "pouch"], ["spare-2", "bag"]]);
const totals = {pc: 0, m: 0};
for (const row of restored.items) if (row.kind === "item") totals[row.unit] += row.qty;
assert.deepEqual(totals, {pc: 5, m: 1.5});
console.log("PASS round trip, order, forward reference, two cable IDs, 5 pc + 1.5 m");

function reject(change, reason) {
  const bad = JSON.parse(source);
  const find = id => bad.items.find(row => row.id === id);
  change(bad.items, find);
  assert.throws(() => importList(JSON.stringify(bad)), {message: reason});
  assert.throws(() => exportList(bad), {message: reason});
  console.log("PASS rejected on import and export", reason);
}

reject((rows, find) => rows.push({...find("spare"), place: "bag"}), "Duplicate ID: spare");
reject((rows, find) => {
  rows.push({...find("bag"), id: "case", place: "pouch"});
  find("pouch").place = "case";
}, "Circular placement: pouch");
reject((rows, find) => { find("bag").place = "bag"; }, "Circular placement: bag");
reject((rows, find) => { find("spare").place = "missing"; }, "Unknown or non-bag parent: missing");
reject((rows, find) => { find("spare").place = "camera"; }, "Unknown or non-bag parent: camera");
reject((rows, find) => { find("battery").qty = 0.5; }, "Invalid quantity or unit: battery");
reject((rows, find) => { find("tape").unit = "ft"; }, "Invalid quantity or unit: tape");
assert.equal(exportList(restored), saved);
