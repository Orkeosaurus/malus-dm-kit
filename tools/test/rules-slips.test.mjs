// The rules audit's slips (#153 to #160), each held to the page it broke: an attack from its line, or a player's own roll,
// through the fight engine to the DM's line (small-fight.mjs). Expected numbers are the book's, worked by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, lost, said, strike, world } from "./small-fight.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, n = 60) => { for (let i = 0; i < n && !fn(); i++) await wait(50); return fn(); };

// armour on one place, as the system counts it: layers with a source item, each AP off the damage, damageItem takes AP away
function armoured(a, { loc = "lArm", ap = 1, name = "Mail Shirt" } = {}) {
  const suit = { name, ap, system: { damageItem: async (n) => { suit.ap = Math.max(0, suit.ap - n); } } };
  a.physicalNonDamagedArmourAtLocation = (l) => (l === loc && suit.ap > 0 ? [suit] : []);
  const plain = a.applyDamage;
  a.applyDamage = (dmg, o) => plain.call(a, dmg - suit.ap, o);
  return suit;
}

// ---- #158: Critical Deflection (Core p. 299)
test("a deflected Critical: the armour loses its AP first, so the blow costs one Wound more, and no Critical Wound", async () => {
  // 33 is a Critical Hit; damage 7 + 1 SL + the 4 SL of a failed defence = 12; Toughness Bonus 3; armour 2, then 1
  const goblin = actor("Goblin"), gund = actor("Gundrik", { type: "character", wounds: 20, fortune: 1 }), suit = armoured(gund, { ap: 2 });
  world([goblin, gund], { dice: [33, 84] });
  await F.npcAttack(F.parseAttackLine("> Attack: Goblin on Gundrik"), "tutorial");
  await until(() => F.fightOffers().length);
  await F.fightOffers().find((o) => /^Defend with Sword/.test(o.label)).run();
  await until(() => F.fightOffers().some((o) => /^Deflect/.test(o.label)));
  F.fightOffers().find((o) => /^Deflect/.test(o.label)).run();
  await until(() => said().length);
  assert.equal(suit.ap, 1);
  assert.equal(lost(gund), 8, "12 damage, less Toughness Bonus 3 and the 1 AP the armour has left (Core p. 299)");
  assert.match(said()[0], /Gundrik's Mail Shirt took 1 damage instead of a Critical Wound to the left arm \(Critical Deflection, Core p\. 299\)/);
});

// ---- #155: a shot at Point Blank (Core p. 160; Point Blank is Range / 10, p. 297)
const DODGES = { skills: { Dodge: 60 } };
function shooter(name, band = null, o = {}) {
  const a = actor(name, { weapon: "Crossbow", group: "crossbow", ...o });
  a.itemTypes.weapon[0].band = band;
  return a;
}
test("a shot at Point Blank is opposed like a blow, Dodge too; one from farther off is not", async () => {
  // 21 of 45 passes at +2 SL; the Dodge's 05 of 60 is +6 SL: the shot is dodged
  const near = shooter("Archer", "pb"), goblin = actor("Goblin", DODGES);
  world([near, goblin], { dice: [21, 5] });
  assert.match(await strike("> Attack: Archer on Goblin"), /Dodge/);
  assert.equal(lost(goblin), 0);
  const far = shooter("Archer", "short"), other = actor("Goblin", DODGES);
  world([far, other], { dice: [21, 5] });
  assert.match(await strike("> Attack: Archer on Goblin"), /no defence against a shot without a shield/);
  assert.equal(lost(other), 6, "damage 7 + 2 SL, less Toughness Bonus 3");
});
test("a player shot at Point Blank gets their Defend buttons, Dodge among them, and may take it without a roll", async () => {
  const near = shooter("Archer", "pb"), gund = actor("Gundrik", { type: "character", wounds: 20, ...DODGES });
  world([near, gund], { dice: [21] });
  await F.npcAttack(F.parseAttackLine("> Attack: Archer on Gundrik"), "tutorial");
  await until(() => F.fightOffers().length);
  assert.deepEqual(F.fightOffers().map((o) => o.label), ["Defend with Dodge (60)", "Defend with Sword (45)", "Don't defend"]);
  await F.fightOffers().at(-1).run();
  await until(() => said().length);
  assert.match(said()[0], /no defence/);
  assert.doesNotMatch(said()[0], /without a shield/);
});
test("Point Blank where the system names no band: a Ranged trait's own yards, or a weapon's bands, and how far apart they stand", () => {
  const w = world([actor("Goblin"), actor("Gundrik")], {}), by = w.tok("Goblin"), at = w.tok("Gundrik");
  const near = (item, yards, options = {}) => { globalThis.MalusNPC = { apart: () => ({ yards }) }; try { return F.pointBlank({ item, preData: { options } }, by.id, at); } finally { delete globalThis.MalusNPC; } };
  const spit = { type: "trait", name: "Ranged (50)", system: { isRanged: true } };
  assert.deepEqual([near(spit, 5), near(spit, 6)], [true, false], "50 yards: 5 are Point Blank");
  const band = (from, to) => ({ range: [from, to], modifier: 0 });
  const bow = { type: "weapon", name: "Bow", system: { isRanged: true, range: { bands: { pb: band(0, 5), short: band(5, 25), normal: band(25, 50), long: band(50, 100), extreme: band(100, 150) } } } };
  assert.deepEqual([near(bow, 4), near(bow, 8)], [true, false], "a shot rolled from the sheet at nobody");
  assert.equal(near(bow, 4, { rangeBand: "short" }), false, "what the dialog found stands");
  assert.equal(near({ type: "trait", name: "Weapon", system: {} }, 1), false, "a blow is no shot");
});

// ---- #153 and #154: a nerve tested after the blow (the tests themselves: psych-foundry.test.mjs)
function nerves() {
  const asked = [];
  globalThis.MalusPsych = { nerve: async (td, kind, o) => { asked.push([td.name, kind, o.by, !!o.wounded]); return `(${td.name} tests its nerve)`; } };
  return asked;
}
function gunner(name = "Gunner", o = {}) {
  const a = shooter(name, null, o);
  a.itemTypes.weapon[0].system.properties.qualities.blackpowder = {};
  return a;
}
test("a fleer hit by the free attack tests their nerve; a miss, or a blow that is no free attack, asks nothing (Core p. 165)", async () => {
  for (const [line, dice, want] of [["> Attack: Orc on Goblin, free", [21], [["Goblin", "fled", "Orc", true]]], ["> Attack: Orc on Goblin, free", [92], []], ["> Attack: Orc on Goblin", [21, 95], []]]) {
    const orc = actor("Orc"), goblin = actor("Goblin");
    world([orc, goblin], { dice });
    const asked = nerves(), said = await strike(line);
    assert.deepEqual(asked, want, line);
    assert.equal(/tests its nerve/.test(said), want.length > 0, said);
  }
  delete globalThis.MalusPsych;
});
test("whoever a Blackpowder weapon is aimed at tests their nerve, hit or miss; a crossbow's target does not (Core p. 297)", async () => {
  for (const [who, dice, want] of [[gunner(), [21], [["Goblin", "powder", "Gunner", true]]], [gunner(), [72], [["Goblin", "powder", "Gunner", false]]], [shooter("Gunner"), [72], []]]) {
    const goblin = actor("Goblin");
    world([who, goblin], { dice });
    const asked = nerves(), said = await strike("> Attack: Gunner on Goblin");
    assert.deepEqual(asked, want);
    assert.equal(/tests its nerve/.test(said), want.length > 0, said);
  }
  delete globalThis.MalusPsych;
});
test("a reroll of the same shot is no second shot, and one who is down tests nothing", async () => {
  const { nerveNotes } = await import("../../dm-kit/voice/foundry-module/malus-narrator/fight-nerve.js");
  const gun = gunner(), goblin = actor("Goblin"), w = world([gun, goblin]), asked = nerves();
  const shot = (context = {}) => ({ actor: gun, item: gun.itemTypes.weapon[0], context: { speaker: { token: "t-Gunner", scene: "s1", alias: "Gunner" }, ...context } });
  assert.equal((await nerveNotes(shot(), w.tok("Goblin"), {})).length, 1);
  assert.equal((await nerveNotes(shot({ fortuneUsedReroll: true }), w.tok("Goblin"), {})).length, 0, "the shot they already tested for");
  assert.equal((await nerveNotes(shot(), w.tok("Goblin"), {})).length, 1, "the next shot");
  goblin.system.status.wounds.value = 0;
  assert.equal((await nerveNotes(shot(), w.tok("Goblin"), {})).length, 0);
  assert.equal(asked.length, 2);
  delete globalThis.MalusPsych;
});
test("the system's own button for the blackpowder Test goes, so nobody is asked twice; its other Qualities keep theirs", async () => {
  const { dropShock } = await import("../../dm-kit/voice/foundry-module/malus-narrator/fight-nerve.js");
  const config = { propertyEffects: { blackpowder: {}, engineering: {}, accurate: {} } };
  dropShock(config);
  assert.deepEqual(Object.keys(config.propertyEffects), ["accurate"]);
});
