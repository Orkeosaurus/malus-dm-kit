// Tests for the DM Helper's `ambitions` action (XP by the book, issue #97): each PC's Ambitions, a Dwarf's open
// Grudges (wfrp4e-dwarfs keeps them in the flag "grudges"), XP total and spent, who is here. Read-only: every write
// throws. Runs dm-kit/foundry/dm-helper.js (a macro body) on a small mock of the Foundry globals. Node 18+.
// The real check is dm-kit/build-test/xp-by-the-book/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const macro = new AsyncFunction("args", "scope", SRC);

const writes = [];
const nope = (what) => () => { writes.push(what); throw new Error(`${what} must not be called`); };
const user = (id, name, isGM, active = true) => ({ id, name, isGM, active });
const USERS = [user("gm", "Gamemaster", true), user("u1", "Sable", false), user("u2", "Dustin (Player)", false, false)];

function pc(name, owner, { amb = {}, party = {}, xp = [0, 0], species = "Human", grudges, sheet } = {}) {
  const flags = { ...(grudges !== undefined ? { "wfrp4e-dwarfs": { grudges } } : {}), ...(sheet ? { core: { sheetClass: sheet } } : {}) };
  return { id: name, name, type: "character", hasPlayerOwner: true, flags, items: [],
    system: { details: { species: { value: species }, experience: { total: xp[0], spent: xp[1] },
      "personal-ambitions": amb, "party-ambitions": party } },
    getFlag: (scope, key) => flags?.[scope]?.[key],
    testUserPermission: (u, lvl) => u.id === owner,
    update: nope("actor.update"), setFlag: nope("actor.setFlag") };
}

function setup(actors, { dwarfs = true } = {}) {
  writes.length = 0;
  const list = (xs) => Object.assign([...xs], { contents: xs, get: (id) => xs.find((x) => x.id === id), getName: (n) => xs.find((x) => x.name === n) });
  globalThis.game = {
    user: USERS[0], users: list(USERS), actors: list(actors), scenes: list([]), journal: list([]), tables: list([]),
    packs: Object.assign([], { get: () => null }), time: { worldTime: 86400 }, i18n: { localize: (s) => s },
    settings: { get: () => null }, folders: list([]), modules: { get: (id) => (id === "wfrp4e-dwarfs" ? { active: dwarfs } : null) },
  };
  globalThis.foundry = { utils: { deepClone: structuredClone, mergeObject: (a, b) => ({ ...a, ...b }) } };
  globalThis.ChatMessage = { create: nope("ChatMessage.create") };
  globalThis.JournalEntry = { create: nope("JournalEntry.create") };
  return (args = {}) => macro({ action: "ambitions", ...args }, null);
}

test("set, empty and party Ambitions, XP and who is here; nothing written", async () => {
  const run = setup([
    pc("Miri Starling", "u1", { amb: { "short-term": "<p>Own a proper bow</p>", "long-term": "Clear her name" }, xp: [1200, 900],
      party: { name: "The Runners", "short-term": "Find the real thief", "long-term": "" } }),
    pc("Lambert Georgroch", "u2", { xp: [300, 300] }),
  ]);
  const out = await run();
  assert.match(out, /Miri Starling \(player here\): XP 1200 total, 900 spent, 300 unspent\. Short-term Ambition: Own a proper bow\. Long-term: Clear her name\./);
  assert.match(out, /Lambert Georgroch \(player away\): .*Short-term Ambition: none set\. Long-term: none set\./);
  assert.match(out, /The party's Ambitions \("The Runners"\), from Miri Starling's sheet: short-term Find the real thief; long-term none set\./);
  assert.deepEqual(writes, []);
});

test("a Dwarf's open Grudges, Blood marked, resolved ones left out", async () => {
  const run = setup([pc("Gundrik", "u2", { species: "Dwarf", grudges: [
    { offence: "Cheated at dice", perpetrator: "Otto", blood: false, resolved: false },
    { offence: "Burned the forge", perpetrator: "Skaven", blood: true, resolved: false },
    { offence: "Old slight", resolved: true }, null] })]);
  const out = await run();
  assert.match(out, /Grudges open: "Cheated at dice" against Otto; "Burned the forge" against Skaven \(Blood Grudge\)\./);
  assert.doesNotMatch(out, /Old slight/);
  assert.match(out, /The party's Ambitions: none set\./);
});

test("a Grudge settled in the Book of Grudges with no XP yet is named (grudges.js)", async (t) => {
  t.after(() => delete globalThis.MalusGrudges);
  const run = setup([pc("Gundrik", "u2", { species: "Dwarf", grudges: [{ offence: "x", perpetrator: "Otto", resolved: true }] }), pc("Miri", "u1")]);
  globalThis.MalusGrudges = { unpaidLine: (a) => (a.name === "Gundrik" ? "Settled, XP not given yet: against Otto (25)." : null) };
  const out = await run();
  assert.equal(out.match(/XP not given yet: against Otto \(25\)/g).length, 1);
});

test("a Dwarf whose Grudges cannot be read: ask the player", async () => {
  const run = setup([pc("Gundrik", "u2", { species: "Dwarf" })], { dwarfs: false });
  assert.match(await run(), /Grudges: kept on the Dwarf sheet, not readable here; ask the player\./);
  const run2 = setup([pc("Gundrik", "u2", { species: "Dwarf" })]);
  assert.match(await run2(), /Grudges open: none written\./);
});
