// A sheet attack at no target that code handed back (practice fight night, issue #170): malus-narrator/fight-handback.js,
// with fight-attack.js sheetCaseOf and keepSheetAttack, on a small Foundry. The roll waits while the turn lasts; a foe
// targeted afterwards takes that same die. The system's own route (createOpposedMessage) is a stand-in here: the PC step
// proves it. Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const F = await import(MOD("fight.js"));
const H = await import(MOD("fight-handback.js"));
const { spendShut } = await import(MOD("late-spend.js"));

// Gundrik (g) on his turn, two goblins in his reach, a sheet attack of his at no target
// speaker: what the system writes on a roll's card. On the PC (2026-12-30) a sheet roll's named the token and no scene
function world({ ranged = false, speaker = { scene: "s1", token: "g" } } = {}) {
  const told = [], opened = [];
  const scene = { id: "s1" };
  const users = [{ id: "u1", name: "Bo", isGM: false, active: true, targets: new Set() }, { id: "gm", name: "Gamemaster", isGM: true, active: true }, { id: "cl", name: "Claude", isGM: true, active: true }];
  const tok = (id, name, side) => ({ id, name, actorId: id, parent: scene, side, actor: { speakerData: () => ({ token: id, scene: "s1" }) } });
  const toks = [tok("g", "Gundrik", 1), tok("b1", "Goblin 1", -1), tok("b2", "Goblin 2", -1), tok("p2", "Lambert", 1)];
  scene.tokens = { get: (id) => toks.find((t) => t.id === id), contents: toks, [Symbol.iterator]: () => toks[Symbol.iterator]() };
  const combat = { id: "c1", started: true, scene, round: 2, turn: 0, flags: {}, getFlag: () => undefined, combatant: { id: "cbG", tokenId: "g" } };
  const actor = { id: "g", type: "character", name: "Gundrik", uuid: "Actor.g", isOpposing: false, flags: {}, getFlag: () => undefined, statuses: new Set() };
  const item = { type: "weapon", name: ranged ? "Bow" : "Axe", system: { isRanged: ranged, properties: { qualities: {} } } };
  const messages = [];
  const roll = (id, { prev = null, targets = [] } = {}) => {
    const t = { item, actor, context: { messageId: id, targets, opposedMessageIds: [], speaker, ...(prev ? { previousMessage: prev, reroll: true, fortuneUsedReroll: true } : {}) },
      async createOpposedMessage(td) { opened.push([id, td.name]); this.context.opposedMessageIds.push(`h-${td.id}`); } };
    const m = { id, author: users[0], system: { test: t }, flags: {}, async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = structuredClone(v); } };
    messages.push(m);
    return t;
  };
  globalThis.game = { user: users[0], users, scenes: { get: (id) => (id === "s1" ? scene : null), active: scene }, settings: { get: () => true },
    combats: Object.assign([combat], { get: (id) => (id === "c1" ? combat : null) }), messages: { contents: messages, get: (id) => messages.find((m) => m.id === id) } };
  globalThis.MalusNPC = { foes: (a, b) => a.side !== b.side, engagedWith: () => [], engagedStatusOn: () => false, isGone: () => false, isDown: () => false, apart: (a, b) => ({ reach: b.id !== "p2", yards: 2 }) };
  globalThis.ui = { notifications: { info: (s) => told.push(s), warn: (s) => told.push(s) } };
  const target = (...ids) => { users[0].targets = new Set(ids.map((id) => ({ document: scene.tokens.get(id) }))); };
  const nobody = (id) => game.messages.get(id).flags["malus-narrator"]?.nobody;
  return { roll, target, opened, told, combat, nobody, actor, scene };
}

test("two foes in reach: the roll waits, and the foe targeted afterwards gets that same roll", async () => {
  const w = world();
  const t = w.roll("m1");
  const r = await F.sheetRoll(t);
  assert.match(r.fact, /Goblin 1 or Goblin 2, each in Gundrik's reach\. Code resolved nothing yet/);
  assert.equal(r.untold, true, "the player is told to point at the foe");
  assert.equal(spendShut(game.messages.get("m1")), "nobody", "no Fortune on a roll at nobody");
  w.target("b2");
  assert.equal(await H.atTarget(), "Goblin 2");
  assert.deepEqual(w.opened, [["m1", "Goblin 2"]], "one roll, one attack");
  assert.equal(spendShut(game.messages.get("m1")), null, "at someone now: Fortune is open on it as on any attack");
  assert.match(w.told[0], /Your roll is the attack on Goblin 2 now/);
  w.target("b1");
  assert.equal(await H.atTarget(), null, "pointing at another foe afterwards starts nothing");
  assert.equal(w.opened.length, 1);
});

test("a card whose speaker names no scene, or no token, is the PC's all the same (the first PC step)", async () => {
  for (const speaker of [{ actor: "g", token: "g" }, { actor: "g", token: "g", scene: null }, { actor: "g" }]) {
    const w = world({ speaker });
    await F.sheetRoll(w.roll("m1"));
    w.target("b1");
    assert.equal(await H.atTarget(), "Goblin 1", JSON.stringify(speaker));
    assert.deepEqual(w.opened, [["m1", "Goblin 1"]]);
  }
});

test("no target, two targets or an ally targeted: it waits on", async () => {
  const w = world();
  await F.sheetRoll(w.roll("m1"));
  for (const ids of [[], ["b1", "b2"], ["p2"]]) {
    w.target(...ids);
    assert.equal(await H.atTarget(), null, ids.join() || "none");
  }
  assert.deepEqual(w.opened, []);
  assert.equal(spendShut(game.messages.get("m1")), "nobody");
  w.target("b1");
  assert.equal(await H.atTarget(), "Goblin 1");
});

test("the turn over: the roll is nobody's for good, and takes no point either", async () => {
  const w = world();
  await F.sheetRoll(w.roll("m1"));
  w.combat.combatant = { id: "cbX", tokenId: "b1" };
  w.target("b2");
  assert.equal(await H.atTarget(), null);
  w.combat.combatant = { id: "cbG", tokenId: "g" };
  w.combat.round = 3;
  assert.equal(await H.atTarget(), null, "his next turn is a new one");
  assert.deepEqual(w.opened, []);
  assert.equal(spendShut(game.messages.get("m1")), "nobody");
});

test("the turn over: its player and the DM are told that nothing came of it, once (second practice night, #203)", async () => {
  const w = world(), said = [];
  globalThis.DMHelperWatch = { say: (line) => said.push(line) };
  const t = w.roll("m9");
  t.result = { roll: 100, fumble: "Fumble" };
  await F.sheetRoll(t);
  H.turnPassed(w.combat);
  assert.deepEqual([w.told, said], [[], []], "the turn still stands");
  w.combat.turn = 1; w.combat.combatant = { id: "cbB", tokenId: "b1" };
  H.turnPassed(w.combat);
  assert.deepEqual(w.told, ["Your Axe roll of 100 had no target, and Gundrik's turn is over: nothing came of it."]);
  assert.deepEqual(said, [], "a player's window tells the DM nothing");
  game.user = game.users[1];
  for (let i = 0; i < 2; i++) H.turnPassed(w.combat);
  assert.equal(said.length, 0, "this process has heard it already");
  // the table's own window: another roll, its player elsewhere
  Object.assign(w.combat, { turn: 0, combatant: { id: "cbG", tokenId: "g" } });
  const t2 = w.roll("m10");
  t2.result = { roll: 100, fumble: "Fumble" };
  game.user = game.users[0];
  await F.sheetRoll(t2);
  game.user = game.users[1];
  game.users.activeGM = game.users[1];
  w.told.length = 0;
  for (let i = 0; i < 2; i++) H.turnPassed(w.combat, { over: true });
  assert.equal(said.length, 1);
  assert.match(said[0], /Gundrik's Axe roll of 100 on their turn was at nobody, and the turn is over: nothing came of it.*The dice were a Fumble/);
  assert.deepEqual(w.told, []);
  assert.equal(w.nobody("m10").told, true);
  assert.equal(spendShut(game.messages.get("m10")), "nobody");
});

test("sheetCase: a Reroll of a handed-back roll with a target set is the attack on it; of any other roll it stays a reroll", async () => {
  const w = world();
  await F.sheetRoll(w.roll("m1"));
  w.target("b2");
  const again = w.roll("m2", { prev: "m1" });
  assert.equal(F.sheetCaseOf(again).why, null);
  assert.deepEqual(await F.sheetRoll(again), { carried: "Goblin 2", by: "target" });
  assert.deepEqual(w.opened, [["m2", "Goblin 2"]]);
  assert.equal(w.nobody("m1").off, true, "the first roll waits no more");
  assert.equal(await H.atTarget(), null);
  const other = world();
  other.roll("m1");
  assert.equal(F.sheetCaseOf(other.roll("m2", { prev: "m1" })).why, "a reroll");
});

test("another attack takes its place: a new roll at a target, a new sheet roll, or one the DM's line offers", async () => {
  let w = world();
  await F.sheetRoll(w.roll("m1"));
  H.anotherAttack(w.roll("m2", { targets: [{ token: "b1" }] }));
  w.target("b1");
  assert.equal(await H.atTarget(), null);
  w = world();
  await F.sheetRoll(w.roll("m1"));
  await F.sheetRoll(w.roll("m2"));
  w.target("b1");
  assert.equal(await H.atTarget(() => true), null, "an attack is offered: the button is theirs to press");
  assert.equal(await H.atTarget(), "Goblin 1");
  assert.deepEqual(w.opened, [["m2", "Goblin 1"]], "the newest roll, not the first");
  // a parry with the same axe is no attack of theirs
  w = world();
  await F.sheetRoll(w.roll("m1"));
  const parry = w.roll("m2"); parry.context.defending = true;
  H.anotherAttack(parry);
  w.target("b1");
  assert.equal(await H.atTarget(), "Goblin 1");
});

test("a bow from a melee is refused on the foe targeted too, and the player hears why", async () => {
  const w = world({ ranged: true });
  await F.sheetRoll(w.roll("m1"));
  globalThis.MalusNPC.engagedStatusOn = () => true;
  globalThis.MalusNPC.engagedWith = () => [w.scene.tokens.get("b1"), w.scene.tokens.get("b2")];
  w.target("b2");
  assert.equal(await H.atTarget(), null);
  assert.deepEqual(w.opened, []);
  assert.match(w.told[0], /no ranged attack without a Pistol/);
});
