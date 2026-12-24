// Tests for the DM Helper's own part in big ships (sailing #132, Build 2; brief project-files/briefs/sailing.md): a whole
// crew on one line of the wage ledger, at each kind of hand's own rate, and what the "sail" action hands to sail.js (the
// date a ship puts out on counts with Manann). dm-helper.js is a macro body: it runs here as an async function on a small
// Foundry mock. Run anywhere with Node 18+:  node --test tools/test/   The real check is dm-kit/build-test/sailing/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const DAY = 86400;

function world(kinds) {
  const flags = {};
  const journal = { name: "DM Helper", pages: [], getFlag: (s, k) => foundry.utils.deepClone(flags[k]), async update(u) { for (const [k, v] of Object.entries(u)) flags[k.replace(/^flags\.world\./, "")] = foundry.utils.deepClone(v); } };
  const list = (xs) => Object.assign([...xs], { contents: xs, get: (id) => xs.find((x) => x.id === id), getName: (n) => xs.find((x) => x.name === n) ?? null });
  const users = [{ id: "u1", name: "Ann", isGM: false, active: true }, { id: "u2", name: "Claude", isGM: true, active: true }];
  const pc = { id: "a1", name: "Anna Reed", type: "character", hasPlayerOwner: true, getFlag: () => undefined, testUserPermission: (u) => u.id === "u1", system: {}, items: [], effects: [] };
  const ship = { id: "s1", name: "Osprey", type: "vehicle", getFlag: () => undefined, system: { details: {} }, flags: { world: { malusShip: { kinds } } }, items: [], effects: [] };
  const game = { user: { isGM: true }, time: { worldTime: 10 * DAY + 8 * 3600 }, scenes: { active: null, filter: () => [], get: () => null, find: () => null }, journal: { getName: (n) => (n === "DM Helper" ? journal : null) },
    actors: list([pc, ship]), users: list(users), combats: [], tables: list([]), packs: Object.assign([], { get: () => null, filter: () => [] }), settings: { get: () => null } };
  const foundry = { utils: { deepClone: (v) => (v === undefined ? undefined : structuredClone(v)) } };
  class Roll { async evaluate() { this.total = 10; return this; } }
  const run = (args) => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", "Roll", "ChatMessage", CODE)(
    args, {}, game, foundry, async () => ({ ok: true, json: async () => ({ packs: [], state: {} }) }), { create: async () => journal }, { notifications: { info() {}, warn() {} } }, {}, { on() {}, once() {} }, Roll, { create: () => { throw new Error("nothing may go to chat"); } });
  for (const k of ["DMHelperUpkeep", "MalusLights", "MalusFood", "MalusWorld", "MalusQuirks"]) globalThis[k] ??= {};
  return { run, flags };
}

test("wages employ with a ship: her whole crew on one line, each kind of hand at its own rate", async () => {
  const w = world([{ name: "Sailor", n: 20, status: "Silver 1" }, { name: "Officer", n: 2, status: "Silver 3" }]);
  const out = await w.run({ action: "wages", op: "employ", who: "Osprey", employer: "Anna", per: "week" });
  assert.match(out, /^Employed the crew of Osprey \(h1\) for Anna Reed\. Agreed 31 GC 4 SS a week/, "20 at 24 shillings and 2 at 72");
  assert.doesNotMatch(out, /follows/, "nobody walks a ship after her captain");
  const [h] = w.flags.dmHelperLedger;
  assert.deepEqual([h.name, h.actorId, h.status], ["the crew of Osprey", null, "employed"]);
  assert.match(await w.run({ action: "wages", op: "employ", who: "Osprey", employer: "Anna" }), /already on wages: h1/);
});

test("a crew with no rate of the book's needs the wage that was agreed", async () => {
  const w = world([{ name: "Corsair", n: 15 }]);
  assert.match(await w.run({ action: "wages", op: "employ", who: "Osprey", employer: "Anna" }), /give wage: /);
  assert.match(await w.run({ action: "wages", op: "employ", who: "Osprey", employer: "Anna", wage: "20 GC", per: "week" }), /Agreed 20 GC a week/);
});

test("sail hands on the time and the day of the week, the month and the moon where the calendar knows them", async () => {
  const w = world([]), got = [];
  globalThis.MalusSail = { act: async (space, args, ctx) => { got.push({ space, args, ctx }); return "done"; } };
  assert.equal(await w.run({ action: "sail", op: "mood", did: ["hat overboard"] }), "done");
  delete globalThis.MalusSail;
  assert.deepEqual([got[0].space, got[0].args], ["campaign", { op: "mood", did: ["hat overboard"] }]);
  assert.equal(got[0].ctx.now, 10 * DAY + 8 * 3600);
  assert.ok("weekday" in got[0].ctx && got[0].ctx.monthDay === null && got[0].ctx.moon === null, "no calendar here: nothing is made up");
});
