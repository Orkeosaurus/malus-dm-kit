// Tests for Furious Assault by code (#179, brief project-files/briefs/one-more-strike.md): malus-narrator/furious-engine.js,
// what opens the extra attack (Core p. 138), what pays for it, the words the DM gets and why a line is refused. The fight
// itself on a small Foundry is one-more-strike.test.mjs. Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/fight-rules/test-one-more-strike.mjs in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/furious-engine.js")).href);

test("paysWith: 1 Advantage first, then the Move while it is there", () => {
  assert.deepEqual(E.paysWith({ advantage: 2, move: true }), ["advantage", "move"]);
  assert.deepEqual(E.paysWith({ advantage: 0, move: true }), ["move"]);
  assert.deepEqual(E.paysWith({ advantage: 1 }), ["advantage"]);
  assert.deepEqual(E.paysWith({}), []);
});

test("recordAfter: a melee hit opens it, for that Turn, and once", () => {
  assert.equal(E.recordAfter(null, { turn: "c|2|a", melee: true, hit: false }), null, "a miss");
  assert.equal(E.recordAfter(null, { turn: "c|2|a", melee: false, hit: true }), null, "a shot");
  const d = E.recordAfter(null, { turn: "c|2|a", melee: true, hit: true, item: "w1" });
  assert.deepEqual(d, { turn: "c|2|a", at: "c|2|a", used: false, item: "w1" });
  assert.equal(E.recordAfter(d, { turn: "c|2|a", melee: true, hit: false }), d, "a later miss this Turn leaves it open");
  const used = E.recordAfter(d, { turn: "c|2|a", melee: true, hit: true, spent: true });
  assert.equal(used.used, true);
  assert.equal(E.recordAfter(used, { turn: "c|2|a", melee: true, hit: true }), used, "once a Round: a further hit opens none");
  assert.equal(E.recordAfter(used, { turn: "c|3|a", melee: true, hit: true }).used, false, "the next Round");
  assert.equal(E.recordAfter(d, { turn: "c|3|a", melee: true, hit: false }), null, "an earlier Turn's is over");
});

test("recordAfter: a hit Fortune made after the tracker moved on is its own Turn's, open while the tracker stands where it does now", () => {
  const late = { turn: "c|2|a", at: "c|2|b", melee: true, hit: true, item: "w1" };
  assert.deepEqual(E.recordAfter(null, late), { turn: "c|2|a", at: "c|2|b", used: false, item: "w1" });
  const d = E.recordAfter(null, { turn: "c|2|a", melee: true, hit: true, item: "w1" });
  assert.equal(E.recordAfter(d, late).at, "c|2|b");
  const used = E.recordAfter(d, { turn: "c|2|a", spent: true });
  assert.equal(E.recordAfter(used, late), used, "once a Round all the same");
});

test("furiousNote: an NPC's says the line and each way to pay; nothing to pay with says nothing", () => {
  const both = E.furiousNote({ attacker: "Orc 1", pays: ["advantage", "move"] });
  assert.match(both, /^Furious Assault \(Core p\. 138\): Orc 1 may make one extra attack now at a foe in reach, for 1 Advantage: "> Attack: Orc 1 on <token>, furious assault"; or for its Move: the same with ", by move"/);
  assert.match(both, /goes nowhere until its next Turn/);
  assert.match(both, /once a Round, or leave it\.$/);
  const adv = E.furiousNote({ attacker: "Orc 1", pays: ["advantage"] });
  assert.match(adv, /for 1 Advantage \(it has no Move to give\)/);
  assert.doesNotMatch(adv, /by move/);
  assert.match(E.furiousNote({ attacker: "Orc 1", pays: ["move"] }), /for its Move \(it has no Advantage\): "> Attack: Orc 1 on <token>, furious assault"/);
  assert.equal(E.furiousNote({ attacker: "Orc 1", pays: [] }), "");
});

test("furiousNote: a PC's is their player's choice, and their Turn waits for it", () => {
  const n = E.furiousNote({ attacker: "Test Slayer", pays: ["advantage", "move"], pc: true });
  assert.match(n, /Test Slayer's player may make one extra attack now, once a Round, for 1 Advantage or the Move\. It is their choice/);
  assert.match(n, /Test Slayer's Turn is not over/);
  assert.doesNotMatch(n, /> Attack:/, "the DM never writes it");
  assert.match(n, /in words instead: "> Test for Test Slayer: Attack on <token>, furious assault" \(1 Advantage\), with ", by move" the Move/);
  const move = E.furiousNote({ attacker: "Test Slayer", pays: ["move"], pc: true });
  assert.match(move, /for the Move\..*in words instead: "> Test for Test Slayer: Attack on <token>, furious assault" \(the Move\)\.\)/);
  assert.match(E.furiousNote({ attacker: "Test Slayer", pays: ["move"], pc: true, late: true }), /The tracker has moved on since the roll that Fortune changed: before the next one acts, wait for that attack/);
});

test("furiousWhy and payOf: Advantage first, the Move when the line says so or nothing else is left", () => {
  const ok = { talent: true, struck: true, pays: ["advantage", "move"] };
  assert.equal(E.furiousWhy(ok), null);
  assert.equal(E.payOf(ok), "advantage");
  assert.equal(E.payOf({ ...ok, byMove: true }), "move");
  assert.equal(E.payOf({ pays: ["move"] }), "move");
  assert.equal(E.furiousWhy({ ...ok, talent: false }), "talent");
  assert.equal(E.furiousWhy({ ...ok, used: true }), "used");
  assert.equal(E.furiousWhy({ ...ok, struck: false }), "struck");
  assert.equal(E.furiousWhy({ ...ok, melee: false }), "ranged");
  assert.equal(E.furiousWhy({ ...ok, pays: [] }), "pay");
  assert.equal(E.furiousWhy({ ...ok, pays: ["advantage"], byMove: true }), "pay");
  assert.equal(E.payOf({ pays: ["advantage"], byMove: true }), null);
});

test("furiousRefusal: each reason in the book's words", () => {
  assert.match(E.furiousRefusal("talent", "Orc"), /Orc has no Furious Assault talent/);
  assert.match(E.furiousRefusal("used", "Orc"), /once a Round/);
  assert.match(E.furiousRefusal("struck", "Orc"), /no melee hit this Turn/);
  assert.match(E.furiousRefusal("ranged", "Orc", { weapon: "Bow" }), /the Bow is no melee weapon/);
  assert.match(E.furiousRefusal("pay", "Orc"), /no Advantage and no Move to give/);
  assert.match(E.furiousRefusal("pay", "Orc", { pays: ["advantage"] }), /without "by move" it costs 1 Advantage/);
  assert.match(E.furiousRefusal("two", "Orc"), /one line for each/);
  assert.equal(E.furiousRefusal("else", "Orc"), "");
  assert.equal(E.furiousName("move"), "Furious Assault for the Move");
});
