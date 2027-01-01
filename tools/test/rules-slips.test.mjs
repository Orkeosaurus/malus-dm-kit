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
  const { nerveNotes } = F;
  const gun = gunner(), goblin = actor("Goblin"), w = world([gun, goblin]), asked = nerves();
  // as the system marks them: a reroll's card names the one before it, +1 SL (Fortune) writes the same card again
  const shot = (messageId, context = {}) => ({ actor: gun, item: gun.itemTypes.weapon[0], context: { speaker: { token: "t-Gunner", scene: "s1", alias: "Gunner" }, messageId, ...context } });
  const tests = async (A, o = {}) => (await nerveNotes(A, w.tok("Goblin"), o)).length;
  assert.equal(await tests(shot("m1")), 1);
  assert.equal(await tests(shot("m1", { fortuneUsedAddSL: true })), 0, "the shot they already tested for");
  assert.equal(await tests(shot("m2", { fortuneUsedReroll: true, previousMessage: "m1" })), 0);
  assert.equal(await tests(shot("m3", { reroll: true, previousMessage: "m2" })), 0, "rolled a third time");
  assert.equal(await tests(shot("m4")), 1, "the next shot");
  assert.equal(await tests(shot("m6", { fortuneUsedReroll: true, previousMessage: "m5" })), 1, "a shot rolled again before the engine read it");
  goblin.system.status.wounds.value = 0;
  assert.equal(await tests(shot("m7")), 0);
  assert.equal(asked.length, 3);
  // Unshakable tests only when the shot wounds: nothing was asked for the miss, so the reroll that hits asks
  goblin.system.status.wounds.value = 10;
  globalThis.MalusPsych.nerve = async (td, kind, o) => (o.wounded ? "(tests its nerve)" : null);
  assert.equal(await tests(shot("m8")), 0);
  assert.equal(await tests(shot("m9", { fortuneUsedReroll: true, previousMessage: "m8" }), { wounded: true }), 1);
  delete globalThis.MalusPsych;
});
test("the system's own button for the blackpowder Test goes, so nobody is asked twice; its other Qualities keep theirs", async () => {
  const { dropShock } = F;
  const config = { propertyEffects: { blackpowder: {}, engineering: {}, accurate: {} } };
  dropShock(config);
  assert.deepEqual(Object.keys(config.propertyEffects), ["accurate"]);
  const kept = { propertyEffects: { blackpowder: {} } };
  dropShock(kept, false);
  assert.deepEqual(Object.keys(kept.propertyEffects), ["blackpowder"], "fights by code off: the button is all there is");
});

// ---- #156 and #157: what a roll's modifiers add up to (the rules themselves: limits.test.mjs)
const { patchRolls } = await import("../../dm-kit/voice/foundry-module/malus-narrator/limits.js");
const condition = (name, label) => ({ name, isCondition: true, scripts: [{ trigger: "dialog", options: {}, Label: label }] });
const LONG = ["Range - Long", -10], MOVED = ["Moved this Round", -10], MELEE = ["Target engaged in melee", -20];
test("a foe Fatigued and Prone attacks at -20, and the DM's line says what was put back (Core p. 167)", async () => {
  const orc = actor("Orc"), goblin = actor("Goblin");
  orc.effects = [condition("Fatigued", "Penalty to all Tests (Fatigued)"), condition("Prone", "Tests related to movement of any kind")];
  orc.itemTypes.weapon[0].lines = [["Penalty to all Tests (Fatigued)", -10], ["Tests related to movement of any kind", -20]];
  world([orc, goblin], { dice: [21, 95] });
  patchRolls();
  assert.match(await strike("> Attack: Orc on Goblin"), /\(Sword\): 21 against 25 \(\+0 SL; Fatigued and Prone do not stack: only the highest penalty counts, \+10 put back \(Core p\. 167\)\)/);
});
test("the DM's line has a penalty beside a free attack's +20: each counts on its own side (Core p. 162)", async () => {
  // -30 for the dark and -10 for Fatigued are held at -30, then +20: 45 - 10 = 35
  const orc = actor("Orc"), goblin = actor("Goblin");
  orc.effects = [condition("Fatigued", "Penalty to all Tests (Fatigued)")];
  orc.itemTypes.weapon[0].lines = [["Penalty to all Tests (Fatigued)", -10]];
  world([orc, goblin], { dice: [21, 95] });
  patchRolls();
  assert.match(await strike("> Attack: Orc on Goblin, free, -30 darkness"), /\(Sword\): 21 against 35 /);
});
test("the -10 an Oops! left for this Round counts inside the -30 like any other (Core pp. 160, 162; #199)", async () => {
  const orc = actor("Orc"), goblin = actor("Goblin");
  world([orc, goblin], { dice: [21, 95] });
  patchRolls();
  await W.combat.turns.find((t) => t.name === "Orc" || t.tokenId === "t-Orc").setFlag("malus-narrator", "oops", { minus: W.combat.round });
  assert.match(await strike("> Attack: Orc on Goblin, -30 darkness"), /\(Sword\): 21 against 15 \([^)]*penalties together are held at -30, \+10/);
});
test("a shot into a melee with more against it than -30: it goes astray only where the melee still cost it the hit (Core p. 162)", async () => {
  // Weapon Skill 45 stands in for the shot: -40 held at -30 is 15; without the melee it would be 25
  for (const [die, astray] of [[24, true], [32, false]]) {
    const archer = shooter("Archer"), goblin = actor("Goblin"), orc = actor("Orc");
    archer.itemTypes.weapon[0].lines = [LONG, MOVED, MELEE];
    archer.itemTypes.weapon[0].engaged = -20;
    world([archer, goblin, orc], { dice: [die] });
    patchRolls();
    globalThis.MalusNPC = { engagedWith: (td) => (td.name === "Goblin" ? [W.tok("Orc")] : []) };
    const line = await strike("> Attack: Archer on Goblin");
    delete globalThis.MalusNPC;
    assert.equal(lost(orc) > 0, astray, `${die}: ${line}`);
  }
});
test("a stray shot's card leaves out what the melee cost it, the limit's own line too", () => {
  const list = (...x) => x.map(([l, n]) => `<p>&#8226; ${l} (${n >= 0 ? "+" : ""}${n} Modifier)</p>`).join("");
  const LOW = ["Penalties together: -30 at most (Core p. 162)", 10];
  const first = { preData: { options: { malusLimits: { low: 10, lowAstray: 0 } } }, context: { breakdown: { modifier: -30, modifiersBreakdown: list(LONG, MOVED, MELEE, LOW) } } };
  const stray = { context: { breakdown: { modifier: 5, modifiersBreakdown: "" } } };
  F.strayCard(stray, first, -10);
  assert.equal(stray.context.breakdown.modifier, -20);
  assert.equal(stray.context.breakdown.modifiersBreakdown, list(LONG, MOVED));
});
