// Tests for "two tokens never share a square" (token stacking, issue #106; brief project-files/briefs/token-stacking.md,
// "How to check it worked"): the one rule and the engine's plan in dm-kit/foundry/placement.js, the narrator module's
// pure half (stack-engine.js), its hooks against Foundry mocks (stack.js) and the practice player's "beside" square.
// The real check is dm-kit/build-test/token-stacking/test-stacking.mjs in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const P = require(path.join(ROOT, "dm-kit/foundry/placement.js"));
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const E = await import(pathToFileURL(path.join(M, "stack-engine.js")).href);
const PE = await import(pathToFileURL(path.join(M, "practice-engine.js")).href);

const S = 100, GRID = { square: true, size: S, x: 0, y: 0 };
// a token on square (i, j), `size` squares across; x, y its centre
const tok = (id, i, j, more = {}) => { const n = more.size ?? 1; return { id, name: more.name ?? id, x: i * S + n * S / 2, y: j * S + n * S / 2, w: n * S, h: n * S, ...more }; };

// ---------------------------------------------------------------- the rule
test("the rule on squares: the same square is stacked, a neighbour is not", () => {
  assert.equal(P.stacked(tok("a", 3, 3), tok("b", 3, 3), GRID), true);
  assert.equal(P.stacked(tok("a", 3, 3), tok("b", 4, 3), GRID), false);
  assert.equal(P.stacked(tok("a", 3, 3), tok("b", 4, 4), GRID), false, "a corner neighbour");
  assert.equal(P.stacked(tok("a", 3, 3), tok("a", 3, 3), GRID), false, "a token is not stacked on itself");
});

test("a 2 by 2 token and a token on any of its four squares are stacked; one beside it is not", () => {
  const horse = tok("h", 2, 2, { size: 2 });
  for (const [i, j] of [[2, 2], [3, 2], [2, 3], [3, 3]]) assert.equal(P.stacked(horse, tok("a", i, j), GRID), true, `${i},${j}`);
  for (const [i, j] of [[1, 2], [4, 3], [2, 4], [4, 4]]) assert.equal(P.stacked(horse, tok("a", i, j), GRID), false, `${i},${j}`);
});

test("a token smaller than a square takes the whole square it stands in", () => {
  const cat = { id: "c", name: "cat", x: 320, y: 330, w: 50, h: 50 };        // in a corner of square 3,3
  assert.deepEqual(P.squaresOf(cat, GRID), ["3,3"]);
  assert.equal(P.stacked(cat, tok("a", 3, 3), GRID), true);
  assert.equal(P.stacked(cat, { id: "d", name: "rat", x: 380, y: 370, w: 50, h: 50 }, GRID), true, "two small ones in one square");
  assert.equal(P.stacked(cat, tok("a", 2, 3), GRID), false);
});

test("on a map with no squares it is the check's measure: centres closer than 0.6 of the two half widths added", () => {
  const a = { id: "a", x: 500, y: 500, w: 100, h: 100 };
  assert.equal(P.stacked(a, { id: "b", x: 555, y: 500, w: 100, h: 100 }, null), true, "55 px apart, the measure is 60");
  assert.equal(P.stacked(a, { id: "b", x: 565, y: 500, w: 100, h: 100 }, null), false);
  assert.equal(P.stacked(a, { id: "b", x: 580, y: 500, w: 200, h: 200 }, null), true, "a big one: the measure is 90");
});

test("the exceptions: a body, a gone token, a rider with its mount and anyone on a vehicle are not stacked; a PC who is down is", () => {
  const pc = tok("pc", 3, 3, { pc: true });
  assert.equal(P.stacked(pc, tok("b", 3, 3, { body: true }), GRID), false, "a dead foe's body");
  assert.equal(P.stacked(pc, tok("g", 3, 3, { gone: true }), GRID), false, "one that went out");
  assert.equal(P.stacked(tok("rider", 3, 3, { rides: "horse" }), tok("horse", 3, 3, { size: 2 }), GRID), false, "a rider and its mount");
  assert.equal(P.stacked(tok("other", 3, 3), tok("horse", 3, 3, { size: 2 }), GRID), true, "someone else on the horse's square");
  assert.equal(P.stacked(pc, tok("cart", 3, 3, { vehicle: true, size: 2 }), GRID), false, "someone on a cart");
  assert.equal(P.stacked(tok("down", 3, 3, { pc: true, body: true }), tok("n", 3, 3), GRID), true, "a PC who is down still takes their square");
  assert.equal(P.takesSquare(tok("down", 3, 3, { pc: true, body: true })), true);
});

// ---------------------------------------------------------------- who steps aside
test("who steps aside: the NPC off a PC, the later of two NPCs, nobody for two PCs or a PC on a hidden NPC until it is shown", () => {
  const pc = tok("pc", 3, 3, { pc: true }), pc2 = tok("pc2", 3, 3, { pc: true }), n1 = tok("n1", 3, 3), n2 = tok("n2", 3, 3);
  const hid = tok("gob", 3, 3, { hidden: true });
  assert.equal(P.stackPlan(n1, pc).step.id, "n1");
  assert.equal(P.stackPlan(pc, n1, ["pc"]).step.id, "n1", "even when the PC is the one who arrived");
  assert.equal(P.stackPlan(n1, n2, ["n1"]).step.id, "n1", "the one that just arrived");
  assert.equal(P.stackPlan(n1, n2, ["n2"]).step.id, "n2");
  assert.equal(P.stackPlan(pc, pc2).kind, "pcs");
  assert.equal(P.stackPlan(pc, hid).kind, "hidden");
  assert.deepEqual([P.stackPlan(pc, hid, [], ["gob"]).kind, P.stackPlan(pc, hid, [], ["gob"]).step.id], ["npc", "gob"], "shown: it steps first");
});

test("an animal in harness, or a bearer at a vehicle's handles, never steps aside: the other does (#131)", () => {
  const horse = tok("horse", 3, 3, { fixed: true }), man = tok("man", 3, 3), pc = tok("pc", 3, 3, { pc: true });
  assert.equal(P.stackPlan(horse, man, ["horse"]).step.id, "man", "though the team is the one that came");
  assert.equal(P.stackPlan(man, horse, ["horse"]).step.id, "man");
  assert.equal(P.stackPlan(pc, horse).kind, "pcs", "nor does a player's token move for it: both stay");
});

test("someone aboard a vehicle keeps their seat: the other steps aside; two held by vehicles both stay, and nobody is told (#131)", () => {
  const man = tok("coachman", 3, 3, { aboard: "coach" }), horse = tok("horse", 3, 3), pc = tok("pc", 3, 3, { pc: true }), team = tok("team", 3, 3, { fixed: true });
  assert.equal(P.stackPlan(man, horse, ["coachman"]).step.id, "horse", "though they are the one that came (PC run 3: the coachman was stepped off)");
  assert.equal(P.stackPlan(pc, man).kind, "pcs");
  assert.equal(P.stackPlan(man, team).kind, "held");
  assert.equal(P.stackPlan(tok("h1", 3, 3, { fixed: true, pc: true }), tok("h2", 3, 3, { fixed: true, pc: true })).kind, "held", "a player's own two horses in harness: nobody is told to step off (PC run 4)");
  assert.equal(P.stackPlan(man, tok("b", 3, 3, { aboard: "cart" }), ["b"]).kind, "held");
  assert.deepEqual(eng([man, team]).unstack({ arrived: ["coachman"] }), { moved: [], pcs: [], hidden: [], stuck: [] });
});

// ---------------------------------------------------------------- the engine's plan
// one room 10 squares wide and 6 high with a wall down the middle (a closed door in it), on squares
const W = (x1, y1, x2, y2, more = {}) => ({ c: [x1, y1, x2, y2], move: true, sight: true, door: 0, ds: 0, ...more });
const roomWalls = () => [W(0, 0, 1000, 0), W(0, 0, 0, 600), W(1000, 0, 1000, 600), W(0, 600, 1000, 600),
  W(500, 0, 500, 200), W(500, 200, 500, 300, { door: 1, ds: 0, name: "the door" }), W(500, 300, 500, 600)];
const eng = (tokens, more = {}) => P.prepare({ bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: roomWalls(), tokens,
  rooms: [{ name: "west room", at: { x: 250, y: 300 } }, { name: "east room", at: { x: 750, y: 300 } }], grid: GRID, ...more });
const onSquare = p => Math.abs((p.x - 50) / S - Math.round((p.x - 50) / S)) < 1e-6 && Math.abs((p.y - 50) / S - Math.round((p.y - 50) / S)) < 1e-6;

test("an NPC on a PC's square steps to the nearest free square in the same room, on a square; the PC is never moved", () => {
  const e = eng([tok("pc", 4, 2, { pc: true, name: "Gundrik" }), tok("n", 4, 2, { name: "Bandit 2" })]);
  assert.equal(e.stacks().length, 1);
  const plan = e.unstack({ arrived: ["n"] });
  assert.equal(plan.moved.length, 1);
  const m = plan.moved[0];
  assert.equal(m.name, "Bandit 2");
  assert.equal(m.on, "Gundrik");
  assert.ok(onSquare(m.to), JSON.stringify(m.to));
  assert.ok(m.to.x < 500, "it stays west of the wall, though the square east of it is as near");
  assert.equal(m.n, 1);
  assert.match(m.how, /^stepped one square (north|south|west|north-west|south-west)$/);
  assert.match(m.words, /west room/);
  const pc = e.tokens().find(t => t.id === "pc");
  assert.deepEqual([pc.x, pc.y], [450, 250]);
  assert.equal(e.stacks().length, 0, "cleared");
});

test("the plan: two NPCs give the later one; two PCs and a PC on a hidden NPC move nobody; shown, the NPC steps", () => {
  let e = eng([tok("a", 2, 2, { name: "Bandit 1" }), tok("b", 2, 2, { name: "Bandit 2" })]);
  assert.deepEqual(e.unstack({ arrived: ["a"] }).moved.map(m => m.id), ["a"]);
  e = eng([tok("p1", 2, 2, { pc: true, name: "Gundrik" }), tok("p2", 2, 2, { pc: true, name: "Lambert" })]);
  let plan = e.unstack({ arrived: ["p2"] });
  assert.deepEqual([plan.moved.length, plan.pcs.length], [0, 1]);
  assert.deepEqual([plan.pcs[0].a.name, plan.pcs[0].b.name], ["Gundrik", "Lambert"]);
  e = eng([tok("p1", 2, 2, { pc: true, name: "Gundrik" }), tok("g", 2, 2, { hidden: true, name: "Goblin 2" })]);
  plan = e.unstack({ arrived: ["p1"] });
  assert.deepEqual([plan.moved.length, plan.hidden.length], [0, 1]);
  assert.deepEqual([plan.hidden[0].pc.name, plan.hidden[0].npc.name], ["Gundrik", "Goblin 2"]);
  plan = e.unstack({ showing: ["g"] });
  assert.deepEqual(plan.moved.map(m => m.id), ["g"]);
});

test("three on one square: both NPCs end on squares of their own", () => {
  const e = eng([tok("pc", 2, 2, { pc: true }), tok("a", 2, 2), tok("b", 2, 2)]);
  const plan = e.unstack({});
  assert.equal(plan.moved.length, 2);
  assert.equal(e.stacks().length, 0);
  const at = e.tokens().map(t => `${t.x},${t.y}`);
  assert.equal(new Set(at).size, 3);
});

test("no free ground within 10 squares: the token stays and the plan says so", () => {
  // the west room (5 by 6 squares) full of people; the door is shut, so the east room is out of reach
  const crowd = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) crowd.push(tok(`c${i}${j}`, i, j));
  const e = eng([...crowd, tok("late", 2, 2, { name: "Latecomer" })]);
  const plan = e.unstack({ arrived: ["late"] });
  assert.equal(plan.moved.length, 0);
  assert.equal(plan.stuck.length, 1);
  assert.equal(plan.stuck[0].name, "Latecomer");
  assert.match(plan.stuck[0].why, /no free ground within 10 squares/);
});

test("in a fight a foe that steps aside keeps in reach of the one it is Engaged with, when a square allows", () => {
  // the foe at 2,2 on a PC; it is Engaged with another PC at 3,3 (south-east). Free neighbours are all round;
  // those next to 3,3 are 3,2 and 2,3 (and 1,x are not)
  const e = eng([tok("pc", 2, 2, { pc: true }), tok("foe", 2, 2), tok("ally", 3, 3, { pc: true })]);
  const plan = e.unstack({ arrived: ["foe"], keep: { foe: ["ally"] } });
  const to = plan.moved[0].to;
  assert.ok(Math.max(Math.abs(to.x - 350), Math.abs(to.y - 350)) <= 100, `beside the one it fights: ${JSON.stringify(to)}`);
});

test("skycraft (mounts #111 Build 3): the air and the ground share; people aboard one craft share; two in the air do not", () => {
  assert.equal(P.stacked(tok("griffon", 3, 3, { up: true }), tok("bandit", 3, 3), GRID), false, "a flier over a foe on the ground");
  assert.equal(P.stacked(tok("g1", 3, 3, { up: true }), tok("g2", 3, 3, { up: true }), GRID), true, "two fliers on one square");
  assert.equal(P.stacked(tok("gyro", 3, 3, { vehicle: true, up: true }), tok("balloon", 3, 3, { vehicle: true }), GRID), false, "a craft over one landed");
  assert.equal(P.stacked(tok("gyro", 3, 3, { vehicle: true }), tok("balloon", 3, 3, { vehicle: true }), GRID), true, "two crafts on the ground");
  assert.equal(P.stacked(tok("a", 3, 3, { aboard: "b1" }), tok("b", 3, 3, { aboard: "b1" }), GRID), false, "two aboard one balloon");
  assert.equal(P.stacked(tok("a", 3, 3, { aboard: "b1" }), tok("b", 3, 3, { aboard: "b2" }), GRID), true);
  const e = eng([tok("griffon", 2, 2, { up: true }), tok("foe", 6, 2)]);
  assert.deepEqual(e.free({ x: 250, y: 250 }, 1), [], "one placed new stands on the ground, under the flier");
  const g = e.tokens().find(t => t.id === "griffon");
  assert.deepEqual(e.free({ x: 650, y: 250 }, 1, { ignore: new Set(["griffon"]), mover: g }), [], "the flier over the foe");
});

test("the engine's free(): a body does not block a placement, and a rider goes with its mount", () => {
  const e = eng([tok("corpse", 2, 2, { body: true }), tok("horse", 6, 2, { size: 2 }), tok("rider", 6, 2, { rides: "horse" })]);
  assert.deepEqual(e.free({ x: 250, y: 250 }, 1), [], "on the body's square");
  const rider = e.tokens().find(t => t.id === "rider");
  assert.deepEqual(e.free({ x: 650, y: 250 }, 1, { ignore: new Set(["rider"]), mover: rider }), [], "the rider on its own mount");
  assert.match(e.free({ x: 650, y: 250 }, 1).join(), /on horse/, "anyone else is on the horse");
  assert.equal(e.findings().filter(f => /on /.test(f.why.join())).length, 0, "and check lists neither");
});

// ---------------------------------------------------------------- the module's pure half
test("a player's drop: refused on a token they can see, allowed on a hidden one, a body, a neighbour", () => {
  const me = tok("me", 3, 3, { pc: true });
  const seen = (t, on = true) => ({ ...t, seen: on });
  assert.deepEqual(E.dropVerdict(P, me, [seen(tok("h", 3, 3, { name: "Hildric Venbruck" }))], GRID), { refuse: "Hildric Venbruck" });
  assert.equal(E.refusedLine("Hildric Venbruck"), "Hildric Venbruck is standing there.");
  assert.deepEqual(E.dropVerdict(P, me, [seen(tok("g", 3, 3, { name: "Goblin 2", hidden: true }), false)], GRID), { ok: true, hidden: "Goblin 2" });
  assert.deepEqual(E.dropVerdict(P, me, [seen(tok("g", 3, 3, { name: "Lurker" }), false)], GRID), { ok: true, hidden: "Lurker" }, "out of this player's sight");
  assert.deepEqual(E.dropVerdict(P, me, [seen(tok("b", 3, 3, { body: true }))], GRID), { ok: true, hidden: null });
  assert.deepEqual(E.dropVerdict(P, me, [seen(tok("n", 4, 3)), seen(tok("c", 3, 3, { vehicle: true, size: 2 }))], GRID), { ok: true, hidden: null });
  assert.deepEqual(E.dropVerdict(P, me, [seen(tok("p", 3, 3, { pc: true, name: "Lambert" }))], GRID), { refuse: "Lambert" }, "another PC too");
});

test("the lines the DM and the players get", () => {
  const m = { name: "Bandit 2", on: "Gundrik", how: "stepped one square east", words: "by the hearth", why: "no free ground within 10 squares" };
  assert.equal(E.asideLine(m), "Bandit 2 was on Gundrik's square and stepped one square east, by the hearth.");
  assert.equal(E.hiddenLine("Gundrik", "Goblin 2"), "Gundrik has stopped on the square where Goblin 2 is hidden.");
  assert.equal(E.youAndLine("Lambert"), "You and Lambert are on the same square: one of you step off.");
  assert.match(E.stuckLine(m), /Bandit 2 is on Gundrik's square and could not step aside \(no free ground within 10 squares\)/);
  assert.match(E.pcsLine("Gundrik", "Lambert"), /Gundrik and Lambert are on the same square: neither was moved/);
  assert.equal(E.leftWords({ pcs: [], stuck: [] }), "", "a fight's start names nothing when all is clear");
  assert.equal(E.leftWords(undefined), "");
  assert.match(E.leftWords({ pcs: [{ a: { name: "Gundrik" }, b: { name: "Lambert" } }], stuck: [m] }), /^ Still on one square: Gundrik and Lambert .*; Bandit 2 on Gundrik/);
});

test("what is drawn on top: a PC above every NPC, the living above a body, a rider above its mount, anyone above a cart", () => {
  const order = [{ vehicle: true }, { body: true }, { mount: true }, {}, { pc: true }].map(E.sortFor);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.equal(new Set(order).size, 5);
  assert.equal(E.sortFor({ pc: true, body: true }), E.SORT.pc, "a PC who is down is still drawn on top");
});

test("the route named in a practice night's note", () => {
  assert.equal(E.routeOf({ user: { name: "Claude", isGM: true } }), "a move by the DM's own tools");
  assert.equal(E.routeOf({ user: { name: "Dustin", isGM: true }, made: true }), "a token made by the Gamemaster's hand");
  assert.equal(E.routeOf({ user: { name: "Sable" } }), "a move by a player");
  assert.equal(E.routeOf({ opts: { malusNpc: "routine" }, user: { name: "Dustin", isGM: true } }), "a move by the Scene Maker (routine)");
});

// ---------------------------------------------------------------- the practice player's "beside"
test("besideOf: the side the mover comes from; a taken neighbour is skipped for the free one nearest the mover", () => {
  assert.deepEqual(PE.besideOf(500, 300, 300, 300, 100), { x: 400, y: 300 });
  const taken = set => c => set.has(`${c.x},${c.y}`);
  assert.deepEqual(PE.besideOf(500, 300, 300, 300, 100, taken(new Set())), { x: 400, y: 300 });
  const got = PE.besideOf(500, 300, 300, 300, 100, taken(new Set(["400,300"])));
  assert.ok([[400, 200], [400, 400]].some(([x, y]) => got.x === x && got.y === y), JSON.stringify(got));
  const all = new Set();
  for (const i of [200, 300, 400]) for (const j of [200, 300, 400]) all.add(`${i},${j}`);
  assert.equal(PE.besideOf(500, 300, 300, 300, 100, taken(all)), null, "all eight taken");
});

// ---------------------------------------------------------------- the hooks, against Foundry mocks
const notes = [];
const me = { id: "u1", name: "Sable", isGM: false, isSelf: true, active: true };
const sceneOf = (tokens) => {
  const scene = { id: "s1", name: "The High Road", grid: { type: 1, size: S }, flags: {}, getFlag: () => undefined };
  const list = tokens.map(t => ({ width: 1, height: 1, flags: {}, hidden: false, parent: scene, ...t }));
  scene.tokens = Object.assign(list, { get: id => list.find(t => t.id === id) });
  return scene;
};
globalThis.game = { user: me, users: { get: () => me, find: () => null, filter: () => [], activeGM: null }, world: { id: "malus" }, combats: [],
  actors: { get: id => ({ pcA: { type: "character", hasPlayerOwner: true }, npcA: { type: "npc" }, cartA: { type: "vehicle" } })[id] ?? null },
  scenes: { get: () => null }, socket: { on() {}, emit() {} }, settings: { get: () => "" } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info: (t) => notes.push(t) } };
const { _test: T, wouldRefuse, battleMap, dataOf } = await import(pathToFileURL(path.join(M, "stack.js")).href);
T.setRule(P);

test("preMoveToken: a player's move that ends on a visible token is refused with one line; only the end counts", () => {
  const scene = sceneOf([{ id: "mine", name: "Miri", actorId: "pcA", x: 100, y: 100 }, { id: "h", name: "Hildric Venbruck", actorId: "npcA", x: 300, y: 100 },
    { id: "g", name: "Goblin 2", actorId: "npcA", x: 500, y: 100, hidden: true }]);
  const mine = scene.tokens.get("mine");
  notes.length = 0;
  assert.equal(T.onPreMove(mine, { destination: { x: 300, y: 100 } }), false);
  assert.deepEqual(notes, ["Hildric Venbruck is standing there."]);
  assert.equal(wouldRefuse(mine, { x: 300, y: 100 }), "Hildric Venbruck");
  // through Hildric to the square beyond: the destination of this stretch is his square, the end is past it
  assert.equal(T.onPreMove(mine, { destination: { x: 300, y: 100 }, pending: { waypoints: [{ x: 400, y: 100 }] } }), undefined);
  assert.equal(T.onPreMove(mine, { destination: { x: 500, y: 100 } }), undefined, "a hidden NPC's square is allowed");
  assert.equal(T.onPreMove(mine, { destination: { x: 200, y: 100 } }), undefined, "a free square");
  assert.equal(notes.length, 1, "nothing more was said");
});

test("the Gamemaster's hand is never refused; a travel map, a town map and the GM screen are left alone", () => {
  const scene = sceneOf([{ id: "mine", name: "Miri", actorId: "pcA", x: 100, y: 100 }, { id: "h", name: "Hildric", actorId: "npcA", x: 300, y: 100 }]);
  game.user = { ...me, isGM: true };
  try { assert.equal(T.onPreMove(scene.tokens.get("mine"), { destination: { x: 300, y: 100 } }), undefined); } finally { game.user = me; }
  assert.equal(battleMap(scene), true);
  assert.equal(battleMap({ ...scene, flags: { world: { travel: { m: [] } } } }), false);
  assert.equal(battleMap({ ...scene, flags: { world: { sceneMaker: { town: true } } } }), false);
  assert.equal(battleMap({ ...scene, name: "GM Screen (player side)" }), false);
  const travel = sceneOf([{ id: "mine", name: "Miri", actorId: "pcA", x: 100, y: 100 }, { id: "h", name: "Hildric", actorId: "npcA", x: 300, y: 100 }]);
  travel.flags = { world: { travel: { m: [] } } };
  assert.equal(T.onPreMove(travel.tokens.get("mine"), { destination: { x: 300, y: 100 } }), undefined);
});

test("preUpdateToken is only the fall-back: once preMoveToken has fired in this window it judges nothing", () => {
  const scene = sceneOf([{ id: "mine", name: "Miri", actorId: "pcA", x: 100, y: 100 }, { id: "h", name: "Hildric", actorId: "npcA", x: 300, y: 100 }]);
  const mine = scene.tokens.get("mine");
  T.hooks.preMove = 0;
  assert.equal(T.onPreUpdate(mine, { x: 300 }), false, "no preMoveToken in this Foundry: the plain change is judged");
  assert.equal(T.onPreUpdate(mine, { hidden: true }), undefined);
  T.onPreMove(mine, { destination: { x: 200, y: 100 } });
  assert.equal(T.onPreUpdate(mine, { x: 300 }), undefined);
});

test("a token as the rule sees it: a vehicle, a rider's mount, a walk's end held while it plays", () => {
  const scene = sceneOf([{ id: "r", name: "Rider", actorId: "npcA", x: 100, y: 100, flags: { wfrp4e: { mount: "m" } } },
    { id: "m", name: "Horse", actorId: "npcA", x: 100, y: 100, width: 2, height: 2 }, { id: "c", name: "Cart", actorId: "cartA", x: 400, y: 100 },
    { id: "w", name: "Walker", actorId: "npcA", x: 100, y: 400, movement: { state: "pending", pending: { waypoints: [{ x: 300, y: 400 }, { x: 500, y: 400 }] } } }]);
  assert.equal(dataOf(scene.tokens.get("r")).rides, "m");
  assert.equal(dataOf(scene.tokens.get("c")).vehicle, true);
  assert.deepEqual([dataOf(scene.tokens.get("w")).x, dataOf(scene.tokens.get("w")).y], [550, 450], "the end of its walk");
  assert.equal(dataOf(scene.tokens.get("m")).w, 200);
});

test("a rider's mount as WFRP4e 10.1.2 keeps it: on the rider's actor, a token of this scene or the mount's actor", () => {
  const mount = (m) => ({ system: { status: { mount: m } } });
  const scene = sceneOf([{ id: "h", name: "Horse", actorId: "horseA", x: 100, y: 100 }, { id: "r1", name: "By token", actorId: "npcA", x: 100, y: 100 },
    { id: "r2", name: "By actor", actorId: "npcA", x: 100, y: 100 }, { id: "r3", name: "On foot", actorId: "npcA", x: 100, y: 100 },
    { id: "r4", name: "Elsewhere", actorId: "npcA", x: 100, y: 100 }]);
  const set = (id, m) => { scene.tokens.get(id).actor = mount(m); };
  set("r1", { id: "x", mounted: true, isToken: true, tokenData: { scene: scene.id, token: "h" } });
  set("r2", { id: "horseA", mounted: true, isToken: false, tokenData: { scene: "", token: "" } });
  set("r3", { id: "horseA", mounted: false, isToken: false, tokenData: { scene: "", token: "" } });
  set("r4", { id: "x", mounted: true, isToken: true, tokenData: { scene: "another scene", token: "h" } });
  assert.deepEqual(["r1", "r2", "r3", "r4"].map((id) => dataOf(scene.tokens.get(id)).rides), ["h", "h", null, null]);
});

test("the draw order sticks: whatever rank Foundry writes to a token's picture, the token's kind is added", () => {
  const scene = sceneOf([{ id: "p", name: "PC", actorId: "pcA", x: 100, y: 100 }, { id: "n", name: "Bandit", actorId: "npcA", x: 300, y: 100 }]);
  const pic = (id, rank) => { const td = scene.tokens.get(id); td.sort = rank; return { document: td, mesh: { sort: rank } }; };
  const pc = pic("p", 1), npc = pic("n", 5);
  T.drawOrder(pc); T.drawOrder(npc);
  assert.ok(pc.mesh.sort > npc.mesh.sort, "a PC above an NPC of a higher rank");
  pc.mesh.sort = 0; npc.mesh.sort = 8;                       // Foundry writes new ranks
  assert.deepEqual([pc.mesh.sort, npc.mesh.sort], [E.SORT.pc, 8]);
  pc.mesh.sort = pc.mesh.sort;                               // a read written back is not counted twice
  assert.equal(pc.mesh.sort, E.SORT.pc);
});

test("a token stands where it is saved, not where a window last drew it", () => {
  const scene = sceneOf([{ id: "p", name: "PC", actorId: "pcA", x: 500, y: 600 }]);
  scene.tokens.get("p")._source = { x: 600, y: 600 };        // the walk's end is saved; this window never played it
  assert.deepEqual([dataOf(scene.tokens.get("p")).x, dataOf(scene.tokens.get("p")).y], [650, 650]);
});

// mounts #111 Build 1: a rider stands on every square of its mount (placement.js pairUp)
test("a rider stands on all its mount's squares: a drop on any of them is a drop on the rider too", () => {
  const horse = { id: "h", name: "horse", x: 300, y: 300, w: 200, h: 200 };
  const rider = { id: "r", name: "rider", x: 250, y: 250, w: 100, h: 100, rides: "h" };
  const [r2, h2] = P.pairUp([rider, horse]);
  assert.deepEqual([r2.x, r2.y, r2.w, r2.h], [300, 300, 200, 200]);
  assert.equal(h2, horse);
  assert.equal(P.stacked(r2, tok("a", 3, 3), GRID), true, "the horse's far square holds its rider too");
  assert.equal(P.stacked(r2, h2, GRID), false, "a rider and its mount share");
  // a drop judged at a new place: the rider's corner goes there with its mount's size
  const [moved] = P.pairUp([{ ...rider, x: 650, y: 250 }, horse], "r");
  assert.deepEqual([moved.x, moved.y, moved.w, moved.h], [700, 300, 200, 200]);
  assert.deepEqual(P.pairUp([{ id: "x", x: 1, y: 1, w: 100, h: 100, rides: "gone" }])[0].x, 1, "a mount not on the map: as it is");
});
