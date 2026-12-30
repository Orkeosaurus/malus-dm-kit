// Tests for malus-narrator/weight.js: a trapping made with no Encumbrance gets the book's (Core pp. 293, 301, 304), so a
// sheet's total can be counted. The hooks run on a mock; the real sheets are proved in the PC step
// (dm-kit/build-test/weight/test-weight.mjs). Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const W = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/weight.js")).href);

const item = (name, enc, more = {}) => ({ id: name, name, type: "trapping", system: { encumbrance: enc, quantity: { value: 1 } },
  updateSource(ch) { this.system.encumbrance.value = ch["system.encumbrance.value"]; }, ...more });

test("bookWeight: a bag carried counts as worn (one less), a book is 1, small things and words are 0", () => {
  assert.equal(W.bookWeight("Backpack containing Tinderbox"), 1);
  assert.equal(W.bookWeight("Sling Bag containing 2 Candles"), 0);
  assert.equal(W.bookWeight("Sling Bag containing Writing Kit and 1d10 sheets of Parchment"), 0);
  assert.equal(W.bookWeight("Book"), 1);
  for (const n of ["1d10 Matches", "a Hood or Mask", "Alcohol", "Opinions", "Rations (1 day)", "Stolen Goods worth 3d10 Shillings", "Bookmark", ""])
    assert.equal(W.bookWeight(n), 0, n);
});

test("noWeight: only an item that should have a number and has none", () => {
  assert.equal(W.noWeight(item("Matches", {})), true);
  assert.equal(W.noWeight(item("Matches", { value: undefined })), true);
  assert.equal(W.noWeight(item("Matches", { value: NaN })), true);
  assert.equal(W.noWeight(item("Matches", { value: 0 })), false, "0 is a weight");
  assert.equal(W.noWeight(item("Coin", { value: 0.005 })), false);
  assert.equal(W.noWeight({ name: "Haggle", type: "skill", system: {} }), false, "a skill weighs nothing and has no field");
});

test("the hooks: a new item is weighed before it is made, a new character's items right after, by the window that made it", async () => {
  const on = {}, updates = [];
  globalThis.Hooks = { on: (k, f) => { on[k] = f; } };
  globalThis.game = { user: { id: "me" } };
  try {
    W.initWeight();
    const one = item("Backpack containing Tinderbox", {});
    on.preCreateItem(one);
    assert.equal(one.system.encumbrance.value, 1);
    const set = item("Backpack containing Tinderbox", { value: 2 });
    on.preCreateItem(set);
    assert.equal(set.system.encumbrance.value, 2, "a weight already there is never changed");
    const pc = (type) => ({ name: "New dwarf", type, items: [item("1d10 Matches", {}), item("Dagger", { value: 0 }), item("Book", {})],
      updateEmbeddedDocuments: async (kind, ups) => { updates.push([kind, ups]); } });
    await on.createActor(pc("character"), {}, "someone else");
    await on.createActor(pc("npc"), {}, "me");
    assert.deepEqual(updates, []);
    await on.createActor(pc("character"), {}, "me");
    assert.deepEqual(updates, [["Item", [{ _id: "1d10 Matches", "system.encumbrance.value": 0 }, { _id: "Book", "system.encumbrance.value": 1 }]]]);
  } finally { delete globalThis.Hooks; delete globalThis.game; }
});
