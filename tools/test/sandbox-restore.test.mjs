// Tests for how the sandbox reset puts a start person's sheet back (dm-kit/foundry/sandbox.js, restoreActor), thread
// "Finish the test sandbox in the repo", 2026-11-19. The first reset deleted and re-made every item, and WFRP4e ran
// each item's creation scripts again; one waited on a dialog nobody answers on the hidden Claude login, and the reset
// hung. Now: changed in place, only what is missing is made, without its creation scripts (put back by an update),
// and nothing waits more than 20 s. Run anywhere with Node 18+:  node --test tools/test/
// The functions are read out of sandbox.js (a macro body, not a module) and run against a mock actor.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/sandbox.js"), "utf8");
const start = SRC.indexOf("const CREATE_TRIGGERS");
const end = SRC.indexOf("async function threatClock");
assert.ok(start > 0 && end > start, "restoreActor's block is where the test expects it in sandbox.js");
const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));

function load(waitMs) {
  const said = [];
  const body = SRC.slice(start, end).replace("const WAIT_MS = 20000;", `const WAIT_MS = ${waitMs};`);
  const foundry = { utils: {
    deepClone: clone,
    isEmpty: (o) => !o || Object.keys(o).length === 0,
    diffObject: (a, b) => Object.fromEntries(Object.entries(b).filter(([k, v]) => JSON.stringify(a?.[k]) !== JSON.stringify(v))),
  } };
  const f = new Function("foundry", "sleep", "say", `${body}\nreturn { restoreActor, createQuiet, restoreEmbedded };`);
  return { ...f(foundry, (ms) => new Promise((r) => setTimeout(r, ms)), (m) => said.push(m)), said };
}

class Coll extends Map {
  filter(fn) { return [...this.values()].filter(fn); }
  map(fn) { return [...this.values()].map(fn); }
  get size() { return super.size; }
}
// a mock WFRP4e actor: making an item runs its "immediate" scripts first, and one that asks for a dialog never returns
function actor({ items = [], effects = [], system = {}, start }) {
  const log = [];
  const doc = (o) => ({ ...clone(o), id: o._id, toObject() { const { id, toObject, effects, updateEmbeddedDocuments, ...rest } = this; return clone({ ...rest, effects: effects ? [...effects.values()].map((e) => e.toObject()) : undefined }); } });
  const item = (o) => {
    const d = doc(o);
    d.effects = new Coll((o.effects ?? []).map((e) => [e._id, doc(e)]));
    d.updateEmbeddedDocuments = async (type, ups) => { for (const u of ups) { log.push(`update item effect ${u._id}`); d.effects.get(u._id).system.scriptData = clone(u["system.scriptData"]); } };
    return d;
  };
  const a = {
    name: "Hireling", log, system: clone(system), items: new Coll(items.map((o) => [o._id, item(o)])), effects: new Coll(effects.map((o) => [o._id, doc(o)])),
    getFlag: () => start,
    toObject() { return { system: clone(this.system) }; },
    getEmbeddedCollection(t) { return t === "Item" ? this.items : this.effects; },
    async update(d) { log.push("update actor"); Object.assign(this.system, clone(d.system)); },
    async deleteEmbeddedDocuments(t, ids) { for (const id of ids) { log.push(`delete ${t} ${id}`); this.getEmbeddedCollection(t).delete(id); } },
    async updateEmbeddedDocuments(t, ups) {
      for (const u of ups) { log.push(`update ${t} ${u._id}`); const d = this.getEmbeddedCollection(t).get(u._id); if (u["system.scriptData"]) d.system.scriptData = clone(u["system.scriptData"]); else Object.assign(d, clone(u)); }
    },
    async createEmbeddedDocuments(t, list, opts) {
      for (const o of list) {
        const scripts = t === "Item" ? (o.effects ?? []).flatMap((e) => e.system?.scriptData ?? []) : (o.system?.scriptData ?? []);
        if (scripts.some((s) => s.trigger === "immediate" && /ItemDialog/.test(s.script))) { log.push(`dialog for ${o._id}`); await new Promise(() => {}); }
        log.push(`create ${t} ${o._id}${opts?.keepId ? " keepId" : ""}`);
        this.getEmbeddedCollection(t).set(o._id, t === "Item" ? item(o) : doc(o));
      }
    },
  };
  return a;
}
const asker = { _id: "e1", name: "Pick a skill", system: { scriptData: [{ trigger: "immediate", script: "await ItemDialog.create(...)" }, { trigger: "prepareData", script: "x" }] } };
const sword = { _id: "i1", name: "Sword", type: "weapon", system: { damage: "+SB+4" } };
const talent = { _id: "i2", name: "Savvy", type: "talent", system: {}, effects: [asker] };

test("nothing changed in play: nothing is deleted or made again, so no creation script runs", async () => {
  const S = load(20000);
  const st = { system: { wounds: 10 }, items: [sword, talent], effects: [] };
  const a = actor({ items: [sword, talent], system: { wounds: 10 }, start: st });
  assert.equal(await S.restoreActor(a), true);
  assert.deepEqual(a.log, []);
});

test("changed in play: put back in place; a lost item with a dialog script is made without it, then the script returns", async () => {
  const S = load(20000);
  const st = { system: { wounds: 10 }, items: [sword, talent], effects: [] };
  const a = actor({ items: [{ ...sword, system: { damage: "+SB+1" } }, { _id: "i9", name: "Stolen ring", system: {} }], system: { wounds: 3 }, start: st });
  assert.equal(await S.restoreActor(a), true);
  assert.deepEqual(a.log, ["update actor", "delete Item i9", "update Item i1", "create Item i2 keepId", "update item effect e1"]);
  assert.equal(a.system.wounds, 10);
  assert.equal(a.items.get("i1").system.damage, "+SB+4");
  assert.deepEqual(a.items.get("i2").effects.get("e1").system.scriptData, asker.system.scriptData, "the scripts are back as they were");
});

test("an effect on the actor with an immediate dialog script is made quietly too", async () => {
  const S = load(20000);
  const st = { system: {}, items: [], effects: [asker] };
  const a = actor({ start: st });
  assert.equal(await S.restoreActor(a), true);
  assert.deepEqual(a.log, ["create ActiveEffect e1 keepId", "update ActiveEffect e1"]);
});

test("a creation that still waits is given up after the time limit, with a warning, and the reset goes on", async () => {
  const S = load(100);
  const a = actor({ start: { system: {}, items: [], effects: [] } });
  a.createEmbeddedDocuments = () => new Promise(() => {});      // e.g. a module's own prompt
  await assert.rejects(S.createQuiet(a, "Item", [sword]), /no answer in 0.1 s/);
  const b = actor({ start: { system: {}, items: [sword], effects: [] } });
  b.createEmbeddedDocuments = () => new Promise(() => {});
  assert.equal(await S.restoreActor(b), false);
  assert.match(S.said.join("\n"), /WARNING: Hireling's sheet not fully back/);
});

// #131's PC run 2: a copy's Drive advances changed in a player's window waited on the system's Experience dialog
test("advances changed in play go back without the system's Experience dialog, which nobody answers here", async () => {
  const S = load(100);
  const drive = (n) => ({ _id: "s1", name: "Drive", type: "skill", system: { advances: { value: n } } });
  const a = actor({ items: [drive(0)], system: { characteristics: { ag: { advances: 9 } } }, start: { system: { characteristics: { ag: { advances: 5 } } }, items: [drive(10)], effects: [] } });
  const { update, updateEmbeddedDocuments } = a, asks = (opts) => (opts?.skipExperienceChecks ? null : new Promise(() => {}));
  a.update = async function (d, opts) { await asks(opts); return update.call(this, d); };
  a.updateEmbeddedDocuments = async function (t, ups, opts) { await asks(opts); return updateEmbeddedDocuments.call(this, t, ups); };
  assert.equal(await S.restoreActor(a), true, S.said.join("\n"));
  assert.equal(a.items.get("s1").system.advances.value, 10);
  assert.equal(a.system.characteristics.ag.advances, 5);
});

// #178: a spell's area still on the map when the sandbox is reset
test("a scene put back first loses the areas code left on it, quietly, and no other region", async () => {
  const cut = SRC.slice(SRC.indexOf("async function restoreType"), SRC.indexOf("// the sandbox helper's memory"));
  assert.match(cut, /async function restoreScene/, "restoreScene's block is where the test expects it in sandbox.js");
  const calls = [], coll = () => Object.assign([], { get: () => undefined });
  const ring = { id: "r1", flags: { "malus-narrator": { area: "{}" } } }, own = { id: "r2", flags: {} };
  const scene = { name: "Hub", id: "hub", tokens: coll(), walls: coll(), lights: coll(), tiles: coll(), notes: coll(), sounds: coll(), regions: [ring, own],
    getFlag: (s, k) => (k === "sandboxStart" ? { tokens: [], walls: [], lights: [], tiles: [], notes: [], darkness: 0 } : null),
    deleteEmbeddedDocuments: async (...a) => calls.push(a), createEmbeddedDocuments: async () => [], updateEmbeddedDocuments: async () => [], update: async () => {} };
  const restoreScene = new Function("isCopy", "SM", "DT", `${cut}\nreturn restoreScene;`)(() => false, async () => "{}", async () => "");
  assert.match(await restoreScene(scene), /^Hub: /);
  assert.deepEqual(calls, [["Region", ["r1"], { malusReset: true }]]);
});

test("a copy of a drunk or hungover PC starts sober: no state, no drink effects, without the hangover's one Fatigued (#182)", async () => {
  const i = SRC.indexOf("async function makeCopy"), body = SRC.slice(i, SRC.indexOf("async function matchReal"));
  const copyOf = (flags, effects) => new Function("foundry", "folder", "firstWord", "Actor", `${body}\nreturn makeCopy;`)(
    { utils: { randomID: () => "new" } }, async () => ({ id: "f" }), (n) => n.split(" ")[0], { create: async (d) => d })(
    { id: "real", name: "Ada Brandt", toObject: () => clone({ flags: { world: flags }, effects }) });
  const tired = (value) => ({ name: "Fatigued", statuses: ["fatigued"], system: { condition: { value } } }), drunk = { statuses: ["consumealcohol2"] }, other = { statuses: ["prone"] };
  const a = await copyOf({ malusDrunk: { fails: 2, hang: null } }, [drunk, { statuses: ["stinkingdrunk1"] }, tired(1), other]);
  assert.equal(a.flags.world.malusDrunk, undefined); assert.deepEqual(a.effects, [tired(1), other], "tired for another reason: it stays");
  assert.deepEqual((await copyOf({ malusDrunk: { hang: 9000 } }, [tired(1), other])).effects, [other]);
  assert.deepEqual((await copyOf({ malusDrunk: { hang: 9000 } }, [tired(3)])).effects, [tired(2)]);
  assert.deepEqual((await copyOf({}, [tired(1)])).effects, [tired(1)]);
});
