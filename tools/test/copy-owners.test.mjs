// Tests for malus-narrator/copy-owners.js (issue #37 gap 1): a sandbox copy follows its real PC's owners.
// Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const hooks = {};
globalThis.Hooks = { on: (n, f) => { hooks[n] = f; }, once: (n, f) => { hooks[n] = f; } };
const C = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/copy-owners.js")).href);

test("ownershipUpdate: the same owners need nothing", () => {
  assert.equal(C.ownershipUpdate({ default: 0, gm: 3, p1: 3 }, { default: 0, gm: 3, p1: 3 }), null);
});

test("ownershipUpdate: an owner added to the real PC later is added to the copy", () => {
  assert.deepEqual(C.ownershipUpdate({ default: 0, p1: 3, p2: 3 }, { default: 0, p1: 3 }), { "ownership.p2": 3 });
});

test("ownershipUpdate: a changed level follows; an owner only the copy has is left (a reset matches it in full)", () => {
  assert.deepEqual(C.ownershipUpdate({ default: 2, p1: 3 }, { default: 0, p1: 3, old: 3 }), { "ownership.default": 2 });
});

function world(real, copy, me = { id: "gm", isGM: true, name: "Gamemaster", active: true, isSelf: true }) {
  const updates = [];
  copy.update = async (u) => { updates.push(u); };
  const actors = [real, copy];
  globalThis.game = { user: me, users: Object.assign([me], { activeGM: me }), actors: Object.assign(actors, { get: (id) => actors.find((a) => a.id === id) }) };
  return updates;
}
const flags = (f) => ({ getFlag: (s, k) => f[k] });

test("followOwners and the hooks: the table's GM window copies the real PC's owners onto its copy", async () => {
  const real = { id: "r", name: "Lambert", ownership: { default: 0, p3: 3 }, ...flags({}) };
  const copy = { id: "c", name: "Lambert (Tutorial)", ownership: { default: 0 }, ...flags({ tutorialCopy: true, tutorialOf: "r" }) };
  const ups = world(real, copy);
  assert.equal(await C.followOwners(real), 1);
  assert.deepEqual(ups, [{ "ownership.p3": 3 }]);
  hooks.updateActor(real, { name: "x" });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(ups.length, 1, "a change that is not ownership does nothing");
  hooks.updateActor(real, { ownership: { p3: 3 } });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(ups.length, 2, "an ownership change follows");
  hooks.updateActor(copy, { ownership: { p3: 3 } });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(ups.length, 2, "a copy's own change is never copied anywhere");
  assert.equal(await C.sweepOwners(), 1, "the sweep at load does the same for every copy");
});

test("only a GM window acts", async () => {
  const real = { id: "r", name: "Lambert", ownership: { p3: 3 }, ...flags({}) };
  const copy = { id: "c", name: "Lambert (Tutorial)", ownership: {}, ...flags({ tutorialCopy: true, tutorialOf: "r" }) };
  const ups = world(real, copy, { id: "p3", isGM: false, name: "Riki", active: true, isSelf: true });
  hooks.updateActor(real, { ownership: { p3: 3 } });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(ups.length, 0);
});
