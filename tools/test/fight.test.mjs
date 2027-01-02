// Tests for fights by code (2026-11-21, issue #32, brief project-files/briefs/fights-by-code.md):
// malus-narrator/fight.js, the pure parts (the DM's lines, who defends with what, what the system's damage card
// says, Advantage by the rules, the result line) and the guard on a second Apply Damage, on a mock of the few
// Foundry globals it reads. Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/fight-engine/ in the PC step (WFRP4e 10.1.2 in Foundry).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const F = await import(MOD("fight.js"));

// ---------- the DM's lines ----------
test("parseAttackLine: attacker, target, weapon, modifier with its reason, free and charge", () => {
  assert.deepEqual(F.parseAttackLine("> Attack: Bandit 2 on Gundrik"),
    { attacker: "Bandit 2", target: "Gundrik", weapon: null, modifier: 0, notes: [], free: false, charge: false, group: false, outnumber: null, second: false, furious: false, byMove: false, extra: false, moving: null, called: null, part: null, ram: false, over: false, off: false });
  const a = F.parseAttackLine("> **Attack:** Bandit Leader on Miri, Crossbow, -10 long range, +20 aimed, charge");
  assert.equal(a.attacker, "Bandit Leader");
  assert.equal(a.target, "Miri");
  assert.equal(a.weapon, "Crossbow");
  assert.equal(a.modifier, 10);
  assert.equal(a.minus, -10, "its penalties apart, for the book's limit");
  assert.deepEqual(a.notes, ["long range", "aimed"]);
  assert.equal(a.charge, true);
  assert.equal(F.parseAttackLine("> Attack: Wolf on the Hooded man, with its Bite, free").weapon, "Bite");
  assert.equal(F.parseAttackLine("> Attack: Wolf on Lambert, free").free, true);
  for (const w of ["extra", "an extra attack", "one more attack"]) assert.deepEqual([w, F.parseAttackLine(`> Attack: Wolf on Lambert, Bite, ${w}`)].map((x) => x.extra ?? x), [w, true]);
  for (const w of ["over", "over the fence", "through the bars", "reaches over it"]) assert.deepEqual([w, F.parseAttackLine(`> Attack: Wolf on Lambert, Bite, ${w}`)].map((x) => x.over ?? x), [w, true]);
  assert.equal(F.parseAttackLine("> Attack: Orc on Lambert, Hand Weapon (Axe), −20 darkness").modifier, -20, "a typographic minus");
  assert.equal(F.parseAttackLine("> Attack: Orc on Lambert, Hand Weapon (Axe, old)").weapon, "Hand Weapon (Axe, old)", "a comma inside brackets");
  assert.equal(F.parseAttackLine("> Test for Gundrik: Attack on Bandit"), null);
  assert.equal(F.parseAttackLine("The bandit attacks Gundrik."), null);
  assert.equal(F.parseAttackLine("> Attack: Bandit"), null, "no target");
});

test("strip: a Critical Wound's own words, without the page's code", () => {
  assert.equal(F.strip("<p>Gain a @Condition[Stunned] Condition and a @UUID[Compendium.x.y.Item.z]{Broken Bone (Major)} injury; see @Table[doom]{Doomings} &amp; pray.</p>"),
    "Gain a Stunned Condition and a Broken Bone (Major) injury; see Doomings & pray.");
});

test("parseDamageLine: who, how much, where, and what it ignores", () => {
  assert.deepEqual(F.parseDamageLine("> Damage: Gundrik, 3"), { who: "Gundrik", amount: 3, loc: null, ignore: null, notes: [] });
  assert.deepEqual(F.parseDamageLine("> Damage: Bandit 2, 4, head, ignores armour"), { who: "Bandit 2", amount: 4, loc: "head", ignore: "armour", notes: [] });
  assert.equal(F.parseDamageLine("> Damage: Miri, 1 Wound, ignores armour and Toughness, the Oops! table").ignore, "all");
  assert.deepEqual(F.parseDamageLine("> Damage: Miri, 1 Wound, ignores armour and Toughness, the Oops! table").notes, ["the Oops! table"]);
  assert.equal(F.parseDamageLine("> Damage: Lambert, 6, left leg, falling").loc, "lLeg");
  assert.equal(F.parseDamageLine("> Damage: Lambert, 2, ignores Toughness").ignore, "toughness");
  assert.equal(F.parseDamageLine("> Damage: Lambert, 2, to the right arm").loc, "rArm");
  assert.equal(F.parseDamageLine("> Damage: Lambert, 2, random").loc, "roll");
  assert.equal(F.parseDamageLine("> Damage: Lambert"), null, "no number");
  assert.equal(F.parseDamageLine("> Damage: Lambert, some"), null);
  assert.equal(F.parseDamageLine("Damage: Lambert, 2"), null, "not a machine line");
});

// Leaping and falling (Core p. 166; thread "Test leaping and falling", 2026-11-28)
test("parseDamageLine: a fall by its yards, its landing test, and a fixed number that is a fall", () => {
  assert.deepEqual(F.parseDamageLine("> Damage: Lambert, fall of 4 yards"),
    { who: "Lambert", amount: 0, loc: null, ignore: null, notes: [], fall: { yards: 4, feet: null, landed: null } });
  assert.deepEqual(F.parseDamageLine("> Damage: Lambert, fall of 4 yards, landed +2 SL").fall.landed, { pass: true, sl: 2 });
  assert.equal(F.parseDamageLine("> Damage: Miri, a 3-yard fall").fall.yards, 3);
  assert.equal(F.parseDamageLine("> Damage: Miri, fell 1 yard").fall.yards, 1);
  assert.equal(F.parseDamageLine("> Damage: Miri, 2 yards").fall.yards, 2, "yards can only be a fall, never 2 damage");
  assert.equal(F.parseDamageLine("> Damage: Miri, 2 yards").amount, 0);
  assert.deepEqual(F.parseDamageLine("> Damage: Miri, fall of 12 feet").fall, { yards: 4, feet: 12, landed: null });
  assert.equal(F.parseDamageLine("> Damage: Miri, fall of 10 feet").fall.yards, 3, "whole yards");
  assert.deepEqual(F.parseDamageLine("> Damage: Miri, fall of 4 yards, Athletics −1 SL").fall.landed, { pass: false, sl: -1 }, "a failed landing");
  assert.equal(F.parseDamageLine("> Damage: Miri, fall of 4 yards, landed -0 SL").fall.landed.pass, false, "-0 SL is a failure");
  assert.deepEqual(F.parseDamageLine("> Damage: Miri, fall of 4 yards, landed badly").fall.landed, { pass: false, sl: 0 });
  assert.deepEqual(F.parseDamageLine("> Damage: Miri, fall of 4 yards, Catfall passed").fall.landed, { pass: true, sl: 0 });
  const head = F.parseDamageLine("> Damage: Miri, fall of 4 yards, head, landed on the cobbles");
  assert.equal(head.loc, "head");
  assert.equal(head.fall.landed, null, "\"landed\" with no SL and no pass or fail is a note");
  assert.deepEqual(head.notes, ["landed on the cobbles"]);
  // a fixed number with the word: still a fall (armour never counts), the word itself no note
  const fixed = F.parseDamageLine("> Damage: Lambert, 6, left leg, falling");
  assert.deepEqual([fixed.amount, fixed.loc, fixed.fall, fixed.notes], [6, "lLeg", { yards: null, feet: null, landed: null }, []]);
  assert.ok(F.parseDamageLine("> Damage: Lambert, 6, from the fall").fall);
  // harm from something that falls on you is no fall: armour counts
  const rocks = F.parseDamageLine("> Damage: Lambert, 6, falling rocks");
  assert.equal(rocks.fall, undefined);
  assert.deepEqual(rocks.notes, ["falling rocks"]);
  assert.equal(F.parseDamageLine("> Damage: Lambert, 3").fall, undefined, "an ordinary line has no fall");
  assert.equal(F.parseDamageLine("> Damage: Lambert, fall"), null, "a fall with no yards and no number");
});

test("fallCount: 3 Damage a yard on 1d10, a passed landing 1 yard less plus 1 per SL, nothing at 0 or less", () => {
  assert.deepEqual(F.fallCount({ yards: 4, landed: null }), { yards: 4, less: 0, counted: 4, formula: "1d10 + 12" });
  assert.deepEqual(F.fallCount({ yards: 4, landed: { pass: true, sl: 2 } }), { yards: 4, less: 3, counted: 1, formula: "1d10 + 3" });
  assert.deepEqual(F.fallCount({ yards: 4, landed: { pass: true, sl: 0 } }), { yards: 4, less: 1, counted: 3, formula: "1d10 + 9" });
  assert.deepEqual(F.fallCount({ yards: 3, landed: { pass: true, sl: 2 } }), { yards: 3, less: 3, counted: 0, formula: null });
  assert.deepEqual(F.fallCount({ yards: 2, landed: { pass: true, sl: 5 } }), { yards: 2, less: 6, counted: 0, formula: null }, "never below 0");
  assert.deepEqual(F.fallCount({ yards: 4, landed: { pass: false, sl: -2 } }), { yards: 4, less: 0, counted: 4, formula: "1d10 + 12" }, "a failed landing takes nothing off");
  assert.deepEqual(F.fallCount({ yards: 0, landed: null }), { yards: 0, less: 0, counted: 0, formula: null }, "under a yard is no fall");
});

test("damageLine for a fall: the yards, the landing, the dice, armour left out, and the Prone the rule gives", () => {
  const f = { who: "Lambert", amount: 13, loc: "", ignore: "armour", lost: 10, before: 14, after: 4, crits: [],
    notes: ["More Wounds lost than Lambert's Toughness Bonus (3): Prone (Core p. 166)."],
    fall: { yards: 4, feet: null, landed: { pass: true, sl: 1 }, less: 2, counted: 2, roll: { formula: "1d10 + 6", die: 7, add: 6, total: 13 } } };
  assert.equal(F.damageLine(f), `${F.TAG} Lambert fell 4 yards (Core p. 166), landed +1 SL: counted as 2 yards. Rolled 1d10 + 6: 7 + 6 = 13. ` +
    "Lambert took 13 damage, ignoring armour: 10 Wounds lost. Lambert Wounds 14 -> 4. More Wounds lost than Lambert's Toughness Bonus (3): Prone (Core p. 166).");
  assert.equal(F.damageLine({ who: "Miri", fall: { yards: 3, feet: null, landed: { pass: true, sl: 2 }, less: 3, counted: 0 }, notes: [] }),
    `${F.TAG} Miri fell 3 yards (Core p. 166), landed +2 SL: counted as 0 yards, so no damage.`);
  assert.match(F.damageLine({ who: "Miri", amount: 9, ignore: "armour", lost: 6, before: 12, after: 6, crits: [], notes: [],
    fall: { yards: 4, feet: 12, landed: { pass: false, sl: -1 }, less: 0, counted: 4, roll: { formula: "1d10 + 12", die: 1, add: 12, total: 13 } } }),
  /^\S.*\] Miri fell 12 feet \(4 yards\) \(Core p\. 166\), landed -1 SL: a failed landing takes nothing off\. Rolled 1d10 \+ 12: 1 \+ 12 = 13\. /);
  assert.equal(F.damageLine({ who: "Lambert", amount: 6, loc: "left leg", ignore: "armour", lost: 3, before: 14, after: 11, crits: [], notes: [],
    fall: { yards: null, feet: null, landed: null } }),
  `${F.TAG} Lambert took 6 damage to the left leg from a fall, ignoring armour (Core p. 166): 3 Wounds lost. Lambert Wounds 14 -> 11.`);
});

test("fallProne: more Wounds lost from a fall than Toughness Bonus (Core p. 166)", () => {
  assert.equal(F.fallProne({ lost: 4, tb: 3 }), true);
  assert.equal(F.fallProne({ lost: 3, tb: 3 }), false, "equal is not more");
  assert.equal(F.fallProne({ lost: 9, tb: 3, ward: true }), false, "a Ward saved it");
  assert.equal(F.fallProne({ lost: null, tb: 3 }), false);
});

test("the fight words on a > Test: line, and the target of an attack", () => {
  assert.deepEqual(F.fightPart('defend: "Melee (Basic)"'), { defend: "Melee (Basic)" });
  assert.deepEqual(F.fightPart("defend with Dodge"), { defend: "Dodge" });
  assert.deepEqual(F.fightPart("free"), { free: true });
  assert.deepEqual(F.fightPart("charging"), { charge: true });
  assert.equal(F.fightPart("+10 good light"), null);
  assert.deepEqual(F.attackTarget("Attack on Bandit 2"), { name: "Attack", on: "Bandit 2" });
  assert.deepEqual(F.attackTarget("Crossbow at the Hooded man"), { name: "Crossbow", on: "the Hooded man" });
  assert.deepEqual(F.attackTarget("Perception"), { name: "Perception", on: "" });
  const w = F.noteTestLine("> Test for Gundrik and Miri: Attack on Bandit 2, Challenging, defend: Dodge");
  assert.deepEqual(w, { who: ["Gundrik", "Miri"], on: "Bandit 2", defend: "Dodge" });
  assert.equal(F.noteTestLine("> Test for Gundrik: Attack on Bandit 2, Challenging"), null, "nothing to remember");
  assert.equal(F.noteTestLine("> Test for Gundrik: Perception, Hard (-20)"), null);
  assert.equal(F.noteTestLine("> Test for Miri: Attack on Wolf, free").free, true);
});

test("tokenNamed: an exact name, else the one name that starts with it; two is none", () => {
  const toks = [{ id: "a", name: "Bandit" }, { id: "b", name: "Bandit 2" }, { id: "c", name: "Gundrik Gimlisnev" }, { id: "d", name: "Guard" }, { id: "e", name: "Guard" }];
  assert.equal(F.tokenNamed(toks, "Bandit")?.id, "a");
  assert.equal(F.tokenNamed(toks, "bandit 2")?.id, "b");
  assert.equal(F.tokenNamed(toks, "Gundrik")?.id, "c");
  assert.equal(F.tokenNamed(toks, "the Bandit")?.id, "a");
  assert.equal(F.tokenNamed(toks, "Guard"), null, "two of that name");
  assert.equal(F.tokenNamed(toks, "Ban"), null, "Bandit and Bandit 2 both start with it");
  assert.equal(F.tokenNamed(toks, "Otto"), null);
  assert.equal(F.tokenNamed(toks, ""), null);
});

// ---------- who defends with what ----------
test("defenceChoice: the best of Dodge and the weapons in hand; the DM's word wins; only a shield against a shot", () => {
  const opts = [
    { id: "dodge", kind: "dodge", name: "Dodge", skill: "Dodge", target: 35 },
    { id: "w1", kind: "weapon", name: "Hand Weapon", skill: "Melee (Basic)", target: 42, shield: 0 },
    { id: "w2", kind: "weapon", name: "Shield", skill: "Melee (Basic)", target: 42, shield: 2 },
  ];
  assert.equal(F.defenceChoice(opts).id, "w1", "the higher target");
  assert.equal(F.defenceChoice(opts, { override: "dodge" }).id, "dodge");
  assert.equal(F.defenceChoice(opts, { override: "Melee (Basic)" }).id, "w1", "by skill name");
  assert.equal(F.defenceChoice(opts, { override: "shield" }).id, "w2");
  assert.equal(F.defenceChoice(opts, { override: "Charm" }).id, "w1", "an override it can't use: the best");
  assert.equal(F.defenceChoice(opts, { ranged: true }).id, "w2");
  assert.equal(F.defenceChoice(opts.slice(0, 2), { ranged: true }), null, "no shield: no defence against a shot");
  assert.equal(F.defenceChoice([{ id: "dodge", kind: "dodge", name: "Dodge", target: 40 }, { id: "w", kind: "weapon", name: "Club", target: 40 }]).id, "dodge", "a tie goes to Dodge");
  assert.equal(F.defenceChoice([]), null);
});

// ---------- what the system's damage card says ----------
// as WFRP4e 10.1.2's actor.applyDamage writes it (documents/actor.js)
const applied = (n, extra = "") => `<b>Damage Applied</b><span class = 'applied-breakdown'>:  ${n} <a data-tooltip="<p><strong>Damage</strong>: 9</p><hr><p><strong>TB Reduction</strong>: -3</p>" style="opacity: 0.5" data-tooltip-direction="LEFT"><i class="fa-solid fa-circle-info"></i></a></span>${extra}`;
test("parseApplied: Wounds lost, the Critical link at 0 Wounds with its modifier, a Ward, a refusal", () => {
  assert.deepEqual(F.parseApplied(applied(4)), { lost: 4, crit: null, ward: false, refused: null });
  const uia = F.parseApplied(applied(7, `<br><a data-action="clickTable" class="action-link critical-roll" data-modifier=30 data-table = "critrArm" ><i class='fas fa-list'></i> Critical +30</a>`));
  assert.deepEqual(uia.crit, { table: "critrArm", modifier: 30 });
  const core = F.parseApplied(applied(2, `<br><a data-action="clickTable" class="action-link critical-roll" data-modifier="-20" data-table = "critbody" ><i class='fas fa-list'></i> Critical (-20)</a>`));
  assert.deepEqual(core.crit, { table: "critbody", modifier: -20 });
  const plain = F.parseApplied(applied(5, `<br><a data-action="clickTable" class="action-link critical-roll" data-table = "crithead" ><i class='fas fa-list'></i> Critical</a>`));
  assert.deepEqual(plain.crit, { table: "crithead", modifier: 0 });
  assert.equal(F.parseApplied(`<span style = "text-decoration: line-through">${applied(3)}</span><br>Ward roll: 9`).ward, true);
  assert.equal(F.parseApplied("Applied once, by the DM Helper (fights by code): nothing more to apply.").refused, "Applied once, by the DM Helper (fights by code): nothing more to apply.");
  assert.equal(F.locOfTable("critrArm"), "rArm");
  assert.equal(F.locOfTable("oops"), null);
  assert.equal(F.locationName("lLeg"), "left leg");
  // a four-legged sheet (the Up in Arms quadruped table keeps the two-legged keys): its arms are front legs (mounts #111 B2)
  const quad = { system: { details: { hitLocationTable: { value: "quadruped" } } } };
  assert.equal(F.locationName("lArm", quad), "front left leg");
  assert.equal(F.locationName("rLeg", quad), "back right leg");
  assert.equal(F.locationName("head", quad), "head");
  assert.equal(F.locationName("lArm", { system: {} }), "left arm");
  assert.equal(F.locationKey("Right Arm"), "rArm");
});

// ---------- Advantage and turns ----------
test("advantageMoves: the opposed winner +1 and the loser all; wounding unopposed +1; an unopposed miss nothing", () => {
  assert.deepEqual(F.advantageMoves({ opposed: true, winner: "attacker", wounded: true }), [{ who: "attacker", op: "add", n: 1 }, { who: "defender", op: "zero" }]);
  assert.deepEqual(F.advantageMoves({ opposed: true, winner: "defender" }), [{ who: "defender", op: "add", n: 1 }, { who: "attacker", op: "zero" }]);
  assert.deepEqual(F.advantageMoves({ opposed: false, winner: "attacker", wounded: true }), [{ who: "attacker", op: "add", n: 1 }, { who: "defender", op: "zero" }]);
  assert.deepEqual(F.advantageMoves({ opposed: false, winner: "attacker", wounded: false }), [], "a Ward saved it");
  assert.deepEqual(F.advantageMoves({ opposed: false, winner: "defender" }), []);
});

test("decayAtRoundEnd: those holding Advantage who gained none lose 1; the defeated are left alone", () => {
  const list = [{ id: "a", adv: 2 }, { id: "b", adv: 1 }, { id: "c", adv: 0 }, { id: "d", adv: 3, defeated: true }];
  assert.deepEqual(F.decayAtRoundEnd(list, new Set(["b"])), ["a"]);
  assert.deepEqual(F.decayAtRoundEnd(list, new Set()), ["a", "b"]);
  assert.deepEqual(F.decayAtRoundEnd([], new Set()), []);
});

test("nextUp: after the attacker on its own turn, else whoever the tracker is on; the defeated are skipped", () => {
  const turns = [{ tokenId: "b2", name: "Bandit 2" }, { tokenId: "b3", name: "Bandit 3", defeated: true }, { tokenId: "g", name: "Gundrik" }];
  assert.equal(F.nextUp(turns, 0, "b2"), "Gundrik");
  assert.equal(F.nextUp(turns, 2, "b2"), "Gundrik", "the tracker already moved on to Gundrik");
  assert.equal(F.nextUp(turns, 2, "g"), "Bandit 2", "wraps round");
  assert.equal(F.nextUp([], 0, "x"), null);
});

test("holdFor: a PC's hit waits for a reroll only when they hold Fortune, longer when it is dear", () => {
  assert.equal(F.holdFor({ pcDefender: false, fortune: 3, crit: true, damage: 20, tb: 3, wounds: 5 }), 0, "an NPC never waits");
  assert.equal(F.holdFor({ pcDefender: true, fortune: 0, crit: false, damage: 6, tb: 3, wounds: 12 }), 0);
  assert.equal(F.holdFor({ pcDefender: true, fortune: 2, crit: false, damage: 6, tb: 3, wounds: 12 }), F.REROLL_MS);
  assert.equal(F.holdFor({ pcDefender: true, fortune: 0, crit: true, damage: 6, tb: 3, wounds: 12 }), F.DEAR_MS, "a Critical Wound coming");
  assert.equal(F.holdFor({ pcDefender: true, fortune: 0, crit: false, damage: 11, tb: 3, wounds: 8 }), F.DEAR_MS, "could reach 0 Wounds");
});

// ---------- the line the DM gets ----------
const hit = {
  attacker: "Bandit 2", defender: "Gundrik", weapon: "Sword", ranged: false,
  atk: { roll: 34, target: 45, sl: 1 }, def: { how: "Dodge", roll: 61, target: 38, sl: -3 },
  winner: "attacker", diff: 4, hit: { loc: "right arm", damage: 9, wounds: 4, before: 12, after: 8 },
  crits: [], oops: [], notes: [], advantage: { "Bandit 2": 1, Gundrik: 0 }, round: 2, next: "Gundrik",
};
test("resultLine: the brief's shape, every number from the system", () => {
  assert.equal(F.resultLine(hit), `${F.TAG} Bandit 2 attacked Gundrik (Sword): 34 against 45 (+1 SL). Gundrik defended with Dodge: 61 against 38 (-3 SL). ` +
    "Hit, right arm: 9 damage, 4 after armour and Toughness. Gundrik Wounds 12 -> 8. Advantage: Bandit 2 has 1, Gundrik 0. Round 2. Next: Gundrik's turn.");
  const miss = F.resultLine({ ...hit, winner: "defender", hit: null, advantage: { "Bandit 2": 0, Gundrik: 1 } });
  assert.match(miss, /Miss: Gundrik won by 4 SL\. Advantage: Bandit 2 has 0, Gundrik 1\./);
  assert.doesNotMatch(miss, /Wounds/);
  const shot = F.resultLine({ ...hit, ranged: true, weapon: "Crossbow", def: null, unopposed: "no defence against a shot without a shield", round: null });
  assert.match(shot, /Bandit 2 shot at Gundrik \(Crossbow\): .* Gundrik did not defend \(no defence against a shot without a shield\)\. Hit, right arm/);
  assert.match(shot, /No fight on the combat tracker\.$/);
  const failed = F.resultLine({ ...hit, ranged: true, def: null, failedShot: true, winner: "defender", hit: null, advantage: {} });
  assert.match(failed, /Miss: the shot failed\. Round 2/);
  const crit = F.resultLine({ ...hit, atk: { ...hit.atk, roll: 33, crit: true },
    crits: [{ on: "Gundrik", loc: "right arm", roll: 47, modifier: 0, name: "Clean Break", wounds: "1", text: "An arm bone breaks." }] });
  assert.match(crit, /\(\+1 SL, a Critical\)/);
  assert.match(crit, /Critical Wound to Gundrik's right arm, rolled 47: Clean Break \(1 Wounds\)\. An arm bone breaks\./);
  // the sheet's Wounds come after the Critical Wound, which costs Wounds of its own (PC step 2026-11-23, check 2e)
  const critW = F.resultLine({ ...hit, hit: { ...hit.hit, after: 7 }, crits: [{ on: "Gundrik", loc: "right arm", roll: 47, modifier: 0, name: "Clean Break", wounds: "1", text: "An arm bone breaks." }] });
  assert.match(critW, /4 after armour and Toughness\. Critical Wound to Gundrik's right arm, rolled 47: Clean Break \(1 Wounds\)\. An arm bone breaks\. Gundrik Wounds 12 -> 7\. Advantage/);
  const defl = F.resultLine({ ...hit, crits: [{ on: "Gundrik", loc: "right arm", deflected: "Mail Shirt" }] });
  assert.match(defl, /Gundrik's Mail Shirt took 1 damage instead of a Critical Wound/);
  const oops = F.resultLine({ ...hit, winner: "defender", hit: null, atk: { ...hit.atk, roll: 88, sl: -4, fumble: true }, oops: [{ who: "Bandit 2", roll: 34, text: "You lose your next Move." }] });
  assert.match(oops, /Bandit 2 fumbled\. Oops!, rolled 34: You lose your next Move\. \(not applied: play it; Wounds it costs are a "> Damage:" line\)\./);
  assert.match(F.resultLine({ ...hit, hit: { loc: "body", unknown: true } }), /no damage number, so nothing was applied/);
  // #53: a PC's held test names who rolls it; the DM never reads it as "not the player's"
  const held = F.resultLine({ ...hit, crits: [{ on: "Gundrik", loc: "right arm", roll: 70, modifier: 0, name: "Dislocated Shoulder", wounds: "2", text: "", waits: "the Gamemaster window", rolls: "Dustin (Player)" }] });
  assert.match(held, /Its own test waits for Dustin \(Player\) in the Gamemaster window: theirs to roll, never yours\./);
  assert.doesNotMatch(held, /not yours to roll/);
  const npcHeld = F.resultLine({ ...hit, crits: [{ on: "Bandit 2", loc: "head", roll: 30, modifier: 0, name: "Broken Nose", wounds: "1", text: "", waits: "the Gamemaster window" }] });
  assert.match(npcHeld, /Its own test waits in the Gamemaster window: .*the code could not roll it/);
});

test("attackBonus: what the rules add that the system does not, for either kind of attacker", () => {
  assert.deepEqual(F.attackBonus({}), { ups: 0, modifier: 0 });
  assert.deepEqual(F.attackBonus({ charge: true }), { ups: 1, modifier: 0 }, "a charge (Core p. 164)");
  assert.deepEqual(F.attackBonus({ free: true }), { ups: 1, modifier: 20 }, "a free attack (Core p. 165)");
  // #123: the melee +20 on a Surprised foe is the system's own (its Surprised Condition): code adds none, or it counts twice;
  // a shot gets no +20 at all (Core p. 169: "in Melee Combat"); the +1 Advantage is code's, melee or shot (Core p. 164)
  assert.deepEqual(F.attackBonus({ surprised: true }), { ups: 1, modifier: 0 }, "a Surprised foe: +1 Advantage, the +20 is the system's (Core pp. 164, 169)");
  assert.deepEqual(F.attackBonus({ surprised: true, ranged: true }), { ups: 1, modifier: 0 }, "a shot at a Surprised foe: no +20 (melee only)");
  assert.deepEqual(F.attackBonus({ surprised: true, free: true }), { ups: 2, modifier: 20 }, "a free attack's own +20 stays");
  assert.deepEqual(F.attackBonus({ stunned: true }), { ups: 1, modifier: 0 }, "a Stunned foe in melee (Core p. 169)");
  assert.deepEqual(F.attackBonus({ stunned: true, ranged: true }), { ups: 0, modifier: 0 }, "not with a shot");
});

test("endSurprise: the first attempt to attack a Surprised foe ends it, and the line says so (Core p. 169, #123)", async () => {
  const foe = (conds) => { const a = { removed: [], hasCondition: (c) => conds.includes(c) };
    a.removeCondition = async (c) => { a.removed.push(c); conds.splice(conds.indexOf(c), 1); }; return a; };
  const s = foe(["surprised", "prone"]);
  assert.equal(await F.endSurprise(s, "Sleeper"), "Sleeper is no longer Surprised.");
  assert.deepEqual(s.removed, ["surprised"], "only Surprised comes off");
  assert.equal(await F.endSurprise(s, "Sleeper"), "", "not Surprised (any more): nothing, no note");
  assert.deepEqual(s.removed, ["surprised"]);
  assert.equal(await F.endSurprise(null, "Nobody"), "");
  const stuck = { hasCondition: () => true, removeCondition: async () => { throw new Error("no"); } };
  assert.equal(await F.endSurprise(stuck, "Sleeper"), "", "a removal that fails says nothing rather than something untrue");
});

test("offLine: with the engine switched off the DM is told its line did nothing", () => {
  const l = F.offLine("> Attack: Bandit 2 on Gundrik");
  assert.match(l, /^\[Fight, from the DM Helper\.\] "> Attack: Bandit 2 on Gundrik" did nothing: fights by code is switched off/);
  assert.match(l, /Work it out by the book/);
  assert.doesNotMatch(l, /do not apply anything yourself/);
});

test("damageLine and refusedLine", () => {
  assert.equal(F.damageLine({ who: "Miri", amount: 3, loc: "left leg", ignore: "all", lost: 3, before: 10, after: 7, crits: [], notes: [] }),
    `${F.TAG} Miri took 3 damage to the left leg, ignoring armour and Toughness: 3 Wounds lost. Miri Wounds 10 -> 7.`);
  assert.match(F.damageLine({ who: "Miri", amount: 3, lost: 0, before: 1, after: 0, crits: [], notes: ["Miri is at 0 Wounds: Prone (Core p. 172)."], round: 3, next: "Wolf" }),
    /Prone \(Core p\. 172\)\. Round 3\. Next: Wolf's turn\.$/);
  assert.equal(F.damageLine({ who: "Miri", amount: 9, lost: 5, before: 10, after: 3, crits: [{ on: "Miri", loc: "body", roll: 12, modifier: 0, name: "Winded", wounds: "2", text: "" }], notes: [] }),
    `${F.TAG} Miri took 9 damage: 5 Wounds lost. Critical Wound to Miri's body, rolled 12: Winded (2 Wounds). Miri Wounds 10 -> 3.`, "the sheet's Wounds after the Critical Wound's own");
  assert.equal(F.damageLine({ who: "Miri", amount: 3, lost: 0, before: 10, after: 10, ward: true, crits: [], notes: [] }), `${F.TAG} Miri took 3 damage: a Ward saved it.`);
  assert.match(F.refusedLine("> Attack: Otto on Miri", "no single token \"Otto\" on Inn."), /"> Attack: Otto on Miri" did nothing: no single token "Otto" on Inn\.$/);
});

test("afterCrits: waits for a Critical Wound's own Wounds to land, so the line and 0 Wounds see the sheet as it ends", async () => {
  const actor = { system: { status: { wounds: { value: 9 } } } };
  setTimeout(() => { actor.system.status.wounds.value = 5; }, 150);    // the system's _onCreate does not wait for its update
  assert.equal(await F.afterCrits(actor, [{ on: "Bandit", wounds: "4" }], 9), 5);
  const t0 = Date.now();
  assert.equal(await F.afterCrits(actor, [{ on: "Bandit", deflected: "Mail Shirt" }], 5), 5, "a deflected Critical costs no Wounds");
  assert.equal(await F.afterCrits(actor, [{ on: "Bandit", error: "no table" }, { on: "Bandit", wounds: "0" }], 5), 5);
  assert.equal(await F.afterCrits(actor, [], 5), 5);
  assert.ok(Date.now() - t0 < 100, "and nothing to wait for is not waited for");
  const dead = { system: { status: { wounds: { value: 3 } } } };
  setTimeout(() => { dead.system.status.wounds.value = 0; }, 100);
  assert.equal(await F.afterCrits(dead, [{ on: "Bandit", wounds: "Death", death: true }], 3), 0);
  const t1 = Date.now();
  assert.equal(await F.afterCrits(dead, [{ on: "Bandit", wounds: "3" }], 0), 0, "at 0 Wounds there is nothing more to lose");
  assert.ok(Date.now() - t1 < 100);
});

test("openTable: a table rolled in the open never waits for the 3D dice (a window in the background never draws them)", async () => {
  // PC step 2026-11-23: rollTable's showRoll waits for Dice So Nice to land in this window; two Critical Wounds hung
  const calls = { posted: [], looked: [] };
  class Roll {
    constructor(formula, data) { this.formula = formula; this.data = data; }
    async roll() { this.dice = [{ total: 81 }]; this.total = 81 + (this.data.modifier ?? 0); this.result = `81 + ${this.data.modifier}`; return this; }
    async toMessage(msg, opts) { calls.posted.push({ alias: msg.speaker.alias, formula: this.formula, mode: opts?.rollMode }); return { id: "m1" }; }
  }
  const T = {
    findTable: (k) => (k === "critbody" ? { name: "Body Critical Wounds (Up In Arms)", formula: "1d100" } : null),
    rollTable: async (k, o) => { calls.looked.push({ k, ...o }); return { roll: o.lookup, total: o.lookup, name: "Major Chest Wound" }; },
  };
  const r = await F.openTable(T, "critbody", 10, { Roll });
  assert.deepEqual(calls.posted, [{ alias: "Body Critical Wounds (Up In Arms)", formula: "1d100 + @modifier", mode: "publicroll" }], "the roll is posted for all to see");
  assert.equal(calls.looked.length, 1);
  assert.equal(calls.looked[0].lookup, 91, "the table is read at the roll with its modifier");
  assert.equal(calls.looked[0].hideDSN, true, "and rolls no dice of its own to wait for");
  assert.ok(!calls.looked[0].showRoll, "never showRoll, which waits for the dice to land");
  assert.equal(r.name, "Major Chest Wound");
  assert.equal(r.roll, 81, "the die as rolled; the modifier is said apart");
  assert.equal(await F.openTable(T, "nosuch", 0, { Roll }), null, "no table, no roll");
  const T2 = { ...T, findTable: () => ({ name: "Oops! Table", formula: "1d100" }) };
  await F.openTable(T2, "oops", 0, { Roll });
  assert.equal(calls.looked.at(-1).lookup, 81);
});

// ---------- a Critical Wound that rolls a test as it lands (PC step 2026-11-23: Broken Nose hung the engine) ----------
function crits({ me = "gm1", players = [], emit = () => {}, owner = true } = {}) {
  const hooks = new Map();
  globalThis.Hooks = { on: (n, f) => { hooks.set(n, f); return 1; }, off: (n) => { hooks.delete(n); }, callAll() {} };
  const users = [{ id: "gm1", name: "Gamemaster", isGM: true, active: true }, ...players];
  globalThis.game = { user: users.find((u) => u.id === me) ?? { id: me, name: me, isGM: false }, users, socket: { emit, on() {} }, settings: { get: () => true } };
  globalThis.fromUuidSync = () => ({ isOwner: owner, createEmbeddedDocuments: async () => { calls.made.push(me); return []; } });
  const calls = { made: [] };
  return { hooks, calls };
}
const hang = () => new Promise(() => {});
const npc = (make) => ({ type: "npc", uuid: "Actor.n1", id: "n1", testUserPermission: () => false, createEmbeddedDocuments: make });
const pcA = (make) => ({ type: "character", uuid: "Actor.p", id: "p", testUserPermission: (u) => u.id === "p1", createEmbeddedDocuments: make });
const P1 = { id: "p1", name: "Sable", isGM: false, active: true };

test("putCrit: an NPC's Critical Wound lands, or the engine moves on; its own test is rolled by code", async () => {
  crits();
  assert.deepEqual(await F.putCrit(npc(async () => []), {}), { landed: true });
  assert.deepEqual(await F.putCrit(npc(hang), {}, { wait: 50 }), { landed: false, waits: "the Gamemaster window" }, "a test the code cannot roll never holds the fight up");
  const { hooks } = crits();
  let submitted = false;
  const a = npc(() => new Promise((res) => {   // the system opens the item's test dialog and waits for it
    setTimeout(() => hooks.get("renderApplicationV2")?.({ actor: a, bypass() {}, element: { requestSubmit: () => { submitted = true; res([]); } } }), 5);
  }));
  assert.deepEqual(await F.putCrit(a, {}, { wait: 500 }), { landed: true, autoRolled: true });
  assert.ok(submitted, "the NPC's test is rolled as its dialog stands");
  assert.ok(!hooks.has("renderApplicationV2"), "and the watch on dialogs is gone after");
  const other = { actor: { uuid: "Actor.someone", id: "x" }, bypass() {}, element: { requestSubmit: () => { throw new Error("not this one"); } } };
  const b = npc(() => new Promise((res) => setTimeout(() => { hooks.get("renderApplicationV2")?.(other); res([]); }, 5)));
  assert.deepEqual(await F.putCrit(b, {}, { wait: 500 }), { landed: true }, "someone else's dialog is left alone");
});

test("putCrit: a PC's Critical Wound goes to the window of their player, who rolls its test (Rule Zero)", async () => {
  const sent = [];
  const reply = (...ms) => (ch, msg) => { if (msg.fightCrit) { sent.push(msg.fightCrit); setTimeout(() => ms.forEach((m) => F.critReply({ id: msg.fightCrit.id, to: "gm1", ...m })), 5); } };
  let local = 0;
  const here = async () => { local++; return []; };
  let t = crits({ players: [P1], emit: reply({ taken: true }, { done: true }) });
  assert.deepEqual(await F.putCrit(pcA(here), { name: "Broken Nose" }, { wait: 300, take: 100 }), { landed: true });
  assert.equal(sent.at(-1).to, "p1");
  assert.equal(sent.at(-1).actorUuid, "Actor.p");
  assert.equal(sent.at(-1).data.name, "Broken Nose");
  assert.equal(local, 0, "not put on here as well");
  t = crits({ players: [P1], emit: reply({ taken: true }) });
  assert.deepEqual(await F.putCrit(pcA(here), {}, { wait: 100, take: 50 }), { landed: false, waits: "Sable's window", rolls: "Sable" }, "its test is open on their screen");
  assert.equal(local, 0);
  t = crits({ players: [P1], emit: reply() });
  assert.deepEqual(await F.putCrit(pcA(here), {}, { wait: 300, take: 50 }), { landed: true }, "a player window without the engine: put on here");
  assert.equal(local, 1);
  t = crits({ players: [{ ...P1, active: false }] });
  assert.deepEqual(await F.putCrit(pcA(hang), {}, { wait: 50 }), { landed: false, waits: "the Gamemaster window", rolls: "Sable" }, "no player in: the GM window plays them, and its test is still its player's (#53)");
  assert.ok(!t.hooks.has("renderApplicationV2"), "and a PC's test is never rolled by code");
});

test("critAsk: the player's window puts its own PC's Critical Wound on, and says so", async () => {
  const out = [];
  let t = crits({ me: "p1", players: [P1], emit: (ch, m) => out.push(m.fightCritReply) });
  await F.critAsk({ id: "c1", to: "p1", from: "gm1", actorUuid: "Actor.p", data: {} });
  assert.deepEqual(out.map((m) => [m.id, m.to, !!m.taken, !!m.done]), [["c1", "gm1", true, false], ["c1", "gm1", false, true]]);
  assert.deepEqual(t.calls.made, ["p1"]);
  out.length = 0;
  await F.critAsk({ id: "c2", to: "p9", from: "gm1", actorUuid: "Actor.p", data: {} });
  assert.equal(out.length, 0, "not for this window");
  t = crits({ me: "p1", players: [P1], owner: false, emit: (ch, m) => out.push(m.fightCritReply) });
  await F.critAsk({ id: "c3", to: "p1", from: "gm1", actorUuid: "Actor.p", data: {} });
  assert.equal(out.length, 0, "not their PC: no word, so the engine puts it on itself");
  assert.deepEqual(t.calls.made, []);
});

test("a Critical Wound's own test in the line: waiting on a screen, or rolled by code", () => {
  const c = { on: "Gundrik", loc: "head", roll: 22, modifier: 0, name: "Broken Nose", wounds: "2", text: "Make a Challenging (+0) Endurance Test." };
  const l = F.resultLine({ ...hit, crits: [{ ...c, waits: "Sable's window", rolls: "Sable" }] });
  assert.match(l, /Broken Nose \(2 Wounds\)\. Make a Challenging \(\+0\) Endurance Test\. Its own test waits for Sable in Sable's window: theirs to roll, never yours\. Their button for it is there already: name it, call no test for it yourself\. Its Wounds and Conditions land once it is rolled\./);
  assert.match(F.resultLine({ ...hit, crits: [{ ...c, on: "Bandit 2", autoRolled: true }] }), /Endurance Test\. Its own test was rolled by code in the open, and what it gives is applied\./);
});

test("afterCrits: a Critical Wound still waiting on its test is not waited for", async () => {
  const actor = { system: { status: { wounds: { value: 5 } } } };
  const t0 = Date.now();
  assert.equal(await F.afterCrits(actor, [{ on: "Gundrik", wounds: "2", waits: "Sable's window" }], 5), 5);
  assert.ok(Date.now() - t0 < 100);
});

// ---------- the guard and the panel's question, on a mock Foundry ----------
function foundry({ engine = true, tableGM = true, messages = [] } = {}) {
  const byId = new Map(messages.map((m) => [m.id, m]));
  globalThis.game = {
    users: { find: (fn) => [{ active: tableGM, isGM: true, name: "Gamemaster", isSelf: false }, { active: true, isGM: true, name: "Claude" }].find(fn) },
    settings: { get: () => engine },
    messages: { contents: messages, get: (id) => byId.get(id) },
  };
}
const flagged = (state) => ({ getFlag: (mod, key) => (mod === "malus-narrator" && key === "fight" && state ? { state } : undefined) });
const opposedTestOf = (aid, did) => ({ data: { attackerTestData: { context: { messageId: aid } }, defenderTestData: { context: { messageId: did } } },
  attackerTest: { item: { type: "weapon" }, context: { messageId: aid } }, defenderTest: { context: { messageId: did } } });
const resultMsg = (id, aid, did, hid, age) => ({ id, type: "opposed", timestamp: Date.now() - age,
  system: { handlerId: hid, opposedTestData: { attackerTestData: { context: { messageId: aid } }, defenderTestData: { context: { messageId: did } } } } });

test("guard: a second Apply Damage on a result the engine owns does nothing; a result it never took goes through", () => {
  const args = () => ({ opposedTest: opposedTestOf("atk1", "def1") });
  foundry({ messages: [{ id: "h1", type: "handler", ...flagged("applied") }, resultMsg("r1", "atk1", "def1", "h1", 5 * 60000)] });
  let a = args(); F.guard(a);
  assert.match(String(a.abort), /Applied once, by the DM Helper/, "the 2026-11-20 case: the engine applied it, a player pressed the button");
  foundry({ messages: [{ id: "h1", type: "handler", ...flagged(null) }, resultMsg("r1", "atk1", "def1", "h1", 5000)] });
  a = args(); F.guard(a);
  assert.ok(a.abort, "a fresh result: the engine is on it (holding for a reroll, or applying)");
  foundry({ messages: [{ id: "h1", type: "handler", ...flagged(null) }, resultMsg("r1", "atk1", "def1", "h1", 5 * 60000)] });
  a = args(); F.guard(a);
  assert.equal(a.abort, undefined, "old and never taken by the engine (it failed or was off): the card still works");
  foundry({ engine: false, messages: [{ id: "h1", type: "handler", ...flagged("applied") }, resultMsg("r1", "atk1", "def1", "h1", 5000)] });
  a = args(); F.guard(a);
  assert.equal(a.abort, undefined, "engine switched off");
  foundry({ tableGM: false, messages: [{ id: "h1", type: "handler", ...flagged("applied") }, resultMsg("r1", "atk1", "def1", "h1", 5000)] });
  a = args(); F.guard(a);
  assert.equal(a.abort, undefined, "no table GM window open: nothing runs the engine");
  foundry({ messages: [{ id: "h1", type: "handler", ...flagged("applied") }, resultMsg("r1", "atk1", "def1", "h1", 5000)] });
  a = { opposedTest: { ...opposedTestOf("atk1", "def1"), attackerTest: { item: { type: "skill" }, context: { messageId: "atk1" } } } }; F.guard(a);
  assert.equal(a.abort, undefined, "not an attack (a Charm test against Cool)");
  a = {}; F.guard(a);
  assert.equal(a.abort, undefined, "damage that is not from an opposed test (a > Damage: line, a fall)");
});

test("engineTakes: an attack with a target, or a defence against an open attack, is the engine's to report", () => {
  const handler = { id: "h1", type: "handler", system: { opposedData: {}, opposedHandler: { attackerTest: { item: { type: "weapon" } } } } };
  const charm = { id: "h2", type: "handler", system: { opposedData: {}, opposedHandler: { attackerTest: { item: { type: "skill" } } } } };
  const done = { id: "h3", type: "handler", system: { opposedData: { resultMessageId: "r" }, opposedHandler: { attackerTest: { item: { type: "weapon" } } } } };
  foundry({ messages: [handler, charm, done] });
  const actor = (opp) => ({ isOpposing: !!opp, flags: opp ? { oppose: { opposeMessageId: opp } } : {} });
  assert.equal(F.engineTakes({ actor: actor(), item: { type: "weapon" }, context: { targets: [{ token: "t" }] } }), true);
  assert.equal(F.engineTakes({ actor: actor(), item: { type: "weapon" }, context: { targets: [] } }), false, "an untargeted swing goes to the DM as before");
  assert.equal(F.engineTakes({ actor: actor("h1"), item: { type: "skill", name: "Dodge" }, context: { targets: [] } }), true, "a Dodge against an attack");
  assert.equal(F.engineTakes({ actor: actor("h1"), item: { type: "skill", name: "Charm" }, context: { targets: [] } }), false, "a Charm beside it: the DM's (#209)");
  assert.equal(F.engineTakes({ actor: actor("h2"), item: { type: "skill" }, context: { targets: [] } }), false, "a Cool test against a Charm");
  assert.equal(F.engineTakes({ actor: actor("h3"), item: { type: "skill" }, context: { targets: [] } }), false, "a stale flag from a finished attack");
  assert.equal(F.engineTakes({ actor: actor("gone"), item: { type: "skill" }, context: { targets: [] } }), false);
  foundry({ engine: false, messages: [handler] });
  assert.equal(F.engineTakes({ actor: actor(), item: { type: "weapon" }, context: { targets: [{ token: "t" }] } }), false, "engine off");
});

test("preparePCAttack: the named token, the player's own target from the sheet, and what the rules add", async () => {
  const tok = (name, conds = []) => ({ id: name, name, actor: { hasCondition: (c) => conds.includes(c) }, object: { name, isToken: true } });
  const pcActor = () => { const a = { flags: {}, adv: 0 }; a.modifyAdvantage = async (n) => { a.adv += n; }; return a; };
  const sword = { system: { isRanged: false } }, bow = { system: { isRanged: true } };
  const setup = (tokens, targets = []) => {
    foundry();
    globalThis.game.user = { targets: new Set(targets) };
    globalThis.canvas = { scene: { tokens: { contents: tokens } } };
  };
  setup([tok("Bandit 1"), tok("Bandit 2", ["stunned"]), tok("Wolf", ["surprised"])]);
  let a = pcActor();
  let p = await F.preparePCAttack(a, sword, "Bandit 1", { button: true });
  assert.equal(p.targets[0].name, "Bandit 1");
  assert.equal(p.modifier, 0);
  assert.equal(a.adv, 0);
  p = await F.preparePCAttack(a, sword, "Bandit 2", { button: true, charge: true });
  assert.equal(a.adv, 2, "a charge and a Stunned target: +1 Advantage each, before the roll (Core pp. 164, 169)");
  assert.equal(p.ups, 2, "what it gave, so a cancelled roll gives it back (panel.js)");
  a = pcActor();
  p = await F.preparePCAttack(a, bow, "Bandit 2", { button: true });
  assert.equal(a.adv, 0, "a Stunned target gives Advantage in melee only");
  p = await F.preparePCAttack(a, sword, "Wolf", { button: true, free: true });
  assert.equal(p.modifier, 20, "a free attack +20 (Core p. 165); a Surprised target's +20 is the system's own, not added here (#123)");
  assert.equal(a.adv, 2, "a free attack +1, attacking a Surprised foe +1 (Core pp. 164, 165)");
  p = await F.preparePCAttack(pcActor(), sword, "Bandit", { button: true });
  assert.match(p.why, /No single token called "Bandit"/, "two bandits: no guessing");
  setup([tok("Bandit 1"), tok("Bandit 2")], [{ document: tok("Bandit 2") }]);
  p = await F.preparePCAttack(pcActor(), sword, "Bandit 1", {});
  assert.equal(p.targets, null, "from the sheet with a target of their own: the system reads it, the player chose");
  assert.equal(p.token.name, "Bandit 2");
  p = await F.preparePCAttack(pcActor(), sword, "Bandit 1", { button: true });
  assert.equal(p.targets[0].name, "Bandit 1", "the button attacks the token it names");
  foundry({ engine: false });
  globalThis.game.user = { targets: new Set() };
  assert.deepEqual(await F.preparePCAttack(pcActor(), sword, "Bandit 1", { button: true }), { targets: null, modifier: 0 }, "engine off: as before");
  delete globalThis.canvas;
});

// ---------- the sheet-rolled attack is kept (#88 Build 2) ----------
// A mock of what keepSheetAttack reads: the PC's token on a scene with a fight, the roll's card with the system's test
// on it (createOpposedMessage as the system's "Start Opposed" calls it), the player's targets, the Engaged record.
function sheetWorld({ turn = "p1", targets = [], engaged = [], ranged = false, opened = null, system = true, card = true, foes = null } = {}) {
  const scene = { id: "s1" };
  const tok = (id, name, side) => ({ id, name, parent: scene, side, actor: { speakerData: (t) => ({ token: t.id, scene: "s1" }) } });
  const toks = [tok("p1", "Gundrik (Tutorial)", 1), tok("b1", "Bandit 1", -1), tok("b2", "Bandit 2", -1), tok("p2", "Lambert", 1)];
  const byId = new Map(toks.map((t) => [t.id, t]));
  scene.tokens = { get: (id) => byId.get(id), contents: toks, [Symbol.iterator]: () => toks[Symbol.iterator]() };
  const item = { type: "weapon", name: ranged ? "Bow" : "Hand Weapon", system: { isRanged: ranged, properties: { qualities: {} } } };
  const actor = { type: "character", name: "Gundrik (Tutorial)", isOpposing: false, flags: {}, getFlag: () => undefined, statuses: new Set() };
  const onCard = { item, actor, context: { targets: [], opposedMessageIds: [] },
    async createOpposedMessage(td) { (opened ?? []).push(td.name); if (system) this.context.opposedMessageIds.push(`h-${td.id}`); } };
  const msg = { id: "m1", system: { test: onCard } };
  foundry({ messages: card ? [msg] : [] });
  Object.assign(globalThis.game, {
    scenes: { get: (id) => (id === "s1" ? scene : null), active: scene },
    combats: [{ started: true, scene, combatant: { tokenId: turn }, flags: {}, getFlag: () => undefined }],
    user: { targets: new Set(targets.map((id) => ({ document: byId.get(id) }))) },
  });
  globalThis.MalusNPC = { foes: foes ?? ((a, b) => a.side !== b.side), engagedWith: () => engaged.map((id) => byId.get(id)), engagedStatusOn: () => true };
  const test = { item, actor, context: { speaker: { scene: "s1", token: "p1" }, targets: [], messageId: "m1" } };
  return { test, onCard };
}

test("sheetCaseOf: a PC's own-turn attack from the sheet at no target, in a fight; anything else says why not", () => {
  let { test } = sheetWorld();
  assert.deepEqual([F.sheetCaseOf(test).why, F.sheetCaseOf(test).td?.id], [null, "p1"]);
  ({ test } = sheetWorld({ turn: "b1" }));
  assert.equal(F.sheetCaseOf(test).why, "not the PC's turn");
  ({ test } = sheetWorld());
  test.context.targets = [{ token: "b1" }];
  assert.equal(F.sheetCaseOf(test).why, "the system has its target");
  ({ test } = sheetWorld());
  test.actor.isOpposing = true;
  assert.equal(F.sheetCaseOf(test).why, "a defence");
  ({ test } = sheetWorld());
  test.context.fortuneUsedReroll = true;
  assert.equal(F.sheetCaseOf(test).why, "a reroll");
  ({ test } = sheetWorld());
  test.item = { type: "skill", name: "Dodge" };
  assert.equal(F.sheetCaseOf(test).why, "not an attack");
  ({ test } = sheetWorld());
  globalThis.game.combats = [];
  assert.equal(F.sheetCaseOf(test).why, "no fight on the PC's map");
  assert.equal(F.sheetRoll(test), null, "not the case: panel.js sends the roll as ever");
  ({ test } = sheetWorld());
  globalThis.game.settings = { get: () => false };
  assert.equal(F.sheetCaseOf(test).why, "the fight engine is off");
  delete globalThis.MalusNPC;
});

test("keepSheetAttack: the one foe gets the same test by the system's own route; none, many or a refusal stay the DM's", async () => {
  let opened = [];
  let { test, onCard } = sheetWorld({ engaged: ["b1"], opened });
  let r = await F.sheetRoll(test);
  assert.deepEqual(r, { carried: "Bandit 1", by: "engaged" }, "the only foe Engaged");
  assert.deepEqual(opened, ["Bandit 1"]);
  assert.deepEqual(onCard.context.targets, [{ token: "b1", scene: "s1" }], "the test's targets, as the chat card's Start Opposed sets them");
  opened = [];
  ({ test } = sheetWorld({ targets: ["b2"], engaged: ["b1"], opened }));
  assert.deepEqual(await F.sheetRoll(test), { carried: "Bandit 2", by: "target" }, "the foe the player targets wins");
  opened = [];
  ({ test } = sheetWorld({ engaged: ["b1", "b2"], opened }));
  r = await F.sheetRoll(test);
  assert.deepEqual(opened, [], "two foes Engaged: nothing opened");
  assert.match(r.fact, /Could be meant: Bandit 1 or Bandit 2, each Engaged with Gundrik\./);
  ({ test } = sheetWorld({ targets: ["p2"], engaged: ["b1"], opened }));
  assert.match((await F.sheetRoll(test)).fact, /Could be meant: Lambert, whom Gundrik's player targets now/, "an ally targeted: never resolved on them");
  ({ test } = sheetWorld({ engaged: [], opened }));
  assert.match((await F.sheetRoll(test)).fact, /Could be meant: no foe/);
  ({ test } = sheetWorld({ engaged: ["b1"], ranged: true, opened }));
  r = await F.sheetRoll(test);
  assert.match(r.fact, /At Bandit 1, the only foe Engaged with Gundrik, but Gundrik is Engaged with Bandit 1: no ranged attack without a Pistol/);
  assert.deepEqual(opened, [], "a bow from a melee (#85): nothing opened");
  ({ test } = sheetWorld({ engaged: ["b1"], system: false, opened }));
  assert.match((await F.sheetRoll(test)).fact, /but code could not set the attack up \(the system opened no attack\)/);
  // nobody Engaged yet (the first blow): a melee attack goes to the one foe in reach; a bow never, and the DM hears who is near
  const near = (yards) => Object.assign(globalThis.MalusNPC, { isGone: () => false, isDown: () => false, apart: (a, b) => ({ reach: yards[b.id] <= 2, yards: yards[b.id] }) });
  opened = [];
  ({ test } = sheetWorld({ opened })); near({ b1: 2, b2: 8 });
  assert.deepEqual(await F.sheetRoll(test), { carried: "Bandit 1", by: "beside" });
  assert.deepEqual(opened, ["Bandit 1"]);
  opened = [];
  ({ test } = sheetWorld({ opened })); near({ b1: 2, b2: 2 });
  assert.match((await F.sheetRoll(test)).fact, /Could be meant: Bandit 1 or Bandit 2, each in Gundrik's reach\./);
  ({ test } = sheetWorld({ ranged: true, opened })); near({ b1: 2, b2: 8 });
  assert.match((await F.sheetRoll(test)).fact, /no foe, as Gundrik is Engaged with none and targets none \(nearest: Bandit 1 2 yd, Bandit 2 8 yd\)\./);
  assert.deepEqual(opened, []);
  ({ test, onCard } = sheetWorld({ engaged: ["b1"], opened }));
  onCard.context.opposedMessageIds = ["h-x"];
  assert.deepEqual(await F.sheetRoll(test), { fact: "" }, "the system opened an attack itself after all: the roll goes as it is");
  delete globalThis.MalusNPC;
});

// ---------- effects on the map (issue #50): what the "malusFightSettled" hook carries to effects.js ----------
test("defenceKind: what the defender rolled, as effects.js reads it (a parry sparks)", () => {
  assert.equal(F.defenceKind(null), "", "unopposed");
  assert.equal(F.defenceKind({ item: { type: "weapon", name: "Hand Weapon", system: { isMelee: true } } }), "melee");
  assert.equal(F.defenceKind({ item: { type: "weapon", name: "Shield", system: { isMelee: true } } }), "melee", "a shield blocks");
  assert.equal(F.defenceKind({ item: { type: "trait", name: "Weapon", system: { isMelee: true } } }), "melee");
  assert.equal(F.defenceKind({ item: { type: "skill", name: "Melee (Basic)" } }), "melee", "a parry rolled from the sheet's skill");
  assert.equal(F.defenceKind({ item: { type: "skill", name: "Dodge" } }), "dodge");
  assert.equal(F.defenceKind({ item: null, context: { title: "Dodge Test" } }), "dodge", "an untrained Dodge");
  assert.equal(F.defenceKind({ item: { type: "skill", name: "Cool" } }), "other");
  assert.equal(F.defenceKind({ item: { type: "weapon", name: "Bow", system: { isRanged: true } } }), "other");
});

test("settledInfo: plain facts only, the brief's shape, with the right side for each Critical Wound", () => {
  const sword = { name: "Hand Weapon", type: "weapon", system: { weaponGroup: { value: "basic" }, isMelee: true } };
  const i = F.settledInfo({ handlerId: "h1", sceneId: "s1", attacker: { tokenId: "a", hidden: false }, defender: { tokenId: "d", hidden: true },
    item: sword, winner: "attacker", defence: "dodge", wounds: 4,
    crits: [{ side: "defender", on: "Bandit", death: false, name: "Gash" }, { side: "attacker", on: "Bandit", death: true },
      { side: "defender", on: "Bandit", deflected: "Mail Shirt" }], fumble: false, down: true });
  assert.deepEqual(i, { handlerId: "h1", area: false, messageId: null, sceneId: "s1", attacker: { tokenId: "a", hidden: false }, defender: { tokenId: "d", hidden: true },
    item: { name: "Hand Weapon", type: "weapon", group: "basic", ranged: false }, winner: "attacker", defence: "dodge", wounds: 4,
    crits: [{ on: "defender", death: false }, { on: "attacker", death: true }], fumble: false, down: true, landed: null, struckOn: "", guard: null, misfire: false }, "a Critical Wound turned by armour is none");
  const shot = F.settledInfo({ messageId: "m1", sceneId: "s1", attacker: { tokenId: "a" }, defender: { tokenId: "d" },
    item: { name: "Bow", type: "weapon", system: { weaponGroup: { value: "bow" }, isRanged: true } }, winner: "defender" });
  assert.deepEqual(shot.item, { name: "Bow", type: "weapon", group: "bow", ranged: true });
  assert.equal(shot.handlerId, null);
  assert.equal(shot.messageId, "m1");
  assert.equal(shot.defence, "");
  assert.equal(shot.wounds, 0);
  const bite = F.settledInfo({ item: { name: "Bite", type: "trait", system: { rollable: { damage: true } } }, winner: "attacker", wounds: -2 });
  assert.deepEqual(bite.item, { name: "Bite", type: "trait", group: "", ranged: false });
  assert.equal(bite.wounds, 0, "never below 0");
  assert.deepEqual(bite.attacker, { tokenId: null, hidden: false }, "no token: nothing is drawn there");
  const fall = F.settledInfo({ defender: { tokenId: "d" }, item: null, winner: "attacker", wounds: 6 });
  assert.equal(fall.item, null, "a > Damage: line: blood only");
  assert.equal(fall.wounds, 6);
  const lob = F.settledInfo({ item: { name: "Bomb", type: "weapon", system: { weaponGroup: { value: "explosives" }, isRanged: true } },
    winner: "defender", landed: { x: 412.6, y: 99.2, extra: "no" } });
  assert.deepEqual(lob.landed, { x: 413, y: 99 }, "a scattered throw's landing spot, whole pixels, nothing else");
  const held = F.settledInfo({ item: sword, struckOn: "mail", guard: { ...sword, name: "Shield (Medium)", actor: i }, misfire: 1 });
  assert.deepEqual([held.struckOn, held.guard, held.misfire], ["mail", { name: "Shield (Medium)", type: "weapon", group: "basic", ranged: false }, true], "what its sound hangs on (#174)");
  JSON.stringify(i);   // plain values: nothing live goes through the hook
});

test("fightSettled: one call of the hook; a listener or the facts throwing never reaches the fight", () => {
  const seen = [];
  const old = globalThis.Hooks;
  globalThis.Hooks = { callAll: (name, info) => { seen.push([name, info]); throw new Error("a listener broke"); } };
  try {
    assert.doesNotThrow(() => F.fightSettled(() => ({ handlerId: "h1" })));
    assert.deepEqual(seen, [["malusFightSettled", { handlerId: "h1" }]]);
    assert.doesNotThrow(() => F.fightSettled(() => { throw new Error("a fact could not be read"); }));
    assert.equal(seen.length, 1, "no hook without its facts");
  } finally { globalThis.Hooks = old; }
});

test("itemFacts: the item as the hook carries it, shared with effects.js's preloader", () => {
  assert.deepEqual(F.itemFacts({ name: "Pistol", type: "weapon", system: { weaponGroup: { value: "blackpowder" }, isRanged: true } }),
    { name: "Pistol", type: "weapon", group: "blackpowder", ranged: true });
  assert.deepEqual(F.itemFacts({ name: "Claw", type: "trait", system: { weaponGroup: { value: "basic" } } }),
    { name: "Claw", type: "trait", group: "", ranged: false }, "a trait has no group");
});

// ---------- an unloaded Reload weapon (PC step 2026-11-23: WFRP4e 10.1.2's setupWeapon throws "reading 'corruption'") ----
function pistol({ loaded = false, reload = 1 } = {}) {
  const w = { id: "w1", name: "Pistol", type: "weapon", flags: {},
    system: { loading: true, loaded: { value: loaded, amt: loaded ? 1 : 0, max: 1 }, properties: { flaws: { reload: { value: reload } } } },
    getFlag(s, k) { return this.flags[s]?.[k]; } };
  return w;
}
function shooter(w, { slPerRoll = 1 } = {}) {
  const items = new Map([[w.id, w]]);
  const calls = [];
  const a = { name: "Test Bandit", items: { get: (id) => items.get(id) }, calls,
    async checkReloadExtendedTest(weapon) {   // as wfrp4e.js 22590: an extended test item, the weapon flagged
      calls.push("check");
      const ext = { id: "x1", name: `Reloading ${weapon.name}`, type: "extendedTest",
        system: { SL: { current: 0, target: weapon.system.properties.flaws.reload.value }, test: { value: "Ranged (Blackpowder)" } } };
      items.set(ext.id, ext);
      weapon.flags.wfrp4e = { reloading: ext.id };
    },
    async setupExtendedTest(ext, context) {   // as wfrp4e.js 21901, then handleExtendedTest loading it (12082)
      calls.push({ test: ext.id, skipDialog: context.skipDialog, reload: context.reload });
      ext.system.SL.current += slPerRoll;
      if (ext.system.SL.current >= ext.system.SL.target) { w.system.loaded = { value: true, amt: 1, max: 1 }; items.delete(ext.id); delete w.flags.wfrp4e; }
    } };
  return a;
}

test("unloaded: a weapon with the Reload flaw and nothing loaded, nothing else", () => {
  assert.equal(F.unloaded(pistol()), true);
  assert.equal(F.unloaded(pistol({ loaded: true })), false);
  assert.equal(F.unloaded({ type: "weapon", system: { loading: false, loaded: { value: false } } }), false, "a bow");
  assert.equal(F.unloaded({ type: "trait", system: {} }), false);
  assert.equal(F.unloaded(null), false);
});

test("reload: the system's own reload test, made when missing and rolled with no dialog; it says how far it got", async () => {
  const w = pistol({ reload: 1 }), a = shooter(w);
  const r = await F.reload(a, w);
  assert.deepEqual(a.calls, ["check", { test: "x1", skipDialog: true, reload: true }]);
  assert.deepEqual(r, { loaded: true, have: 1, need: 1, skill: "Ranged (Blackpowder)" });
  const w2 = pistol({ reload: 3 }), b = shooter(w2);
  const r2 = await F.reload(b, w2);
  assert.deepEqual(r2, { loaded: false, have: 1, need: 3, skill: "Ranged (Blackpowder)" });
  const r3 = await F.reload(b, w2);        // the next Action goes on with the same test
  assert.equal(b.calls.filter((c) => c === "check").length, 1);
  assert.equal(r3.have, 2);
});

test("reload: a failure in the system is said, not thrown", async () => {
  const w = pistol(), a = shooter(w);
  a.setupExtendedTest = async () => { throw new Error("no skill"); };
  const r = await F.reload(a, w);
  assert.match(r.error, /no skill/);
  assert.equal(r.need, 1);
});

test("reloadLine: no shot, the Action spent on reloading, how far it got, the round", () => {
  const done = F.reloadLine({ who: "Test Bandit", weapon: "Pistol", loaded: true, have: 1, need: 1, skill: "Ranged (Blackpowder)", round: 2, next: "Gundrik" });
  assert.match(done, /Test Bandit did not shoot: the Pistol was not loaded \(Reload 1\)/);
  assert.match(done, /Its Action went on reloading it, an Extended Ranged \(Blackpowder\) Test: 1 of 1 SL, loaded/);
  assert.match(done, /Round 2\. Next: Gundrik's turn\./);
  const part = F.reloadLine({ who: "Test Bandit", weapon: "Crossbow", loaded: false, have: 1, need: 2, skill: "Ranged (Crossbow)", round: 1, next: "Miri" });
  assert.match(part, /1 of 2 SL, not loaded yet/);
  const bad = F.reloadLine({ who: "Test Bandit", weapon: "Pistol", need: 1, error: "no skill" });
  assert.match(bad, /reloading it by code failed \(no skill\)/);
  assert.match(bad, /play it by the book/);
  for (const l of [done, part, bad]) assert.ok(l.startsWith(F.TAG));
});

// ---------- all Advantage lost on a Condition gained or Wounds lost in a fight (Core p. 164; #75, GM Toolkit's is off) ----------
test("advantageLoss: a Condition gained or Wounds lost in a started fight loses all Advantage, once, by any route", async () => {
  const set = [];
  const a = { uuid: "Actor.adv1", type: "npc", effects: [], system: { status: { wounds: { value: 10 }, advantage: { value: 2 } } },
    async setAdvantage(n) { set.push(n); a.system.status.advantage.value = n; } };
  const cond = (conditionId, value) => ({ conditionId, conditionValue: value, isCondition: true, isNumberedCondition: typeof value === "number" });
  const c = { started: true, combatants: [{ actor: a }] };
  globalThis.game = { combats: [c] };
  F.primeFight(c);
  a.effects.push(cond("prone", true));
  await F.advantageLoss(a);
  assert.deepEqual(set, [0], "Prone came on: all of it gone");
  a.system.status.advantage.value = 2;
  a.system.status.wounds.value = 7;
  await F.advantageLoss(a);
  assert.deepEqual(set, [0, 0], "Wounds lost (a card, a > Damage: line)");
  a.system.status.advantage.value = 1;
  a.system.status.wounds.value = 9;
  a.effects.length = 0;
  await F.advantageLoss(a);
  assert.deepEqual(set, [0, 0], "healed, a Condition off: nothing lost");
  a.effects.push(cond("bleeding", 1));
  await F.advantageLoss(a);
  a.system.status.advantage.value = 1;
  a.effects[0].conditionValue = 2;
  await F.advantageLoss(a);
  assert.deepEqual(set, [0, 0, 0, 0], "a Condition that goes up is suffered again");
  a.system.status.advantage.value = 0;
  a.effects.push(cond("stunned", 1));
  await F.advantageLoss(a);
  assert.equal(set.length, 4, "nothing to lose: no update");
  a.system.status.advantage.value = 3;
  c.started = false;
  a.effects.push(cond("fatigued", 1));
  await F.advantageLoss(a);
  assert.equal(set.length, 4, "not in a fight: no Advantage rule");
});

test("putCrit: a test window the round end already took is not submitted again (one shared mark, #75)", async () => {
  const TK = await import(MOD("taken.js"));
  const { hooks } = crits();
  let submitted = 0;
  const a = npc(() => new Promise((res) => {
    setTimeout(() => {
      const d = { actor: a, bypass() {}, element: { requestSubmit: () => { submitted++; } } };
      TK.take(d);   // round-end.js saw it first and rolls it
      hooks.get("renderApplicationV2")?.(d);
      res([]);
    }, 5);
  }));
  assert.deepEqual(await F.putCrit(a, {}, { wait: 500 }), { landed: true, autoRolled: true });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(submitted, 0, "fight.js leaves it to the one that took it");
});

// ---------- Deathblow (Core p. 160) and Shooting into Melee (Core p. 162): on at this table, Dustin 2026-11-27 ----------
test("the group word: a shot that does not care whom it hits, on a > Attack: line or a > Test: line", () => {
  const a = F.parseAttackLine("> Attack: Goblin Archer on Gundrik, Shortbow, group");
  assert.equal(a.group, true);
  assert.equal(a.weapon, "Shortbow");
  assert.deepEqual(a.notes, []);
  assert.equal(F.parseAttackLine("> Attack: Goblin Archer on Gundrik, Shortbow, into the melee group").group, true);
  assert.equal(F.parseAttackLine("> Attack: Goblin Archer on Gundrik, shoots into the crowd").group, true);
  assert.equal(F.parseAttackLine("> Attack: Goblin Archer on Gundrik, shoots into the crowd").weapon, null, "the group word is not a weapon");
  assert.equal(F.parseAttackLine("> Attack: Goblin Archer on Gundrik, Shortbow").group, false);
  assert.deepEqual(F.fightPart("group"), { group: true });
  assert.deepEqual(F.fightPart("into the group"), { group: true });
  assert.equal(F.fightPart("Group of bandits"), null, "only the word itself");
});

test("deathblowWhy: a melee hit that fells a foe from all its Wounds, a Swarm's strike, a larger creature's strike", () => {
  const kill = { melee: true, hit: true, before: 12, max: 12, after: 0 };
  assert.equal(F.deathblowWhy(kill), "kill", "Dustin: \"if a character kills a creature in one hit it counts as a deathblow\"");
  assert.equal(F.deathblowWhy({ ...kill, after: 3, dead: true }), "kill", "dead by a Critical Wound from the same hit");
  assert.equal(F.deathblowWhy({ ...kill, before: 5 }), null, "already wounded: not felled in a single blow");
  assert.equal(F.deathblowWhy({ ...kill, after: 2 }), null, "still standing");
  assert.equal(F.deathblowWhy({ ...kill, melee: false }), null, "a shot is no Deathblow");
  assert.equal(F.deathblowWhy({ ...kill, hit: false }), null, "a miss");
  assert.equal(F.deathblowWhy({ ...kill, max: 0 }), null, "no Wounds on the sheet: nothing to read");
  assert.equal(F.deathblowWhy({ melee: true, hit: true, before: 5, max: 12, after: 3, swarm: true }), "swarm", "a Swarm's strike (p. 342)");
  assert.equal(F.deathblowWhy({ melee: true, hit: true, before: 5, max: 12, after: 3, larger: true }), "size", "Size (p. 341)");
  assert.equal(F.deathblowWhy({ melee: true, hit: false, swarm: true }), null, "a Swarm's miss");
});

test("deathblowStep: Weapon Skill Bonus Deathblow attacks in a Turn, never the same foe twice, ended by one that does not kill", () => {
  const open = (left, struck) => ({ struck, started: true, left, ended: false });
  let s = F.deathblowStep(null, { wsb: 2, defender: "a", why: null });
  assert.deepEqual(s.chain, { struck: ["a"], started: false, left: 0, ended: false }, "a plain hit starts nothing, but is remembered");
  assert.equal(s.offer, false);
  s = F.deathblowStep(null, { wsb: 2, defender: "a", why: "kill" });
  assert.deepEqual(s.chain, open(2, ["a"]));
  assert.equal(s.offer, true);
  assert.equal(s.deathblowAttack, false);
  s = F.deathblowStep(s.chain, { wsb: 2, defender: "b", why: "kill" });
  assert.equal(s.deathblowAttack, true, "the attack the first Deathblow gave");
  assert.equal(s.left, 1);
  assert.equal(s.offer, true);
  assert.deepEqual(s.chain.struck, ["a", "b"]);
  const last = F.deathblowStep(s.chain, { wsb: 2, defender: "c", why: "kill" });
  assert.equal(last.left, 0);
  assert.equal(last.offer, false, "WSB 2: two Deathblow attacks, no third");
  assert.equal(last.ended, false, "used up, not ended");
  const twice = F.deathblowStep(s.chain, { wsb: 2, defender: "a", why: null });
  assert.equal(twice.sameFoe, true, "a was attacked this Turn already");
  const miss = F.deathblowStep(open(2, ["a"]), { wsb: 2, defender: "b", why: null });
  assert.equal(miss.deathblowAttack, true);
  assert.equal(miss.left, 0, "a Deathblow attack that did not kill ends them");
  assert.equal(miss.ended, true);
  const after = F.deathblowStep(miss.chain, { wsb: 2, defender: "c", why: "kill" });
  assert.equal(after.offer, false, "and nothing starts them again this Turn");
  assert.equal(after.ended, true);
  assert.equal(F.deathblowStep(null, { wsb: 0, defender: "a", why: "kill" }).offer, false, "WSB 0: no Deathblow to take");
  // a foe attacked before the Deathblows started is still attacked this Turn
  s = F.deathblowStep(null, { wsb: 3, defender: "x", why: null });
  s = F.deathblowStep(s.chain, { wsb: 3, defender: "y", why: "swarm" });
  assert.equal(s.offer, true, "a later strike that activates it starts them");
  assert.equal(F.deathblowStep(s.chain, { wsb: 3, defender: "x", why: null }).sameFoe, true, "x, attacked earlier this Turn");
  assert.equal(F.deathblowStep(F.deathblowStep(null, { defender: "x" }).chain, { defender: "x" }).sameFoe, false, "no Deathblow open: nothing to say");
  const chain = open(2, ["a"]);
  F.deathblowStep(chain, { wsb: 2, defender: "b", why: "kill" });
  assert.deepEqual(chain, open(2, ["a"]), "the record it was given is left as it was");
});

test("deathblowNote: a PC's is the player's choice; an NPC's is the DM's next > Attack:; and the ends of a chain", () => {
  const first = F.deathblowStep(null, { wsb: 3, defender: "a", why: "kill" });
  const pc = F.deathblowNote({ attacker: "Gundrik", defender: "Bandit 1", pc: true, wsb: 3, step: first });
  assert.match(pc, /^Deathblow \(Core p\. 160, on at this table\): Bandit 1 fell to a single blow, so Gundrik may step into Bandit 1's place/);
  assert.match(pc, /3 of 3 left this Turn; never the same one twice/);
  assert.match(pc, /That is the player's choice/);
  assert.match(pc, /"> Test for Gundrik: Attack on <token>"/);
  const npc = F.deathblowNote({ attacker: "Orc 1", defender: "Lambert", pc: false, wsb: 3, step: first });
  assert.match(npc, /its next "> Attack:" this Turn \(to step in first: "> Move: Orc 1 to Lambert, not engaged"\)/);
  assert.doesNotMatch(npc, /player's choice/);
  const swarm = F.deathblowNote({ attacker: "Rats", defender: "Miri", wsb: 1, step: F.deathblowStep(null, { wsb: 1, defender: "m", why: "swarm" }) });
  assert.match(swarm, /a Swarm's strike \(p\. 342\), so Rats may attack another foe/);
  assert.doesNotMatch(swarm, /step into/, "Miri still stands: no place to step into");
  const none = F.deathblowNote({ attacker: "Orc 1", defender: "Bandit 3", wsb: 0, step: F.deathblowStep(null, { wsb: 0, defender: "x", why: "kill" }) });
  assert.match(none, /but Orc 1 has no Deathblow left this Turn \(Weapon Skill Bonus 0\)/);
  const open = { struck: ["a"], started: true, left: 3, ended: false };
  const endStep = F.deathblowStep(open, { wsb: 3, defender: "b", why: null });
  const ended = F.deathblowNote({ attacker: "Orc 1", defender: "Bandit 3", wsb: 3, step: endStep });
  assert.equal(ended, "That Deathblow attack did not kill: Orc 1's Deathblows end for this Turn.");
  const later = F.deathblowNote({ attacker: "Orc 1", defender: "Bandit 4", wsb: 3, step: F.deathblowStep(endStep.chain, { wsb: 3, defender: "c", why: "kill" }) });
  assert.match(later, /Bandit 4 fell to a single blow, but Orc 1's Deathblows ended this Turn with the one that did not kill\.$/, "not \"no Deathblow left\": they ended");
  const again = F.deathblowNote({ attacker: "Orc 1", defender: "Bandit 1", wsb: 3, step: F.deathblowStep(open, { wsb: 3, defender: "a", why: null }) });
  assert.match(again, /^Bandit 1 was already attacked by Orc 1 this Turn: a Deathblow never takes the same one twice/);
  assert.equal(F.deathblowNote({ attacker: "Orc 1", defender: "x", wsb: 3, step: F.deathblowStep(null, { wsb: 3, defender: "x", why: null }) }), "", "a plain hit says nothing");
  assert.equal(F.deathblowNote({}), "");
});

test("groupBonus: Shooting into a Group by its size (Core p. 162)", () => {
  assert.deepEqual([1, 2, 3, 6, 7, 12, 13, 40].map(F.groupBonus), [0, 0, 20, 20, 40, 40, 60, 60]);
  assert.equal(F.MELEE_SHOT, -20);
});

test("strayShot: a miss the -20 alone made; 96-00 always fails; a hit or no -20 is none", () => {
  assert.equal(F.strayShot({ roll: 30, target: 25, engagedModifier: -20, outcome: "failure" }), true, "45 without the -20");
  assert.equal(F.strayShot({ roll: 45, target: 25, engagedModifier: -20, outcome: "failure" }), true, "the edge");
  assert.equal(F.strayShot({ roll: 46, target: 25, engagedModifier: -20, outcome: "failure" }), false, "a miss either way");
  assert.equal(F.strayShot({ roll: 20, target: 25, engagedModifier: -20, outcome: "success" }), false, "a hit on the one aimed at");
  assert.equal(F.strayShot({ roll: 30, target: 25, engagedModifier: 0, outcome: "failure" }), false, "not into a melee");
  assert.equal(F.strayShot({ roll: 97, target: 90, engagedModifier: -20, outcome: "failure" }), false, "96-00 fails whatever the target");
  assert.equal(F.strayShot({ roll: undefined, target: 25, engagedModifier: -20 }), false);
  assert.equal(F.strayShot({ roll: 92, target: 80, engagedModifier: -20, outcome: "failure", autoFail: 91 }), false, "the system's own automatic failure, moved by its setting");
});

test("groupHit: a hit the group bonus alone made succeeds with +0 SL, so its damage loses the SL", () => {
  assert.equal(F.groupHit({ bonus: 20, roll: 30, target: 55, sl: 2, damage: 7 }), null, "30 hits 35 without the bonus");
  assert.deepEqual(F.groupHit({ bonus: 20, roll: 45, target: 55, sl: 1, damage: 7 }), { less: 1, damage: 6 });
  assert.deepEqual(F.groupHit({ bonus: 40, roll: 50, target: 75, sl: 2, damage: 1 }), { less: 2, damage: 0 }, "never below 0");
  assert.equal(F.groupHit({ bonus: 0, roll: 45, target: 35, sl: 1, damage: 7 }), null, "no bonus");
  assert.equal(F.groupHit({ bonus: 20, roll: 4, target: 21, sl: 1, damage: 7 }), null, "01-05 hits with or without the bonus");
});

test("strayText and groupText: the numbers the DM is told", () => {
  assert.equal(F.strayText({ at: "Gundrik", roll: 40, target: 30, unmod: 50, die: "1d2: 1" }),
    "Shooting into Melee (Core p. 162, on at this table): the shot was at Gundrik, 40 against 30 with the -20 for a target in a melee, a miss; without it 40 against 50, so it hit one of those Engaged with Gundrik instead (picked at random, 1d2: 1).");
  assert.match(F.strayText({ at: "Gundrik", roll: 40, target: 30, unmod: 50 }), /with Gundrik instead\.$/);
  assert.equal(F.groupText({ bonus: 20, n: 3, of: "Gundrik, Orc 1, Orc 2", pick: "Orc 1", die: "1d3: 2" }),
    "Shooting into a Group (Core p. 162): the shooter did not care whom it hit, so no -20; +20 for a group of 3, and the shot was at Orc 1 (picked at random from Gundrik, Orc 1, Orc 2, 1d3: 2).");
  assert.match(F.groupText({ bonus: 0, n: 2, of: "Gundrik, Orc 1", pick: "Gundrik" }), /no bonus for a group of 2, and the shot was at Gundrik\.$/);
});

// a mock scene for the -20: tokens with Wounds, npc.js's Engaged record
function meleeScene(engaged) {
  foundry();
  const tok = (id, w = 10) => ({ id, name: id, actor: { system: { status: { wounds: { value: w, max: 10 } } }, hasCondition: () => false } });
  const tokens = new Map(["Gundrik", "Orc 1", "Orc 2", "Goblin Archer", "Bandit"].map((n) => [n, tok(n)]));
  tokens.get("Orc 2").actor.system.status.wounds.value = 0;
  const scene = { id: "s1", tokens };
  for (const t of tokens.values()) t.parent = scene;
  globalThis.game.scenes = { get: (id) => (id === "s1" ? scene : undefined) };
  globalThis.game.combats = [];
  globalThis.MalusNPC = { engagedWith: (td) => (engaged[td.id] ?? []).map((n) => tokens.get(n)) };
  return tokens;
}
const shot = (target, { ranged = true, mod = 0, options = {} } = {}) => ({
  item: { uuid: "Item.bow", system: { isRanged: ranged } },
  preData: { testModifier: mod, options: { ...options } },
  context: { targets: [{ scene: "s1", token: target }], speaker: { scene: "s1", token: "Goblin Archer" } },
});

test("meleeOthers: those Engaged with the target, standing, the shooter left out, by name", () => {
  const tokens = meleeScene({ Gundrik: ["Orc 2", "Orc 1", "Goblin Archer", "Gundrik"] });
  assert.deepEqual(F.meleeOthers(tokens.get("Gundrik"), "Goblin Archer").map((t) => t.name), ["Orc 1"], "Orc 2 is down at 0 Wounds");
  assert.deepEqual(F.meleeOthers(tokens.get("Bandit"), "Goblin Archer"), [], "nobody near the bandit");
  globalThis.MalusNPC = { engagedWith: () => { throw new Error("npc.js broke"); } };
  assert.deepEqual(F.meleeOthers(tokens.get("Gundrik"), null), [], "a broken record means no melee, never a broken shot");
  delete globalThis.MalusNPC;
  assert.deepEqual(F.meleeOthers(tokens.get("Gundrik"), null), [], "npc.js not loaded");
});

test("afterSetup: -20 on a shot at a target in a melee, once; none for the group, a melee weapon, or with the engine off", () => {
  meleeScene({ Gundrik: ["Orc 1"], Bandit: ["Goblin Archer"] });
  let t = shot("Gundrik", { mod: 10 });
  assert.deepEqual(F.afterSetup(t), { others: ["Orc 1"] });
  assert.equal(t.preData.testModifier, -10, "the DM's +10 and the -20");
  assert.equal(t.preData.options.engagedModifier, -20, "kept where the system's own result code reads it");
  assert.equal(F.afterSetup(t), null, "a second call adds nothing");
  assert.equal(t.preData.testModifier, -10);
  t = shot("Gundrik", { options: { engagedModifier: -20 } });
  assert.equal(F.afterSetup(t), null, "the system gave it already (its own Engaged status)");
  assert.equal(t.preData.testModifier, 0);
  t = shot("Bandit");
  assert.equal(F.afterSetup(t), null, "the bandit is in a melee only with the shooter");
  t = shot("Gundrik", { ranged: false });
  assert.equal(F.afterSetup(t), null, "a melee attack");
  const info = { bonus: 0, n: 2, of: "Gundrik, Orc 1", pick: "Gundrik", die: "1d2: 1" };
  t = shot("Gundrik");
  assert.deepEqual(F.afterSetup(t, { group: info }), { group: info });
  assert.equal(t.preData.testModifier, 0, "Shooting into a Group: no -20");
  assert.equal(t.preData.options.malusGroup, info, "settle reads it back for the line");
  assert.equal(F.afterSetup(t), null, "and the wrapper's second look leaves it be");
  t = shot("Gundrik", { mod: -20, options: { engagedModifier: -20 } });
  F.afterSetup(t, { group: info });
  assert.equal(t.preData.testModifier, 0, "the group shot takes back the system's own -20 too");
  assert.equal(t.preData.options.engagedModifier, 0);
  t = shot("Gundrik", { mod: 0, options: { engagedModifier: -20, malusGroup: info } });   // the line's malusGroup is in the options from the start
  F.afterSetup(t, { group: info });
  assert.equal(t.preData.testModifier, 20, "and when the test already carries the group's mark (PC step 2026-12-14)");
  assert.equal(t.preData.options.engagedModifier, 0);
  F.afterSetup(t, { group: info });
  assert.equal(t.preData.testModifier, 20, "once");
  foundry({ engine: false });
  t = shot("Gundrik");
  assert.equal(F.afterSetup(t), null, "engine off: as before");
  assert.equal(F.afterSetup({}), null, "nothing set up");
  delete globalThis.MalusNPC;
});

// ---------- the Engaged status (#85 Build 1, brief engaged-status.md) ----------
test("afterSetup: the system's own -20 is taken back when the target is Engaged with nobody but the shooter", () => {
  meleeScene({ Gundrik: ["Orc 1"], Bandit: ["Goblin Archer"] });
  let t = shot("Bandit", { mod: -20, options: { engagedModifier: -20 } });   // a Pistol at its own lone opponent
  assert.deepEqual(F.afterSetup(t), { lone: true });
  assert.equal(t.preData.testModifier, 0, "no one else to hit: no -20 (Core p. 161)");
  assert.equal(t.preData.options.engagedModifier, 0, "and no stray shot can follow");
  assert.equal(F.afterSetup(t), null, "the wrapper's second look leaves it be");
  assert.equal(t.preData.testModifier, 0);
  t = shot("Bandit", { mod: -20, options: { engagedModifier: -20 } });   // and the card's list no longer names it
  t.context.breakdown = { modifier: 0, modifiersBreakdown: "<p>&#8226; Target engaged in melee (-20 Modifier)<br>&#8226; Range - Short Range (+20 Modifier)</p>" };
  F.afterSetup(t);
  assert.deepEqual(t.context.breakdown, { modifier: 20, modifiersBreakdown: "<p>&#8226; Range - Short Range (+20 Modifier)</p>" });
  t = shot("Bandit", { mod: -20, options: { engagedModifier: -20 } });
  t.context.breakdown = { modifier: -20, modifiersBreakdown: "<p>&#8226; Target engaged in melee (-20 Modifier)</p>" };
  F.afterSetup(t);
  assert.deepEqual(t.context.breakdown, { modifier: 0, modifiersBreakdown: "" }, "nothing else on the list: no empty line is left");
  t = shot("Gundrik", { mod: -20, options: { engagedModifier: -20 } });
  assert.equal(F.afterSetup(t), null, "someone else is in that melee: the system's -20 stands, once");
  assert.equal(t.preData.testModifier, -20);
  t = shot("Gundrik");
  F.afterSetup(t);
  globalThis.MalusNPC = { engagedWith: () => [] };   // the other fighter fell between the two looks
  assert.equal(F.afterSetup(t), null, "code's own -20 is never taken back by the second look");
  assert.equal(t.preData.testModifier, -20);
  delete globalThis.MalusNPC;
});

test("shotBlocked: an Engaged fighter may not shoot without a Pistol; the status alone blocks too; the setting off frees it", () => {
  const tokens = meleeScene({ "Goblin Archer": ["Gundrik"] });
  const bow = { system: { isRanged: true, properties: { qualities: {} } } };
  const pistol = { system: { isRanged: true, properties: { qualities: { pistol: { value: null } } } } };
  const sword = { system: { isRanged: false } };
  const archer = tokens.get("Goblin Archer");
  globalThis.MalusNPC.engagedStatusOn = () => true;
  assert.deepEqual(F.shotBlocked(archer, bow), ["Gundrik"]);
  assert.equal(F.shotBlocked(archer, pistol), null, "Pistols fire");
  assert.equal(F.shotBlocked(archer, sword), null);
  assert.equal(F.shotBlocked(tokens.get("Bandit"), bow), null, "not Engaged");
  tokens.get("Bandit").actor.statuses = new Set(["engaged"]);
  assert.deepEqual(F.shotBlocked(tokens.get("Bandit"), bow), [], "the status is on it: the system would abort that roll");
  globalThis.MalusNPC.engagedStatusOn = () => false;
  assert.equal(F.shotBlocked(archer, bow), null, "the Engaged status switched off: as before this build");
  assert.match(F.shotRefusal("Goblin Archer", ["Gundrik"]), /^Goblin Archer is Engaged with Gundrik: no ranged attack without a Pistol \(Core p\. 161\)\. Disengage first, attack in melee, or "> Do: not engaged Goblin Archer" if you rule otherwise\.$/);
  assert.match(F.shotRefusal("X", []), /Engaged with a foe/);
  delete globalThis.MalusNPC;
});

test("closeShot and defencesAgainst: a shot at the foe the shooter is Engaged with may be opposed with a Melee skill, never Dodge", () => {
  const tokens = meleeScene({ Gundrik: ["Goblin Archer", "Orc 1"] });
  const gun = { system: { isRanged: true } };
  assert.equal(F.closeShot(gun, "Goblin Archer", tokens.get("Gundrik")), false, "the Engaged status is not loaded");
  globalThis.MalusNPC.engagedStatusOn = () => true;
  assert.equal(F.closeShot(gun, "Goblin Archer", tokens.get("Gundrik")), true);
  assert.equal(F.closeShot(gun, "Bandit", tokens.get("Gundrik")), false, "a third fighter's shot stays undefended");
  assert.equal(F.closeShot({ system: { isRanged: false } }, "Goblin Archer", tokens.get("Gundrik")), false);
  const opts = [
    { id: "dodge", kind: "dodge", name: "Dodge", target: 60 },
    { id: "w1", kind: "weapon", name: "Hand Weapon", skill: "Melee (Basic)", target: 42, shield: 0 },
    { id: "tr", kind: "trait", name: "Weapon", target: 35 },
  ];
  assert.deepEqual(F.defencesAgainst(opts, { ranged: true }).map((o) => o.id), [], "a shot from afar: only a shield");
  assert.deepEqual(F.defencesAgainst(opts, { ranged: true, close: true }).map((o) => o.id), ["w1", "tr"]);
  assert.deepEqual(F.defencesAgainst(opts).map((o) => o.id), ["dodge", "w1", "tr"], "a blow: anything");
  assert.equal(F.defenceChoice(opts, { ranged: true, close: true }).id, "w1", "the better Melee target, though Dodge is higher");
  assert.equal(F.defenceChoice([opts[0]], { ranged: true, close: true }), null, "nothing in hand: undefended");
  assert.deepEqual(F.defencesAgainst([...opts, { id: "dr", kind: "drive" }], { ranged: true, pointBlank: true }).map((o) => o.id), ["dodge", "w1", "tr"], "at Point Blank any Melee skill, and Dodge too (Core p. 160)");
  assert.equal(F.defenceChoice(opts, { ranged: true, pointBlank: true }).id, "dodge");
  delete globalThis.MalusNPC;
});

test("testShotRefusal: an Engaged PC's bow \"Attack on\" is refused to the DM; a Pistol, a blade or a PC not Engaged is not", () => {
  const tokens = meleeScene({ Gundrik: ["Orc 1"] });
  globalThis.MalusNPC.engagedStatusOn = () => true;
  const bow = { type: "weapon", name: "Bow", system: { isRanged: true, equipped: { value: true }, properties: { qualities: {} } } };
  const axe = { type: "weapon", name: "Axe", system: { isRanged: false, equipped: { value: false } } };
  const g = tokens.get("Gundrik");
  g.actor.type = "character";
  g.actor.items = [axe, bow];
  globalThis.game.scenes.active = g.parent;
  g.parent.tokens.contents = [...g.parent.tokens.values()];
  const line = F.testShotRefusal("> Test for Gundrik: Attack on Orc 1, Challenging");
  assert.match(line, /"> Test for Gundrik: Attack on Orc 1, Challenging" did nothing: Gundrik is Engaged with Orc 1: no ranged attack without a Pistol/);
  assert.match(line, /\(Bow has no Pistol\.\) Nothing was offered to the player\.$/);
  assert.equal(F.testShotRefusal("> Test for Gundrik: Axe on Orc 1, Challenging"), null, "a blade");
  assert.equal(F.testShotRefusal("> Test for Gundrik: Perception, Challenging"), null, "no attack");
  bow.system.properties.qualities.pistol = {};
  assert.equal(F.testShotRefusal("> Test for Gundrik: Attack on Orc 1"), null, "Pistols fire");
  delete globalThis.MalusNPC;
});

test("groupShot: the target and those Engaged with it are the group; which is shot at is rolled in the open", async () => {
  const tokens = meleeScene({ Gundrik: ["Orc 1", "Bandit"] });
  const said = [];
  globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = 3; return this; } };
  globalThis.ChatMessage = { create: async (d) => { said.push(d.content); } };
  const g = await F.groupShot(tokens.get("Gundrik"), "Goblin Archer");
  assert.equal(g.token.name, "Orc 1", "Gundrik, then the others by name: Bandit, Orc 1; the 1d3 says 3");
  assert.deepEqual(g.info, { bonus: 20, n: 3, of: "Gundrik, Bandit, Orc 1", pick: "Orc 1", die: "1d3: 3" });
  assert.match(said[0], /1d3 = 3, Orc 1/);
  const alone = await F.groupShot(tokens.get("Orc 2"), "Goblin Archer");
  assert.deepEqual(alone.info, { bonus: 0, n: 1, of: "Orc 2", pick: "Orc 2", die: null }, "a group of one: nothing to roll");
  delete globalThis.Roll; delete globalThis.ChatMessage; delete globalThis.MalusNPC;
});

// ---------- a held hit lands once (#103, brief held-hit-and-fortune-card.md) ----------
test("holdLine: the DM is told a hit waits, on whom, for how long, and to apply and tell nothing", () => {
  const l = F.holdLine({ pc: "Gundrik", player: "Dustin", seconds: 14.6 });
  assert.match(l, /^\[Fight, from the DM Helper\.\] A hit on Gundrik waits on Dustin \(they may spend Fortune; up to 15 seconds\)\./);
  assert.match(l, /apply nothing \(no "> Damage:"\), do not tell the hit, and do not say what a spend would change/);
  assert.match(F.holdLine({ pc: "Gundrik", player: "Dustin", moment: true }), /\(they asked for a moment; up to 2 minutes\)/);
});

test("heldHit: refused while a hit waits, or when it landed after the reply began; passes otherwise", () => {
  const waiting = { held: true, defTokenId: "t1", defActorUuid: "Actor.g" };
  assert.equal(F.heldHit([waiting], { tokenId: "t1" }), waiting, "waiting now");
  assert.equal(F.heldHit([waiting], { actorUuid: "Actor.g" }), waiting, "by the actor when the token id differs");
  const landed = { held: true, endedAt: 2000, defTokenId: "t1" };
  assert.equal(F.heldHit([landed], { tokenId: "t1", began: 1000 }), landed, "the reply began before it landed");
  assert.equal(F.heldHit([landed], { tokenId: "t1", began: 3000 }), null, "a reply that began after it landed passes");
  assert.equal(F.heldHit([landed], { tokenId: "t1", began: null }), null, "no start known: only a waiting hit counts");
  assert.equal(F.heldHit([{ ...waiting, failed: true }], { tokenId: "t1" }), null, "a record code could not finish never refuses");
  assert.equal(F.heldHit([{ ...waiting, dropped: true }], { tokenId: "t1" }), null);
  assert.equal(F.heldHit([waiting], { tokenId: "t2", actorUuid: "Actor.m" }), null, "another token passes");
  assert.equal(F.heldHit([{ defTokenId: "t1" }], { tokenId: "t1" }), null, "a hit that never waited is not guarded");
  assert.match(F.heldRefusal("> Damage: Gundrik, 15, body", "Gundrik"),
    /"> Damage: Gundrik, 15, body" did nothing: the hit on Gundrik was held for its player and code applies it once/);
});

test("failLine: a hit code cannot finish carries what the card said", () => {
  const card = { attacker: "Bandit 2", defender: "Gundrik", winner: "attacker", diff: 7, damage: 15, loc: "body" };
  const l = F.failLine({ error: "skill is not defined", card });
  assert.match(l, /could not be finished by code \(skill is not defined\)\. The card said: Bandit 2 hit Gundrik, won by 7 SL: 15 damage to the body\. Nothing was applied/);
  assert.doesNotMatch(F.failLine({ error: "x", applied: true, card }), /The card said/, "applied already: the engine's numbers stand");
  assert.match(F.failLine({ error: "x", card: null }), /\(x\)\. Nothing was applied/);
  assert.match(F.cardText({ ...card, winner: "defender" }), /Gundrik won against Bandit 2 by 7 SL/);
  // an Incendiary's hit (#121): its Ablaze, never the card's 0+SL as damage to name
  const fire = { ...card, damage: 3, ablaze: 4, weapon: "Incendiary" };
  const f = F.failLine({ error: "x", card: fire });
  assert.match(f, /Bandit 2 hit Gundrik, won by 7 SL: 4 Ablaze from the Incendiary, which does no damage of its own\. Nothing was applied\. Work it out by the book and give its Ablaze with "> Do: condition Gundrik, Ablaze 4"\.$/);
  assert.doesNotMatch(f, /3 damage|> Damage:/);
  const done = F.failLine({ error: "x", applied: true, card: { ...fire, blast: 4 } });
  assert.match(done, /The Incendiary does no damage of its own, and its Ablaze was not given: write "> Do: condition Gundrik, Ablaze 4"\. Its Blast 4 was not worked out: everyone else within 4 yards is caught too \(Core p\. 297\)\. Work out the rest/);
  assert.doesNotMatch(done, /Its damage was applied/);
  assert.match(F.failLine({ error: "x", applied: true, card: { ...fire, winner: "defender" } }), /^(?!.*Ablaze was not given)/, "only a hit gives Ablaze");
  // the Blast went off before the failure: its own words stand, and nothing is asked for twice
  const after = F.failLine({ error: "x", applied: true, card: { ...fire, blast: 4 }, blastSaid: "Blast 4 (Core p. 297): BLAST WORDS." });
  assert.match(after, /\(x\)\. Blast 4 \(Core p\. 297\): BLAST WORDS\. All of that was applied\. Work out the rest/);
  assert.doesNotMatch(after, /not worked out|> Do: condition/);
  const bomb = { ...card, blast: 5 };
  assert.match(F.failLine({ error: "x", applied: true, card: bomb }), /Its damage was applied\. Its Blast 5 was not worked out/);
  assert.match(F.failLine({ error: "x", applied: true, card: bomb, blastSaid: "BLAST WORDS." }), /Its damage was applied\. BLAST WORDS\. All of that was applied\. Work out/);
});

test("ownsCard: an attack's cards are the engine's while it runs; off, no attack, or unreadable they are not", () => {
  foundry({});
  const atk = { item: { type: "weapon" } };
  assert.equal(F.ownsCard({ type: "opposed", system: { opposedTest: { attackerTest: atk } } }), true);
  assert.equal(F.ownsCard({ type: "handler", system: { opposedHandler: { attackerTest: atk } } }), true, "the attack's start card too");
  assert.equal(F.ownsCard({ type: "opposed", system: { opposedTest: { attackerTest: { item: { type: "skill" } } } } }), false, "Charm against Cool");
  const gone = { type: "opposed", get system() { return { get opposedTest() { throw new Error("actor gone"); } }; } };
  assert.equal(F.ownsCard(gone), false, "a card whose actor is gone does not throw");
  assert.equal(F.ownsCard({ type: "base", content: "hi" }), false);
  foundry({ engine: false });
  assert.equal(F.ownsCard({ type: "opposed", system: { opposedTest: { attackerTest: atk } } }), false, "engine switched off");
});

// ---------- outnumbering by code (#85 Build 2, brief engaged-status.md part 7; Core pp. 162, 164)
test("parseAttackLine and fightPart: the DM's word on outnumbering is a ruling, never a weapon or a plain modifier", () => {
  let a = F.parseAttackLine("> Attack: Goblin 2 on Ada, outnumbering 2 to 1");
  assert.deepEqual([a.weapon, a.modifier, a.outnumber], [null, 0, { bonus: 20, ratio: 2 }]);
  a = F.parseAttackLine("> Attack: Goblin 2 on Ada, Spear, +40 outnumbering 3 to 1, +10 high ground");
  assert.deepEqual([a.weapon, a.modifier, a.outnumber], ["Spear", 10, { bonus: 40, ratio: 3 }], "the old way of writing it: the number is the ruling's, added once by code");
  a = F.parseAttackLine("> Attack: Goblin 2 on Ada, not outnumbered");
  assert.deepEqual(a.outnumber, { bonus: 0, ratio: 0 });
  assert.equal(F.parseAttackLine("> Attack: Goblin 2 on Ada").outnumber, null, "no word: code counts");
  assert.deepEqual(F.fightPart("outnumbering 3 to 1"), { outnumber: { bonus: 40, ratio: 3 } });
  assert.deepEqual(F.fightPart("+20 outnumbering 2 to 1"), { outnumber: { bonus: 20, ratio: 2 } });
  assert.deepEqual(F.fightPart("not outnumbered"), { outnumber: { bonus: 0, ratio: 0 } });
});

test("afterSetup: a melee attack gets code's outnumbering bonus once, with its reason on the card; the DM's word replaces it", () => {
  const tokens = meleeScene({});
  const odds = { Gundrik: { ratio: 2, bonus: 20, by: ["Orc 1", "Goblin Archer"] }, Bandit: { ratio: 0, bonus: 0, by: [] } };
  const asked = [];
  globalThis.MalusNPC = { engagedWith: () => [], outnumberFor: (td, me) => { asked.push([td.id, me?.id]); return odds[td.id] ?? null; } };
  const blow = (target, mod = 0) => { const t = shot(target, { ranged: false, mod }); t.context.breakdown = { modifier: mod, modifiersBreakdown: "" }; return t; };
  let t = blow("Gundrik", 10);
  assert.deepEqual(F.afterSetup(t), { outnumber: { bonus: 20, ratio: 2 } });
  assert.deepEqual(asked, [["Gundrik", "Goblin Archer"]], "the target and the attacker's own token");
  assert.equal(t.preData.testModifier, 30);
  assert.deepEqual(t.preData.options.malusOutnumber, { bonus: 20, ratio: 2 });
  assert.equal(t.context.breakdown.modifier, 30);
  assert.match(t.context.breakdown.modifiersBreakdown, /Outnumbering 2 to 1 \(\+20 Modifier\)/);
  assert.equal(F.afterSetup(t), null, "the wrapper's second look adds nothing");
  assert.equal(t.preData.testModifier, 30);
  t = blow("Bandit");
  assert.equal(F.afterSetup(t), null, "one on one");
  assert.equal(t.preData.testModifier, 0);
  t = blow("Gundrik");
  assert.deepEqual(F.afterSetup(t, { outnumber: { bonus: 0, ratio: 0 } }), { outnumber: { bonus: 0, ratio: 0, said: true } }, "not outnumbered: the DM's word wins");
  assert.equal(t.preData.testModifier, 0);
  t = blow("Bandit");
  F.afterSetup(t, { outnumber: { bonus: 40, ratio: 3 } });
  assert.equal(t.preData.testModifier, 40, "the DM's 3 to 1 where code counts none");
  assert.match(t.context.breakdown.modifiersBreakdown, /Outnumbering 3 to 1 \(\+40 Modifier\)/);
  t = shot("Gundrik", { ranged: true });
  F.afterSetup(t, { outnumber: { bonus: 20, ratio: 2 } });
  assert.equal(t.preData.options.malusOutnumber, undefined, "a shot is never outnumbering (Core p. 162: melee)");
  delete globalThis.MalusNPC;
  t = blow("Gundrik");
  assert.equal(F.afterSetup(t), null, "npc.js not loaded: no bonus, never a broken attack");
  assert.ok(tokens);
});

test("decayAtRoundEnd: one who ends the Round outnumbered loses 1 even after gaining, and never 2", () => {
  const list = [{ id: "a", adv: 2, outnumbered: true }, { id: "b", adv: 1, outnumbered: true }, { id: "c", adv: 0, outnumbered: true }, { id: "d", adv: 1 }];
  assert.deepEqual(F.decayAtRoundEnd(list, new Set(["a", "d"])), ["a", "b"]);
  assert.deepEqual(F.outnumberedLost(list, ["a", "b"], new Set(["a"])), ["a", "b"], "both are named: being outnumbered is why, or one of the two reasons");
});

// ---------- misfires (Core p. 160; #119, found by the #79 fight test) ----------
test("misfireOf: the system's own mark on a shot and its damage; an odd Fumble or no mark is none", () => {
  assert.deepEqual(F.misfireOf({ result: { roll: 88, fumble: true, misfire: "Misfire", misfireDamage: 17 } }), { damage: 17, roll: 88 });
  assert.deepEqual(F.misfireOf({ result: { roll: 100, fumble: true, misfire: "Misfire", misfireDamage: "9" } }), { damage: 9, roll: 100 });
  assert.equal(F.misfireOf({ result: { roll: 77, fumble: true } }), null, "an odd Fumble: the system marks none");
  assert.equal(F.misfireOf({ result: { roll: 88, fumble: true, misfire: "Misfire" } }).damage, null, "no damage on the card: told, never guessed");
  assert.equal(F.misfireOf(null), null);
});

test("misfireHoldFor: a PC's misfire waits for their Fortune as long as a dear hit; an NPC's, a rerolled one or none left lands at once", () => {
  assert.equal(F.misfireHoldFor({ pc: true, fortune: 2 }), F.DEAR_MS);
  assert.equal(F.misfireHoldFor({ pc: true, fortune: 0 }), 0);
  assert.equal(F.misfireHoldFor({ pc: true, fortune: 2, rerolled: true }), 0, "Fortune rerolls a test once");
  assert.equal(F.misfireHoldFor({ pc: false, fortune: 3 }), 0, "an NPC's lands at once");
});

const shotFail = { ...hit, ranged: true, weapon: "Handgun", def: null, failedShot: true, winner: "defender", hit: null, advantage: {},
  atk: { roll: 88, target: 20, sl: -6, fumble: true }, oops: [{ who: "Bandit 2", roll: 34, text: "You lose your next Move." }] };
const mis = { who: "Bandit 2", weapon: "Handgun", damage: 17, units: 8, loc: "right arm", lost: 7, before: 12, after: 5, crits: [], notes: [], destroyed: true };
test("resultLine: a misfire is named, with the shooter's own hit, the weapon gone, then the Oops!", () => {
  const l = F.resultLine({ ...shotFail, misfire: mis });
  assert.match(l, /Miss: the shot failed\. Bandit 2's Handgun misfired \(Core p\. 160\): it exploded in their hand\. 17 damage to their right arm, the units die as its SL: 7 after armour and Toughness\. Bandit 2 Wounds 12 -> 5\. The Handgun is destroyed: off Bandit 2's sheet\. Bandit 2 fumbled\. Oops!, rolled 34/);
  assert.doesNotMatch(F.resultLine(shotFail), /misfire/i, "no misfire, no word of one");
  const crit = F.resultLine({ ...shotFail, misfire: { ...mis, after: 0, lost: 12, crits: [{ on: "Bandit 2", loc: "right arm", roll: 47, modifier: 0, name: "Clean Break", wounds: "1", text: "" }],
    notes: ["Bandit 2 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172)."] } });
  assert.match(crit, /12 after armour and Toughness\. Critical Wound to Bandit 2's right arm, rolled 47: Clean Break \(1 Wounds\)\. Bandit 2 Wounds 12 -> 0\. Bandit 2 is at 0 Wounds: Prone/);
  assert.match(F.resultLine({ ...shotFail, misfire: { ...mis, ward: true } }), /17 damage to their right arm, but a Ward saved it\. The Handgun is destroyed/);
  assert.match(F.resultLine({ ...shotFail, misfire: { ...mis, left: 4 } }), /The Handgun is destroyed: one off Bandit 2's sheet, 4 left\./);
  assert.match(F.resultLine({ ...shotFail, misfire: { ...mis, weapon: "Bomb", spent: true } }), /The Bomb is destroyed: the one thrown, spent by the throw\./);
  assert.match(F.resultLine({ ...shotFail, misfire: { ...mis, destroyed: false, kept: "no permission" } }),
    /The Handgun is destroyed, but taking it off Bandit 2's sheet failed \(no permission\)\./);
  const err = F.resultLine({ ...shotFail, misfire: { who: "Bandit 2", weapon: "Handgun", damage: 17, units: 8, loc: "right arm", error: "boom", destroyed: true } });
  assert.match(err, /misfired \(Core p\. 160\): it exploded in their hand, and applying it by code failed \(boom\)\. By the book it is 17 damage to their right arm, the units die as its SL: name it with a "> Damage:" line\. The Handgun is destroyed: off Bandit 2's sheet\./);
  assert.match(F.resultLine({ ...shotFail, misfire: { ...mis, damage: null, error: "the card gives no misfire damage" } }),
    /By the book it is the weapon's Damage plus the units die \(8\) to their right arm: name it with a "> Damage:" line\./);
});

test("misfireHoldLine: the DM is told a PC's misfire waits on their player, and to apply and tell nothing", () => {
  const l = F.misfireHoldLine({ pc: "Gundrik", player: "Dustin", weapon: "Pistol", seconds: 29.6 });
  assert.match(l, /^\[Fight, from the DM Helper\.\] Gundrik's Pistol misfired, and it waits on Dustin \(they may spend Fortune to reroll the shot; up to 30 seconds\)\./);
  assert.match(l, /Code lands it and tells you what it did\. Until that line comes: apply nothing \(no "> Damage:"\), do not tell the misfire/);
});

test("misfireAloneLine: a misfire whose target left the map is told by itself, with its Oops!", () => {
  const l = F.misfireAloneLine({ who: "Bandit 2", weapon: "Handgun", atk: { roll: 88, target: 20, sl: -6, fumble: true }, misfire: mis,
    oops: [{ who: "Bandit 2", roll: 34, text: "You lose your next Move." }] });
  assert.match(l, /^\[Fight, from the DM Helper\. Worked out and applied by code: do not apply anything yourself\.\] Bandit 2 shot \(Handgun\): 88 against 20 \(-6 SL, a Fumble\)\. Miss: the shot failed, and its target is no longer on the map\. Bandit 2's Handgun misfired \(Core p\. 160\)/);
  assert.match(l, /off Bandit 2's sheet\. Bandit 2 fumbled\. Oops!, rolled 34/);
});

// the shooter, their gun and the system's applyDamage, as the misfire's glue sees them
function gunner({ type = "npc", main = "rArm", lose = 7, fortune = 0, del = null, qty = 1 } = {}) {
  const calls = [];
  const gun = { id: "g1", name: "Handgun", system: { quantity: { value: qty } }, async delete() { if (del) throw new Error(del); actor.items.delete("g1"); },
    async update(d) { this.system.quantity.value = d["system.quantity.value"]; } };
  const actor = { type, uuid: "Actor.gunner", name: "Gunner", mainArmLoc: main, getFlag: () => null, hasCondition: () => false,
    system: { status: { wounds: { value: 12, max: 12 }, advantage: { value: 0 }, fortune: { value: fortune } }, characteristics: { t: { bonus: 3 } } },
    items: new Map([["g1", gun]]),
    async applyDamage(n, o) { calls.push({ n, ...o }); this.system.status.wounds.value -= lose; return applied(lose); } };
  return { actor, gun, calls };
}
test("applyMisfire: the misfire's damage on the shooter's primary arm by the system's own applyDamage, then the gun off the sheet", async () => {
  const posted = [];
  globalThis.ChatMessage = { create: async (d) => { posted.push(d); return d; } };
  globalThis.game = { wfrp4e: { config: { DAMAGE_TYPE: { NORMAL: 0 } } }, scenes: { active: null, get: () => null } };   // no scene given: spellHarm's own default
  const { actor, gun, calls } = gunner({ main: "lArm" });
  const m = await F.applyMisfire({ actor, item: gun }, "Gunner", { damage: 17, roll: 88 });
  assert.deepEqual(calls.map((c) => [c.n, c.loc, c.damageType ?? 0]), [[17, "lArm", 0]], "full Damage, the sheet's main arm, armour and Toughness counted");
  assert.deepEqual({ ...m, crits: m.crits.length, notes: m.notes.length },
    { who: "Gunner", weapon: "Handgun", damage: 17, units: 8, loc: "left arm", lost: 7, before: 12, after: 5, ward: false, crits: 0, notes: 0, destroyed: true });
  assert.equal(actor.items.has("g1"), false, "the weapon is destroyed: off the sheet");
  assert.equal(posted.length, 1, "the system's damage card is posted for the table");
  const kept = gunner({ del: "no permission" });
  const k = await F.applyMisfire({ actor: kept.actor, item: kept.gun }, "Gunner", { damage: 17, roll: 88 });
  assert.equal(k.destroyed, false);
  assert.equal(k.kept, "no permission");
  const none = gunner();
  const n = await F.applyMisfire({ actor: none.actor, item: none.gun }, "Gunner", { damage: null, roll: 88 });
  assert.equal(none.calls.length, 0, "no damage on the card: nothing applied by guess");
  assert.match(n.error, /no misfire damage/);
  assert.equal(n.destroyed, true, "the weapon is destroyed all the same");
  const brace = gunner({ qty: 3 });
  await F.applyMisfire({ actor: brace.actor, item: brace.gun }, "Gunner", { damage: 17, roll: 88 });
  assert.equal(brace.actor.items.has("g1"), true, "a stack keeps the rest");
  assert.equal(brace.gun.system.quantity.value, 2, "one weapon is destroyed, not the stack");
  const thrown = gunner({ qty: 3 });   // a Bomb: no ammunition group, so the system makes it its own ammo (preData.ammoId)
  thrown.gun.system.consumesAmmo = { value: true };
  const t = await F.applyMisfire({ actor: thrown.actor, item: thrown.gun, preData: { ammoId: "g1" } }, "Gunner", { damage: 17, roll: 88 });
  assert.equal(thrown.gun.system.quantity.value, 3, "the throw spent the one that blew up: not a second one");
  assert.equal(t.spent, true);
  const shot = gunner({ qty: 3 });     // a gun whose shot was its ammunition: the gun itself is destroyed
  shot.gun.system.consumesAmmo = { value: true };
  await F.applyMisfire({ actor: shot.actor, item: shot.gun, preData: { ammoId: "shot1" } }, "Gunner", { damage: 17, roll: 88 });
  assert.equal(shot.gun.system.quantity.value, 2);
  const gone = gunner();   // the shot's A.item looks the weapon up again: the glue hands it the one it read first
  const g = await F.applyMisfire({ actor: gone.actor, item: null }, "Gunner", { damage: 17, roll: 88 }, { item: gone.gun });
  assert.equal(g.weapon, "Handgun");
  assert.equal(gone.actor.items.has("g1"), false);
  delete globalThis.ChatMessage;
});

test("misfireWait: an NPC's lands at once; a PC's waits, a reroll of that shot replaces it, else it lands when the wait ends", async () => {
  const holds = [], told = [];
  globalThis.DMHelperWatch = { hold: (h) => holds.push(h) };
  globalThis.fromUuidSync = () => null;          // options.js's own window check: no PC of this login here
  globalThis.game = { socket: { emit: (ch, m) => told.push(m) }, users: Object.assign([], { get: () => null }) };
  const m = { damage: 17, roll: 88 };
  assert.equal(await F.misfireWait("a0", { actor: gunner().actor, item: { name: "Handgun" } }, m), "now");
  assert.equal(await F.misfireWait("a0", { actor: gunner({ type: "character", fortune: 0 }).actor, item: { name: "Handgun" } }, m), "now");
  const pc = gunner({ type: "character", fortune: 2 }).actor;
  const waiting = F.misfireWait("a1", { actor: pc, item: { name: "Handgun" }, context: {} }, m, { ms: 5000 });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(holds.length, 1);
  assert.match(holds[0].line, /Gunner's Handgun misfired, and it waits on/);
  const note = told.find((m) => m.optionsMoment)?.optionsMoment;
  assert.equal(note?.kind, "misfire", "the player's options note says what is coming");
  assert.equal(note.messageId, "a1");
  assert.equal(note.damage, 17);
  assert.equal(F.misfireRerolled({ type: "test", system: { test: { context: { previousMessage: "other" } } } }), false, "another roll's reroll");
  assert.equal(F.misfireRerolled({ type: "test", system: { test: { context: { previousMessage: "a1" } } } }), true);
  assert.equal(await waiting, "rerolled");
  assert.equal(holds.at(-1).done, true, "the DM's digest hears the wait is over");
  assert.equal(await F.misfireWait("a2", { actor: pc, item: { name: "Handgun" }, context: {} }, { damage: null, roll: 88 }, { ms: 30 }), "landed");
  assert.equal(told.filter((t) => t.optionsMoment).at(-1).optionsMoment.damage, null, "no number on the card: the note says so, never \"?\"");
  assert.equal(await F.misfireWait("a3", { actor: pc, item: { name: "Handgun" }, context: { fortuneUsedReroll: true } }, m), "now", "a rerolled shot's misfire lands");
  delete globalThis.DMHelperWatch; delete globalThis.fromUuidSync;
});

// ---------- two-weapon fighting (#122, two-weapon-engine.js; the real check is test-fight-rules.mjs --only o) ----------
test("parseAttackLine: \"second strike\" is Dual Wielder's second strike (Core p. 136), the weapon stays a weapon", () => {
  const a = F.parseAttackLine("> Attack: Test Fencer on Test Dummy, second strike");
  assert.equal(a.second, true);
  assert.equal(a.weapon, null);
  const b = F.parseAttackLine("> Attack: Orc Boss on Gundrik, Dagger, Second Strike, -10 in the mud");
  assert.equal(b.second, true);
  assert.equal(b.weapon, "Dagger");
  assert.equal(b.modifier, -10);
  assert.equal(F.parseAttackLine("> Attack: Orc on Miri, its second strike").second, true);
  assert.equal(F.parseAttackLine("> Attack: Orc on Miri, dual wielder").second, true);
  assert.equal(F.parseAttackLine("> Attack: Orc on Miri, Dagger").second, false, "an off-hand weapon named is an off-hand attack, no second strike");
});

test("parseAttackLine: \"furious assault\" is the paid extra attack (Core p. 138), \"by move\" its other price (#179)", () => {
  const a = F.parseAttackLine("> Attack: Orc Boss on Gundrik, furious assault");
  assert.deepEqual([a.furious, a.byMove, a.weapon, a.extra], [true, false, null, false]);
  const b = F.parseAttackLine("> Attack: Orc Boss on Gundrik, Great Axe, Furious Assault, by move, -10 in the mud");
  assert.deepEqual([b.furious, b.byMove, b.weapon, b.modifier], [true, true, "Great Axe", -10]);
  const c = F.parseAttackLine("> Attack: Orc Boss on Gundrik, furious assault by its move");
  assert.deepEqual([c.furious, c.byMove], [true, true]);
  assert.equal(F.parseAttackLine("> Attack: Orc on Miri, standing still").byMove, false);
  assert.equal(F.parseAttackLine("> Attack: Orc on Miri, with the Furious Blade").furious, false, "a weapon's name");
});

// a weapon test as the system sets it up: w {offhand, group, defensive, twoHanded}, the wielder's Ambidextrous, a defence
const handTest = ({ offhand = true, group = "parry", defensive = true, twoHanded = false, ambi = 0, opposing = false, mod = 0, breakdown = "" } = {}) => ({
  item: { type: "weapon", system: { offhand: { value: offhand }, twohanded: { value: twoHanded }, weaponGroup: { value: group },
    properties: { qualities: defensive ? { defensive: { name: "defensive" } } : {} } } },
  actor: { flags: { ambi, ...(opposing ? { oppose: { opposeMessageId: "h1" } } : {}) }, get isOpposing() { return !!this.flags.oppose; } },
  preData: { testModifier: mod, options: {} },
  context: { breakdown: { modifier: mod, modifiersBreakdown: breakdown } },
});

test("offhandOdds: an attack with a Defensive Parry weapon in the secondary hand gets the -20 the system left off, once", () => {
  foundry();
  let t = handTest({ mod: 10, breakdown: "&#8226; Situational (+10 Modifier)<br>" });
  assert.equal(F.offhandOdds(t), -20);
  assert.equal(t.preData.testModifier, -10);
  assert.equal(t.preData.options.malusOffhand, -20);
  assert.match(t.context.breakdown.modifiersBreakdown, /Offhand \(Core p\. 162\) \(-20 Modifier\)/, "named on the card's list");
  assert.equal(F.offhandOdds(t), 0, "a second look adds nothing");
  assert.equal(t.preData.testModifier, -10);
  t = handTest({ ambi: 1 });
  assert.equal(F.offhandOdds(t), -10, "Ambidextrous");
  t = handTest({ opposing: true });
  assert.equal(F.offhandOdds(t), 0, "a parry with it: no -20 (Core p. 296), the system's own");
  t = handTest({ defensive: false });
  assert.equal(F.offhandOdds(t), 0, "untrained (its Qualities dropped): the system's own -20 stands");
  t = handTest({ group: "basic", defensive: false });
  assert.equal(F.offhandOdds(t), 0, "a dagger in the off hand: the system's own -20");
  t = handTest({ offhand: false });
  assert.equal(F.offhandOdds(t), 0, "in the primary hand");
  t = handTest({ mod: 0 });
  t.context.defending = true;
  assert.equal(F.offhandOdds(t), 0, "a defence handled again (the system's context.defending)");
  assert.equal(F.offhandOdds({ item: { type: "trait" }, preData: { options: {} } }), 0);
  assert.equal(F.offhandOdds({}), 0);
  t = handTest();
  foundry({ engine: false });
  F.afterSetup(t);
  assert.equal(t.preData.testModifier, -20, "afterSetup puts it on with the engine off too");
});

test("defenceOptions: a weapon in the secondary hand is offered at the target it rolls at", () => {
  const skill = (name, total) => ({ name, system: { total: { value: total } } });
  const weapon = (id, name, sk, { offhand = false, group = "basic", defensive = false } = {}) => ({ id, name, system: { isMelee: true, isEquipped: true, skillToUse: sk,
    offhand: { value: offhand }, twohanded: { value: false }, weaponGroup: { value: group }, properties: { qualities: defensive ? { defensive: {} } : {} } } });
  const actor = (weapons, ambi = 0) => ({ flags: { ambi }, system: { characteristics: { ws: { value: 30 }, ag: { value: 30 } } },
    itemTypes: { skill: [skill("Dodge", 35)], weapon: weapons, trait: [] } });
  const basic = skill("Melee (Basic)", 40), parry = skill("Melee (Parry)", 50);
  let o = F.defenceOptions(actor([weapon("w1", "Hand Weapon", basic), weapon("w2", "Dagger", basic, { offhand: true })]));
  assert.deepEqual(o.map((x) => [x.name, x.target]), [["Dodge", 35], ["Hand Weapon", 40], ["Dagger", 20]]);
  o = F.defenceOptions(actor([weapon("w2", "Dagger", basic, { offhand: true })], 1));
  assert.equal(o[1].target, 30, "Ambidextrous");
  o = F.defenceOptions(actor([weapon("w3", "Main Gauche", parry, { offhand: true, group: "parry", defensive: true })]));
  assert.equal(o[1].target, 50, "a Main Gauche with Melee (Parry): no -20 to parry (Core p. 296)");
  assert.equal(F.defenceChoice(o).name, "Main Gauche");
  o = F.defenceOptions(actor([weapon("w3", "Main Gauche", null, { offhand: true, group: "parry", defensive: false })]));
  assert.equal(o[1].target, 10, "untrained: Weapon Skill and the -20");
  assert.equal(F.defenceChoice(o).name, "Dodge");
});

test("heldOdds: a second strike's roll leaves out the Advantage the first strike gave (Core p. 136), once", () => {
  foundry();
  const second = ({ first = null, adv = 2, dual = true, breakdown = "" } = {}) => ({
    actor: { flags: first ? { "malus-narrator": { dualWielder: first } } : {}, system: { status: { advantage: { value: adv } } } },
    preData: { testModifier: 0, options: dual ? { dualWieldOffhand: true, offhandReverse: 43 } : {} },
    context: { breakdown: { modifier: 0, modifiersBreakdown: breakdown } },
  });
  let t = second({ first: { turn: null, at: Date.now(), gained: 1 } });
  assert.equal(F.heldOdds(t), -10);
  assert.equal(t.preData.testModifier, -10);
  assert.match(t.context.breakdown.modifiersBreakdown, /Dual Wielder: the first strike's Advantage, only if both hit \(Core p\. 136\) \(-10 Modifier\)/);
  assert.equal(F.heldOdds(t), 0, "a second look adds nothing");
  assert.equal(t.preData.testModifier, -10);
  assert.equal(F.heldOdds(second({ first: { turn: null, at: Date.now(), gained: 2 }, adv: 1 })), -10, "only what it still holds");
  assert.equal(F.heldOdds(second({ first: { turn: null, at: Date.now(), gained: 1 }, dual: false })), 0, "not a second strike");
  assert.equal(F.heldOdds(second({ first: { turn: null, at: Date.now() - 60 * 60000, gained: 1 } })), 0, "an old first strike, out of a fight");
  assert.equal(F.heldOdds(second()), 0, "no first strike's Advantage on its actor");
  const fight = { id: "c1", round: 2, turn: 3, combatant: { id: "cb1" } };
  globalThis.game.combats = { get: (id) => (id === "c1" ? fight : undefined) };
  assert.equal(F.heldOdds(second({ first: { turn: "c1|2|cb1", at: 0, gained: 1 } })), -10, "the same Turn of the fight");
  assert.equal(F.heldOdds(second({ first: { turn: "c1|1|cb1", at: Date.now(), gained: 1 } })), 0, "a Turn gone by");
  assert.equal(F.heldOdds(second({ first: { turn: "c9|2|cb1", at: Date.now(), gained: 1 } })), 0, "a fight gone");
  t = second({ first: { turn: "c1|2|cb1", at: 0, gained: 1 } });
  foundry({ engine: false });
  globalThis.game.combats = { get: () => fight };
  F.afterSetup(t);
  assert.equal(t.preData.testModifier, -10, "afterSetup puts it on in every window");
  assert.equal(F.heldOdds({}), 0);
});

test("offhandOf: the equipped weapon in the secondary hand, or the named one when it is there", () => {
  const w = (name, offhand, equipped = true) => ({ name, system: { offhand: { value: offhand }, isEquipped: equipped } });
  const a = { itemTypes: { weapon: [w("Sword", false), w("Dagger", true), w("Main Gauche", true), w("Knife", true, false)] } };
  assert.equal(F.offhandOf(a).name, "Dagger");
  assert.equal(F.offhandOf(a, "Main Gauche").name, "Main Gauche");
  assert.equal(F.offhandOf(a, "main").name, "Main Gauche", "a name's start, as a line's weapon");
  assert.equal(F.offhandOf(a, "Sword"), null, "the Sword is in the primary hand: a second strike with it is refused");
  assert.equal(F.offhandOf(a, "Knife"), null, "not equipped");
  assert.equal(F.offhandOf({ itemTypes: { weapon: [w("Sword", false)] } }), null);
  // a Rune of Fury (#179): the one weapon is in the other hand too, after any that is there by itself
  const runed = (name, more = {}) => ({ ...w(name, false, more.equipped ?? true), effects: [{ name: "Rune of Fury" }] });
  assert.equal(F.offhandOf({ itemTypes: { weapon: [w("Knife", false), runed("Great Axe")] } }).name, "Great Axe");
  assert.equal(F.offhandOf({ itemTypes: { weapon: [runed("Great Axe", { equipped: false })] } }), null, "not in hand");
  const both = { itemTypes: { weapon: [runed("Axe"), w("Dagger", true)] } };
  assert.equal(F.offhandOf(both).name, "Dagger", "a weapon in the off hand strikes, as before");
  assert.equal(F.offhandOf(both, "Axe").name, "Axe", "unless the line names the runed one");
  assert.equal(F.offhandOf(null), null);
});

// ---------- #118: a ranged weapon needs its Ranged Specialisation (Core p. 297); a shot at a vehicle counts its Size ----------
// a shot set up by the system: a Crossbow (or the named group) at a target, the characteristic it chose
const rangedTest = ({ group = "crossbow", name = "Crossbow", skills = [], char = "ws", ws = 30, bs = 45, mod = 0, breakdown = "" } = {}) => ({
  item: { type: "weapon", name, uuid: `Item.${name}`, system: { isRanged: true, weaponGroup: { value: group } } },
  actor: { system: { characteristics: { ws: { value: ws }, bs: { value: bs } } },
    itemTypes: { skill: skills.map(([n, t]) => ({ name: n, system: { total: { value: t } } })) } },
  preData: { testModifier: mod, characteristic: char, options: {} },
  context: { targets: [], breakdown: { modifier: mod, modifiersBreakdown: breakdown } },
});

test("rangedLabel: a shot with no skill for it says Ballistic Skill on its card, as the system rolls it, its target left alone", () => {
  foundry();
  let t = rangedTest();
  t.context.breakdown.characteristic = "30 (Weapon Skill)";
  assert.equal(F.rangedLabel(t), true);
  assert.equal(t.context.breakdown.characteristic, "45 (Ballistic Skill)");
  assert.equal(t.preData.characteristic, "bs");
  assert.equal(t.preData.testModifier, 0, "the system rolls it on Ballistic Skill already: nothing is added (PC run of 2026-12-23)");
  assert.equal(F.rangedLabel(t), false, "once");
  t = rangedTest({ skills: [["Ranged (Crossbow)", 50]] });
  t.item.system.getSkillToUse = (a) => a.itemTypes.skill[0];
  assert.equal(F.rangedLabel(t), false, "a skill the system found: its own card");
  t = rangedTest();
  t.item.system.isRanged = false;
  assert.equal(F.rangedLabel(t), false, "a melee weapon");
  assert.equal(F.rangedLabel(null), false);
  t = rangedTest();
  foundry({ engine: false });
  F.afterSetup(t);
  assert.equal(t.preData.characteristic, "bs", "afterSetup puts it right in every window");
  assert.equal(t.preData.testModifier, 0);
});

test("vehicleOdds: a shot at a vehicle counts its Size by the books in place of the system's, once, its line on the card", () => {
  const words = () => {   // the system's words and sizes (wfrp4e.js 21087-21122)
    foundry();
    globalThis.game.i18n = { localize: (k) => (k === "CHAT.TestModifiers.AttackingLarger" ? "Attacking a larger creature." : k),
      format: (k, { size }) => (k === "CHAT.TestModifiers.ShootingSizeModifier" ? `Shooting at a ${size} target.` : k) };
    globalThis.game.wfrp4e = { config: { actorSizes: { tiny: "Tiny", avg: "Average", lrg: "Large" } } };
  };
  words();
  const craft = (name, size) => ({ type: "vehicle", name, system: { details: { size: { value: size } } } });
  const gyro = { id: "g1", name: "zz NPC Gyrocopter", actor: craft("Gyrocopter", "tiny") };
  const wagon = { id: "w1", name: "Wagon", actor: craft("Wagon", "avg") };
  const coach = { id: "c1", name: "Coach", actor: craft("Coach", "lrg") };
  const orc = { id: "o1", name: "Orc", actor: { type: "npc", name: "Orc" } };
  const scene = { id: "s1", tokens: new Map([["g1", gyro], ["w1", wagon], ["c1", coach], ["o1", orc]]) };
  const scenes = { get: (id) => (id === "s1" ? scene : undefined) };
  globalThis.game.scenes = scenes;
  // had: what the system's Size gave the shot, kept in its options (left out when 0)
  const at = (tok, had = 0, breakdown = "", mod = had) => {
    const t = rangedTest({ group: "bow", name: "Bow", char: "bs", mod, breakdown });
    if (had) t.preData.options.sizeModifier = had;
    t.context.targets = [{ scene: "s1", token: tok }];
    return t;
  };
  let t = at("g1", -30, "<p>&#8226; Shooting at a Tiny target. (-30 Modifier)<br>&#8226; Range - Short Range (+20 Modifier)</p>", -10);
  assert.equal(F.vehicleOdds(t), 70);
  assert.equal(t.preData.testModifier, 60, "-30 taken back, +40 for an Enormous Gyrocopter, the range's +20 kept");
  assert.equal(t.context.breakdown.modifier, 60);
  assert.doesNotMatch(t.context.breakdown.modifiersBreakdown, /Tiny/);
  assert.match(t.context.breakdown.modifiersBreakdown, /&#8226; Range - Short Range \(\+20 Modifier\)/);
  assert.match(t.context.breakdown.modifiersBreakdown, /&#8226; Shooting at an Enormous target: Gyrocopter, 5 yards long \(Dwarfs\), Core p\. 162 \(\+40 Modifier\)/);
  assert.equal(t.preData.options.sizeModifier, 40, "a hit only its Size made is at +0 SL (Core p. 162): the system reads it here");
  assert.equal(F.vehicleOdds(t), 0, "once");
  t = at("w1");
  assert.equal(F.vehicleOdds(t), 20, "a sheet at the default Length: the system gave no Size, so nothing is taken back");
  assert.equal(t.preData.testModifier, 20);
  assert.equal(t.preData.options.sizeModifier, 20);
  t = at("w1", 10, "<p>&#8226; Attacking a larger creature. (+10 Modifier)</p>");
  assert.equal(F.vehicleOdds(t), 10, "a small shooter's +10 for a larger target makes way for the book's +20");
  assert.equal(t.preData.testModifier, 20);
  assert.doesNotMatch(t.context.breakdown.modifiersBreakdown, /larger/);
  t = at("c1", 20, "Shooting at a Large target. (+20 Modifier)");
  assert.equal(F.vehicleOdds(t), 0, "the system's Size is the book's: left as it is");
  assert.match(t.context.breakdown.modifiersBreakdown, /Shooting at a Large target\. \(\+20 Modifier\)/);
  globalThis.MalusSky = { vehicleNames: () => "Gundrik's Gyrobomber / Gyrobomber" };
  assert.equal(F.vehicleOdds(at("g1", -30)), 90, "a Gyrobomber is Monstrous (8 yards)");
  delete globalThis.MalusSky;
  assert.equal(F.vehicleOdds(at("o1")), 0, "not a vehicle");
  t = at("g1");
  t.item.system.isRanged = false;
  assert.equal(F.vehicleOdds(t), 0, "a blow: Size is for shooting (Core p. 162)");
  t = at("g1", -30);
  foundry({ engine: false });
  globalThis.game.scenes = scenes;
  F.afterSetup(t);
  assert.equal(t.preData.testModifier, 40, "afterSetup puts it right in every window, the system's words or none");
});

test("strayCard: a stray shot's card lists what its target number is made of, the first shot's, without the -20", () => {
  foundry();
  globalThis.game.i18n = { localize: (k) => (k === "EFFECT.ShootingAtEngagedTarget" ? "Target engaged in melee" : k) };
  const first = { context: { breakdown: { modifier: 0, difficulty: "Challenging (+0)", characteristic: "45 (Ballistic Skill)", slBonus: 1, modifiersBreakdown: "<p>&#8226; Range - Short Range (+20 Modifier)<br>&#8226; Target engaged in melee (-20 Modifier)</p>" } } };
  const stray = { context: { breakdown: { modifier: 20, difficulty: "Easy (+40)", characteristic: "x", slBonus: 0, modifiersBreakdown: "<p>&#8226; Shooting at a Large target. (+20 Modifier)<br>&#8226; Target engaged in melee (-20 Modifier)</p>" } } };
  F.strayCard(stray, first, -20);
  assert.deepEqual(stray.context.breakdown, { modifier: 20, difficulty: "Challenging (+0)", characteristic: "45 (Ballistic Skill)", slBonus: 0, modifiersBreakdown: "<p>&#8226; Range - Short Range (+20 Modifier)<br></p>" });
  assert.match(first.context.breakdown.modifiersBreakdown, /engaged/, "the first shot's own card keeps its line");
  F.strayCard({ context: {} }, first, -20);
  F.strayCard(stray, {}, -20);
  assert.equal(stray.context.breakdown.modifier, 20, "a card with no list is left as it is");
});

test("a vehicle struck at (#129): the DM's word on a line, and the names of its parts", () => {
  assert.equal(F.parseAttackLine("> Attack: Orc on Coach, Axe, moving").moving, true);
  const a = F.parseAttackLine("> Attack: Orc on Coach, standing still, -10 rain");
  assert.deepEqual([a.moving, a.weapon, a.modifier, a.notes], [false, null, -10, ["rain"]]);
  assert.deepEqual(F.fightPart("moving"), { moving: true });
  assert.deepEqual(F.fightPart("it is standing still"), { moving: false });
  assert.equal(F.fightPart("moving speech"), null);
  const c = F.parseAttackLine("> Attack: Orc on Coach, Axe, −20 called shot at the wheels, moving");
  assert.deepEqual([c.called, c.modifier, c.moving, c.weapon, c.notes], [-20, -20, true, "Axe", []]);
  assert.deepEqual(F.fightPart("−20 called shot at its harness"), { called: -20, part: "harness" }, "the panel counts it as the line's modifier");
  for (const w of ["ram", "ramming", "runs them down", "run down", "running over them"]) assert.equal(F.parseAttackLine(`> Attack: Coach on Goblin, ${w}`).ram, true, w);
  assert.deepEqual([F.parseAttackLine("> Attack: Orc on Coach, Battering Ram").ram, F.parseAttackLine("> Attack: Orc on Coach, Battering Ram").weapon], [false, "Battering Ram"]);
  assert.equal(F.locationName("lArm", { type: "vehicle" }), "vehicle");
  assert.equal(F.locationName("lArm"), "left arm");
  assert.deepEqual(F.defenceOptions({ type: "vehicle", system: { characteristics: { t: { value: 60 } } } }), [], "no Dodge: it has no Agility");
});
