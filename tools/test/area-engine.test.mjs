// Areas, the pure parts (dm-kit/voice/foundry-module/malus-narrator/area-engine.js, issue #178 Build 1): the size of an
// area, who stands in a circle, a line or a wall, a random vortex, how long an area lasts, the words.
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "../../dm-kit/voice/foundry-module/malus-narrator/area-engine.js";
import { caught as blastCaught } from "../../dm-kit/voice/foundry-module/malus-narrator/blast-engine.js";

// a 2-yard grid at 100 px a square: 50 px a yard; at(col, row) is the middle of a square
const PX = 50;
const tok = (name, col, row, o = {}) => ({ id: name.toLowerCase(), name, x: col * 100, y: row * 100, w: 1, h: 1, size: 100, elevation: 0, ...o });
const at = (col, row) => ({ x: col * 100 + 50, y: row * 100 + 50 });
const names = (list) => list.map((x) => x.name);

test("the yards in the system's words, a spell's halved, a prayer's not (Core p. 238)", () => {
  assert.equal(A.yardsIn("AoE (8 Yards)"), 8);
  assert.equal(A.yardsIn("45 yards"), 45);
  assert.equal(A.yardsIn(12), 12);
  assert.equal(A.yardsIn("Special"), null);
  assert.equal(A.yardsIn("4 miles"), 7040);
  assert.equal(A.radiusOf({ kind: "spell", yards: 8 }), 4);
  assert.equal(A.radiusOf({ kind: "prayer", yards: 4 }), 4);
  assert.ok(A.isArea("AoE (8 Yards)") && A.isArea("4", true) && !A.isArea("1"));
  assert.ok(A.isInstant("Instant") && A.isInstant("Immediate") && !A.isInstant("4 Rounds"));
});

test("a circle takes in whoever has a square whose middle is in it, nearest first", () => {
  const c = A.inside({ shape: A.circle(at(5, 5), 4), pxPerYard: PX, tokens: [tok("Far", 9, 5), tok("Edge", 7, 5), tok("Near", 6, 5), tok("Middle", 5, 5), tok("Corner", 7, 7)] });
  assert.deepEqual(names(c.hit), ["Middle", "Near", "Edge"]);
  assert.deepEqual(c.hit.map((x) => x.yards), [0, 2, 4]);
});

test("a big creature is in when any of its squares is, a small one by its own middle, a flier by its height", () => {
  const big = tok("Troll", 7, 5, { w: 2, h: 2 }), rat = tok("Rat", 5, 5, { w: 0.5, h: 0.5 }), high = tok("Harpy", 5, 5, { elevation: 5 }), low = tok("Bat", 5, 5, { elevation: 3 });
  assert.deepEqual(names(A.inside({ shape: A.circle(at(5, 5), 4), pxPerYard: PX, tokens: [big, rat, high, low] }).hit), ["Rat", "Bat", "Troll"]);
});

test("the hidden are marked, those behind a wall kept apart", () => {
  const c = A.inside({ shape: A.circle(at(5, 5), 4), pxPerYard: PX, tokens: [tok("Spy", 6, 5, { hidden: true }), tok("Cook", 5, 6)], blocked: (a, b) => b.y > a.y });
  assert.deepEqual(c.hit, [{ id: "spy", name: "Spy", yards: 2, hidden: true }]);
  assert.deepEqual(names(c.sheltered), ["Cook"]);
});

test("a Blast weapon and a spell judge the same token the same way", () => {
  const tokens = [tok("A", 6, 5), tok("B", 7, 6), tok("C", 8, 5, { w: 2, h: 2 }), tok("D", 5, 5, { hidden: true })];
  for (const r of [1, 2, 3, 4, 5, 6]) {
    assert.deepEqual(blastCaught({ point: at(5, 5), rating: r, tokens, pxPerYard: PX }), A.inside({ shape: A.circle(at(5, 5), r), tokens, pxPerYard: PX }));
  }
  assert.deepEqual(blastCaught({ point: null, rating: 3, tokens }), { hit: [], sheltered: [] });
});

test("a line from the caster through the target to the end of the range: everyone on it, in order", () => {
  const line = A.lineThrough(at(0, 5), at(3, 5), 14, PX, 1);
  assert.deepEqual(line.to, { x: 50 + 14 * PX, y: 550 });
  const c = A.inside({ shape: line, pxPerYard: PX, tokens: [tok("Last", 7, 5), tok("Past", 9, 5), tok("First", 2, 5), tok("Beside", 3, 6), tok("Second", 4, 5)] });
  assert.deepEqual(names(c.hit), ["First", "Second", "Last"]);
  assert.deepEqual(c.hit.map((x) => x.yards), [4, 8, 14]);
});

test("a wall stands across the caster's line, a yard deep, and turns with the wheel", () => {
  const w = A.wallAcross(at(5, 9), at(5, 5), 8, PX);
  assert.ok(Math.abs(w.from.y - 550) < 1e-6 && Math.abs(w.to.y - 550) < 1e-6);
  assert.equal(Math.round(Math.abs(w.to.x - w.from.x)), 400);
  assert.equal(w.half, 0.5);
  const turned = A.wallAcross(at(5, 9), at(5, 5), 8, PX, 90);
  assert.ok(Math.abs(turned.from.x - 550) < 1e-6);
  assert.ok(A.crosses(at(5, 7), at(5, 3), w, PX), "a walk through it");
  assert.ok(!A.crosses(at(5, 7), at(5, 6), w, PX), "a walk that stops short of it");
  assert.ok(!A.crosses(at(9, 7), at(9, 3), w, PX), "a walk around its end");
  assert.ok(!A.crosses(at(5, 7), at(5, 7), w, PX), "no walk at all");
});

test("a walk through a circle is seen even when it ends outside", () => {
  const c = A.circle(at(5, 5), 2);
  assert.ok(A.crosses(at(1, 5), at(9, 5), c, PX));
  assert.ok(!A.crosses(at(1, 9), at(9, 9), c, PX));
});

test("one spot for several names: the middle when all fit, else the first", () => {
  assert.deepEqual(A.spotFor([at(4, 5), at(6, 5)], 4, PX), at(5, 5));
  assert.deepEqual(A.spotFor([at(1, 5), at(9, 5)], 4, PX), at(1, 5));
  assert.deepEqual(A.spotFor([at(2, 2)], 4, PX), at(2, 2));
});

test("towards a point as far as the yards allow", () => {
  assert.deepEqual(A.towards(at(0, 0), at(2, 0), 10, PX), at(2, 0));
  assert.deepEqual(A.towards(at(0, 0), at(9, 0), 4, PX), { x: 250, y: 50 });
});

test("a random vortex: 1 ends it, 5 stays, the rest goes its way on the map", () => {
  assert.ok(A.vortexStep({ d10: 1, yards: 11, at: at(5, 5), pxPerYard: PX }).ends);
  assert.deepEqual(A.vortexStep({ d10: 5, yards: 11, at: at(5, 5), pxPerYard: PX }).at, at(5, 5));
  assert.deepEqual(A.vortexStep({ d10: 2, yards: 4, at: at(5, 5), pxPerYard: PX }).at, { x: 550, y: 350 });
  assert.deepEqual(A.vortexStep({ d10: 4, yards: 4, at: at(5, 5), pxPerYard: PX }).at, { x: 750, y: 550 });
  assert.match(A.vortexStep({ d10: 7, yards: 9, at: at(5, 5), pxPerYard: PX }).words, /9 yards south$/);
  assert.ok(A.onMap({ x: 5, y: 5 }, { x: 0, y: 0, width: 10, height: 10 }) && !A.onMap({ x: 11, y: 5 }, { x: 0, y: 0, width: 10, height: 10 }));
});

test("how long: the system's words, the overcast's number, none", () => {
  assert.deepEqual(A.timeOf("4 Rounds"), { n: 4, unit: "round" });
  assert.deepEqual(A.timeOf("4 Rounds", 8), { n: 8, unit: "round" });
  assert.deepEqual(A.timeOf("35 minutes"), { n: 35, unit: "minute" });
  assert.equal(A.timeOf("Special"), null);
  assert.equal(A.timeOf("Until sunrise"), null);
});

test("an area cast in Round 3 for 4 Rounds sees the ends of Rounds 3 to 6", () => {
  const fight = { id: "c", round: 3 }, ends = A.endsFor({ n: 4, unit: "round" }, { combat: fight });
  assert.deepEqual(ends, { combat: "c", last: 6 });
  assert.equal(A.endsNow(ends, { combat: { id: "c", round: 6 }, done: 5 }).over, false);
  assert.equal(A.endsNow(ends, { combat: { id: "c", round: 7 }, done: 6 }).over, true);
  assert.equal(A.leftWords(ends, { combat: fight }), "4 Rounds left");
  assert.equal(A.leftWords(ends, { combat: { id: "c", round: 6 } }), "1 Round left");
});

test("the fight ends first: the Rounds left go on by the clock, and back on a new tracker", () => {
  const clock = A.endsNow({ combat: "c", last: 6, seen: 4 }, { combat: null, worldTime: 100 });
  assert.deepEqual(clock, { ends: { time: 130, rounds: true }, over: false });
  assert.equal(A.endsNow(clock.ends, { worldTime: 130 }).over, true);
  assert.deepEqual(A.endsNow(clock.ends, { combat: { id: "d", round: 1 }, worldTime: 110 }).ends, { combat: "d", last: 2 });
  assert.equal(A.leftWords(clock.ends, { worldTime: 110 }), "2 Rounds left");
  assert.equal(A.endsNow(null, {}).over, false);
  assert.deepEqual(A.endsFor({ n: 3, unit: "minute" }, { combat: { id: "c", round: 2 }, worldTime: 0 }), { time: 180 });
});

test("who counts: allies, enemies, the living, the Undead, a Lore's own wizards", () => {
  const foe = { same: false, side: false, disposition: 1, talents: ["Arcane Magic (Beasts)"] }, me = { same: true, side: true, disposition: -1 };
  const bones = { side: true, disposition: -1, undead: true }, folk = { side: false, disposition: 0 };
  assert.ok(A.counts("enemies", foe) && !A.counts("allies", foe) && A.counts("allies", me));
  assert.ok(!A.counts("enemies", folk) && !A.counts("allies", folk), "a neutral is neither");
  assert.ok(!A.counts("others", me) && !A.counts("living", bones) && A.counts("undead", bones) && A.counts("unholy", { daemonic: true }));
  assert.ok(!A.counts("not:beasts", foe) && A.counts("not:life", foe) && A.counts(null, foe));
  assert.ok(A.counts(["allies", "others"], bones) && !A.counts(["allies", "others"], me));
});

test("the words", () => {
  assert.match(A.foundText({ where: "4 yards round Lambert", names: ["Lambert"], friends: ["Goblin"], hidden: ["Spy"], sheltered: ["Cook"] }),
    /own side caught in it too: Goblin\. .*Cook\. Hidden in it, no player was told, left to you: Spy\./);
  assert.match(A.foundText({ names: [] }), /Nobody stands in it/);
  assert.equal(A.spotLabel({ spell: "Blast" }), "Blast: click where it lands");
  assert.equal(A.caughtLabel({ spell: "Dome", names: ["Riki", "Anna"] }), "Dome: apply it (inside: Riki and Anna)");
  assert.equal(A.underMouse({ names: ["Anna"], yards: 50, range: 45 }), "Out of range: 50 of 45 yards");
  assert.equal(A.underMouse({ names: ["Anna", "Otto"], yards: 5, range: 45 }), "Anna\nOtto");
});
