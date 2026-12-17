// Tests for the fallen's clock (fallen to Chaos #82 Build 2; brief project-files/briefs/fallen-to-chaos.md, part 6): the
// DM Helper's offstage add with fallen: and lastWaitsFor:, the last step held until that player owns a new PC (by the
// day's run and by advance), the list's words, the edit that lifts the hold, and the takeover's wage line. dm-helper.js
// is a macro body: it runs here as an async function on a small Foundry mock (one journal, the world clock) with a
// stand-in for the module's MalusFallen (the real clockError; hasPC and the fallen are the test's to set).
// Run anywhere with Node 18+:  node --test tools/test/   The real check is dm-kit/build-test/fallen/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/fallen-engine.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const DAY = 86400;

function world({ ledger = [] } = {}) {
  const flags = { dmHelperLedger: ledger };
  const journal = {
    name: "DM Helper", pages: [],
    getFlag: (scope, key) => foundry.utils.deepClone(flags[key]),
    async update(u) {
      for (const [k, v] of Object.entries(u)) {
        const parts = k.replace(/^flags\.world\./, "").split(".");
        let o = flags;
        for (const p of parts.slice(0, -1)) o = (o[p] ??= {});
        o[parts.at(-1)] = foundry.utils.deepClone(v);
      }
    },
  };
  const list = xs => Object.assign([...xs], { contents: xs, get: id => xs.find(x => x.id === id), getName: n => xs.find(x => x.name === n) ?? null });
  const time = { worldTime: 10 * DAY + 8 * 3600 };
  const users = [{ name: "Sable", isGM: false }, { name: "Riki", isGM: false }, { name: "Claude", isGM: true }];
  const game = {
    user: { isGM: true }, time,
    scenes: { active: null, filter: () => [], get: () => null, find: () => null },
    journal: { getName: n => (n === "DM Helper" ? journal : null) },
    actors: list([]), users, combats: [], tables: list([]),
    packs: Object.assign([], { get: () => null, filter: () => [] }), settings: { get: () => null },
  };
  const foundry = { utils: { deepClone: v => (v === undefined ? undefined : structuredClone(v)) } };
  class Roll { async evaluate() { this.total = 10; return this; } }
  const fetch = async () => ({ ok: true, json: async () => ({ packs: [], state: {} }) });
  const ChatMessage = { create: () => { throw new Error("nothing may go to chat"); } };
  const run = args => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", "Roll", "ChatMessage", CODE)(
    args, {}, game, foundry, fetch, { create: async () => journal }, { notifications: { info() {}, warn() {} } }, {}, { on() {}, once() {} }, Roll, ChatMessage);
  for (const k of ["DMHelperUpkeep", "MalusLights", "MalusFood", "MalusWorld", "MalusQuirks"]) globalThis[k] ??= {};
  const st = { pcs: new Set(), fallen: [{ name: "Miri Starling", id: "N1", player: "Sable" }], took: null };
  globalThis.MalusFallen = {
    hasPC: (login) => st.pcs.has(String(login).toLowerCase()),
    clockError: E.clockError,
    clockTie: (who, space, waitsFor) => {
      const n = st.fallen.find(f => f.name.toLowerCase() === String(who).toLowerCase() || f.name.split(" ")[0].toLowerCase() === String(who).toLowerCase());
      if (!n) return { error: `no fallen called "${who}" in the ${space} (${st.fallen.map(f => f.name).join(", ")})` };
      if (waitsFor && !users.some(u => u.name.toLowerCase() === waitsFor.toLowerCase())) return { error: `no login called "${waitsFor}" (lastWaitsFor is the old character's player)` };
      return { name: n.name, id: n.id, waitsFor: waitsFor ? users.find(u => u.name.toLowerCase() === waitsFor.toLowerCase()).name : n.player };
    },
    action: async () => "the module's own action",
    takeover: async (a) => st.took ?? { ok: false, text: "Refused: a test refusal." },
  };
  return { run, flags, time, st, clocks: () => flags.dmHelperClocks ?? [] };
}
const STEPS = [{ text: "Hides in the reeds", trace: "a torn cloak" }, { text: "Finds the cult", trace: "a daubed sign" }, { text: "Comes for the party", trace: "tracks at the gate" }];
const add = (more = {}) => ({ action: "offstage", op: "add", fallen: "Miri Starling", goal: "to find those who left her", pace: "every", every: 1, steps: STEPS, ...more });

test("offstage add with fallen: the clock is tied, named and sourced, and its last step waits for the old player", async () => {
  const w = world();
  const out = await w.run(add());
  assert.match(out, /^added c1 "Miri Starling" \[running\], 0 of 3 done\. Goal: to find those who left her\. Source: fallen PC \(Core p\. 183\)\./);
  assert.match(out, /The fallen Miri Starling's clock: its last step, the meeting, waits until Sable has a new character/);
  assert.match(out, /its last step waits until Sable has a new character in play.*"> Do: mutate Miri Starling, body" or ", mind"/);
  const c = w.clocks()[0];
  assert.deepEqual([c.fallen, c.fallenActor, c.lastWaitsFor, c.source], ["Miri Starling", "N1", "Sable", "fallen PC (Core p. 183)"]);
});

test("offstage add with fallen: every refusal", async () => {
  const w = world();
  assert.match(await w.run(add({ fallen: "Nobody" })), /^Refused: no fallen called "Nobody" in the campaign \(Miri Starling\)\./);
  assert.match(await w.run(add({ lastWaitsFor: "Zed" })), /^Refused: no login called "Zed"/);
  assert.match(await w.run(add({ steps: STEPS.slice(0, 2) })), /^Refused: a fallen's clock has three to five steps \(this one has 2\)/);
  assert.match(await w.run(add({ steps: [STEPS[0], STEPS[1], { text: "Comes", trace: "" }] })), /^Refused: every step of a fallen's clock leaves a trace.*step 3 has none/);
  assert.match(await w.run(add({ steps: undefined, size: 4 })), /^Refused: a fallen's clock has three to five steps \(this one has 0\)/);
  assert.equal(w.clocks().length, 0, "a refused clock is not kept");
  assert.match(await w.run({ action: "offstage", op: "add", name: "The cult", goal: "g", source: "made up", steps: STEPS, lastWaitsFor: "Sable" }), /^Refused: lastWaitsFor goes with fallen/);
  await w.run(add({ lastWaitsFor: "riki" }));
  assert.equal(w.clocks()[0].lastWaitsFor, "Riki", "the line may name the login");
  assert.match(await w.run(add()), /^Refused: Miri Starling has a clock already \(c1 "Miri Starling"\): one hidden clock for each fallen\./);
  delete globalThis.MalusFallen.clockTie;
  assert.match(await w.run(add()), /needs the Malus Narrator module/);
});

test("the last step is held as days pass, the list says who it waits for, and a new character lets it come", async () => {
  const w = world();
  await w.run(add());
  w.time.worldTime += 2 * DAY;
  const two = await w.run({ action: "tick" });
  assert.match(two, /step 1 of 3/); assert.match(two, /step 2 of 3/);
  w.time.worldTime += 3 * DAY;
  assert.doesNotMatch(String(await w.run({ action: "tick" })), /step 3 of 3/, "held: Sable has no character");
  assert.equal(w.clocks()[0].done, 2);
  assert.match(await w.run({ action: "offstage", op: "list" }), /c1 "Miri Starling" \[waiting for Sable's new character\], 2 of 3 done/);
  const held = await w.run({ action: "offstage", op: "advance", id: "c1", by: 3 });
  assert.match(held, /its last step is held: Miri Starling does not cross the party's path until Sable has a new character in play/);
  assert.equal(w.clocks()[0].done, 2, "advance does not force the meeting");
  w.st.pcs.add("sable");
  assert.match(await w.run({ action: "offstage", op: "list" }), /\[running\], 2 of 3 done/);
  w.time.worldTime += DAY;
  assert.match(await w.run({ action: "tick" }), /step 3 of 3[^\n]*Comes for the party[^\n]*last step: the clock is finished/);
});

test("a dated fallen clock holds its last step too, and without the module nobody is known to have a PC", async () => {
  const w = world();
  await w.run(add({ pace: undefined, every: undefined, steps: STEPS.map((s, i) => ({ ...s, inDays: i + 1 })) }));
  w.time.worldTime += 9 * DAY;
  await w.run({ action: "tick" });
  assert.equal(w.clocks()[0].done, 2);
  w.st.pcs.add("sable");
  delete globalThis.MalusFallen.hasPC;
  w.time.worldTime += DAY;
  await w.run({ action: "tick" });
  assert.equal(w.clocks()[0].done, 2, "fallen.js not loaded: held");
});

test("advance walks a fallen's clock up to the held step, never past it", async () => {
  const w = world();
  await w.run(add({ pace: "manual", every: undefined }));
  const out = await w.run({ action: "offstage", op: "advance", id: "c1", by: 5 });
  assert.match(out, /step 1 of 3[\s\S]*step 2 of 3[\s\S]*its last step is held/);
  assert.doesNotMatch(out, /step 3 of 3/);
});

test("edit lifts or moves the hold without touching the steps, and only on a fallen's clock", async () => {
  const w = world();
  await w.run(add({ pace: "manual", every: undefined }));
  await w.run({ action: "offstage", op: "add", name: "The cult", goal: "g", source: "made up", pace: "manual", steps: STEPS });
  assert.match(await w.run({ action: "offstage", op: "edit", id: "c2", lastWaitsFor: "Sable" }), /^Refused: c2 is not a fallen PC's clock/);
  assert.match(await w.run({ action: "offstage", op: "edit", id: "c1", lastWaitsFor: "Zed" }), /^Refused: no login called "Zed"/);
  assert.match(await w.run({ action: "offstage", op: "edit", id: "c1", lastWaitsFor: "Riki" }), /waits until Riki has a new character/);
  assert.equal(w.clocks()[0].steps.length, 3, "the steps stay");
  const freed = await w.run({ action: "offstage", op: "edit", id: "c1", lastWaitsFor: "" });
  assert.match(freed, /^edited: c1 "Miri Starling" \[running\]/);
  assert.equal(w.clocks()[0].lastWaitsFor, undefined);
  assert.match(await w.run({ action: "offstage", op: "advance", id: "c1", by: 3 }), /step 3 of 3/);
  // an edit of the steps keeps a fallen's clock in shape
  await w.run({ action: "offstage", op: "remove", id: "c1" });
  await w.run(add({ pace: "manual", every: undefined }));
  assert.match(await w.run({ action: "offstage", op: "edit", id: "c3", steps: [STEPS[0]] }), /^Refused: a fallen's clock has three to five steps/);
});

test("fallen takeover: a refusal changes nothing; done, the hireling's wage line is closed with what is owed", async () => {
  const line = { id: "h1", name: "Karl Brandt", actorId: "N7", employer: "Gundrik", status: "employed", start: 10, end: null, per: "day", agreed: "1 SS a day",
    rates: [{ from: 10, bp: 12 }], payments: [], danger: [], doubleDays: false };
  const w = world({ ledger: [line] });
  assert.equal(await w.run({ action: "fallen", op: "takeover", hireling: "Karl", player: "Sable" }), "Refused: a test refusal.");
  assert.equal(w.flags.dmHelperLedger[0].status, "employed");
  w.st.took = { ok: true, name: "Karl Brandt", npc: "N7", text: "Taken over: Karl Brandt is Sable's character now." };
  const out = await w.run({ action: "fallen", op: "takeover", hireling: "Karl", player: "Sable", extraFate: 1, extraResilience: 2 });
  assert.match(out, /^Taken over: Karl Brandt is Sable's character now\.\nWage line h1 closed on /);
  const h = w.flags.dmHelperLedger[0];
  assert.deepEqual([h.status, h.end, h.note], ["left", 10, "taken over as Sable's character"]);
  assert.equal(await w.run({ action: "fallen", op: "list" }), "the module's own action", "every other op is the module's");
});
