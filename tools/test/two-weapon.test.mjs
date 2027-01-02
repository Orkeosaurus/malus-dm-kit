// Tests for two-weapon fighting by code (#122, found by the group fight test #79): malus-narrator/two-weapon-engine.js,
// the off-hand penalty by the book against WFRP4e 10.1.2's own (Core pp. 162, 296, 132), and Dual Wielder's second
// strike (Core p. 136): its roll, when it may follow, and the words the DM gets. Run anywhere with Node 18+:
//   node --test tools/test/
// The real check is dm-kit/build-test/fight-rules/test-fight-rules.mjs --only o in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const T = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/two-weapon-engine.js")).href);

// ---------- the off-hand penalty (Core p. 162; Ambidextrous p. 132; the Parry group p. 296) ----------
const dagger = { offhand: true, twoHanded: false, parryDefensive: false, ambi: 0 };
const gauche = { offhand: true, twoHanded: false, parryDefensive: true, ambi: 0 };   // used with Melee (Parry): its Defensive counts

test("offhandBook: -20 in the secondary hand, less 10 for each Ambidextrous, none in the primary hand or two-handed", () => {
  assert.equal(T.offhandBook(dagger), -20);
  assert.equal(T.offhandBook({ ...dagger, defending: true }), -20, "a parry with a dagger in the off hand: -20 too");
  assert.equal(T.offhandBook({ ...dagger, ambi: 1 }), -10);
  assert.equal(T.offhandBook({ ...dagger, ambi: 2 }), 0, "Ambidextrous twice: no penalty");
  assert.equal(T.offhandBook({ ...dagger, ambi: 3 }), 0, "never a bonus");
  assert.equal(T.offhandBook({ ...dagger, offhand: false }), 0);
  assert.equal(T.offhandBook({ ...dagger, twoHanded: true }), 0);
  assert.equal(T.offhandBook({}), 0);
});

test("offhandBook: a Defensive Parry weapon used with Melee (Parry) opposes an attack without the -20, and attacks with it", () => {
  assert.equal(T.offhandBook({ ...gauche, defending: true }), 0, "the parry: no -20 (Core p. 296)");
  assert.equal(T.offhandBook({ ...gauche, defending: false }), -20, "the attack: -20, the book names only the parry");
  assert.equal(T.offhandBook({ ...gauche, ambi: 1 }), -10);
});

test("offhandSystem: WFRP4e 10.1.2 leaves the -20 off every test with a Defensive Parry weapon, the attack too", () => {
  assert.equal(T.offhandSystem(dagger), -20);
  assert.equal(T.offhandSystem({ ...dagger, ambi: 1 }), -10);
  assert.equal(T.offhandSystem(gauche), 0);
  assert.equal(T.offhandSystem({ ...gauche, defending: true }), 0);
  assert.equal(T.offhandSystem({ ...dagger, offhand: false }), 0);
});

test("offhandFix: what code adds after the system: only the attack with a Defensive Parry weapon in the off hand", () => {
  assert.equal(T.offhandFix(gauche), -20);
  assert.equal(T.offhandFix({ ...gauche, ambi: 1 }), -10);
  assert.equal(T.offhandFix({ ...gauche, ambi: 2 }), 0);
  assert.equal(T.offhandFix({ ...gauche, defending: true }), 0, "the parry is the system's own, by the book");
  assert.equal(T.offhandFix(dagger), 0, "the system's own -20 stands");
  assert.equal(T.offhandFix({ ...dagger, defending: true }), 0);
  assert.equal(T.offhandFix({ ...gauche, offhand: false }), 0, "in the primary hand: nothing");
  // an untrained wielder: the system drops the weapon's Qualities (Core p. 294), so its Defensive does not count
  assert.equal(T.offhandFix({ ...gauche, parryDefensive: false }), 0);
  assert.equal(T.offhandFix({ ...gauche, parryDefensive: false, defending: true }), 0);
});

test("a second strike takes the off-hand penalty with one runed weapon too, once (#179)", () => {
  const axe = { offhand: false, twoHanded: true, second: true };
  assert.equal(T.offhandBook(axe), -20, "two-handed, and in no off hand");
  assert.equal(T.offhandBook({ ...axe, ambi: 1 }), -10);
  assert.equal(T.offhandBook({ ...axe, ambi: 2 }), 0);
  assert.equal(T.offhandFix(axe), -20, "the system gives none");
  assert.equal(T.offhandFix({ ...axe, twoHanded: false }), -20);
  assert.equal(T.offhandFix({ ...dagger, second: true }), 0, "a weapon in the off hand: the system's own -20 stands");
  assert.equal(T.offhandFix({ ...gauche, second: true }), -20);
  assert.equal(T.offhandFix({ ...axe, second: false }), 0, "its first strike: none");
});

test("furyRune: a Rune of Fury on the weapon, by its name or its script (#179)", () => {
  const w = (...effects) => ({ effects });
  assert.equal(T.furyRune(w({ name: "Rune of Striking" }, { name: "Rune of Fury" })), true);
  assert.equal(T.furyRune(w({ name: "Wutrune", system: { scriptData: [{ script: "[Script.BY4feKp244bQOWlB]" }] } })), true, "a translated module");
  assert.equal(T.furyRune(w({ name: "Rune of Fury", disabled: true })), false);
  assert.equal(T.furyRune(w({ name: "Rune of Furious Speed" })), false);
  assert.equal(T.furyRune({ effects: new Map([["a", { name: "Rune of Fury" }]]).values() }), true, "any list of effects");
  assert.equal(T.furyRune(w()), false);
  assert.equal(T.furyRune(null), false);
});

test("weaponFacts: an item and its wielder as the system reads them", () => {
  const item = (over = {}) => ({ system: { offhand: { value: true }, twohanded: { value: false }, weaponGroup: { value: "parry" },
    properties: { qualities: { defensive: { name: "defensive" } } }, ...over } });
  assert.deepEqual(T.weaponFacts(item(), { flags: { ambi: 1 } }), { offhand: true, twoHanded: false, parryDefensive: true, ambi: 1 });
  assert.equal(T.weaponFacts(item({ properties: { qualities: {} } }), {}).parryDefensive, false, "Qualities dropped: untrained");
  assert.equal(T.weaponFacts(item({ weaponGroup: { value: "basic" } }), {}).parryDefensive, false, "Defensive outside the Parry group");
  assert.equal(T.weaponFacts(item({ offhand: { value: false } }), {}).offhand, false);
  assert.equal(T.weaponFacts(item({ twohanded: { value: true } }), {}).twoHanded, true);
  assert.equal(T.weaponFacts(null, null).offhand, false);
});

// ---------- Dual Wielder's second strike (Core p. 136) ----------
test("secondRoll: the first roll reversed; a Critical's table roll in its place; a double or 100 left to the system's new die", () => {
  assert.equal(T.secondRoll({ roll: 34 }), 43, "the book's own example");
  assert.equal(T.secondRoll({ roll: 5 }), 50);
  assert.equal(T.secondRoll({ roll: 10 }), 1);
  assert.equal(T.secondRoll({ roll: 90 }), 9);
  assert.equal(T.secondRoll({ roll: 33 }), null, "a double: the system rolls a new die");
  assert.equal(T.secondRoll({ roll: 100 }), null);
  assert.equal(T.secondRoll({ roll: 22, critRoll: 56 }), 56, "a Critical first strike: the Critical table's roll (the book's 56)");
  assert.equal(T.secondRoll({ roll: 34, critRoll: null }), 43);
  assert.equal(T.secondRoll({ roll: "x" }), null);
  assert.equal(T.secondRoll({}), null);
});

test("secondOpen: a second strike may follow only a hit the system offers it on, with the primary hand", () => {
  assert.equal(T.secondOpen({ canDualWield: true, hit: true }), true);
  assert.equal(T.secondOpen({ canDualWield: true, hit: false }), false, "only after a hit (Core p. 136)");
  assert.equal(T.secondOpen({ canDualWield: false, hit: true }), false);
  assert.equal(T.secondOpen({ canDualWield: true, hit: true, free: true }), false, "\"for your Action\": a free attack opens none");
  assert.equal(T.secondOpen({ canDualWield: true, hit: true, stray: true }), false, "a stray shot that hit a bystander opens none");
});

test("secondNote: the line tells the DM an NPC may strike again, with what, the roll, and the line that takes it", () => {
  const n = T.secondNote({ attacker: "Test Fencer", weapon: "Dagger", roll: 43 });
  assert.match(n, /Dual Wielder \(Core p\. 136\)/);
  assert.match(n, /Test Fencer may strike again with the Dagger/);
  assert.match(n, /reversed, 43/);
  assert.match(n, /"> Attack: Test Fencer on <token>, second strike"/);
  assert.match(n, /-10/);
  assert.match(n, /both strikes hit/);
  assert.match(T.secondNote({ attacker: "Orc", weapon: "Axe", roll: 56, crit: true }), /Critical table's roll, 56/);
  assert.match(T.secondNote({ attacker: "Orc", weapon: "Axe", roll: null }), /a new roll/);
});

test("secondNote: a PC's is their player's choice, by their card's button, and their Turn waits for it (#179, #195)", () => {
  const n = T.secondNote({ attacker: "Test Fencer", weapon: "Dagger", roll: 43, pc: true });
  assert.match(n, /^Dual Wielder \(Core p\. 136\): Test Fencer's player may strike again with the Dagger at a foe in reach that they pick, by the Dual Wield button/);
  assert.match(n, /their choice\. Test Fencer's Turn is not over/);
  assert.doesNotMatch(n, /> Attack:/, "never a line of the DM's");
  const fell = { attacker: "Test Fencer", weapon: "Dagger", roll: 43, down: "Orc 1", foes: ["Orc 2"] };   // (#221)
  assert.match(T.secondNote({ ...fell, pc: true }), /with the Dagger at another foe in reach that they pick \(Orc 2; Orc 1 is down\), by the Dual Wield button/);
  assert.match(T.secondNote(fell), /with the Dagger at another foe in reach \(Orc 2; Orc 1 is down\), the same roll reversed, 43/);
  assert.match(T.secondDown("Orc 1", ["Orc 2"]), /^Orc 1 is down, so no dice were rolled and your second strike is still yours\. Point at another foe in reach \(Orc 2\)/);
  assert.match(T.secondDown("Orc 1"), /No other foe is in reach\.$/);
  const late = T.secondNote({ attacker: "Test Fencer", weapon: "Dagger", roll: 43, pc: true, late: true });
  assert.match(late, /The tracker has moved on since the roll that Fortune changed: before the next one acts, wait for that strike/);
  assert.doesNotMatch(late, /is not over/);
  assert.match(T.secondNote({ attacker: "Orc", weapon: "Great Axe", roll: 43, rune: true }), /^Dual Wielder \(Core p\. 136; a Rune of Fury makes the one weapon count as two\): Orc may strike again with the Great Axe/);
});

test("secondAfter: the second strike's line, and the first strike's Advantage when it missed", () => {
  assert.match(T.secondAfter({ attacker: "Orc", hit: true }), /defences are at -10 until the start of its next Turn/);
  assert.doesNotMatch(T.secondAfter({ attacker: "Orc", hit: true }), /Advantage/);
  assert.match(T.secondAfter({ attacker: "Orc", hit: false, tookBack: 1 }), /the 1 Advantage the first strike gave goes too/);
  assert.doesNotMatch(T.secondAfter({ attacker: "Orc", hit: false, tookBack: 0 }), /goes too/);
});

test("advantageBack: what a missed second strike takes back of the first strike's gain (no gain unless both hit)", () => {
  assert.equal(T.advantageBack({ hit: false, gained: 1, now: 3 }), 1);
  assert.equal(T.advantageBack({ hit: false, gained: 1, now: 0 }), 0, "lost already (an opposed miss loses all)");
  assert.equal(T.advantageBack({ hit: true, gained: 1, now: 2 }), 0, "both hit: it stands");
  assert.equal(T.advantageBack({ hit: false, gained: 0, now: 2 }), 0);
  assert.equal(T.advantageBack({ hit: false, gained: 2, now: 1 }), 1, "never below 0");
});

test("heldModifier: the second strike's roll leaves out the first strike's Advantage (no Advantage unless both hit)", () => {
  assert.equal(T.heldModifier({ gained: 1, now: 1 }), -10);
  assert.equal(T.heldModifier({ gained: 2, now: 3 }), -20);
  assert.equal(T.heldModifier({ gained: 2, now: 1 }), -10, "only what it still holds");
  assert.equal(T.heldModifier({ gained: 0, now: 2 }), 0);
  assert.equal(T.heldModifier({}), 0);
  assert.equal(T.heldAdvantage({ gained: 1, now: 4 }), 1);
});

test("secondRefusal: why a second strike line did nothing", () => {
  assert.match(T.secondRefusal("talent", "Orc"), /Orc has no Dual Wielder talent/);
  assert.match(T.secondRefusal("offhand", "Orc"), /no weapon in its secondary hand/);
  assert.match(T.secondRefusal("first", "Orc"), /no first strike that hit this Turn/);
  assert.equal(T.secondRefusal("named", "Orc", { weapon: "Sword", hand: "Dagger" }), "the Sword is not in Orc's secondary hand: its second strike is with the Dagger (Core p. 136).");
  assert.match(T.secondRefusal("loaded", "Orc", { weapon: "Pistol" }), /the Pistol in Orc's secondary hand is not loaded/);
  assert.equal(T.secondRefusal("else", "Orc"), "");
});
