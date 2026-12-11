// Tests for a Fortune spend after the hit has landed (practice night slips #105, brief
// project-files/briefs/practice-night-slips.md, part B): malus-narrator/late-spend.js, the pure parts, and the
// engine's line for a held hit (fight.js resultLine). The Foundry glue (the menu hook, the give-back, the roll not
// sent) is proved in the PC step (dm-kit/build-test/practice-slips/). Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const L = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/late-spend.js")).href);
const F = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/fight.js")).href);

test("lateSpend: a landed hit gives back Fortune for a reroll, takes back Corruption for a Dark Deal; not landed, nothing", () => {
  assert.deepEqual(L.lateSpend({ applied: true, kind: "fortune" }), { fortune: 1, words: L.TOO_LATE });
  assert.deepEqual(L.lateSpend({ applied: true, kind: "dark deal" }), { corruption: -1, words: L.TOO_LATE_DARK });
  assert.equal(L.lateSpend({ applied: false, kind: "fortune" }), null);
  assert.equal(L.lateSpend({ applied: false, kind: "dark deal" }), null);
  assert.equal(L.lateSpend({ applied: true, kind: null }), null);
  assert.match(L.TOO_LATE, /^Too late: that hit had already landed, so this changes nothing\. Your Fortune point is back\.$/);
});

test("spendKind: read from the sheet", () => {
  assert.equal(L.spendKind({ fortuneDrop: 1 }), "fortune");
  assert.equal(L.spendKind({ corruptionRise: 1 }), "dark deal");
  assert.equal(L.spendKind({ fortuneDrop: 0, corruptionRise: 0 }), null);
  assert.equal(L.spendKind({ fortuneDrop: -1 }), null);
});

test("lateFact: the fact for the DM, nothing to act on", () => {
  const f = L.lateFact({ pc: "Lambert (Tutorial)", what: "reroll", kind: "fortune" });
  assert.match(f, /^\[Fight, from the DM Helper\.\] Lambert \(Tutorial\)'s Fortune reroll came after the hit had landed: nothing changed, the point is back\./);
  assert.match(L.lateFact({ pc: "X", what: "+1 SL" }), /X's \+1 SL came after/);
  assert.match(L.lateFact({ pc: "X", kind: "dark deal" }), /X's Dark Deal came after/);
});

test("menuBlocked: only the spend entries, only on a landed defence", () => {
  for (const n of ["Use Fortune to Reroll", "Fortune: Add +1 SL", "Use a Fortune point to add +1 SL", "Dark Deal (+1 Corruption)"]) {
    assert.equal(L.menuBlocked(n, { at: 1 }), true, n);
    assert.equal(L.menuBlocked(n, null), false, n);
  }
  assert.equal(L.menuBlocked("Apply Damage", { at: 1 }), false);
  assert.equal(L.menuBlocked("Delete", { at: 1 }), false);
});

test("settledRoll: a reroll of a landed defence is the engine's, any other roll is not", () => {
  const now = 1000000;
  assert.equal(L.settledRoll({ reroll: true, landedHere: true, now }), true);
  assert.equal(L.settledRoll({ reroll: false, landedHere: true, now }), false);
  assert.equal(L.settledRoll({ reroll: true, landed: { at: now - 8000, skill: "Dodge" }, skill: "Dodge", defending: true, now }), true);
  // a fresh Dodge (falling rocks) rerolled a minute later is no defence of that hit: it goes to the DM
  assert.equal(L.settledRoll({ reroll: true, landed: { at: now - 60000, skill: "Dodge" }, skill: "Dodge", defending: false, now }), false);
  assert.equal(L.settledRoll({ reroll: true, landed: { at: now - 8000, skill: "" }, skill: "Dodge", defending: true, now }), false);
  assert.equal(L.settledRoll({ reroll: true, landed: { at: now - 8000, skill: "Dodge", hid: "h1" }, hids: ["h1"], now }), true);
  assert.equal(L.settledRoll({ reroll: true, landed: { at: now - 8000, skill: "Dodge" }, skill: "Perception", defending: true, now }), false);
  assert.equal(L.settledRoll({ reroll: true, landed: { at: now - L.LANDED_MS - 1, skill: "Dodge" }, skill: "Dodge", defending: true, now }), false);
  assert.equal(L.settledRoll({ reroll: true, landed: null, now }), false);
});

test("resultLine: a held hit that landed ends with the fixed sentence; a hit never held, or a miss, does not", () => {
  const hit = { attacker: "Goblin", defender: "Hero", weapon: "Spear", atk: { roll: 12, target: 40, sl: 3 }, def: { how: "Dodge", roll: 70, target: 40, sl: -3 },
    winner: "attacker", diff: 6, hit: { loc: "head", damage: 11, wounds: 8, before: 12, after: 4 }, crits: [], oops: [], notes: [], advantage: {}, round: 1 };
  assert.ok(F.resultLine({ ...hit, held: true }).endsWith(L.PASSED));
  assert.ok(!F.resultLine(hit).includes(L.PASSED));
  assert.ok(!F.resultLine({ ...hit, held: true, winner: "defender", hit: null }).includes(L.PASSED));
});
