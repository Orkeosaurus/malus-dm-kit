// Tests for tools/book-handouts.mjs: the catalogue's ids and its merge (issue #28 Build 1). No Foundry.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { idOf, merge, CATALOGUE } from "../book-handouts.mjs";

test("ids are the module's short name and the file's", () => {
  assert.equal(idOf("wfrp4e-eis", "modules/wfrp4e-eis/assets/handouts/handout-2.webp"), "eis-handout-2");
  assert.equal(idOf("wfrp4e-middenheim", "modules/wfrp4e-middenheim/assets/handouts/gotthards-note.webp"), "middenheim-gotthards-note");
});

test("a run keeps the looked-at fields, fills names from Foundry and drops pictures no longer installed", () => {
  const old = { handouts: [{ id: "eis-handout-2", kind: "letter", written: true, language: "Reikspiel", about: "x" },
    { id: "gone-one", kind: "note" }] };
  const found = [{ module: "wfrp4e-eis", title: "Enemy in Shadows", path: "modules/wfrp4e-eis/assets/handouts/handout-2.webp",
    name: "Handout 2", where: "shown on A > B" },
  { module: "wfrp4e-eis", title: "Enemy in Shadows", path: "modules/wfrp4e-eis/assets/handouts/handout-10.webp" }];
  const cat = merge(found, old);
  assert.deepEqual(cat.handouts.map((h) => h.id), ["eis-handout-2", "eis-handout-10"], "numeric order");
  assert.equal(cat.handouts[0].kind, "letter");
  assert.equal(cat.handouts[0].name, "Handout 2");
  assert.equal(cat.handouts[1].written, null, "new: shown as it is until looked at");
});

test("a module switched off keeps its entries as they were", () => {
  const old = { handouts: [{ id: "eis-handout-1", module: "wfrp4e-eis", path: "modules/wfrp4e-eis/assets/handouts/handout-1.webp", kind: "bill", written: true },
    { id: "middenheim-x", module: "wfrp4e-middenheim", path: "modules/wfrp4e-middenheim/assets/handouts/x.webp", kind: "note", written: true }] };
  const cat = merge([], old, ["wfrp4e-middenheim"]);
  assert.deepEqual(cat.handouts.map((h) => [h.id, h.kind]), [["eis-handout-1", "bill"]], "Enemy in Shadows is off: kept; Middenheim on without it: dropped");
});

test("the catalogue in the repo parses and holds paths only", () => {
  const cat = JSON.parse(readFileSync(CATALOGUE, "utf8"));
  assert.ok(cat.handouts.length >= 16);
  for (const h of cat.handouts) {
    assert.match(h.path, /^modules\/[\w-]+\/assets\/handouts\/[\w-]+\.webp$/);
    assert.ok(["letter", "bill", "note", "sign", "map", "picture"].includes(h.kind), h.id);
    assert.equal(typeof h.written, "boolean", h.id);
  }
});
