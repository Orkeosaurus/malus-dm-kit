// Tests for the DM Helper's `table` action (GM guide reread, issue #87; brief project-files/briefs/gm-guide-reread.md,
// section 4): any roll table drawn by name, read off the table, changing nothing. Runs dm-kit/foundry/dm-helper.js (a
// macro body) on a small mock of the Foundry globals it reads. Every table, result and pack method that would write
// throws, and so does ChatMessage.create. Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/gm-guide-reread/ in the PC step.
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
const folder = (name, parent = null) => ({ name, folder: parent });
let nextId = 1;
function table(name, formula, rows, { key, folder: f, flags = {} } = {}) {
  const results = rows.map(([lo, hi, text, extra = {}]) => ({ range: [lo, hi], name: text, description: extra.description ?? "",
    documentUuid: extra.documentUuid ?? null, update: nope("result.update") }));
  return { id: `t${nextId++}`, name, formula, folder: f ?? null, flags: { ...(key ? { wfrp4e: { key } } : {}), ...flags }, _stats: {},
    results: { contents: results }, roll: nope("table.roll"), draw: nope("table.draw"), drawMany: nope("table.drawMany"),
    update: nope("table.update"), toMessage: nope("table.toMessage") };
}
function pack(collection, label, tables) {
  return { collection, documentName: "RollTable", metadata: { label },
    getIndex: async () => tables.map((t) => ({ _id: t.id, name: t.name, formula: t.formula, flags: t.flags })),
    getDocument: async (id) => tables.find((t) => t.id === id), importDocument: nope("pack.importDocument") };
}

const SOC = folder("Sea of Claws"), EIS = folder("Enemy in Shadows"), UIA = folder("Up In Arms"), WOM = folder("Winds of Magic");
const DWARF = folder("Children of Grungni", folder("Dwarf Players Guide", folder("Dwarf Bundle")));
const shipboard = table("Shipboard Events", "d100", [[-200, 10, "Mutiny"], [11, 90, "A quiet day"], [91, 200, "Fair winds"]], { key: "shipboard-events", folder: SOC });
const cargo = table("Available Cargo – Autumn", "1d100", [[1, 100, "Apples"]], { key: "cargo", folder: SOC });
const mood = table("Manann’s Mood Made Meaningless?", "1d10", [[1, 10, "Manann shrugs"]], { folder: SOC });
const quadE = table("Hit Location - Quadruped", "1d100", [[1, 100, "Head"]], { key: "quadruped", folder: EIS, flags: { "wfrp4e-eis": {} } });
const quadU = table("Hit Location - Quadruped", "1d100", [[1, 100, "Body"]], { key: "quadruped", folder: UIA, flags: { "wfrp4e-up-in-arms": {} } });
const grim = ["Type", "Lore", "Max CN"].map((c, i) => table(`Random Grimoire - ${c}`, "1d10", [[1, 10, `${c} result`]], { folder: WOM }));
const inner = table("Inner Table", "1d10", [[1, 10, "Deep result"]], { folder: WOM });
const outer = table("Outer Table", "1d10", [[1, 10, "Points on", { description: "<p>@Table[inner-key]{the inner table}</p>" }]], { folder: WOM });
inner.flags.wfrp4e = { key: "inner-key" };
const viaUuid = table("Doc Linked", "1d10", [[1, 10, "Linked", { documentUuid: "RollTable.INNER" }]], { folder: WOM });
const itemRes = table("Spell Syphon", "1d10", [[1, 10, "All Pain, No Gain", { documentUuid: "Compendium.wfrp4e-wom.effects.ActiveEffect.SYp" }]], { folder: WOM });
const wrath = table("Wrath of the Gods Table", "1d100 + (@Sin * 10)", [[1, 200, "Smitten"]], { key: "wrath" });
const nemesis = table("Orc and Goblin Nemesis Traits — Brutality", "1d10", [[1, 10, "Big Choppa"]]);
const tunnel = table("Underground Tunnel Conditions (Dwarfen Frontier)", "1d10", [[1, 10, "Crumbling"]], { key: "rogue-idol", folder: DWARF });
const rogue = table("Rogue Idol Reaction Table", "1d10", [[1, 10, "It walks"]], { key: "rogue-idol", folder: DWARF });
const dark = table("Dark Whispers", "1d10", [[1, 10, "Sleep on watch"]]);
const WORLD = [shipboard, cargo, mood, quadE, quadU, ...grim, inner, outer, viaUuid, itemRes, wrath, nemesis, tunnel, rogue];

function setup({ dice = [] } = {}) {
  writes.length = 0;
  const list = (xs) => Object.assign([...xs], { contents: xs, get: (id) => xs.find((x) => x.id === id), getName: (n) => xs.find((x) => x.name === n) });
  const packs = [pack("gm-toolkit.tables", "GM Toolkit Tables", [dark]), pack("wfrp4e-soc.tables", "Sea of Claws Tables", [shipboard])];
  globalThis.game = {
    user: { isGM: true, id: "gm", name: "Gamemaster" }, users: list([]), actors: list([]), scenes: list([]), journal: list([]),
    tables: list(WORLD), packs: Object.assign(packs, { get: (id) => packs.find((p) => p.collection === id) }),
    time: { worldTime: 86400 }, i18n: { localize: (s) => s }, settings: { get: () => null }, folders: list([]),
  };
  globalThis.foundry = { utils: { deepClone: structuredClone, mergeObject: (a, b) => ({ ...a, ...b }) } };
  globalThis.fromUuid = async (u) => (u === "RollTable.INNER" ? inner : null);
  const queue = [...dice];
  globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = queue.length ? queue.shift() : 5; return this; } toMessage() { nope("Roll.toMessage")(); } };
  globalThis.ChatMessage = { create: nope("ChatMessage.create") };
  globalThis.JournalEntry = { create: nope("JournalEntry.create") };
  return (args) => macro({ action: "table", ...args }, null);
}

test("a draw by name reads the table at the rolled number and changes nothing", async () => {
  const run = setup({ dice: [50] });
  const out = await run({ name: "shipboard events" });
  assert.match(out, /^Shipboard Events \(d100, rolled 50\): A quiet day/);
  assert.match(out, /Source: Sea of Claws\. Nothing was changed/);
  assert.deepEqual(writes, []);
});

test("a fed roll: is read as given", async () => {
  const run = setup();
  assert.match(await run({ name: "Shipboard Events", roll: 95 }), /the player's roll 95\): Fair winds/);
});

test("mod: past the top and past the bottom takes the nearest result", async () => {
  const run = setup();
  assert.match(await run({ name: "Shipboard Events", roll: 1, mod: -500 }), /1 - 500 = -499, past the bottom: read at -200\): Mutiny/);
  assert.match(await run({ name: "Shipboard Events", roll: 90, mod: 300 }), /past the top: read at 200\): Fair winds/);
  assert.match(await run({ name: "Shipboard Events", roll: 5, mod: 10 }), /5 \+ 10 = 15\): A quiet day/);
});

test("dash and apostrophe styles are ignored", async () => {
  const run = setup();
  assert.match(await run({ name: "Available Cargo - Autumn" }), /Apples/);
  assert.match(await run({ name: "Manann's Mood Made Meaningless?" }), /Manann shrugs/);
  assert.match(await run({ name: "Orc and Goblin Nemesis Traits - Brutality" }), /Big Choppa/);
});

test("a name with two tables asks for from, and from picks one", async () => {
  const run = setup();
  const both = await run({ name: "Hit Location - Quadruped" });
  assert.match(both, /is 2 tables; nothing drawn/);
  assert.match(both, /Enemy in Shadows/);
  assert.match(both, /Up In Arms/);
  assert.match(await run({ name: "Hit Location - Quadruped", from: "up in arms" }), /: Body/);
  assert.match(await run({ name: "Hit Location - Quadruped", from: "wfrp4e-eis" }), /: Head/);
});

test("a set lists its tables, and all: true draws one from each", async () => {
  const run = setup();
  const l = await run({ name: "Random Grimoire" });
  assert.match(l, /is the start of 3 tables; nothing drawn/);
  const d = await run({ name: "Random Grimoire", all: true });
  assert.equal(d.split("\n").filter((x) => /^Random Grimoire - /.test(x)).length, 3);
  assert.match(d, /Max CN result/);
});

test("a result that is a table is followed, by a table link or a document result", async () => {
  const run = setup();
  const o = await run({ name: "Outer Table" });
  assert.match(o, /Outer Table .*: Points on/);
  assert.match(o, /\n {2}Inner Table .*: Deep result/);
  assert.match(await run({ name: "Doc Linked" }), /\n {2}Inner Table .*: Deep result/);
});

test("an item or effect result says what it is and where", async () => {
  const run = setup();
  assert.match(await run({ name: "Spell Syphon" }), /All Pain, No Gain \[an ActiveEffect in pack wfrp4e-wom\.effects\]/);
});

test("a table only in a pack is found; a world copy wins over a pack copy", async () => {
  const run = setup();
  const d = await run({ name: "Dark Whispers" });
  assert.match(d, /Sleep on watch/);
  assert.match(d, /Source: GM Toolkit Tables \(pack gm-toolkit\.tables\)/);
  assert.match(await run({ name: "Shipboard Events", roll: 50 }), /Source: Sea of Claws\./);
});

test("a key looks the table up, but a name beats a shared key", async () => {
  const run = setup();
  assert.match(await run({ name: "shipboard-events", roll: 50 }), /A quiet day/);
  assert.match(await run({ name: "Underground Tunnel Conditions (Dwarfen Frontier)" }), /Crumbling/);
  assert.match(await run({ name: "rogue-idol" }), /is 2 tables/);
});

test("a formula that needs a sheet's number is refused without roll:", async () => {
  const run = setup();
  assert.match(await run({ name: "Wrath of the Gods Table" }), /needs a number from a sheet: roll it by the book and give roll: N/);
  assert.match(await run({ name: "Wrath of the Gods Table", roll: 120 }), /Smitten/);
});

test("find lists by words and draws nothing; an unknown name says so", async () => {
  const run = setup();
  const f = await run({ find: "grimoire" });
  assert.match(f, /^Tables with "grimoire" \(3; nothing drawn\)/);
  assert.match(await run({ find: "whispers" }), /Dark Whispers.*\[pack only\]/);
  assert.match(await run({ name: "Grimoire of Nowhere" }), /^No roll table named "Grimoire of Nowhere"\. Near it: "Random Grimoire/);
  assert.match(await run({}), /^table \{name/);
  assert.deepEqual(writes, []);
});

test("a drawn result that is only a link reads as the linked document's name, never a uuid (Riding Mishaps, mounts #111)", async () => {
  setup();
  const ev = table("Events Table", "1d100", [[1, 50, "", { description: "<p>@UUID[Compendium.wfrp4e-core.journals.JournalEntry.ab.JournalEntryPage.cd]</p>" }],
    [51, 100, "Broken Tack", { description: "@UUID[Compendium.x.y.Item.zz]" }]], { key: "event" });
  ev.getResultsForRoll = (n) => ev.results.contents.filter((r) => n >= r.range[0] && n <= r.range[1]);
  game.tables.push(ev); game.tables.contents.push(ev);
  globalThis.fromUuidSync = (u) => (u.endsWith(".cd") ? { name: "Cast Shoe" } : null);
  try {
    const a = await macro({ action: "downtime", op: "event", roll: 10 }, null);
    assert.match(a, /rolled 10|roll 10/); assert.match(a, /: Cast Shoe\n/);
    const b = await macro({ action: "downtime", op: "event", roll: 60 }, null);
    assert.match(b, /: Broken Tack\n/, "not loaded: the result's own name");
    assert.doesNotMatch(a + b, /Compendium\./);
    assert.equal(writes.length, 0);
  } finally { delete globalThis.fromUuidSync; }
});
