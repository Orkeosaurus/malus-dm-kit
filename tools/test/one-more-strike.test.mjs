// One more strike on a small Foundry (#179, brief project-files/briefs/one-more-strike.md): a weapon with a Rune of Fury
// strikes twice (Dual Wielder, Core p. 136), and Furious Assault's extra attack (Core p. 138), each from the DM's line or
// the player's own click to the result line, and every refusal. The pure parts: two-weapon.test.mjs, furious.test.mjs.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, strike, world, lost } from "./small-fight.mjs";
globalThis.canvas = { scene: null };
const ML = await import("../../dm-kit/voice/foundry-module/malus-narrator/move-limit.js");

const DUAL = "Dual Wielder", FURY = "Furious Assault";
// the Orc's Turn comes first; the numbers: Weapon Skill 45 for all, Dodge none, so a defence is rolled with the Sword
function yard(orc = {}, { dice, moved = [], turn = 0, foe = {} } = {}) {
  const a = { Orc: actor("Orc", orc), Boy: actor("Boy", { wounds: 30, ...foe }), Girl: actor("Girl", { wounds: 30 }), Old: actor("Old", { wounds: 30 }) };
  world(Object.values(a), { at: { Orc: [1, 1], Boy: [2, 1], Girl: [1, 2], Old: [0, 1] }, foes: ["Orc"], dice, moved });
  W.combat.turn = turn;
  W.game.combats.get = (id) => W.game.combats.find((c) => c.id === id);
  ML.initMoveLimit({ on() {} });   // globalThis.MalusMoveLimit, once: whole and spend read the game as it stands
  return a;
}
const attack = (line, n = said().length + 1) => strike(line, { lines: n });
const adv = (a) => a.system.status.advantage.value;

// ---------------------------------------------------------------- Rune of Fury
const RUNED = { weapon: "Great Axe", group: "twohanded", runes: ["Rune of Fury"] };

test("Rune of Fury: a hit opens a second strike with the same weapon, at another foe the DM picks; a third is untouched", async () => {
  const a = yard(RUNED, { dice: [24, 80, 90] });
  const one = await attack("> Attack: Orc on Boy");
  assert.match(one, /Dual Wielder \(Core p\. 136; a Rune of Fury makes the one weapon count as two\): Orc may strike again with the Great Axe at a foe in reach, the same roll reversed, 42/);
  const two = await attack("> Attack: Orc on Girl, second strike");
  assert.match(two, /Orc attacked Girl \(Great Axe\): 42 against 15/, "45, less the off-hand 20 once, less 10 for the Advantage that counts only if both hit");
  assert.match(two, /defences are at -10/);
  assert.ok(a.Orc.conds.has("dualwielder"));
  assert.ok(lost(a.Boy) > 0);
  assert.equal(lost(a.Old), 0);
  assert.match(await attack("> Attack: Orc on Old, second strike"), /did nothing: Orc has no first strike that hit this Turn/, "never a third");
});

test("Rune of Fury: Ambidextrous takes the off-hand penalty off, as in any off hand", async () => {
  const a = yard(RUNED, { dice: [24, 80, 90] });
  a.Orc.flags.ambi = 1;
  await attack("> Attack: Orc on Boy");
  assert.match(await attack("> Attack: Orc on Girl, second strike"), /42 against 25/);
});

test("Rune of Fury: no second strike after a miss, or without the rune", async () => {
  yard(RUNED, { dice: [80, 20] });
  assert.doesNotMatch(await attack("> Attack: Orc on Boy"), /Dual Wielder/);
  assert.match(await attack("> Attack: Orc on Girl, second strike"), /did nothing: Orc has no first strike that hit/);
  yard({ ...RUNED, runes: ["Rune of Striking"] }, { dice: [24, 80] });
  assert.doesNotMatch(await attack("> Attack: Orc on Boy"), /Dual Wielder/);
  assert.match(await attack("> Attack: Orc on Girl, second strike"), /did nothing: Orc has no Dual Wielder talent/);
  yard({ ...RUNED, runes: [], talents: [DUAL] }, { dice: [24, 80] });
  await attack("> Attack: Orc on Boy");
  assert.match(await attack("> Attack: Orc on Girl, second strike"), /did nothing: Orc has no weapon in its secondary hand/);
});

test("a weapon in the off hand strikes as before, unless the line names the runed one", async () => {
  yard({ ...RUNED, weapon: "Axe", offhand: "Dagger", talents: [DUAL] }, { dice: [24, 80, 90] });
  assert.match(await attack("> Attack: Orc on Boy"), /Dual Wielder \(Core p\. 136\): Orc may strike again with the Dagger/);
  assert.match(await attack("> Attack: Orc on Girl, Axe, second strike"), /Orc attacked Girl \(Axe\): 42 against 15/);
});

test("the card's Dual Wield mark: gone from a second strike and an extra attack, and where no weapon is for the other hand", () => {
  const t = (options, weapons) => ({ result: { canDualWield: true }, options, actor: { itemTypes: { weapon: weapons } } });
  const runed = { effects: [{ name: "Rune of Fury" }], system: { isEquipped: true } }, off = { system: { offhand: { value: true } } };
  const mark = (...x) => { const test = t(...x); F.dualMark(test); return test.result.canDualWield; };
  assert.equal(mark({}, [runed]), true);
  assert.equal(mark({}, [{ system: { isEquipped: true } }, off]), true, "two weapons, as before");
  assert.equal(mark({ dualWieldOffhand: true }, [runed]), false);
  assert.equal(mark({ malusFurious: "move" }, [runed]), false);
  assert.equal(mark({}, [{ ...runed, system: { isEquipped: false } }]), false);
});

test("a runed weapon in the off hand, no Dual Wielder on the sheet: the other hand's hit opens its strike", async () => {
  const a = yard({ weapon: "Axe", offhand: "Dagger" }, { dice: [24, 80, 90] });
  a.Orc.itemTypes.weapon[1].effects = [{ name: "Rune of Fury" }];
  assert.match(await attack("> Attack: Orc on Boy"), /Dual Wielder \(Core p\. 136\): Orc may strike again with the Dagger/);
  assert.match(await attack("> Attack: Orc on Girl, second strike"), /Orc attacked Girl \(Dagger\): 42 against/);
});

test("a player's hit that opens a second strike is no plain blow: the DM hears that their Turn waits (#195)", async () => {
  yard({ type: "character", owner: "p1", ...RUNED }, { dice: [24, 80] });
  const pc = W.tok("Orc").actor, before = said().length;
  const t = await pc.setupWeapon(pc.itemTypes.weapon[0], { targets: [W.tok("Boy")] });
  await t.roll();
  for (let i = 0; i < 60 && said().length === before; i++) await new Promise((r) => setTimeout(r, 50));
  assert.match(said().at(-1), /Orc's player may strike again with the Great Axe .* Orc's Turn is not over/);
  assert.equal(globalThis.MalusFight.lines.at(-1).blow.routine, false);
  assert.equal(W.combat.turn, 0, "the tracker stays");
});

// ---------------------------------------------------------------- Furious Assault: an NPC's
test("Furious Assault: a melee hit offers it, the line takes it for 1 Advantage, once a Round", async () => {
  const a = yard({ talents: [FURY] }, { dice: [24, 80, 22 + 1, 80, 24, 80] });
  assert.match(await attack("> Attack: Orc on Boy"), /Furious Assault \(Core p\. 138\): Orc may make one extra attack now at a foe in reach, for 1 Advantage: .*; or for its Move:/);
  assert.equal(adv(a.Orc), 1);
  const line = await attack("> Attack: Orc on Girl, furious assault");
  assert.match(line, /Orc attacked Girl \(Sword, Furious Assault for 1 Advantage\): 23 against 45/, "a roll of its own, no off-hand penalty");
  assert.doesNotMatch(line, /may make one extra attack/, "once a Round");
  assert.equal(W.setups.findLast((x) => x.by === "Orc").advantage, 0, "gone before the roll is set up: it counts in it no more");
  assert.equal(adv(a.Orc), 1, "and the extra hit gave one of its own");
  assert.ok(lost(a.Girl) > 0);
  assert.equal(W.tok("Orc").flags.world?.malusMove, undefined, "the Move is still there");
  assert.match(await attack("> Attack: Orc on Old, furious assault"), /did nothing: Orc has made its Furious Assault this Round/);
  assert.equal(adv(a.Orc), 1, "a refused line costs nothing");
  // the next Round: a new one
  W.combat.round++;
  assert.match(await attack("> Attack: Orc on Boy"), /may make one extra attack/);
});

test("Furious Assault by move: the Move is gone until the next Turn, the Advantage stays", async () => {
  const a = yard({ talents: [FURY] }, { dice: [24, 80, 23, 80] });
  await attack("> Attack: Orc on Boy");
  assert.match(await attack("> Attack: Orc on Girl, furious assault, by move"), /Furious Assault for the Move/);
  assert.equal(adv(a.Orc), 2);
  assert.equal(W.tok("Orc").flags.world.malusMove.paid, true);
  assert.equal(globalThis.MalusMoveLimit.whole(W.tok("Orc")), false);
});

test("Furious Assault: only what can be paid is offered, and taken; nothing left, nothing said", async () => {
  // it has walked: the Advantage alone
  yard({ talents: [FURY] }, { dice: [24, 80], moved: ["Orc"] });
  const walked = await attack("> Attack: Orc on Boy");
  assert.match(walked, /for 1 Advantage \(it has no Move to give\)/);
  assert.match(await attack("> Attack: Orc on Girl, furious assault, by move"), /did nothing: Orc has no Move to give this Round: .*without "by move" it costs 1 Advantage/);
  // no Advantage (a hit on one who does not defend, so no Opposed Test, gives it; taken away here): the Move alone, and the plain line takes it
  const a = yard({ talents: [FURY] }, { dice: [24, 80, 23, 80] });
  await attack("> Attack: Orc on Boy");
  await a.Orc.setAdvantage(0);
  assert.match(await attack("> Attack: Orc on Girl, furious assault"), /Furious Assault for the Move/);
  // neither
  const b = yard({ talents: [FURY] }, { dice: [24, 80], moved: ["Orc"] });
  await attack("> Attack: Orc on Boy");
  await b.Orc.setAdvantage(0);
  assert.match(await attack("> Attack: Orc on Girl, furious assault"), /did nothing: Orc has no Advantage and no Move to give/);
});

test("Furious Assault: refused without the talent, after a miss, out of its own Turn, and with a second strike on one line", async () => {
  yard({}, { dice: [24, 80] });
  assert.doesNotMatch(await attack("> Attack: Orc on Boy"), /Furious/);
  assert.match(await attack("> Attack: Orc on Girl, furious assault"), /did nothing: Orc has no Furious Assault talent/);
  yard({ talents: [FURY] }, { dice: [80, 20] });
  assert.doesNotMatch(await attack("> Attack: Orc on Boy"), /Furious/);
  assert.match(await attack("> Attack: Orc on Girl, furious assault"), /did nothing: Orc has no melee hit this Turn/);
  yard({ talents: [FURY] }, { dice: [24, 80], turn: 1 });
  assert.doesNotMatch(await attack("> Attack: Orc on Boy, free"), /Furious/, "another's Turn");
  yard({ ...RUNED, talents: [FURY] }, { dice: [24, 80] });
  await attack("> Attack: Orc on Boy");
  assert.match(await attack("> Attack: Orc on Girl, second strike, furious assault"), /did nothing: a second strike and a Furious Assault are two attacks/);
});

test("Furious Assault: the system makes no roll: what was paid comes back, and it is still open", async () => {
  const a = yard({ talents: [FURY] }, { dice: [24, 80, 23, 80] });
  await attack("> Attack: Orc on Boy");
  W.closed = true;
  assert.match(await attack("> Attack: Orc on Girl, furious assault"), /did nothing: the system made no roll/);
  assert.equal(adv(a.Orc), 1);
  W.closed = false;
  assert.match(await attack("> Attack: Orc on Girl, furious assault"), /Orc attacked Girl/);
});

test("Furious Assault is no second Action, and leaves Dual Wielder and a Deathblow open", async () => {
  const a = yard({ ...RUNED, talents: [FURY], damage: 60 }, { dice: [24, 80, 90, 20, 90] });
  a.Orc.system.characteristics.ws.bonus = 3;
  const one = await attack("> Attack: Orc on Boy");
  assert.match(one, /Dual Wielder/);
  assert.match(one, /Deathblow \(Core p\. 160/);
  assert.match(one, /Furious Assault/);
  assert.equal(F.secondAction(F.parseAttackLine("> Attack: Orc on Girl, furious assault"), W.scene), null);
  const miss = await attack("> Attack: Orc on Girl, furious assault");
  assert.match(miss, /Miss/);
  assert.match(miss, /Dual Wielder .* the same roll reversed, 42/, "the first hit's second strike is still there");
  assert.match(miss, /Orc's Deathblow is still open: 3 of 3 left this Turn/, "it was no Deathblow attack");
  assert.match(await attack("> Attack: Orc on Old, second strike"), /Orc attacked Old \(Great Axe\): 42 against \d+/);
});

// ---------------------------------------------------------------- Furious Assault: a player's
async function pcHit({ moved = [], dice = [24, 80, 23, 80] } = {}) {
  const a = yard({ type: "character", owner: "p1", talents: [FURY] }, { dice, moved });
  const pc = a.Orc, n = said().length;
  const t = await pc.setupWeapon(pc.itemTypes.weapon[0], { targets: [W.tok("Boy")] });
  await t.roll();
  for (let i = 0; i < 60 && said().length === n; i++) await new Promise((r) => setTimeout(r, 50));
  return a;
}
const told = async (n) => { for (let i = 0; i < 60 && said().length === n; i++) await new Promise((r) => setTimeout(r, 50)); return said().at(-1); };
// a miss, the tracker moved on, and Fortune's reroll of it hits: the system's reroll is a new card for the same opposed test
async function lateHit(orc) {
  const a = yard({ type: "character", owner: "p1", fortune: 2, ...orc }, { dice: [80, 20, 24, 80, 23, 80] }), pc = a.Orc;
  const t = await pc.setupWeapon(pc.itemTypes.weapon[0], { targets: [W.tok("Boy")] });
  await t.roll();
  assert.match(await told(0), /Miss/);
  if (W.combat.turn === 0) await W.combat.nextTurn();
  assert.equal(W.combat.combatant.name, "Boy");
  const again = await pc.setupWeapon(pc.itemTypes.weapon[0], { targets: [W.tok("Boy")] });
  Object.assign(again.context, { previousMessage: t.context.messageId, reroll: true, fortuneUsedReroll: true });
  const n = said().length;
  await again.roll();
  return { a, pc, line: await told(n) };
}
const point = (...names) => { W.game.user.targets = new Set(names.map(W.tok)); };

test("a player's hit: the DM hears it is their choice, and their window gets what they can pay with", async () => {
  await pcHit();
  assert.match(said().at(-1), /Furious Assault \(Core p\. 138\): Orc's player may make one extra attack now, once a Round, for 1 Advantage or the Move/);
  assert.equal(globalThis.MalusFight.lines.at(-1).blow.routine, false, "the tracker does not move on");
  assert.deepEqual({ ...W.sent.optionsMoment, turn: "" }, { actorUuid: "Actor.Orc", kind: "furious", turn: "", pays: ["advantage", "move"] });
  await pcHit({ moved: ["Orc"] });
  assert.deepEqual(W.sent.optionsMoment.pays, ["advantage"]);
});

test("the player's click: at the foe they point at, paid as the roll is made, once a Round", async () => {
  const a = await pcHit(), pc = a.Orc, n = said().length;
  assert.deepEqual(F.furiousPays(pc), ["advantage", "move"]);
  assert.match((await F.furiousAttack(pc, "advantage")).why, /Point at the foe first/);
  assert.equal(adv(pc), 1, "nothing paid yet");
  point("Girl");
  W.closed = true;
  assert.deepEqual(await F.furiousAttack(pc, "advantage"), {}, "they closed the dialog");
  assert.equal(adv(pc), 1);
  assert.deepEqual(F.furiousPays(pc), ["advantage", "move"], "still theirs to take");
  W.closed = false;
  const was = pc.setupWeapon;
  pc.setupWeapon = (i, ctx) => was.call(pc, i, { ...ctx, targets: [...W.game.user.targets] });   // the system reads the user's targets itself
  const r = await F.furiousAttack(pc, "move");
  assert.ok(r.test);
  assert.equal(W.setups.findLast((x) => x.by === "Orc").title, " (Furious Assault)");
  assert.equal(W.tok("Orc").flags.world.malusMove.paid, true);
  for (let i = 0; i < 60 && said().length === n; i++) await new Promise((r2) => setTimeout(r2, 50));
  assert.match(said().at(-1), /Orc attacked Girl \(Sword, Furious Assault for the Move\)/);
  assert.doesNotMatch(said().at(-1), /may make one extra attack/);
  assert.deepEqual(F.furiousPays(pc), []);
  assert.match((await F.furiousAttack(pc, "advantage")).why, /no longer available/);
});

test("the note in the player's own window: a button for each way to pay, which makes the attack and then closes", async () => {
  const a = await pcHit(), pc = a.Orc, warned = [], drawn = [], notes = new Map();
  // their window: the note's message, its buttons as drawn, what the client warns
  W.game.user = { id: "p1", name: "Orc's player", isGM: false, active: true, targets: new Set() };
  W.game.users.push(W.game.user);
  Object.assign(W.game.settings, { register() {}, get: (m, k) => ({ optionsNote: true, optionsButtons: true, optionsLevel: "matters" })[k] });
  globalThis.ui = { notifications: { warn: (x) => warned.push(x), info: (x) => warned.push(x) }, chat: { updateMessage: (m) => drawn.push(m.id) } };
  globalThis.ChatMessage = { create: async (m) => { const d = { id: `note${notes.size}`, ...m, async update(p) { this.content = p.content; this.flags["malus-narrator"] = p["flags.malus-narrator"]; } };
    notes.set(d.id, d); W.game.messages.set(d.id, d); return d; } };
  const O = await import("../../dm-kit/voice/foundry-module/malus-narrator/options.js");
  O.initOptions();
  await new Promise((r) => setTimeout(r, 20));
  const wait = async (fn) => { for (let i = 0; i < 60 && !fn(); i++) await new Promise((r) => setTimeout(r, 20)); };
  const m = W.sent.optionsMoment;
  O.tellPlayer(m);
  await wait(() => notes.size);
  assert.equal(notes.size, 1);
  assert.deepEqual(notes.get("note0").whisper, ["p1"], "theirs alone");
  assert.match(notes.get("note0").content, /Orc hit in close combat: Furious Assault .*data-malus-spend="0">Furious Assault: 1 Advantage<.*data-malus-spend="1">Furious Assault: the Move</);
  const N = globalThis.MalusOptions;
  await N.press("note0", 0);
  assert.match(warned.at(-1), /Point at the foe first/);
  assert.equal(N.possible("note0", 0), true, "a click that came to nothing: still theirs");
  O.tellPlayer({ ...m, pays: ["advantage"] });
  await wait(() => !/the Move</.test(notes.get("note0").content));
  assert.equal(notes.size, 1, "still open after a later attack: the same note, changed");
  point("Girl");
  await N.press("note0", 0);
  assert.equal(adv(pc), 0, "paid");
  assert.equal(N.possible("note0", 0), false);
  drawn.length = 0;
  W.hooks.updateActor.forEach((f) => f(pc, { flags: { "malus-narrator": { furious: {} } } }));
  assert.deepEqual(drawn, ["note0"], "drawn again, shut");
  await N.press("note0", 0);
  assert.match(warned.at(-1), /no longer available/);
});

test("a hit by Fortune's reroll, the tracker already moved on: it opens the extra attack, and the DM is told to hold the next one", async () => {
  const { pc, line } = await lateHit({ talents: [FURY] });
  assert.match(line, /Orc's player may make one extra attack now, .* The tracker has moved on since the roll that Fortune changed/);
  assert.doesNotMatch(line, /Turn is not over/);
  assert.deepEqual(F.furiousPays(pc), ["advantage", "move"]);
  assert.equal(W.sent.optionsMoment.kind, "furious");
  point("Girl");
  const n = said().length;
  pc.setupWeapon = ((was) => (i, ctx, o) => was.call(pc, i, { ...ctx, targets: [...W.game.user.targets] }, o))(pc.setupWeapon);
  assert.ok((await F.furiousAttack(pc, "advantage")).test);
  assert.match(await told(n), /Furious Assault for 1 Advantage/);
  assert.deepEqual(F.furiousPays(pc), [], "once a Round");
  const d = pc.flags["malus-narrator"].furious;
  assert.match(d.turn, /\|2\|cb-t-Orc$/, "kept by the attacker's own Turn");
});

test("a hit by Fortune's reroll with a runed weapon: the second strike's words hold the next one too", async () => {
  const { line } = await lateHit(RUNED);
  assert.match(line, /Orc's player may strike again with the Great Axe .* The tracker has moved on since the roll that Fortune changed/);
  assert.doesNotMatch(line, /Turn is not over/);
});

test("a player's attack in another's Turn opens nothing", async () => {
  const a = yard({ type: "character", owner: "p1", talents: [FURY] }, { dice: [24, 80], turn: 1 }), pc = a.Orc;
  await (await pc.setupWeapon(pc.itemTypes.weapon[0], { targets: [W.tok("Boy")] })).roll();
  assert.doesNotMatch(await told(0), /Furious/);
});

test("one struck out of the fight by the defender's Critical makes no extra attack", async () => {
  const a = yard({ talents: [FURY] }, { dice: [24, 80] });
  a.Orc.conds.add("unconscious");
  assert.doesNotMatch(await attack("> Attack: Orc on Boy"), /Furious/);
});

test("said in words: the DM's test line carries it, paid and marked as by the button, and only while it is open", async () => {
  const { pc } = { pc: (await pcHit()).Orc };
  assert.deepEqual(F.fightPart("furious assault"), { furious: true });
  assert.deepEqual(F.fightPart("furious assault, by move".split(", ")[1]), { byMove: true });
  assert.deepEqual(F.fightPart("furious assault by move"), { furious: true, byMove: true });
  assert.equal(F.furiousWord(pc, pc.itemTypes.weapon[0], {}).pay, "advantage");
  const w = F.furiousWord(pc, pc.itemTypes.weapon[0], { byMove: true });
  assert.equal(w.pay, "move");
  assert.equal(w.ctx.malusFurious, "move");
  assert.match(F.furiousWord(pc, { type: "weapon", system: { isRanged: true, weaponGroup: { value: "bow" } } }, {}).why, /close combat/);
  await F.paidFor(W.tok("Orc"), "advantage", async () => ({}));
  assert.equal(adv(pc), 0);
  assert.match(F.furiousWord(pc, pc.itemTypes.weapon[0], {}).why, /once a Round/);
});

test("a player's chance ends with their Turn", async () => {
  const a = await pcHit();
  await W.combat.nextTurn();
  assert.deepEqual(F.furiousPays(a.Orc), []);
});
