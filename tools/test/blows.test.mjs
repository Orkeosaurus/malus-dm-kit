// Tests for routine blows told by code (#88 Build 1, brief project-files/briefs/blows-by-code.md):
// malus-narrator/blows-engine.js, the rule that says a settled attack is routine and the words a run adds when it
// stops. Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/blows/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const B = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/blows-engine.js")).href);

// a plain hit on a PC who keeps most of their Wounds, both in the fight
const plain = { failed: false, refused: false, hit: true, unknown: false, crit: false, fumble: false, critWounds: 0, oops: 0, ward: false,
  atkWounds: 12, defWounds: 9, defPC: true, atkPC: false, after: 9, max: 14, conds: false, notes: 0, atkIn: true, defIn: true };

test("routineWhy: a plain hit and a plain miss are routine", () => {
  assert.equal(B.routineWhy(plain), null);
  assert.equal(B.routineWhy({ ...plain, hit: false, after: null }), null);
  assert.equal(B.routineWhy({ ...plain, defPC: false, atkPC: true, after: 1, max: 12, defWounds: 1 }), null);   // a foe's Wounds are no reason
});

test("routineWhy: every reason a result wakes the holder", () => {
  const cases = [
    [{ failed: true }, "the engine failed"],
    [{ refused: true }, "an order code refused"],
    [{ unknown: true }, "no damage number"],
    [{ crit: true }, "a Critical"],
    [{ fumble: true }, "a Fumble"],
    [{ critWounds: 1 }, "a Critical Wound"],
    [{ oops: 1 }, "an Oops!"],
    [{ ward: true }, "a Ward save"],
    [{ defWounds: 0, after: 0 }, "someone is at 0 Wounds"],
    [{ atkWounds: 0 }, "someone is at 0 Wounds"],
    [{ after: 4, max: 12, defWounds: 4 }, "a PC at a third of their Wounds or less"],
    [{ conds: true }, "a Condition came or went"],
    [{ notes: 1 }, "a note of its own"],
    [{ atkIn: false }, "a fighter is not in the fight on the tracker"],
    [{ defIn: false }, "a fighter is not in the fight on the tracker"],
    [{ atkPC: true }, "a fight between PCs"],
  ];
  for (const [change, why] of cases) assert.equal(B.routineWhy({ ...plain, ...change }), why, why);
  assert.equal(B.routineWhy(null), "no facts");
  assert.equal(B.routineWhy({ ...plain, after: 5, max: 14 }), null);          // 5 * 3 = 15 > 14: more than a third
  assert.equal(B.routineWhy({ ...plain, hit: false, unknown: true }), null);  // a miss needs no damage number
});

test("condKey: the same Conditions give the same key, a level counts", () => {
  assert.equal(B.condKey({ bleeding: 2, prone: true }), B.condKey({ prone: true, bleeding: 2 }));
  assert.notEqual(B.condKey({ bleeding: 1 }), B.condKey({ bleeding: 2 }));
  assert.equal(B.condKey(null), "");
});

test("blowData: the facts as data; a miss carries no part or Wounds", () => {
  const hit = B.blowData({ attacker: { name: "Bandit 2", tokenId: "a", pc: false }, defender: { name: "Miri", tokenId: "d", pc: true },
    hit: true, part: "left arm", lost: 4, before: 13, after: 9, max: 14, why: null });
  assert.equal(hit.routine, true);
  assert.deepEqual([hit.part, hit.lost, hit.after, hit.defender.pc], ["left arm", 4, 9, true]);
  const miss = B.blowData({ hit: false, part: "head", lost: 3, after: 2, why: "a Fumble" });
  assert.deepEqual([miss.routine, miss.why, miss.part, miss.lost, miss.after], [false, "a Fumble", "", 0, null]);
});

test("a run that stops names the lines not played, word for word, before the turn sheets", () => {
  const orders = [{ k: "attack", line: "> Attack: Bandit 1 on Miri" }, { k: "combat", line: "> Combat: next" },
    { k: "move", line: "> Move: Bandit 2 to Gundrik" }, { k: "attack", line: "> Attack: Bandit 2 on Gundrik" }];
  assert.deepEqual(B.unplayed(orders, 1), ["> Move: Bandit 2 to Gundrik", "> Attack: Bandit 2 on Gundrik"]);
  assert.equal(B.stopNote(orders, 3), "");
  const note = B.stopNote(orders, 0);
  assert.match(note, /not played and are dropped \(write the rest again\): > Combat: next \| > Move: Bandit 2 to Gundrik \| > Attack: Bandit 2 on Gundrik$/);
  const line = "Critical!\n[Turn sheets, from the DM Helper. x]";
  assert.equal(B.withNote(line, note), "Critical!" + note + "\n[Turn sheets, from the DM Helper. x]");
  assert.equal(B.withNote("plain", note), "plain" + note);
  assert.equal(B.withNote("plain", ""), "plain");
});

test("the lines code sends the holder: a wait run out, a foe to act, a Combat line that did nothing", () => {
  assert.match(B.waitedLine("> Attack: Bandit 1 on Miri", 5), /has no result after 5 minutes .* Never send it again\. If the story stops it before its target defends, the same line with ", called off" ends it\.$/);
  assert.match(B.wakeLine({ moved: true, round: 2, turn: "Bandit 2" }), /and moved the tracker on\. Round 2\. It is Bandit 2's turn: play it\. Tell only what happens now: a blow, shot or Blast already told is not told again\.$/);
  assert.ok(!B.wakeLine({ turn: "Bandit 2" }).includes("moved the tracker"));
  assert.match(B.wakeLine({ turn: "Bandit 2", acted: true }), /It is Bandit 2's turn, and its Action this Round is made: no second one\. End the turn with "> Combat: next"/);
  assert.equal(B.combatRefused('"> Combat: next" did nothing: no combat is running on Inn.'), true);
  assert.equal(B.combatRefused("Added to the combat: Bandit 3. Initiative order now: ..."), false);
});

// ---------- Build 2: the sheet-rolled attack is kept (decision 5) ----------
// a PC's attack rolled from the sheet on their own turn, at no target, the engine on, in a fight
const sheet = { engine: true, pc: true, attack: true, targets: 0, defending: false, reroll: false, fight: true, ownTurn: true };

test("sheetCase: a PC's own-turn attack from the sheet at no target is the case Build 2 keeps", () => {
  assert.equal(B.sheetCase(sheet), null);
});

test("sheetCase: everything else stays as it was, and says why", () => {
  const cases = [
    [{ engine: false }, "the fight engine is off"],
    [{ pc: false }, "not a PC"],
    [{ attack: false }, "not an attack"],
    [{ targets: 1 }, "the system has its target"],
    [{ defending: true }, "a defence"],
    [{ reroll: true }, "a reroll"],
    [{ fight: false }, "no fight on the PC's map"],
    [{ ownTurn: false }, "not the PC's turn"],
  ];
  for (const [change, why] of cases) assert.equal(B.sheetCase({ ...sheet, ...change }), why, why);
  assert.equal(B.sheetCase(null), "no facts");
});

const bandit = { id: "b1", name: "Bandit 1", foe: true }, thug = { id: "b2", name: "Thug", foe: true };
const lambert = { id: "p2", name: "Lambert", foe: false };

test("sheetFoe: one foe the player targets, else the only foe Engaged with the PC", () => {
  assert.deepEqual(B.sheetFoe({ targeted: [bandit], engaged: [thug] }), { pick: bandit, by: "target" });
  assert.deepEqual(B.sheetFoe({ targeted: [], engaged: [thug] }), { pick: thug, by: "engaged" });
  assert.deepEqual(B.sheetFoe({ engaged: [lambert, thug] }), { pick: thug, by: "engaged" });   // a PC Engaged too is no foe
});

test("sheetFoe: nobody Engaged yet, the one foe in reach of a melee attack", () => {
  assert.deepEqual(B.sheetFoe({ beside: [thug] }), { pick: thug, by: "beside" });
  assert.deepEqual(B.sheetFoe({ beside: [bandit, thug] }), { could: ["Bandit 1", "Thug"], why: "beside" });
  assert.deepEqual(B.sheetFoe({ engaged: [bandit, thug], beside: [thug] }).why, "many", "the Engaged ones come first");
  assert.match(B.sheetFact({ pc: "Miri", why: "beside", could: ["Bandit 1", "Thug"] }), /Could be meant: Bandit 1 or Thug, each in Miri's reach\./);
  assert.match(B.sheetFact({ pc: "Miri", why: "none", near: ["Thug 6 yd"] }), /targets none \(nearest: Thug 6 yd\)\. Code resolved/);
});

test("sheetFoe: none or more than one, and who could be meant", () => {
  assert.deepEqual(B.sheetFoe({ engaged: [bandit, thug] }), { could: ["Bandit 1", "Thug"], why: "many" });
  assert.deepEqual(B.sheetFoe({ engaged: [] }), { could: [], why: "none" });
  assert.deepEqual(B.sheetFoe({ engaged: [lambert] }), { could: [], why: "none" });
  assert.deepEqual(B.sheetFoe(), { could: [], why: "none" });
  // what the player targets wins over the Engaged ones, even when it is not one foe: their pointing is the fact
  assert.deepEqual(B.sheetFoe({ targeted: [lambert], engaged: [thug] }), { could: ["Lambert"], why: "targets" });
  assert.deepEqual(B.sheetFoe({ targeted: [bandit, thug], engaged: [thug] }), { could: ["Bandit 1", "Thug"], why: "targets" });
});

test("sheetFact: the one fact the DM gets with the roll, never a choice made for the PC", () => {
  const many = B.sheetFact({ pc: "Gundrik", why: "many", could: ["Bandit 1", "Bandit 2", "Thug"] });
  assert.match(many, /^ \(From the sheet on Gundrik's turn, at no target\. Could be meant: Bandit 1, Bandit 2 or Thug, each Engaged with Gundrik\./);
  assert.match(many, /Code resolved nothing yet: when their player targets one foe \(T\), this same roll becomes the attack on it\. Ask which foe they mean and have them target it; ask for no second roll and no Reroll\.\)$/);   // #170
  assert.match(B.sheetFact({ pc: "Miri", why: "none" }), /Could be meant: no foe, as Miri is Engaged with none and targets none\./);
  assert.match(B.sheetFact({ pc: "Miri", why: "targets", could: ["Lambert"] }), /Could be meant: Lambert, whom Miri's player targets now \(code takes only one foe targeted\)\./);
  assert.match(B.sheetFact({ pc: "Miri", why: "refused", at: "Thug", by: "engaged", refusal: "Miri is Engaged with Thug: no ranged attack without a Pistol (Core p. 161)." }),
    /At Thug, the only foe Engaged with Miri, but Miri is Engaged with Thug: no ranged attack without a Pistol \(Core p\. 161\)\. Code resolved/);
  assert.match(B.sheetFact({ pc: "Miri", why: "failed", at: "Thug", by: "target", error: "no message" }),
    /At Thug, the foe Miri's player targets, but code could not set the attack up \(no message\)\. Code resolved nothing: read the roll as one you did not call\.\)$/);
  for (const why of ["many", "none", "targets", "refused", "failed"]) {
    const t = B.sheetFact({ pc: "Miri", why, could: ["Thug"], at: "Thug", by: "engaged", refusal: "x.", error: "y" });
    assert.ok(!/Miri (attacks|swings|shoots|aims)/.test(t), `${why}: says nothing Miri does`);
  }
});
