// Tests for driven vehicles in a fight, the pure half (#131, Build 2): malus-narrator/vehicle-wreck-engine.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as V from "../../dm-kit/voice/foundry-module/malus-narrator/vehicle-drive.js";
import * as W from "../../dm-kit/voice/foundry-module/malus-narrator/vehicle-wreck-engine.js";

const S = 100;
const box = (x, y, w, h) => ({ x: x * S, y: y * S, w: w * S, h: h * S });
const sq = (b) => [b.x / S, b.y / S, b.w / S, b.h / S];
const spec = (name) => V.vehicleOf(name);

test("a collision: Toughness Bonus and the tens of its Wounds, and the Move of whoever ran into the other", () => {
  assert.equal(W.ratingOf({ tb: 5, wounds: 30 }), 8);
  assert.equal(W.ratingOf({ tb: 5, wounds: 29 }), 7, "the tens of its CURRENT Wounds");
  assert.equal(W.ratingOf({ tb: 3, wounds: 12 }), 4);
  assert.equal(W.ramDamage({ rating: 8, move: 5 }), 13, "the brief's light wagon behind draught horses");
  // both big: each takes the other's rating and the Move of the one that hit; the drivers' tests move both the same way
  assert.deepEqual(W.bothTake({ hitter: 8, struck: 11, move: 5 }), { hitter: 16, struck: 13 });
  assert.deepEqual(W.bothTake({ hitter: 8, struck: 11, move: 5, net: 3 }), { hitter: 19, struck: 16 });
  assert.deepEqual(W.bothTake({ hitter: 1, struck: 2, move: 4, net: -9 }), { hitter: 0, struck: 0 }, "never below nothing");
});

test("the parts a player may aim at, and the DM's words for them", () => {
  assert.deepEqual(W.partsOf(spec("Coach")).map((p) => p.id), ["harness", "wheels", "seats", "cargo"]);
  assert.deepEqual(W.partsOf(spec("Handcart")).map((p) => p.id), ["wheels", "cargo"], "people push it: no harness, no seats");
  assert.deepEqual(W.partsOf(spec("Chair")), [{ id: "seats", label: "at the seat and its poles" }], "carried: no wheels, and one part to aim at");
  assert.equal(W.partOf("traces", spec("Coach")), "harness");
  assert.equal(W.partOf("wheel", spec("Cart")), "wheels");
  assert.equal(W.partOf("axle", spec("Cart")), "wheels");
  assert.equal(W.partOf("seating", spec("Cart")), "seats");
  for (const w of ["shafts", "poles", "seat"]) assert.equal(W.partOf(w, spec("Small Litter")), "seats", w);
  assert.equal(W.partOf("shafts", spec("Cart")), "harness");
  assert.equal(W.partOf("wheels", spec("Chair")), null, "it has none");
  assert.equal(W.partOf("roof", spec("Coach")), null);
});

test("what a Critical at a part does", () => {
  assert.deepEqual(W.critEffect(spec("Light Wagon"), "harness", { moving: true }), { key: "loose", team: "off" });
  assert.deepEqual(W.critEffect(spec("Light Wagon"), "harness", { moving: false }), { key: "stands", team: "off" }, "standing still, it stays where it is");
  assert.deepEqual(W.critEffect(spec("Light Wagon"), "wheels"), { key: "wheels", harm: "broken", tips: false });
  assert.deepEqual(W.critEffect(spec("Cart"), "wheels"), { key: "wheels", harm: "broken", tips: true }, "two wheels: over it goes");
  assert.deepEqual(W.critEffect(spec("Coach"), "seats"), { key: "half" });
  assert.deepEqual(W.critEffect(spec("Coach"), "cargo"), { key: "half" });
  assert.deepEqual(W.critEffect(spec("Chair"), "seats"), { key: "half", harm: "broken" }, "a carrying pole breaks, and it drops");
  assert.equal(W.critEffect(spec("Coach"), null), null, "a Critical at nothing in particular");
  assert.equal(W.halfOf(11), 5);
  assert.equal(W.halfOf(1), 1, "never nothing");
});

test("bows, crossbows and handguns do nothing to the wood of a land vehicle; a cannon, a bomb and an axe do", () => {
  for (const group of ["bow", "crossbow", "blackpowder", "sling"]) assert.equal(W.harmless({ group }), true, group);
  for (const group of ["engineering", "explosives", "throwing", "basic", "", null]) assert.equal(W.harmless({ group }), false, String(group));
  assert.equal(W.harmless({ group: "blackpowder", blast: true }), false, "a Blast");
  assert.equal(W.harmless({ group: "bow", fire: true }), false, "a burning arrow is fire");
});

test("cover aboard, and a miss that hits the vehicle instead", () => {
  assert.deepEqual(["Cart", "Coach", "Light Wagon", "Medium Wagon", "Heavy Wagon", "Chair", "Handcart"].map((n) => W.coverOf(spec(n))), [0, -10, -10, -20, -20, 0, 0]);
  assert.equal(W.coverCatches({ cover: -10, sl: 0, hit: false }), true);
  assert.equal(W.coverCatches({ cover: -10, sl: -2, hit: false }), true);
  assert.equal(W.coverCatches({ cover: -10, sl: -3, hit: false }), false);
  assert.equal(W.coverCatches({ cover: -10, sl: 0, hit: true }), false);
  assert.equal(W.coverCatches({ cover: 0, sl: -1, hit: false }), false, "a cart hides nobody");
});

test("dice: the crash's, the fire's, a jump's yards, a leap aboard", () => {
  assert.equal(W.lessTB(9, 5), 4);
  assert.equal(W.lessTB(3, 5), 1, "never less than 1");
  assert.equal(W.burnOf({ die: 6, level: 1 }), 6, "no Toughness taken off: the wood is the fuel");
  assert.equal(W.burnOf({ die: 6, level: 3 }), 8);
  assert.deepEqual(W.leapTest({ matched: true }), { skill: "Athletics", difficulty: "challenging" });
  assert.deepEqual(W.leapTest({ matched: false }), { skill: "Athletics", difficulty: "hard" }, "20 harder from standing still");
  assert.deepEqual(W.jumpTest(), { skill: "Athletics", difficulty: "average" });
  assert.equal(W.STEADY.difficulty, "hard", "the driver's -20 Drive");
});

test("a frightened animal: struck by fire, or hurt past half its Wounds, by its Bestial trait, unless it is trained for it", () => {
  const wild = ["Bestial", "Skittish"], calm = ["Bestial", "Trained (Broken, Drive)"];
  assert.equal(W.frightOf({ traits: wild, fire: true }), "fire");
  assert.equal(W.frightOf({ traits: wild, before: 20, after: 9, max: 20 }), "half");
  assert.equal(W.frightOf({ traits: wild, before: 20, after: 10, max: 20 }), null, "half exactly is not past half");
  assert.equal(W.frightOf({ traits: wild, before: 9, after: 4, max: 20 }), null, "once, as it goes past");
  assert.equal(W.frightOf({ traits: wild, before: 9, after: 0, max: 20 }), null);
  assert.equal(W.frightOf({ traits: calm, fire: true }), null);
  assert.equal(W.frightOf({ traits: ["Construct"], fire: true }), null, "no beast");
});

test("Out of Control: a Round on its old driver's turn, once a Round, until its Rounds run out", () => {
  const l = W.looseNow({ n: 2, pace: "trot", yards: 18, combat: "c1", round: 3, driver: "d1", why: "mishap" });
  assert.deepEqual(l, { n: 2, pace: "trot", yards: 18, combat: "c1", last: 3, driver: "d1", why: "mishap" });
  const due = (o) => W.looseDue(l, { combat: "c1", round: 4, turn: "d1", driverIn: true, ...o });
  assert.equal(due(), true);
  assert.equal(due({ round: 3 }), false, "not in the Round it broke away on the driver's own turn");
  assert.equal(due({ turn: "x" }), false, "on somebody else's turn");
  assert.equal(due({ turn: "x", driverIn: false }), true, "its old driver has no turn any more: as the Round begins");
  assert.equal(due({ combat: "c2" }), false);
  assert.equal(W.looseDue(null, { combat: "c1", round: 4 }), false);
  // broke away on another's turn, before the driver's own this Round: that turn counts
  assert.equal(W.looseDue(W.looseNow({ n: 2, pace: "walk", yards: 12, combat: "c1", round: 3, driver: "d1", began: false }), { combat: "c1", round: 3, turn: "d1", driverIn: true }), true);
  assert.deepEqual(W.looseAfter(l, { round: 4 }), { loose: { ...l, n: 1, last: 4 }, strikes: false });
  assert.deepEqual(W.looseAfter({ ...l, n: 1 }, { round: 5 }).strikes, true, "the last of its Rounds: it strikes something");
  assert.equal(W.looseAfter(l, { round: 4, struck: true }).strikes, true);
  assert.equal(W.strikes("walk"), "damaged");
  assert.equal(W.strikes("trot"), "crash");
  assert.equal(W.strikes("run"), "crash");
});

test("a runaway goes straight on as it faces, over what is small, up to what is solid, never onto anyone at its end", () => {
  const light = spec("Light Wagon"), from = box(10, 10, 3, 2), run = (o) => W.straightOn({ box: from, spec: light, face: "e", yards: 12, team: 2, S, ...o });
  let r = run({});
  assert.deepEqual([sq(r.box), r.hit, r.over.length, r.yards], [[16, 10, 3, 2], null, 0, 12]);
  r = run({ tokens: [{ name: "Barrel cart", id: "b", box: box(18, 10, 2, 2), solid: true }] });   // its team's noses stand at 15
  assert.deepEqual([r.box.x / S, r.hit.kind, r.hit.id], [13, "token", "b"]);
  r = run({ walls: [{ c: [1700, 0, 1700, 4000], move: 20 }] });
  assert.deepEqual([r.box.x / S, r.hit.kind], [12, "wall"]);
  r = run({ bounds: { x: 0, y: 0, w: 1800, h: 4000 } });
  assert.deepEqual([r.box.x / S, r.hit.kind], [13, "edge"]);
  r = run({ tokens: [{ name: "Goblin", id: "g", box: box(17, 10, 1, 1), solid: false }] });
  assert.deepEqual([r.box.x / S, r.hit, r.over.map((t) => t.id)], [12, null, ["g"]], "it would have ended on the goblin: it stops short of its square, and the goblin is in its way");
  r = run({ yards: 30, tokens: [{ name: "Goblin", id: "g", box: box(17, 10, 1, 1), solid: false }] });
  assert.deepEqual([r.box.x / S, r.over.map((t) => t.id)], [25, ["g"]], "over it and on");
  r = run({ tokens: [{ name: "Wall of barrels", id: "b", box: box(15, 10, 1, 2), solid: true }] });
  assert.deepEqual([r.box.x / S, r.yards, r.hit.id], [10, 0, "b"], "no room at all: it strikes where it stands");
});

test("the way to run someone down: straight at them, until the front touches", () => {
  const light = spec("Light Wagon"), from = box(10, 10, 3, 2), way = (target, o = {}) => W.ramWay({ box: from, spec: light, face: "e", team: 2, S, target, ...o });
  let r = way(box(20, 10, 1, 1));
  assert.deepEqual([r.path.map((p) => [p.x / S, p.y / S]), r.face, r.box.x / S], [[[15, 10]], "e", 15], "team noses at 20");
  r = way(box(15, 11, 1, 1));
  assert.deepEqual([r.path, r.box.x / S], [[], 10], "right in front of the horses already");
  assert.equal(way(box(11, 12, 1, 1)), null, "beside it, not in its path");
  assert.equal(way(box(11, 10, 1, 1)), null, "someone on it");
  r = way(box(10, 2, 2, 2), { face: "n", box: box(10, 10, 2, 3), team: 0 });
  assert.deepEqual([r.path.map((p) => [p.x / S, p.y / S]), r.face], [[[10, 4]], "n"]);
  r = way(box(20, 13, 1, 1));
  assert.ok(r && r.face === "e" && r.path[0].y / S > 10, "a little to the side: it swings that way");
});

test("the panel's buttons: a runaway, a target in the path, a vehicle aimed at", () => {
  const ops = (v) => W.buttons([v]).map((b) => b.op);
  assert.deepEqual(ops({ id: "v", name: "Coach", aboard: true, loose: true }), ["vjump", "vhand"]);
  assert.deepEqual(ops({ id: "v", name: "Coach", aboard: true, loose: true, reins: "other" }), ["vjump"], "somebody else has the reins");
  assert.deepEqual(ops({ id: "v", name: "Coach", aboard: true, loose: true, reins: "me", tried: true }), ["vjump"], "once a turn");
  assert.deepEqual(ops({ id: "v", name: "Coach", aboard: true, reins: "me", ram: { id: "g", name: "Goblin" } }), ["vram"]);
  assert.equal(W.buttons([{ id: "v", name: "Coach", aboard: true, reins: "me", ram: { id: "g", name: "Goblin" } }])[0].label, "Run down Goblin");
  const aim = W.buttons([{ id: "v", name: "Coach", parts: W.partsOf(spec("Coach")), aim: "wheels" }]);
  assert.deepEqual([aim[0].op, aim[0].options.map((o) => o.id), aim[0].label], ["vaim", ["", "harness", "wheels", "seats", "cargo"], "Aim"]);
  assert.match(aim[0].title, /at the wheels/);
  assert.deepEqual(ops({ id: "v", name: "Coach", aboard: true }), []);
});
