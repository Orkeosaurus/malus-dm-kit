// Who joins a fight by themselves (combat.js addTokens, party.js inGame). #50's first PC step, 2026-11-23: the DM's
// "> Combat: start Test Bandit" put the sandbox copies of two PCs whose players were away on the tracker, one of them
// first, though an away player's PC takes no part (dm-kit/procedures/whos-at-the-table.md). A PC on the scene joins
// by themselves only when a player of theirs is in the game, or when it is the PC played from the Gamemaster window
// and that window is in; the DM can still name anyone ("> Combat: add Name").
// Foundry is a mock with only what these files touch; the real check is play-fight.mjs in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

function list(xs) {
  const a = [...xs];
  a.get = (id) => a.find((x) => x.id === id);
  return a;
}
function actor(id, name, owners, flags = {}, type = "character") {
  return { id, name, type, flags, hasPlayerOwner: type === "character" && owners.length > 0,
    getFlag: (s, k) => flags[s]?.[k], testUserPermission: (u) => owners.includes(u.id) };
}
function world({ gmIn = true, inGame = ["riki"] } = {}) {
  const users = list([
    { id: "gm", name: "Gamemaster", isGM: true, active: gmIn },
    { id: "claude", name: "Claude", isGM: true, active: true },
    { id: "dustin", name: "Dustin", isGM: false, active: inGame.includes("dustin") },
    { id: "sable", name: "Sable", isGM: false, active: inGame.includes("sable") },
    { id: "riki", name: "Riki", isGM: false, active: inGame.includes("riki") },
  ]);
  const pcs = [actor("g", "Gundrik", ["dustin"]), actor("m", "Miri", ["sable"]), actor("l", "Lambert", ["riki"])];
  const copies = pcs.map((p) => actor(`${p.id}t`, `${p.name} (Tutorial)`, [p.id === "g" ? "dustin" : p.id === "m" ? "sable" : "riki"],
    { world: { tutorialCopy: true, tutorialOf: p.id } }));
  const bandit = actor("b", "Test Bandit", [], {}, "npc");
  globalThis.game = { users, actors: list([...pcs, ...copies, bandit]), settings: { get: () => "Gundrik" } };
  return { pcs, copies, bandit };
}

globalThis.Hooks = { once() {}, on() {} };
globalThis.CONST = {};
const P = await import(MOD("party.js"));
const C = await import(MOD("combat.js"));

test("a PC is in the game when a player of theirs is in, the sandbox copy as the PC", () => {
  const { pcs, copies } = world({ inGame: ["riki"] });
  assert.equal(P.inGame(pcs[2]), true);
  assert.equal(P.inGame(copies[2]), true);
  assert.equal(P.inGame(pcs[1]), false);          // Sable is away
  assert.equal(P.inGame(copies[1]), false);
});

test("the PC played from the Gamemaster window is in while that window is", () => {
  let { copies } = world({ gmIn: true, inGame: [] });
  assert.equal(P.inGame(copies[0]), true);        // Dustin's player login is off, the GM window plays Gundrik
  ({ copies } = world({ gmIn: false, inGame: [] }));
  assert.equal(P.inGame(copies[0]), false);       // only the hidden Claude login is in
});

test("a fight's tracker passes the defeated: Foundry's own switch is put on once, the rest of its settings kept (#173)", async () => {
  const table = (was) => { const s = { now: was, sets: 0, get: (ns, k) => (ns === "core" && k === "combatTrackerConfig" ? s.now : null), async set(ns, k, v) { s.sets++; s.now = v; } }; return s; };
  const off = table({ resource: "status.wounds.value", skipDefeated: false, turnMarker: { enabled: true } });
  assert.equal(await C.skipFallen({ settings: off }), true);
  assert.deepEqual(off.now, { resource: "status.wounds.value", skipDefeated: true, turnMarker: { enabled: true } });
  assert.equal(await C.skipFallen({ settings: off }), false);
  assert.equal(off.sets, 1);
  assert.equal(await C.skipFallen({ settings: { get() { throw new Error("not registered"); } } }), false, "a fight starts all the same");
});

test("an NPC is never a PC in the game", () => {
  const { bandit } = world();
  assert.equal(P.inGame(bandit), false);
  assert.equal(P.inGame(null), false);
});

function scene(actors) {
  return { id: "s", name: "The Old Toll Inn", tokens: actors.map((a, i) => ({ id: `t${i}`, name: a.name, actor: a, actorId: a.id, hidden: false })) };
}
function combat() {
  const combatants = [];
  return { combatants,
    createEmbeddedDocuments: async (_t, data) => data.map((d) => { const cb = { ...d, id: `c${combatants.length}`, name: d.name }; combatants.push(cb); return cb; }) };
}

test("a start takes the named foes and the PCs in the game; the away ones stay out and are named", async () => {
  const { copies, bandit } = world({ gmIn: true, inGame: [] });
  const sc = scene([copies[0], copies[1], copies[2], bandit]);
  const c = combat();
  const { made, missing, away } = await C.addTokens(c, sc, ["Test Bandit"], false);
  assert.deepEqual(made.map((cb) => cb.tokenId).sort(), ["t0", "t3"]);   // Gundrik's copy and the Bandit
  assert.deepEqual(missing, []);
  assert.deepEqual(away, ["Miri (Tutorial)", "Lambert (Tutorial)"]);
  assert.match(C.awayText(away), /Miri \(Tutorial\), Lambert \(Tutorial\)/);
  assert.match(C.awayText(away), /> Combat: add/);
  assert.equal(C.awayText([]), "");
});

test("\"> Combat: start\" alone leaves the away PCs out too, and the DM can still name one", async () => {
  const { copies, bandit } = world({ gmIn: true, inGame: [] });
  const sc = scene([copies[0], copies[1], bandit]);
  let r = await C.addTokens(combat(), sc, [], true);
  assert.deepEqual(r.made.map((cb) => cb.tokenId).sort(), ["t0", "t2"]);
  assert.deepEqual(r.away, ["Miri (Tutorial)"]);
  r = await C.addTokens(combat(), sc, ["Miri"], false);
  assert.ok(r.made.some((cb) => cb.tokenId === "t1"));                    // named: she joins
  assert.deepEqual(r.away, []);
});

test("an away PC already in the fight is not named as left out", async () => {
  const { copies, bandit } = world({ gmIn: true, inGame: [] });
  const sc = scene([copies[0], copies[1], bandit]);
  const c = combat();
  c.combatants.push({ id: "c9", tokenId: "t1" });                         // Miri's copy, added by name earlier
  const r = await C.addTokens(c, sc, ["Test Bandit"], false);
  assert.deepEqual(r.away, []);
});

test("a name takes its numbered ones with it, whatever the first of them is called; a number means that one alone (#203)", () => {
  world();
  const tok = (name, type = "npc") => ({ id: name, name, actor: { type, hasPlayerOwner: type === "character" } });
  const scene = (...names) => ({ tokens: list(names.map((n) => tok(n))) });
  const of = (sc, n) => C.joining(sc, n).map((t) => t.name);
  assert.deepEqual(of(scene("Goblin", "Goblin 2", "Goblin Archer"), "Goblin"), ["Goblin", "Goblin 2"]);
  assert.deepEqual(of(scene("Goblin 1", "Goblin 2"), "Goblin"), ["Goblin 1", "Goblin 2"]);
  assert.deepEqual(of(scene("Goblin", "Goblin 2", "Goblin 21"), "Goblin 2"), ["Goblin 2"]);
  assert.deepEqual(of(scene("Bandit Leader", "Bandit"), "Bandit"), ["Bandit"], "a leader is named by himself, as before");
});

test("with every player in, every PC on the scene joins as before", async () => {
  const { copies, bandit } = world({ gmIn: true, inGame: ["dustin", "sable", "riki"] });
  const r = await C.addTokens(combat(), scene([...copies, bandit]), ["Test Bandit"], false);
  assert.equal(r.made.length, 4);
  assert.deepEqual(r.away, []);
});

// NPCs come into a fight with their pistols and crossbows loaded (decision card 2026-11-23, recommended)
function gun(name, { loading = true, loaded = false, reloading = null } = {}) {
  const w = { name, type: "weapon", ups: [], system: { loading, loaded: { value: loaded, amt: loaded ? 1 : 0, max: 1 } },
    getFlag: (s, k) => (s === "wfrp4e" && k === "reloading" ? reloading : undefined),
    async update(u) { this.ups.push(u); } };
  return w;
}
test("readyArms: an NPC's empty Reload weapons are loaded as it joins, a reload left over too; a PC's and a bow are not", async () => {
  const pistol = gun("Pistol"), bow = gun("Bow", { loading: false }), busy = gun("Crossbow", { reloading: "x1" }), full = gun("Handgun", { loaded: true });
  const npc = { type: "npc", hasPlayerOwner: false, itemTypes: { weapon: [pistol, bow, busy, full] } };
  const pcGun = gun("Pistol");
  const pc = { type: "character", hasPlayerOwner: true, itemTypes: { weapon: [pcGun] } };
  const n = await C.readyArms([npc, pc, null]);
  assert.equal(n, 2);
  for (const w of [pistol, busy]) assert.deepEqual(w.ups, [{ "system.loaded.value": true, "system.loaded.amt": 1 }], w.name);
  for (const w of [bow, full, pcGun]) assert.deepEqual(w.ups, [], w.name);
});

// Dustin, 2026-12-11: "the fight tracker is too crowded" (ten faces across the top of the map)
test("the fight bar folds fighters of one kind side by side into one face with a count; the current one stands alone", async () => {
  world();
  const { foldTurns } = await import(MOD("combat.js"));
  const cb = (name, img = `t/${name.split(" ")[0]}.webp`) => ({ name, img, visible: true, hidden: false });
  const sn = [1, 2, 3, 4, 5].map((i) => cb(`Snotling ${i}`));
  const turns = [cb("Lambert"), cb("Gundrik"), cb("Forest Goblin 1"), cb("Forest Goblin 2"), cb("Goblin archer"), ...sn];
  const f = foldTurns(turns, turns[1]);
  assert.deepEqual(f.map((x) => [x.t.name.split(" ")[0], x.n]), [["Lambert", 1], ["Gundrik", 1], ["Forest", 2], ["Goblin", 1], ["Snotling", 5]]);
  // the Snotling whose turn it is is not hidden in the pile
  const g = foldTurns(turns, sn[2]);
  assert.deepEqual(g.slice(-3).map((x) => x.n), [2, 1, 2]);
  assert.equal(g[g.length - 2].t, sn[2]);
});

test("a cart and its team take no line, named or not, and the start says so (#131)", async () => {
  const { copies, bandit } = world({ gmIn: true, inGame: ["dustin", "sable", "riki"] });
  const cart = { ...bandit, id: "cart", name: "Cart" }, nag = { ...bandit, id: "nag", name: "Nag" };
  const sc = scene([...copies, bandit, cart, nag]);
  globalThis.MalusVehicle = { wreck: { noLine: (t) => t.actorId === "cart" || t.actorId === "nag" } };
  const r = await C.addTokens(combat(), sc, ["Test Bandit", "Cart"], false);
  assert.equal(r.made.length, 4);
  assert.deepEqual(r.rigs.map((t) => t.name), ["Cart"]);
  assert.equal(C.rigsText(r.rigs), " No line of its own, it moves on its driver's turn: Cart.");
  const all = await C.addTokens(combat(), sc, [], true);
  assert.equal(C.rigsText(all.rigs), " No line of their own, they move on the driver's turn: Cart, Nag.");
  assert.equal(C.rigsText([]), "");
  delete globalThis.MalusVehicle;
});

// ---------------------------------------------------------------- a spell's creatures come in (joinGroup, summoning #176)
// a tracker that sorts itself by Initiative, as Foundry's does, and keeps the place it stands on by its number alone
function tracker(names, { turn = 0, roll = 50 } = {}) {
  const c = { id: "c1", round: 3, turn, combatants: list([]), rolled: 0, get turns() { return [...this.combatants].sort((a, b) => (b.initiative ?? -1) - (a.initiative ?? -1)); }, get combatant() { return this.turns[this.turn]; },
    async createEmbeddedDocuments(_t, ds) { const made = ds.map((d) => ({ id: `cb-${d.tokenId}`, ...d, name: d.tokenId, initiative: null, actor: { itemTypes: { weapon: [] }, items: [] }, token: { flags: {} } })); this.combatants.push(...made); return made; },
    async updateEmbeddedDocuments(_t, us) { for (const u of us) Object.assign(this.combatants.get(u._id), u); }, async rollInitiative(ids) { this.rolled += ids.length; for (const id of ids) this.combatants.get(id).initiative = roll; }, async update(d) { Object.assign(this, d); } };
  c.combatants.push(...names.map(([name, initiative]) => ({ id: name, tokenId: name, name, initiative, actor: { itemTypes: { weapon: [] } }, token: { flags: {} } })));
  return c;
}
const two = [1, 2].map((i) => ({ id: `s${i}`, actorId: "b", hidden: false, actor: { itemTypes: { weapon: [] }, items: [] } }));

test("a group joins on one Initiative roll, and whoever's turn it is keeps it", async () => {
  world();
  globalThis.MalusFight = { hasActed: () => false };
  const c = tracker([["Karl", 40], ["Otto", 30]]), r = await C.joinGroup(c, { id: "s" }, two);
  assert.deepEqual([r.made.length, c.rolled, c.combatant.name, r.passed], [2, 1, "Karl", true]);
  const low = tracker([["Karl", 40], ["Otto", 30]], { roll: 35 }), q = await C.joinGroup(low, { id: "s" }, two);
  assert.deepEqual([low.combatant.name, q.passed], ["Karl", false]);
});

test("raised as the last Round ended, one faster than everybody goes first in this one, unless somebody has acted already", async () => {
  world();
  globalThis.MalusFight = { hasActed: () => false };
  const c = tracker([["Karl", 40], ["Otto", 30]]), r = await C.joinGroup(c, { id: "s" }, two, { first: true });
  assert.deepEqual([c.combatant.name, r.passed], ["s1", false]);
  globalThis.MalusFight = { hasActed: (_c, id) => id === "Karl" };
  const late = tracker([["Karl", 40], ["Otto", 30]]), q = await C.joinGroup(late, { id: "s" }, two, { first: true });
  assert.deepEqual([late.combatant.name, q.passed], ["Karl", true]);
  const second = tracker([["Karl", 40], ["Otto", 30]], { turn: 1 });
  globalThis.MalusFight = { hasActed: () => false };
  await C.joinGroup(second, { id: "s" }, two, { first: true });
  assert.equal(second.combatant.name, "Otto", "Karl has had his turn");
  delete globalThis.MalusFight;
});
