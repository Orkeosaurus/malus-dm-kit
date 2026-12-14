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
  assert.match(B.waitedLine("> Attack: Bandit 1 on Miri", 5), /has no result after 5 minutes .* Never send it again\.$/);
  assert.match(B.wakeLine({ moved: true, round: 2, turn: "Bandit 2" }), /and moved the tracker on\. Round 2\. It is Bandit 2's turn: play it\.$/);
  assert.ok(!B.wakeLine({ turn: "Bandit 2" }).includes("moved the tracker"));
  assert.match(B.wakeLine({ turn: "Bandit 2", acted: true }), /still Bandit 2's turn and its attack is made: end the turn with "> Combat: next"/);
  assert.equal(B.combatRefused('"> Combat: next" did nothing: no combat is running on Inn.'), true);
  assert.equal(B.combatRefused("Added to the combat: Bandit 3. Initiative order now: ..."), false);
});
