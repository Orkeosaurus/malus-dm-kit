// Tests for how a ready-made tutorial character's bags are packed (dm-kit/foundry/sandbox.js, packMaster): what
// characters.json marks "worn" is worn on the sheet, what it puts "in" a bag is in that bag, on a new sheet and once on
// one made before. The function is read out of sandbox.js (a macro body, not a module) and runs against a mock actor.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/sandbox.js"), "utf8");
const start = SRC.indexOf("async function packMaster"), end = SRC.indexOf("async function ensureMasters");
assert.ok(start > 0 && end > start, "packMaster is where the test expects it in sandbox.js");
const get = (o, p) => p.split(".").reduce((v, k) => v?.[k], o);
const packMaster = new Function("foundry", `${SRC.slice(start, end)}\nreturn packMaster;`)({ utils: { getProperty: get } });

function sheet(items) {
  const made = items.map(([id, name, type, system]) => ({ id, name, type, system, toObject() { return JSON.parse(JSON.stringify({ name, type, system })); } }));
  return { name: "Otto", items: made, flags: {}, calls: 0,
    async updateEmbeddedDocuments(kind, ups) {
      this.calls++;
      for (const { _id, ...up } of ups) for (const [p, v] of Object.entries(up)) { const ks = p.split("."), last = ks.pop(); get(made.find((i) => i.id === _id), ks.join("."))[last] = v; }
    },
    getFlag(s, k) { return this.flags[k]; }, async setFlag(s, k, v) { this.flags[k] = v; } };
}
const spec = { items: [{ name: "Cloak", worn: true }, { name: "Backpack", worn: true }, { name: "Tent", in: "Backpack" }, { name: "Dagger" }] };

test("worn and packed, whichever way the system keeps them; the rest is left alone; done once", async () => {
  const x = sheet([["c", "Cloak", "trapping", { worn: false, location: { value: null } }],
    ["b", "Backpack", "container", { worn: { value: false }, equipped: { value: false }, location: { value: null } }],
    ["t", "Tent", "trapping", { worn: false, location: { value: null } }], ["d", "Dagger", "weapon", { equipped: { value: false }, location: { value: null } }]]);
  assert.equal(await packMaster(x, spec), "");
  const sys = Object.fromEntries(x.items.map((i) => [i.name, i.system]));
  assert.equal(sys.Cloak.worn, true);
  assert.deepEqual([sys.Backpack.worn.value, sys.Backpack.equipped.value], [true, true]);
  assert.equal(sys.Tent.location.value, "b");
  assert.equal(sys.Tent.worn, false);
  assert.deepEqual(sys.Dagger, { equipped: { value: false }, location: { value: null } });
  sys.Tent.location.value = null;                    // taken out since, by whoever keeps the sheet
  assert.equal(await packMaster(x, spec), "");
  assert.deepEqual([x.calls, sys.Tent.location.value], [1, null]);
});

test("what is not on the sheet, or did not take, is said, and tried again next time", async () => {
  const x = sheet([["c", "Cloak", "trapping", { worn: false }], ["t", "Tent", "trapping", { location: { value: null } }]]);
  assert.match(await packMaster(x, spec), /Backpack is not on the sheet.*Tent: no Backpack/);
  assert.equal(x.flags.tutorialPacked, undefined);
  const y = sheet([["c", "Cloak", "trapping", {}]]);
  assert.match(await packMaster(y, { items: [{ name: "Cloak", worn: true }] }), /Cloak cannot be worn/);
});
