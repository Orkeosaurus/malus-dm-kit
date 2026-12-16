// Tests for the DM Helper's `loot` case (issue #102; brief project-files/briefs/loot-condition.md): the helper's own part,
// which finds the hirelings by sheet before loot.js runs. dm-helper.js is a macro body: it runs here as an async function
// on a small Foundry mock whose journal pages and actors are a Collection like Foundry's (a Map with map, filter, find
// and some, and no flatMap), because the PC step at f1b467c found the helper calling an Array method on the pages.
// loot.js is stubbed: its own tests are loot.test.mjs. Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/loot/test-loot.mjs in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

// Foundry's Collection: a Map of id to document, iterated as its values, with the few Array-like methods it has
class Collection extends Map {
  constructor(docs = []) { super(docs.map((d) => [d.id, d])); }
  *[Symbol.iterator]() { yield* this.values(); }
  get contents() { return [...this.values()]; }
  map(f) { return this.contents.map(f); }
  filter(f) { return this.contents.filter(f); }
  find(f) { return this.contents.find(f); }
  some(f) { return this.contents.some(f); }
  getName(n) { return this.find((d) => d.name === n) ?? null; }
}

function world({ ledger = [], places = [], actors = [], noJournal = false } = {}) {
  const flagged = (flags) => ({ getFlag: (scope, key) => structuredClone(flags[key]) });
  const pages = new Collection(places.map((p, i) => ({ id: `p${i}`, name: p.name, ...flagged({ dmHelper: { size: "village", hirelings: p.hirelings } }) })));
  const journal = { name: "DM Helper", pages, ...flagged({ dmHelperLedger: ledger }) };
  const game = {
    user: { isGM: true }, time: { worldTime: 864000 },
    scenes: Object.assign(new Collection(), { active: null }),
    journal: new Collection(noJournal ? [] : [{ ...journal, id: "j1" }]),
    actors: new Collection(actors), users: new Collection(), combats: [], packs: new Collection(), settings: { get: () => null },
  };
  const foundry = { utils: { deepClone: (v) => (v === undefined ? undefined : structuredClone(v)) } };
  const seen = [];
  globalThis.MalusLoot = { action: async (args, ctx) => { seen.push({ args, ctx }); return "looted"; } };
  globalThis.canvas ??= null;
  const run = (args) => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", "Roll", "ChatMessage", CODE)(
    args, {}, game, foundry, async () => ({ ok: true, json: async () => ({}) }), { create: async () => journal },
    { notifications: { info() {}, warn() {} } }, {}, { on() {}, once() {} }, class {}, { create: () => { throw new Error("nothing may go to chat"); } });
  return { run, seen };
}

test("loot runs on Foundry's page Collection and finds a hireling by the ledger, a place's record or the Hirelings folder", async () => {
  const w = world({
    ledger: [{ actorId: "aLedger", name: "Hans", status: "employed" }],
    places: [{ name: "Ubersreik", hirelings: [{ actorId: "aPlace", name: "Else" }] }, { name: "Bogenhafen", hirelings: [] }],
  });
  assert.equal(await w.run({ action: "loot", from: "Orc" }), "looted");
  const { args, ctx } = w.seen[0];
  assert.deepEqual(args, { from: "Orc" });
  const hire = ctx.isHireling;
  assert.equal(hire({ id: "aLedger", name: "Hans" }), true);
  assert.equal(hire({ id: "aPlace", name: "Else" }), true);
  assert.equal(hire({ id: "aFolder", name: "Rudi", folder: { name: "Hirelings" } }), true);
  assert.equal(hire({ id: "aFoe", name: "Hans" }), false);            // a foe who shares a hireling's name is a foe
  assert.equal(hire(null), false);
});

test("loot with no DM Helper journal yet still runs: nobody is a hireling", async () => {
  const w = world({ noJournal: true });
  assert.equal(await w.run({ action: "loot", from: "Orc" }), "looted");
  assert.equal(w.seen[0].ctx.isHireling({ id: "x", name: "Hans" }), false);
});
