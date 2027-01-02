// Tests for "a player's character cannot be moved past its combat move" (issue #115; brief
// project-files/briefs/combat-move-limit.md, "How to check it worked"): the pure half (move-limit-engine.js) and the
// glue's hooks (move-limit.js) against Foundry mocks. The real check is
// dm-kit/build-test/move-limit/test-move-limit.mjs in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const E = await import(MOD("move-limit-engine.js"));
const R = await import(MOD("npc-rules.js"));

// ---------------------------------------------------------------- who is held (decisions A and B)
const move = (more = {}) => ({ fight: true, battleMap: true, pc: true, gm: false, claude: false, ownPC: false, method: "dragging", ...more });

test("a player's own move of their PC in a fight on a battle map is held, by any method", () => {
  for (const method of ["dragging", "keyboard", "api", "hud", "config", "paste", undefined]) assert.equal(E.held(move({ method })), "player", String(method));
});

test("never out of a fight, off a battle map, or for a token that is no PC's", () => {
  assert.equal(E.held(move({ fight: false })), null);
  assert.equal(E.held(move({ battleMap: false })), null);
  assert.equal(E.held(move({ pc: false })), null);
  assert.equal(E.held(null), null);
});

test("an undo is never held: it gives the yards back", () => {
  assert.equal(E.held(move({ method: "undo" })), null);
  assert.equal(E.held(move({ gm: true, ownPC: true, method: "undo" })), null);
});

test("a Gamemaster's window is held only for the PC played from it, moved by hand", () => {
  assert.equal(E.held(move({ gm: true })), null, "another player's PC under the GM's hand");
  assert.equal(E.held(move({ gm: true, ownPC: true, method: "dragging" })), "gm-own");
  assert.equal(E.held(move({ gm: true, ownPC: true, method: "keyboard" })), "gm-own");
  assert.equal(E.held(move({ gm: true, ownPC: true, method: "api" })), null, "a tool or code: #110's guard, not this one");
  assert.equal(E.held(move({ gm: true, ownPC: true, method: "dragging", claude: true })), null, "the hidden Claude login");
});

// ---------------------------------------------------------------- the limit (decision C)
const al = (facts) => R.allowance({ movement: 4, ...facts });

test("the limit is the Run distance", () => {
  assert.deepEqual(E.limitOf(al()), { limit: 16, base: 16, bonus: 0, why: null });
  assert.equal(E.limitOf(R.allowance({ movement: 3 })).limit, 12);
  assert.equal(E.limitOf(al({ stride: true })).limit, 24);
});

test("Conditions cut it as they cut an NPC's", () => {
  assert.equal(E.limitOf(al({ conditions: ["stunned"] })).limit, 8);
  assert.equal(E.limitOf(al({ conditions: ["prone"] })).limit, 2, "a crawl: half Movement");
  assert.equal(E.limitOf(al({ wounds: { value: 0, max: 12 } })).limit, 2);
  for (const c of ["entangled", "surprised", "unconscious"]) {
    const l = E.limitOf(al({ conditions: [c] }));
    assert.equal(l.limit, 0, c);
    assert.equal(l.why, c[0].toUpperCase() + c.slice(1));
  }
});

test("yards the DM gave are added, but not to a fighter who cannot move at all", () => {
  assert.deepEqual(E.limitOf(al(), { bonus: 14 }), { limit: 30, base: 16, bonus: 14, why: null });
  assert.equal(E.limitOf(al({ conditions: ["entangled"] }), { bonus: 14 }).limit, 0);
});

test("the movement action the player picked, as the system's ruler has it", () => {
  assert.equal(E.limitOf(al(), { action: "walk" }).limit, 16);
  assert.equal(E.limitOf(al(), { action: "climb" }).limit, 8);
  assert.equal(E.limitOf(al(), { action: "swim" }).limit, 8);
  assert.equal(E.limitOf(al(), { action: "swim", amphibious: true }).limit, 16);
  assert.equal(E.limitOf(al(), { action: "crawl" }).limit, 2);
  assert.equal(E.limitOf(al({ flight: 60 }), { action: "fly" }).limit, 60);
  assert.equal(E.limitOf(al(), { action: "fly" }).limit, 16, "no Flight: its Run");
  assert.equal(E.limitOf(al(), { action: "blink" }).limit, 16);
  assert.equal(E.limitOf(al({ conditions: ["prone"] }), { action: "walk" }).limit, 2, "Prone is a crawl whatever is picked");
});

// ---------------------------------------------------------------- how far a section of path counts
test("a path's yards count by their length and the movement action they were made by", () => {
  const walk = (yards) => ({ yards, action: "walk" });
  assert.equal(E.yardsIn([walk(6), walk(4)], al()), 10);
  assert.equal(E.yardsIn([{ yards: 6 }], al()), 6, "no action named: a walk");
  assert.equal(E.yardsIn([walk(8), { yards: 4, action: "climb" }], al()), 16, "4 yd climbed is half a Round, as 8 yd walked is");
  assert.equal(E.yardsIn([walk(8)], al(), { action: "climb" }), 4, "told in climbed yards");
  assert.equal(E.yardsIn([{ yards: 30, action: "fly" }], al({ flight: 60 })), 8, "half the Flight rating: half the Run");
  assert.equal(E.yardsIn([{ yards: 10, action: "displace" }, walk(2)], al()), 2, "a shove is not the fighter's own movement");
  assert.equal(E.yardsIn([{ yards: 1, action: "crawl" }], al()), 8, "a crawl is half Movement: 1 yd of 2");
  assert.equal(E.yardsIn([{ yards: 4, action: "swim" }], al(), { amphibious: true }), 4);
  assert.equal(E.yardsIn(null, al()), 0);
  assert.equal(E.yardsIn([walk(2)], al({ conditions: ["prone"] })), 2, "Prone: every yard is a crawled one");
});

test("height decides what is flown, never the action Foundry gives the token (Core p. 339, #214)", () => {
  assert.equal(E.actionAt("walk", { flight: 100, up: true }), "fly", "a rider's token is never offered the action");
  assert.equal(E.actionAt("walk", { flight: 100, up: false }), "walk");
  assert.equal(E.actionAt("fly", { flight: 100, up: false }), "walk", "a flier on the ground walks");
  assert.equal(E.actionAt("fly", { flight: 0, up: true }), "fly", "no Flight: what it always was, a Run");
  assert.equal(E.actionAt("displace", { flight: 100, up: true }), "displace");
  assert.equal(E.actionAt(undefined, {}), "walk");
});

test("yards the DM gave are Run yards: half as many when climbed, no more when flown", () => {
  assert.deepEqual(E.limitOf(al(), { action: "climb", bonus: 4 }), { limit: 10, base: 8, bonus: 2, why: null });
  assert.deepEqual(E.limitOf(al({ flight: 100 }), { action: "fly", bonus: 4 }), { limit: 104, base: 100, bonus: 4, why: null });
});

test("an undo is good only for a move made since the tracker last stepped", () => {
  assert.equal(E.undoStale({ movedAt: 2000, stepAt: 1000 }), false);
  assert.equal(E.undoStale({ movedAt: 1000, stepAt: 2000 }), true);
  assert.equal(E.undoStale({ movedAt: undefined, stepAt: 0 }), true, "a window that saw no move (a reload)");
  assert.equal(E.undoLine("Ada"), "Ada's move stands: the fight has moved on since it was made.");
});

test("a move inside what is left goes through, to the last yard", () => {
  assert.deepEqual(E.verdict({ name: "Gundrik", limit: 16, spent: 0, pending: 16 }), { ok: true, left: 0 });
  assert.deepEqual(E.verdict({ name: "Gundrik", limit: 16, spent: 10, pending: 6 }), { ok: true, left: 0 });
  assert.deepEqual(E.verdict({ name: "Gundrik", limit: 16, spent: 4, pending: 2 }), { ok: true, left: 10 });
});

test("a move past it is refused whole, with the yards left", () => {
  const v = E.verdict({ name: "Gundrik", limit: 16, spent: 10, pending: 8 });
  assert.equal(v.ok, false);
  assert.equal(v.left, 6);
  assert.equal(v.line, "That is too far: Gundrik has 6 yd of movement left this Round (10 of 16 yd moved).");
});

test("with nothing left the line says so", () => {
  const v = E.verdict({ name: "Miri Starling", limit: 20, spent: 20, pending: 2 });
  assert.equal(v.ok, false);
  assert.equal(v.line, "Miri Starling can move no farther this Round (20 of 20 yd moved).");
});

test("a fighter who cannot move is told which Condition holds it", () => {
  const v = E.verdict({ name: "Lambert", limit: 0, spent: 0, pending: 2, why: "Entangled" });
  assert.equal(v.ok, false);
  assert.equal(v.line, "Lambert cannot move this Turn (Entangled).");
});

test("a change that moves the token nowhere is no move", () => {
  assert.deepEqual(E.verdict({ name: "Gundrik", limit: 16, spent: 16, pending: 0 }), { ok: true, left: 0 });
});

test("a rounding crumb is not a yard over", () => {
  assert.equal(E.verdict({ name: "G", limit: 16, spent: 13.999999, pending: 2.0000004 }).ok, true);
  assert.equal(E.verdict({ name: "G", limit: 16, spent: 14, pending: 2.2 }).ok, false);
});

test("yards are told to one decimal at most", () => {
  assert.match(E.verdict({ name: "G", limit: 16, spent: 2.83, pending: 20 }).line, /has 13\.2 yd .*\(2\.8 of 16 yd moved\)/);
});

// ---------------------------------------------------------------- the DM's Do line (decision F)
test("a sprint adds Run + SL, never less than nothing (Core p. 165)", () => {
  assert.equal(E.sprintYards(16, -2), 14, "the book's own example");
  assert.equal(E.sprintYards(16, 3), 19);
  assert.equal(E.sprintYards(8, -9), 0);
});

test("yards given are kept for one fight, added up, and read back only in that fight", () => {
  let f = E.bonusAfter(null, "c1", 14);
  assert.deepEqual(f, { combat: "c1", bonus: 14 });
  f = E.bonusAfter(f, "c1", 4);
  assert.deepEqual(f, { combat: "c1", bonus: 18 });
  assert.equal(E.bonusOf(f, "c1"), 18);
  assert.equal(E.bonusOf(f, "c2"), 0, "another fight");
  assert.deepEqual(E.bonusAfter(f, "c2", 2), { combat: "c2", bonus: 2 }, "an old fight's yards are not carried");
  assert.equal(E.bonusOf(null, "c1"), 0);
  assert.equal(E.bonusOf({ combat: "c1", bonus: "x" }, "c1"), 0);
});

test("what the Do line answers", () => {
  assert.equal(E.gaveLine({ name: "Gundrik", yards: 14, sprint: -2, run: 16, left: 14 }), "ok: Gundrik may move 14 yd more this Round (a sprint: Run 16 - 2 SL); 14 yd left");
  assert.equal(E.gaveLine({ name: "Gundrik", yards: 19, sprint: 3, run: 16, left: 23 }), "ok: Gundrik may move 19 yd more this Round (a sprint: Run 16 + 3 SL); 23 yd left");
  assert.equal(E.gaveLine({ name: "Gundrik", yards: 4, left: 4 }), "ok: Gundrik may move 4 yd more this Round; 4 yd left");
  assert.equal(E.againLine({ name: "Gundrik", limit: 16 }), "ok: Gundrik's movement this Round is counted from nothing again (16 yd)");
});

// ---------------------------------------------------------------- move-limit.js against Foundry mocks
function list(xs) { const a = [...xs]; a.get = (id) => a.find((x) => x.id === id); a.contents = a; return a; }
function actor(id, name, owners, { flags = {}, type = "character", move = 4, conditions = [], items = [], mount = null } = {}) {
  return { id, name, type, flags, items, getFlag: (s, k) => flags[s]?.[k], testUserPermission: (u) => owners.includes(u.id),
    hasCondition: (c) => (conditions.includes(c) ? { conditionValue: 1 } : null),
    system: { details: { move: { value: move } }, status: { wounds: { value: 10, max: 12 }, advantage: { value: 0 }, ...(mount ? { mount } : {}) } } };
}
const said = [];
function world({ me = "riki", gmPlays = "", sceneFlags = {}, started = true, counter = false } = {}) {
  const users = list([
    { id: "gm", name: "Gamemaster", isGM: true, active: true },
    { id: "claude", name: "Claude", isGM: true, active: true },
    { id: "riki", name: "Riki", isGM: false, active: true },
    { id: "du", name: "Dustin (Player)", isGM: false, active: false },
  ]);
  for (const u of users) Object.defineProperty(u, "isSelf", { get: () => globalThis.game.user === u });
  Object.defineProperty(users, "activeGM", { get: () => users.find((u) => u.active && u.isGM) ?? null });
  const lambert = actor("l", "Lambert", ["riki"]);
  const gundrik = actor("g", "Gundrik", ["du"], { move: 3 });
  const goblin = actor("gob", "Goblin", [], { type: "npc" });
  const horse = actor("h", "Riding Horse", [], { type: "creature", move: 8 });
  const scene = { id: "s", name: "The yard", grid: { type: 1, size: 100, distance: 2 }, flags: { world: sceneFlags }, getFlag: (s, k) => (s === "world" ? sceneFlags[k] : undefined) };
  const tok = (id, a, more = {}) => {
    const flags = { world: {} };
    const t = { id, name: a.name, actor: a, actorId: a.id, parent: scene, x: 0, y: 0, _source: { x: 0, y: 0, _movementHistory: [] }, flags, movementAction: "walk",
      get movementHistory() { return this._source._movementHistory; },
      getFlag: (s, k) => flags[s]?.[k], setFlag: async (s, k, v) => { flags[s][k] = v; }, unsetFlag: async (s, k) => { delete flags[s][k]; },
      clearMovementHistory: async function () { this._source._movementHistory = []; }, ...more };
    return t;
  };
  const tl = tok("tl", lambert), tg = tok("tg", gundrik), tgob = tok("tgob", goblin), th = tok("th", horse);
  scene.tokens = list([tl, tg, tgob, th]);
  const cb = (t) => ({ id: `cb-${t.id}`, tokenId: t.id, token: t, actor: t.actor });
  const c = { id: "fight", started, round: 2, turn: 0, scene, flags: counter ? { "malus-narrator": { counter: { by: "dm" } } } : {}, combatants: list([cb(tl), cb(tgob), cb(tg)]),
    get combatant() { return this.combatants[this.turn]; }, cleared: [],
    clearMovementHistories: async function (cbs) { this.cleared.push(cbs ? cbs.map((x) => x.token.name) : "all"); for (const x of cbs ?? this.combatants) x.token._source._movementHistory = []; } };
  globalThis.game = { users, user: users.get(me), actors: list([lambert, gundrik, goblin, horse]), combats: list([c]), scenes: list([scene]),
    settings: { get: (_m, k) => (k === "gmPlays" ? gmPlays : "") }, socket: { emit() {}, on() {} } };
  globalThis.ui = { notifications: { info: (l) => said.push(l) } };
  said.length = 0;
  return { c, scene, tl, tg, tgob, th, lambert, gundrik, horse, users };
}
// a recorded path of `yards` along the map's top edge (50 px a yard), made by one movement action. Its costs are
// Foundry's, which must never be read: nothing for a window that has not drawn the map, double for a climb
const hist = (yards, action = "walk") => (yards ? [{ x: 0, y: 0, action, cost: 0 }, { x: yards * 50, y: 0, action, cost: action === "climb" ? yards * 2 : 0 }] : []);
// a move as preMoveToken gets it: `yards` to go now, `spent` already on the token's recorded path
const mv = (yards, spent = 0, more = {}) => ({ method: "dragging", spent, origin: { x: 0, y: 0 }, passed: { cost: 0, distance: yards, waypoints: [{ x: yards * 50, y: 0, action: more.action ?? "walk" }] }, pending: { cost: 0, distance: 0, waypoints: [] }, ...more });

globalThis.Hooks = { on() {}, once() {} };
const M = await import(MOD("move-limit.js"));
const pre = (td, m, op) => { td._source._movementHistory = hist(m.spent, m.was ?? "walk"); return M._test.onPreMove(td, m, op); };

test("wall: a player's PC goes to its Run in a fight and no farther, and the player is told the yards left", () => {
  const { tl } = world();
  assert.equal(pre(tl, mv(10), {}), undefined);
  assert.equal(pre(tl, mv(6, 10), {}), undefined, "to the last yard");
  assert.equal(pre(tl, mv(8, 10), {}), false);
  assert.equal(said.at(-1), "That is too far: Lambert has 6 yd of movement left this Round (10 of 16 yd moved).");
  assert.equal(pre(tl, mv(2, 16, { method: "keyboard" }), {}), false);
  assert.equal(said.at(-1), "Lambert can move no farther this Round (16 of 16 yd moved).");
  const r = M._test.hooks.refused.at(-1);
  assert.equal(r.token, "Lambert");
  assert.equal(r.left, 0);
});

test("wall: a move by code in a player's window is held too (a practice stand-in)", () => {
  const { tl } = world();
  assert.equal(pre(tl, mv(20, 0, { method: "api" }), {}), false);
});

test("wall: a player's undo gives the yards back, until the tracker steps on; a Gamemaster's always", () => {
  const { tl, c } = world();
  // an undo is never the wall's: Foundry takes the path back and the place with it
  assert.equal(pre(tl, mv(16, 16, { method: "undo" }), {}), undefined);
  // a late one is refused as a whole update (a refused pre-move would let the rewritten path through)
  const undo = (td) => M._test.onPreUpdate(td, { x: 0, y: 0, _movementHistory: [] }, { isUndo: true });
  assert.equal(M._test.onPreUpdate(tl, { x: 0 }, {}), undefined, "no undo: not this hook's");
  assert.equal(undo(tl), false, "this window saw no move of it (a reload)");
  M._test.onMoveToken(tl, { method: "dragging" });
  assert.equal(undo(tl), undefined, "the move just made");
  const real = Date.now;
  try {
    Date.now = () => real() + 5000;
    M._test.onUpdateCombat(c, { turn: 1 });
    assert.equal(undo(tl), false);
    assert.equal(said.at(-1), "Lambert's move stands: the fight has moved on since it was made.");
    assert.equal(M._test.hooks.refused.at(-1).method, "undo");
    game.user = game.users.get("gm");
    assert.equal(undo(tl), undefined, "the Gamemaster's undo");
  } finally { Date.now = real; }
  const w = world({ started: false });
  assert.equal(undo(w.tl), undefined, "no fight");
});

test("wall: yards are weighed by the movement action, never by Foundry's cost", () => {
  const { tl } = world();
  assert.equal(pre(tl, mv(8, 8), {}), undefined, "8 yd walked, 8 more: the Run");
  assert.equal(pre(tl, mv(4, 8, { action: "climb" }), {}), undefined, "8 yd walked, then 4 yd climbed: the other half");
  assert.equal(pre(tl, mv(6, 8, { action: "climb" }), {}), false);
  assert.equal(said.at(-1), "That is too far: Lambert has 4 yd of movement left this Round (4 of 8 yd moved).");
  assert.equal(pre(tl, mv(8, 4, { was: "climb" }), {}), undefined, "4 yd climbed, then 8 yd walked");
  assert.equal(pre(tl, mv(10, 4, { was: "climb" }), {}), false);
});

test("wall: Foundry's own measure of a path is used when it gives one (the grid's diagonals)", () => {
  const { tl } = world();
  tl.measureMovementPath = (h) => ({ waypoints: h.map((w, i) => ({ backward: i ? { distance: 12, cost: 0 } : null })) });
  assert.equal(pre(tl, mv(4, 3), {}), undefined, "3 yd as the crow flies, 12 as the grid counts");
  assert.equal(pre(tl, mv(6, 3), {}), false);
});

test("wall: nothing is held out of a fight, in the round counter, off a battle map, or for a fighter not on the tracker", () => {
  let w = world({ started: false });
  assert.equal(pre(w.tl, mv(60), {}), undefined, "no fight");
  w = world({ counter: true });
  assert.equal(pre(w.tl, mv(60), {}), undefined, "the round counter outside a fight");
  w = world({ sceneFlags: { travel: true } });
  assert.equal(pre(w.tl, mv(60), {}), undefined, "a travel map");
  w = world();
  w.c.combatants.splice(0, 1);
  assert.equal(pre(w.tl, mv(60), {}), undefined, "not on the tracker");
});

test("wall: a player's move of an NPC token they may move is not this rule's", () => {
  const { tgob } = world();
  assert.equal(pre(tgob, mv(60), {}), undefined);
});

test("wall: a change that leaves the token on its spot is no move (Foundry 14 runs the hook for size and shape)", () => {
  const { tl } = world();
  assert.equal(pre(tl, mv(0, 16), {}), undefined);
});

test("wall: Conditions cut it, and the line names the one that stops all movement", () => {
  const { tl, lambert } = world();
  lambert.hasCondition = (c) => (c === "stunned" ? { conditionValue: 1 } : null);
  lambert.system.details.move.value = 2;                      // the WFRP4e system halves a Stunned actor's Movement itself
  assert.equal(pre(tl, mv(8), {}), undefined);
  assert.equal(pre(tl, mv(10), {}), false, "Stunned: half");
  lambert.hasCondition = (c) => (c === "entangled" ? { conditionValue: 1 } : null);
  lambert.system.details.move.value = 4;
  assert.equal(pre(tl, mv(2), {}), false);
  assert.equal(said.at(-1), "Lambert cannot move this Turn (Entangled).");
});

test("wall: the Gamemaster's hand is free, but for the PC played from that window, moved by hand", () => {
  let w = world({ me: "gm", gmPlays: "Gundrik" });
  assert.equal(pre(w.tl, mv(60), {}), undefined, "another player's PC under the GM's hand");
  assert.equal(pre(w.tg, mv(12), {}), undefined, "Gundrik's Run is 12");
  assert.equal(pre(w.tg, mv(14), {}), false);
  assert.match(said.at(-1), /Gundrik has 12 yd of movement left/);
  assert.equal(pre(w.tg, mv(14, 0, { method: "api" }), {}), undefined, "a tool: #110's guard, not this one");
  w = world({ me: "claude", gmPlays: "Gundrik" });
  assert.equal(pre(w.tg, mv(60), {}), undefined, "the hidden Claude login");
  w = world({ me: "gm" });
  assert.equal(pre(w.tg, mv(60), {}), undefined, "no PC is played from the GM window");
});

test("wall: a mounted PC goes by the mount's allowance, whichever token its player drags", () => {
  const { tl, th, lambert } = world();
  lambert.system.status.mount = { id: "h", mounted: true, isToken: false };
  assert.equal(pre(tl, mv(30), {}), undefined, "the horse's Run is 32");
  assert.equal(pre(tl, mv(34), {}), false);
  // the mount is not on the tracker and has no history of its own: its rider's counts
  tl._source._movementHistory = hist(20);
  assert.equal(pre(th, mv(12), {}), undefined);
  assert.equal(pre(th, mv(14), {}), false);
  assert.match(said.at(-1), /Lambert has 12 yd of movement left this Round \(20 of 32 yd moved\)/);
});

const wings = (n) => ({ type: "trait", name: "Flight", system: { specification: { value: String(n) } } });
test("wall: a rider in the air goes by the mount's Flight rating, on the ground by its Run (#214)", () => {
  const { tl, th, lambert, horse } = world();
  lambert.system.status.mount = { id: "h", mounted: true, isToken: false };
  horse.items.push(wings(100));
  assert.equal(pre(tl, mv(34), {}), false, "on the ground: the Run, 32");
  for (const t of [tl, th]) t._source.elevation = 10;
  assert.equal(pre(tl, mv(100), {}), undefined);
  assert.equal(pre(tl, mv(102), {}), false);
  assert.match(said.at(-1), /Lambert has 100 yd of movement left this Round \(0 of 100 yd moved\)/);
  // 16 yd walked before it took off is half its Round: 50 flown are left. The climb itself costs nothing
  tl._source._movementHistory = [{ x: 0, y: 0, elevation: 0, action: "walk" }, { x: 800, y: 0, elevation: 0, action: "walk" }, { x: 800, y: 0, elevation: 10, action: "walk" }];
  assert.equal(M._test.onPreMove(tl, mv(50), {}), undefined);
  assert.equal(M._test.onPreMove(tl, mv(52), {}), false);
  assert.match(said.at(-1), /has 50 yd of movement left this Round \(50 of 100 yd moved\)/);
  // flown, then landed: what was flown stays flown
  tl._source._movementHistory = [{ x: 0, y: 0, elevation: 10, action: "walk" }, { x: 2500, y: 0, elevation: 10, action: "walk" }, { x: 2500, y: 0, elevation: 0, action: "walk" }];
  for (const t of [tl, th]) t._source.elevation = 0;
  assert.equal(M._test.onPreMove(tl, mv(16), {}), undefined, "50 of 100 flown: half the Run is left");
  assert.equal(M._test.onPreMove(tl, mv(18), {}), false);
  horse.hasCondition = (c) => (c === "stunned" ? { conditionValue: 1 } : null);
  horse.system.details.move.value = 4;
  for (const t of [tl, th]) t._source.elevation = 10;
  assert.equal(pre(tl, mv(50), {}), undefined, "Stunned: half its Flight");
  assert.equal(pre(tl, mv(52), {}), false);
});

test("wall: a climb measured by Foundry costs a flier no yards, and a wingless one what it did (#214)", () => {
  const { tl, lambert } = world();
  const long = (h) => ({ waypoints: h.map((w, i) => ({ backward: i ? { distance: Math.hypot((w.x - h[i - 1].x) / 50, (w.elevation ?? 0) - (h[i - 1].elevation ?? 0)) } : null })) });
  tl.measureMovementPath = long;
  tl._source._movementHistory = [{ x: 0, y: 0, elevation: 0, action: "walk" }, { x: 0, y: 0, elevation: 12, action: "walk" }];
  assert.equal(M._test.onPreMove(tl, mv(6), {}), false, "no wings: the 12 yd count");
  lambert.items.push(wings(40));
  tl._source.elevation = 12;
  assert.equal(M._test.onPreMove(tl, mv(40), {}), undefined, "its own wings, its own token");
  assert.equal(M._test.onPreMove(tl, mv(42), {}), false);
  // the climb of the move being made now, Foundry's own count of it with the height in: none of it is paid for
  const climb = { method: "dragging", origin: { x: 0, y: 0, elevation: 12 }, passed: { cost: 0, distance: 47, waypoints: [{ x: 2000, y: 0, elevation: 36, action: "walk" }] }, pending: { cost: 0, distance: 0, waypoints: [] } };
  assert.equal(M._test.onPreMove(tl, climb, {}), undefined, "40 yd across and 24 up is 40 of its 40");
  lambert.items.pop(); tl._source._movementHistory = [];
  assert.equal(M._test.onPreMove(tl, climb, {}), false, "no wings: Foundry's count stands");
});

test("count: Foundry's turn-start clearing is narrowed to the fighter whose Turn starts, in a fight only", async () => {
  class Combat { async _clearMovementHistoryOnStartTurn() { return this.clearMovementHistories(); } }
  assert.equal(M.keepRoundHistory(Combat), true);
  assert.equal(M.keepRoundHistory(Combat), true, "twice is once");
  const w = world();
  const fn = Combat.prototype._clearMovementHistoryOnStartTurn;
  await fn.call(w.c, w.c.combatants[1], {});
  assert.deepEqual(w.c.cleared, [["Goblin"]]);
  const k = world({ counter: true });
  Object.setPrototypeOf(k.c, Combat.prototype);
  await Combat.prototype._clearMovementHistoryOnStartTurn.call(k.c, k.c.combatants[1], {});
  assert.deepEqual(k.c.cleared, ["all"], "the round counter keeps Foundry's own way");
  assert.equal(M.keepRoundHistory(class {}), false, "a Foundry without the method: not in");
});

test("a creature a player's spell called up is held by its own sheet, its group's paths cleared as one turn (#176)", async () => {
  const { c, tl, tgob, th } = world(), mark = { "malus-narrator": { summon: { id: "r1", hold: "full", lent: true } } };
  Object.assign(tgob.flags, structuredClone(mark)); Object.assign(th.flags, structuredClone(mark));
  c.combatants.push({ id: "cb-th", tokenId: "th", token: th, actor: th.actor });
  assert.equal(pre(tgob, mv(16), {}), undefined, "its own Run, not its caster's");
  assert.equal(pre(tgob, mv(8, 10), {}), false);
  assert.match(said.at(-1), /Goblin has 6 yd of movement left/);
  await M.free(tgob, 8);
  assert.equal(pre(tgob, mv(8, 10), {}), undefined, "a free Move's yards on top");
  await M.stood(th);
  assert.equal(pre(th, mv(2), {}), false, "it stood up with its Move");
  class Combat { async _clearMovementHistoryOnStartTurn() { return this.clearMovementHistories(); } }
  M.keepRoundHistory(Combat);
  await Combat.prototype._clearMovementHistoryOnStartTurn.call(c, c.combatants[1], {});
  assert.deepEqual(c.cleared, [["Goblin", "Riding Horse"]]);
  assert.equal(pre(th, mv(2), {}), undefined, "a new Turn: standing up is behind it");
  void tl;
});

test("count: the round counter taken over by a fight starts the fight's count from nothing", async () => {
  const { c } = world({ me: "gm" });
  M._test.onUpdateCombat(c, { flags: { "malus-narrator": { counter: null } } });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(c.cleared, ["all"]);
  const p = world({ me: "riki" });
  M._test.onUpdateCombat(p.c, { flags: { "malus-narrator": { counter: null } } });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(p.c.cleared, [], "only the table's window");
});

test("Do line: a sprint adds Run + SL, kept on the token for this fight, and the wall reads it", async () => {
  const { tl, c } = world({ me: "gm" });
  assert.equal(await M.yards(tl, { sprint: -2 }), "ok: Lambert may move 14 yd more this Round (a sprint: Run 16 - 2 SL); 30 yd left");
  assert.deepEqual(tl.flags.world.malusMove, { combat: "fight", bonus: 14 });
  game.user = game.users.get("riki");
  assert.equal(pre(tl, mv(14, 16), {}), undefined);
  assert.equal(pre(tl, mv(16, 16), {}), false);
  // its own next Turn starts: the extra yards go where the path is cleared
  class Combat { async _clearMovementHistoryOnStartTurn() { return this.clearMovementHistories(); } }
  M.keepRoundHistory(Combat);
  await Combat.prototype._clearMovementHistoryOnStartTurn.call(c, c.combatants[1], {});
  assert.deepEqual(tl.flags.world.malusMove, { combat: "fight", bonus: 14 }, "the Goblin's Turn: Lambert's stay");
  await Combat.prototype._clearMovementHistoryOnStartTurn.call(c, c.combatants[0], {});
  assert.equal(tl.flags.world.malusMove, undefined);
});

test("Do line: plain yards add up; again clears the path and the extra yards", async () => {
  const { tl } = world({ me: "gm" });
  tl._source._movementHistory = hist(16);
  assert.equal(await M.yards(tl, { by: 4 }), "ok: Lambert may move 4 yd more this Round; 4 yd left");
  assert.equal(await M.yards(tl, { by: 2 }), "ok: Lambert may move 2 yd more this Round; 6 yd left");
  assert.equal(await M.yards(tl, { again: true }), "ok: Lambert's movement this Round is counted from nothing again (16 yd)");
  assert.deepEqual(M.historyLegs(tl), []);
  assert.equal(tl.flags.world.malusMove, undefined);
});

// ---------------------------------------------------------------- the Move as a price (Furious Assault, Core p. 138, #179)
test("moveWhole: no yard gone by the fighter's own hand, nothing that holds it, not given away yet", () => {
  const a = { walk: 8, run: 16, move: "normal" }, leg = (yards, action = "walk") => ({ yards, action });
  assert.equal(E.moveWhole({ a }), true);
  assert.equal(E.moveWhole({ a, legs: [leg(2)] }), false);
  assert.equal(E.moveWhole({ a, legs: [leg(4, "displace")] }), true, "shoved is not moved");
  assert.equal(E.moveWhole({ a, legs: [leg(6)], carried: 6 }), true, "the cart's yards are the cart's");
  assert.equal(E.moveWhole({ a, drove: 3 }), false);
  assert.equal(E.moveWhole({ a, tally: 4 }), false, "an NPC code walked");
  assert.equal(E.moveWhole({ a, paid: true }), false);
  assert.equal(E.moveWhole({ a: { ...a, move: "none" } }), false, "Entangled: no Move to give");
  assert.equal(E.moveWhole({ a: { ...a, move: "flee" } }), false, "Broken: the Move must run away");
  assert.equal(E.moveWhole({ a: { run: 2, walk: 2, move: "stand" } }), true, "Prone: the Move that would stand it up");
  assert.equal(E.moveWhole({}), false);
});

test("a Move given away: no yards until the next Turn, but those the DM gives; the mark stands beside the others", async () => {
  const { tl, c } = world({ me: "gm" });
  assert.equal(M.whole(tl), true);
  await M.spend(tl);
  assert.deepEqual(tl.flags.world.malusMove, { combat: "fight", bonus: 0, paid: true });
  assert.equal(M.whole(tl), false);
  game.user = game.users.get("riki");
  assert.equal(pre(tl, mv(2), {}), false);
  assert.match(said.at(-1), /^Lambert cannot move this Turn \(the Move went on a Furious Assault, Core p\. 138\)\.$/);
  game.user = game.users.get("gm");
  assert.equal(await M.yards(tl, { by: 4 }), "ok: Lambert may move 4 yd more this Round; 4 yd left");
  assert.equal(tl.flags.world.malusMove.paid, true);
  game.user = game.users.get("riki");
  assert.equal(pre(tl, mv(4), {}), undefined);
  assert.equal(pre(tl, mv(6), {}), false);
  class Combat { async _clearMovementHistoryOnStartTurn() { return this.clearMovementHistories(); } }
  M.keepRoundHistory(Combat);
  await Combat.prototype._clearMovementHistoryOnStartTurn.call(c, c.combatants[0], {});
  assert.equal(M.whole(tl), true, "its next Turn");
});

test("whole: a step spends it, an NPC's too, and nobody has one to give out of a fight", async () => {
  const w = world({ me: "gm" });
  assert.equal(M.whole(w.tgob), true, "the Goblin has not moved");
  w.tgob._source._movementHistory = hist(2);
  assert.equal(M.whole(w.tgob), false);
  await M.spend(w.tg);
  assert.equal(M.whole(w.tg), false);
  assert.equal(M.whole(world({ me: "gm", started: false }).tl), false);
});

test("Do line: refused for an NPC, outside a fight, and for a fighter who cannot move or has no Action", async () => {
  let w = world({ me: "gm" });
  assert.match(await M.yards(w.tgob, { by: 4 }), /^refused: Goblin is not a player character's token/);
  w.lambert.hasCondition = (c) => (c === "stunned" ? { conditionValue: 1 } : null);
  assert.match(await M.yards(w.tl, { sprint: 1 }), /^refused: a sprint is the Action, and Lambert has none this Turn \(Stunned/);
  w.lambert.hasCondition = (c) => (c === "entangled" ? { conditionValue: 1 } : null);
  assert.match(await M.yards(w.tl, { by: 4 }), /^refused: Lambert cannot move this Turn \(Entangled/);
  w = world({ me: "gm", started: false });
  assert.match(await M.yards(w.tl, { by: 4 }), /^refused: a PC's movement is only counted in a fight/);
});

test("the PC test's questions: state, and a move judged without moving anything", () => {
  const { tl, tg } = world({ me: "gm", gmPlays: "Gundrik" });
  const st = M.ask({ scene: "s", token: "tl" });
  assert.equal(st.build, E.BUILD);
  assert.equal(st.user, "Gamemaster");
  assert.equal(st.did.limit, 16);
  assert.equal(st.did.fight, true);
  assert.deepEqual(M.ask({ op: "judge", scene: "s", token: "tl", x: 2000, y: 0, how: "dragging" }).did, { held: null }, "not the GM's own PC");
  const j = M.ask({ op: "judge", scene: "s", token: "tg", x: 1000, y: 0, how: "dragging" }).did;
  assert.equal(j.held, "gm-own");
  assert.equal(j.ok, false);
  assert.equal(j.pending, 20);
  assert.equal(tg._source.x, 0, "nothing moved");
});
