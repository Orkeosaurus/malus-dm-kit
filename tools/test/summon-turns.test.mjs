// Tests for summoned creatures' turns (issue #176, decision 3; brief project-files/briefs/summoning.md "In a fight"):
// malus-narrator/group-turn.js on a tracker that steps as Foundry 14.370's does, and summon-fight.js on the real fight engine
// (small-fight.mjs): a group's blows in one go and one line, whose they are, a swarm's own turn, Vanhel's Call.
// The real tracker and dice are the PC step's (dm-kit/build-test/magic/test-summoning.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { W, F, actor, said, world, lost } from "./small-fight.mjs";
const M = "../../dm-kit/voice/foundry-module/malus-narrator/";
const N = await import(`${M}npc.js`), T = await import(`${M}group-turn.js`), S = await import(`${M}summon.js`), SF = await import(`${M}summon-fight.js`), Check = await import(`${M}turn-check.js`), { keepOops } = await import(`${M}fight-oops.js`);

// ---- Foundry's own step of the tracker (Combat#nextTurn, #nextRound in 14.370, with "skip defeated" on)
class Tracker {
  async nextTurn() {
    let next = null;
    for (let i = (this.turn ?? -1) + 1; i < this.turns.length; i++) if (!this.turns[i].isDefeated) { next = i; break; }
    if (next === null) return this.nextRound();
    await this.update({ round: this.round, turn: next });
    return this;
  }
  async nextRound() {
    let turn = this.turns.findIndex((t) => !t.isDefeated);
    if (turn < 0) turn = 0;
    await this.update({ round: this.round + 1, turn });
    return this;
  }
  async update(d) { await new Promise((r) => setTimeout(r, 1)); Object.assign(this, d); for (const fn of W.hooks.updateCombat ?? []) fn(this, d, {}, "gm"); }
}
class Line { constructor(o) { this.defeated = false; this.flags = {}; Object.assign(this, o); } get isDefeated() { return this.defeated; } async update(p) { Object.assign(this, p); }
  getFlag(m, k) { return this.flags[m]?.[k]; } async setFlag(m, k, v) { (this.flags[m] ??= {})[k] = v; } }

const mark = (rec, more = {}) => ({ "malus-narrator": { summon: { id: rec.id, key: rec.key, caster: rec.caster, hold: rec.hold, lent: rec.players.length > 0 && rec.hold === "full", ...more } } });
// a field: names in the tracker's order; groups: {record, names}; the tracker stands on the first of the order
function field(actors, { order = null, groups = [], at = {}, foes = [], dice = [], round = 2, user } = {}) {
  world(actors, { at, foes, dice, ...(user ? { user } : {}) });
  for (const u of ["p1"]) if (!W.game.users.some((x) => x.id === u)) W.game.users.push({ id: u, name: "Player One", isGM: false, active: true, targets: new Set() });
  const store = new Map(), get = W.game.settings.get;
  W.game.settings = { get: (m, k) => store.get(k) ?? get(m, k) ?? "", set: async (m, k, v) => { store.set(k, v); }, register() {} };
  const c = W.combat, names = order ?? actors.map((a) => a.name);
  delete c.nextTurn; delete c.update;   // Foundry's own, below
  Object.setPrototypeOf(c, Tracker.prototype);
  c.turns = names.map((n) => { const td = W.tok(n), l = new Line({ id: `cb-${td.id}`, tokenId: td.id, actorId: td.actor.id, actor: td.actor, token: td, name: td.name }); return l; });
  c.combatants = [...c.turns];
  c.combatants.get = function (id) { return this.find((x) => x.id === id); };
  c.round = round;
  N.initNPC(); S.initSummoning();
  T._test.turned.clear(); T.oneTurn(Tracker); T.initGroupTurns();
  const recs = S.records();
  recs.length = 0;
  for (const g of groups) {
    const rec = { id: g.id ?? `r${recs.length}`, key: "raise dead", kind: null, mode: "tutorial", space: "sandbox", sceneId: "s1", caster: "Cult Magus", casterId: null, actorId: null, linked: true, pc: false, players: [], side: -1,
      one: "Skeleton", many: "Skeletons", n: g.names.length, creatures: ["Skeleton"], spell: "Raise Dead", state: "here", hold: "full", undead: true, leaves: "remains", targets: [], ends: { time: 1e9 }, from: null, ...g, tokens: g.names.map((n) => ({ sceneId: "s1", id: `t-${n}`, name: n, ...(g.target ? { target: `t-${g.target}` } : {}) })) };
    delete rec.names; delete rec.target;
    for (const n of g.names) Object.assign(W.tok(n).flags, mark(rec));
    recs.push(rec);
  }
  T.noteGroup(c);
  return c;
}
SF.T.blowMs = 3000;                                          // (five minutes at the table)
const up = (c) => `${c.round}: ${c.combatant.name}`;
const steps = async (c, n) => { const out = []; for (let i = 0; i < n; i++) { await c.nextTurn(); out.push(up(c)); } return out; };
const lines = async (n = 1) => { for (let i = 0; i < 100 && said().length < n; i++) await new Promise((r) => setTimeout(r, 50)); return said(); };
const bones = (n = 3, o = {}) => Array.from({ length: n }, (_, i) => actor(`Skeleton ${i + 1}`, { ws: 25, damage: 7, ...o }));

// ---------------------------------------------------------------- the tracker
test("a group's lines are one turn: the tracker goes past the rest of them, a Round over too", async () => {
  const c = field([actor("Lambert", { type: "character", owner: "p1" }), ...bones(3), actor("Karl")], { foes: ["Karl"], groups: [{ names: ["Skeleton 1", "Skeleton 2", "Skeleton 3"] }] });
  assert.deepEqual(await steps(c, 6), ["2: Skeleton 1", "2: Karl", "3: Lambert", "3: Skeleton 1", "3: Karl", "4: Lambert"]);
  assert.ok(c.turns.every((t) => !Object.hasOwn(t, "isDefeated") && !t.isDefeated), "each line reads as itself again");
});

test("their first one down, the next of them has the turn; all down, nobody has", async () => {
  const c = field([actor("Lambert", { type: "character", owner: "p1" }), ...bones(2), actor("Karl")], { groups: [{ names: ["Skeleton 1", "Skeleton 2"] }] });
  c.turns[1].defeated = true;
  assert.deepEqual(await steps(c, 2), ["2: Skeleton 2", "2: Karl"]);
  c.turns[2].defeated = true;
  assert.deepEqual(await steps(c, 2), ["3: Lambert", "3: Karl"]);
});

test("the first of them falls on their own turn: the rest get no second one", async () => {
  const c = field([...bones(3), actor("Karl")], { groups: [{ names: ["Skeleton 1", "Skeleton 2", "Skeleton 3"] }] });
  assert.equal(up(c), "2: Skeleton 1");
  c.turns[0].defeated = true;
  assert.deepEqual(await steps(c, 2), ["2: Karl", "3: Skeleton 2"]);
});

test("two spells' creatures are two turns, and those raised at a Round's end wait for the next Round", async () => {
  const c = field([actor("Cult Magus"), ...bones(4)], { groups: [{ id: "a", names: ["Skeleton 1", "Skeleton 2"] }, { id: "b", names: ["Skeleton 3", "Skeleton 4"], from: { fight: "x", round: 3 } }] });
  S.records()[1].from.fight = c.id;
  assert.deepEqual(await steps(c, 5), ["2: Skeleton 1", "3: Cult Magus", "3: Skeleton 1", "3: Skeleton 3", "4: Cult Magus"]);
});

test("the Round they first act in is that fight's alone: in the next one they act from the start", async () => {
  const c = field([actor("Cult Magus"), ...bones(2)], { round: 1, groups: [{ names: ["Skeleton 1", "Skeleton 2"], from: { fight: "the last one", round: 6 } }] });
  assert.deepEqual(await steps(c, 2), ["1: Skeleton 1", "2: Cult Magus"]);
});

test("everybody who reckons whose turn is next goes past them too", () => {
  const c = field([actor("Lambert", { type: "character", owner: "p1" }), ...bones(3), actor("Karl")], { foes: ["Karl"], groups: [{ names: ["Skeleton 1", "Skeleton 2", "Skeleton 3"], players: ["p1"] }] });
  c.turn = 1;
  T.noteGroup(c);
  assert.deepEqual(T.skips(c), [false, false, true, true, false]);
  // one of them struck: the turn is theirs till the others have, too
  for (const n of [1, 3]) assert.deepEqual([F.roundAndNext(W.scene, `t-Skeleton ${n}`).next, F.roundAndNext(W.scene, `t-Skeleton ${n}`).nextPC], ["still Cult Magus's Skeleton group", true]);
  assert.equal(F.roundAndNext(W.scene, "t-Skeleton 3", { done: ["t-Skeleton 1", "t-Skeleton 2"] }).next, "Karl");
  assert.equal(F.roundAndNext(W.scene, "t-Skeleton 2", { done: true }).next, "Karl");
  assert.equal(F.roundAndNext(W.scene, "t-Karl").next, "Skeleton 1", "a foe's free blow in between changes nothing");
  const f = Check.report(Check.factsOf(c, { isPC: (a) => a.type === "character", playersAt: () => [], skips: T.skips }));
  assert.deepEqual([f.turn, f.next], ["Skeleton 1", "Karl"]);
  assert.ok(T.isUp(c, "t-Skeleton 3"), "the turn is the whole group's");
  assert.ok(!T.isUp(c, "t-Karl"));
});

// ---------------------------------------------------------------- blows
const magus = (more = {}) => { const all = [actor("Cult Magus"), ...bones(3), actor("Karl", { ws: 35, wounds: 30, ...more })];
  return { karl: all.at(-1), all, o: { at: { "Cult Magus": [0, 5], "Skeleton 1": [1, 0], "Skeleton 2": [2, 1], "Skeleton 3": [9, 9], Karl: [2, 0] }, foes: ["Cult Magus", "Skeleton 1", "Skeleton 2", "Skeleton 3"], groups: [{ names: ["Skeleton 1", "Skeleton 2", "Skeleton 3"] }] } }; };

test("an NPC's group attacks by one line of the DM's: each in reach strikes, and one line tells it", async () => {
  const { karl, all, o } = magus(), c = field(all, { ...o, dice: [12, 80, 90, 40] });   // a hit, a miss
  c.turn = 1; T.noteGroup(c);
  await F.npcAttack(F.parseAttackLine("> Attack: the Skeletons of Cult Magus on Karl"), "tutorial");
  const s = await lines(1);
  assert.equal(s.length, 1, s.join("\n---\n"));
  assert.match(s[0], /Cult Magus's Skeletons strike at Karl: 2 blows, 1 hit \(Skeleton 1: [^,)]+, \d+ Wounds?\)\./);
  assert.match(s[0], new RegExp(`Karl's Wounds 30 -> ${30 - lost(karl)}`));
  assert.match(s[0], /1 more of them not in reach/);
  assert.match(s[0], /Round 2\. Next: Karl's turn\./);
  assert.ok(globalThis.MalusFight.hasActed(c, "t-Skeleton 1") && globalThis.MalusFight.hasActed(c, "t-Skeleton 2"));
  await F.npcAttack(F.parseAttackLine("> Attack: the Skeletons of Cult Magus on Karl"), "tutorial");
  assert.match((await lines(2)).at(-1), /none of them is in reach of Karl/, "the two that struck are spent: the third stands too far off");
});

test("one alone still attacks by its own name", async () => {
  const { all, o } = magus(), c = field(all, { ...o, dice: [90, 40] });
  c.turn = 1; T.noteGroup(c);
  await F.npcAttack(F.parseAttackLine("> Attack: Skeleton 2 on Karl"), "tutorial");
  assert.match((await lines(1))[0], /Skeleton 2/);
});

test("a foe that falls halfway is struck no more", async () => {
  const { all, o } = magus({ wounds: 4 }), c = field(all, { ...o, dice: [12, 80, 12, 80] });
  c.turn = 1; T.noteGroup(c);
  await F.npcAttack(F.parseAttackLine("> Attack: the Skeletons of Cult Magus on Karl"), "tutorial");
  const s = await lines(1);
  assert.match(s[0], /1 blow, 1 hit/);
  assert.match(s[0], /Karl is down: 1 of them had nobody left to strike/);
});

test("the DM's lines never move or send a player's own creatures", async () => {
  const { all, o } = magus();
  o.groups[0].players = ["p1"];
  field(all, o);
  for (const who of ["the Skeletons of Cult Magus", "Skeleton 1"]) await F.npcAttack(F.parseAttackLine(`> Attack: ${who} on Karl`), "tutorial");
  const s = await lines(2);
  assert.match(s[0], /Skeletons are Cult Magus's player's to move and strike with/);
  assert.match(s[1], /Skeleton 1 is Cult Magus's player's to move and strike with/);
  assert.match(SF.moveWho(W.scene, "Skeleton 1").refuse, /never by your line/);
  assert.match(SF.moveWho(W.scene, "the Skeletons of Cult Magus").refuse, /never by your line/);
  assert.equal(SF.moveWho(W.scene, "Karl"), null);
});

test("an NPC's group moves by one line: every one of them is named", () => {
  const { all, o } = magus();
  field(all, o);
  assert.deepEqual(SF.moveWho(W.scene, "the skeletons of Cult Magus").ids, ["t-Skeleton 1", "t-Skeleton 2", "t-Skeleton 3"]);
});

// ---------------------------------------------------------------- a player's click
const theirs = async (q, rec) => { const r = await SF.onClick(q, rec); return r; };
test("a player's button: all in reach attack on their own turn only, once a Round", async () => {
  const { karl, all, o } = magus();
  o.groups[0].players = ["p1"];
  const c = field(all, { ...o, foes: ["Karl"], dice: [12, 80, 90, 40] }), rec = S.records()[0];
  assert.match((await theirs({ do: "attack", rec: rec.id, target: "t-Karl" }, rec)).text, /made their attack this Round|not their turn/i, "not on the Magus's turn");
  c.turn = 1; T.noteGroup(c);
  assert.deepEqual(await theirs({ do: "attack", rec: rec.id, target: "t-Karl" }, rec), {});
  const s = await lines(1);
  assert.match(s.at(-1), /Cult Magus's Skeletons strike at Karl: 2 blows, 1 hit/);
  assert.ok(lost(karl) > 0);
  assert.match((await theirs({ do: "attack", rec: rec.id, target: "t-Karl" }, rec)).text, /in reach of Karl/);
  assert.match((await theirs({ do: "attack", rec: rec.id, target: "t-Skeleton 2" }, rec)).text, /nobody they could attack/);
});

// ---------------------------------------------------------------- a swarm
test("a swarm's turn is code's: it strikes its target, and the tracker goes on", async () => {
  const swarm = actor("Rat Swarm", { ws: 40, damage: 5 }), karl = actor("Karl", { ws: 35, wounds: 30 });
  const c = field([actor("Cult Magus"), swarm, karl], { at: { "Cult Magus": [5, 5], "Rat Swarm": [1, 0], Karl: [2, 0] }, foes: ["Cult Magus", "Rat Swarm"], dice: [12, 80],
    groups: [{ key: "creeping menace", hold: "swarm", one: "swarm", many: "swarms", creatures: ["Giant Rat"], names: ["Rat Swarm"], target: "Karl" }] });
  await c.nextTurn();
  const s = await lines(1);
  assert.match(s[0], /Cult Magus's Rat Swarm strikes at Karl: 1 blow, 1 hit/);
  assert.match(s[0], /Their turn is done/);
  assert.equal(up(c), "2: Karl");
  assert.equal(said().length, 1, "played once");
  await F.npcAttack(F.parseAttackLine("> Attack: the swarms of Cult Magus on Cult Magus"), "tutorial");
  assert.match((await lines(2)).at(-1), /code strikes with Cult Magus's swarms on their own turn/);
});

test("a swarm with nobody to go for, nobody's character there and nobody else doing a thing: the fight stands still, the DM is not asked on (#226)", async () => {
  const karl = actor("Karl"), c = field([actor("Cult Magus"), actor("Rat Swarm"), karl, actor("Hugo")], { at: { "Cult Magus": [5, 5], "Rat Swarm": [1, 0], Karl: [2, 0], Hugo: [9, 9] }, foes: ["Cult Magus", "Rat Swarm"],
    groups: [{ key: "creeping menace", hold: "swarm", one: "swarm", many: "swarms", creatures: ["Giant Rat"], names: ["Rat Swarm"], target: "Karl" }] });
  karl.system.status.wounds.value = 0;
  c.turns[2].defeated = true;
  W.cards.length = 0;
  await c.nextTurn();
  assert.match((await lines(1))[0], /Rat Swarm has nobody left to go for.*Hugo/s);
  await c.nextTurn(); await c.nextTurn();
  for (let i = 0; i < 60 && !W.cards.length; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(up(c), "3: Hugo");
  assert.match(W.cards.join(), /The fight stands still/);
  assert.equal(said().length, 1);
});

test("a swarm first in the order does not strike once more in the Round after its last", async () => {
  const swarm = actor("Rat Swarm", { ws: 40, damage: 5 }), karl = actor("Karl", { ws: 35, wounds: 30 });
  const c = field([swarm, actor("Cult Magus"), karl], { at: { "Cult Magus": [5, 5], "Rat Swarm": [1, 0], Karl: [2, 0] }, foes: ["Cult Magus", "Rat Swarm"], dice: [12, 80],
    groups: [{ key: "creeping menace", spell: "Creeping Menace", hold: "swarm", one: "swarm", many: "swarms", creatures: ["Giant Rat"], names: ["Rat Swarm"], target: "Karl" }] });
  S.records()[0].ends = { combat: c.id, last: 2, seen: 2 };
  c.turn = 2;
  await c.nextTurn();
  for (let i = 0; i < 60 && S.records().length; i++) await new Promise((r) => setTimeout(r, 25));
  assert.equal(S.records().length, 0, "over, by its own turn at the latest");
  assert.ok(!said().some((l) => /strikes at/.test(l)));
});

test("one out of control is everyone's foe, its summoner's side too", () => {
  field([actor("Cult Magus"), actor("Chaos Fury"), actor("Karl")], { foes: ["Cult Magus", "Chaos Fury"], groups: [{ key: "manifest lesser daemon", hold: "feral", names: ["Chaos Fury"] }] });
  const [m, d, k] = ["Cult Magus", "Chaos Fury", "Karl"].map((n) => W.tok(n));
  assert.ok(N.foes(d, m) && N.foes(m, d) && N.foes(d, k));
  Object.assign(d.flags["malus-narrator"].summon, { hold: "order" });
  assert.ok(!N.foes(d, m));
});

// ---------------------------------------------------------------- Vanhel's Call
test("Vanhel's Call before their turn: the free blow is one more, and leaves them their own", async () => {
  const { all, o } = magus(), c = field(all, { ...o, dice: [12, 80, 12, 80, 12, 80, 12, 80] }), rec = S.records()[0], ct = W.tok("Cult Magus"), go = async () => { const n = said().length; await F.npcAttack(F.parseAttackLine("> Attack: the Skeletons of Cult Magus on Karl"), "tutorial"); return (await lines(n + 1)).at(-1); };
  W.tok("Karl").actor.system.status.wounds.value = 60;
  for (const n of [1, 2, 3]) W.tok(`Skeleton ${n}`).actor.itemTypes.trait = [{ name: "Undead", type: "trait", system: {} }];
  await SF.stir({ scene: W.scene, ct, pc: false, choice: "action", count: { all: 1, capped: false }, range: 50 });
  assert.equal(rec.free.ids.length, 1);
  assert.match(await go(), /Cult Magus's Skeleton \d strikes at Karl: 1 blow/, "the one that was stirred, no other");
  await c.nextTurn();
  assert.equal(up(c), "2: Skeleton 1");
  assert.match(await go(), /Skeletons strike at Karl: 2 blows/, "on their turn all in reach still have their Action");
  assert.match(await go(), /did nothing: none of them is in reach/, "the two have made theirs, the third is far off");
});

test("Vanhel's Call: a free Action now, for those that had made theirs", async () => {
  const { all, o } = magus(), c = field(all, { ...o, dice: [12, 80, 12, 80, 12, 80, 12, 80] }), rec = S.records()[0], ct = W.tok("Cult Magus");
  W.tok("Karl").actor.system.status.wounds.value = 60;
  for (const n of [1, 2, 3]) W.tok(`Skeleton ${n}`).actor.itemTypes.trait = [{ name: "Undead", type: "trait", system: {} }];
  c.turn = 1; T.noteGroup(c);
  await F.npcAttack(F.parseAttackLine("> Attack: the Skeletons of Cult Magus on Karl"), "tutorial");
  await lines(1);
  c.turn = 0;                                                    // (the Magus casts it, before the next Round)
  const told = await SF.stir({ scene: W.scene, ct, pc: false, choice: "action", count: { all: 2, capped: false }, range: 50 });
  assert.match(told, /^Two of up to 2 Undead get a free Action now/);
  assert.equal(rec.free.ids.length, 2);
  await F.npcAttack(F.parseAttackLine("> Attack: the Skeletons of Cult Magus on Karl"), "tutorial");
  assert.match((await lines(2)).at(-1), /strike at Karl: 2 blows/);
  assert.equal(up(c), "2: Cult Magus", "nobody's turn: the tracker stays");
  assert.deepEqual(rec.free.ids, [], "and it is spent");
});

// ---------------------------------------------------------------- a group and the turn order the DM's lines are held to (#203, #199)
const dm = (...ls) => F.playOrders({ text: "", orders: ls.map((line) => ({ k: line.match(/> (\w+)/)[1].toLowerCase(), line })) }, "tutorial", true, { beat: 0, wait: 300 });
const queue = (order, o = {}) => {
  const all = [actor("Cult Magus"), ...bones(2), actor("Wolf"), actor("Karl", { ws: 35, wounds: 60 })];
  globalThis.MalusHands = { turnOver: () => true, noTurn: () => false };   // (no player's turn in these)
  return field(all, { order, at: { "Cult Magus": [0, 5], "Skeleton 1": [1, 0], "Skeleton 2": [2, 1], Wolf: [3, 0], Karl: [2, 0] }, foes: ["Karl"], groups: [{ names: ["Skeleton 1", "Skeleton 2"] }], dice: Array(24).fill(90), ...o });
};

test("a group named by a DM's line waits for its turn like one foe, and one of them that struck has played it for all", async () => {
  const c = queue(["Cult Magus", "Skeleton 1", "Skeleton 2", "Wolf", "Karl"]);
  await dm("> Attack: the Skeletons of Cult Magus on Karl");
  assert.equal(up(c), "2: Cult Magus");
  assert.match(said().at(-1), /did nothing: Cult Magus's turn comes first, and it has not acted this Round/);
  await dm("> Attack: Wolf on Karl");
  assert.match(said().at(-1), /Cult Magus's turn comes first/);
  await c.nextTurn();
  assert.equal(up(c), "2: Skeleton 1");
  await dm("> Attack: Wolf on Karl");
  assert.match(said().at(-1), /Skeleton 1's turn comes first/, "none of them has acted");
  await dm("> Attack: Skeleton 2 on Karl");
  assert.doesNotMatch(said().at(-1) ?? "", /Skeleton 2.*did nothing/, "the turn is the second one's too");
  await dm("> Attack: Wolf on Karl");
  assert.equal(up(c), "2: Wolf", "past the group's other line at one step");
});

test("a swarm that stands before a foe: the DM is told that code plays it, not to play it", async () => {
  const c = queue(["Skeleton 1", "Skeleton 2", "Wolf", "Karl"], { groups: [{ hold: "swarm", names: ["Skeleton 1", "Skeleton 2"] }] });
  await dm("> Attack: Wolf on Karl");
  assert.equal(up(c), "2: Skeleton 1");
  assert.match(said().at(-1), /Skeleton 1's turn comes first, and code plays it by itself: write the line again once the tracker has gone on\./);
});

test("an Oops! on one of a group: its lost Action is its own, the others strike; acting last is the DM's to play", async () => {
  const c = queue(["Skeleton 1", "Skeleton 2", "Wolf", "Karl"]), td = W.tok("Skeleton 1");
  assert.equal(await keepOops(td, "last"), null, "it has no turn of its own to be put last");
  assert.ok((await keepOops(td, "action"))?.words);
  c.turns[0].flags["malus-narrator"].oops = { action: c.round };
  await dm("> Attack: the Skeletons of Cult Magus on Karl");
  assert.match((await lines(1)).at(-1), /strikes? at Karl: 1 blow,/);
  assert.ok(globalThis.MalusFight.hasActed(c, "t-Skeleton 2"), "the one blow was the second's");
});

// ---------------------------------------------------------------- a player's own creatures (one turn, held for its player)
const Hands = await import(`${M}hands.js`);
const lentField = (o = {}) => {
  const all = [actor("Lambert", { type: "character", owner: "p1" }), ...bones(2, { owner: "p1" }), actor("Karl", { ws: 35, wounds: 30 })];
  const c = field(all, { at: { Lambert: [0, 5], "Skeleton 1": [1, 0], "Skeleton 2": [2, 1], Karl: [2, 0] }, foes: ["Karl"], groups: [{ caster: "Lambert", names: ["Skeleton 1", "Skeleton 2"], players: ["p1"] }], ...o });
  Hands.initHands(); c.active = true;
  c.turn = 1; T.noteGroup(c); Hands.noteTurn(c);
  return { c, rec: S.records()[0], karl: all.at(-1), all };
};

test("the DM cannot step past a player's creatures before they have acted or the player says so", async () => {
  const { c, rec } = lentField({ dice: [12, 80, 90, 40] });
  assert.match(await Hands.holdFor(c, "next"), /did nothing: it is still Skeleton 1's turn/);
  assert.equal(await SF.onClick({ do: "attack", rec: rec.id, target: "t-Karl" }, rec).then((r) => r.text), undefined);
  await lines(1);
  assert.equal(await Hands.holdFor(c, "next"), null, "their blows are struck: the turn may be left");
});

test("their player ends the group's turn: the next of all is up", async () => {
  const { c } = lentField(), cb = c.combatant;
  W.game.users.get = (id) => W.game.users.find((u) => u.id === id);
  W.game.combats.get = () => undefined;
  await Hands._test.onEndTurn({ combat: c.id, round: c.round, turn: c.turn, combatant: cb.id, from: "p1" });
  assert.equal(up(c), "2: Skeleton 1", "a window that is not in the list of fights is not heard");
  W.game.combats.get = (id) => W.game.combats.find((x) => x.id === id);
  await Hands._test.onEndTurn({ combat: c.id, round: c.round, turn: c.turn, combatant: cb.id, from: "nobody" });
  assert.equal(up(c), "2: Skeleton 1");
  await Hands._test.onEndTurn({ combat: c.id, round: c.round, turn: c.turn, combatant: cb.id, from: "p1" });
  assert.equal(up(c), "2: Karl");
});

test("their player away: they hold their place, the DM is told, and the fight goes on; back in, it waits for them", async () => {
  const { c } = lentField(), user = W.game.users.find((u) => u.id === "p1");
  W.game.users.get = (id) => W.game.users.find((u) => u.id === id);
  user.active = false;
  assert.deepEqual(await steps(c, 2), ["2: Karl", "3: Lambert"]);
  await c.nextTurn();
  for (let i = 0; i < 60 && up(c) !== "3: Karl"; i++) await new Promise((r) => setTimeout(r, 25));
  assert.equal(up(c), "3: Karl");
  assert.match((await lines(1)).at(-1), /Two Skeletons of Lambert hold their place: their player is away\. Round 3\. Next: Karl's turn/);
  user.active = true;
  assert.deepEqual(await steps(c, 2), ["4: Lambert", "4: Skeleton 1"]);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(up(c), "4: Skeleton 1");
});

test("nobody but an away player's creatures stands: the tracker does not run on by itself", async () => {
  const { c } = lentField(), user = W.game.users.find((u) => u.id === "p1");
  W.game.users.get = (id) => W.game.users.find((u) => u.id === id);
  user.active = false;
  await steps(c, 2);
  for (const cb of c.combatants) if (/Lambert|Karl/.test(cb.name)) cb.defeated = true;
  await c.nextTurn();
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(up(c), "3: Skeleton 1");
});

test("nobody left standing who can act: their turn is held for nobody", async () => {
  const { c, all } = lentField();
  all[1].statuses = new Set(["unconscious"]);
  assert.match(await Hands.holdFor(c, "next"), /did nothing/, "the other still can");
  all[2].statuses = new Set(["unconscious"]);
  assert.equal(await Hands.holdFor(c, "next"), null);
});

test("the Gamemaster's window does not move a player's creature by code, its own walk after its caster aside", () => {
  lentField();
  const td = W.tok("Skeleton 1"), move = { origin: { x: 100, y: 0 }, destination: { x: 300, y: 0 }, method: "api" };
  assert.equal(Hands.onPreMove(td, move, {}), false);
  assert.equal(Hands.onPreMove(td, move, { malusNpc: "routine" }), undefined);
  assert.equal(Hands.onPreMove(W.tok("Karl"), move, {}), undefined);
});

test("one that struck from its own sheet has made its attack: the button counts the others", async () => {
  const { c, rec, all } = lentField({ dice: [90, 40, 12, 80] });
  const t = await all[1].setupWeapon(all[1].itemTypes.weapon[0], { targets: [W.tok("Karl")] });
  await t.roll();
  await lines(1);
  for (let i = 0; i < 40 && !rec.struck; i++) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(rec.struck?.ids, ["t-Skeleton 1"]);
  assert.deepEqual(await SF.onClick({ do: "attack", rec: rec.id, target: "t-Karl" }, rec), {});
  assert.match((await lines(2)).at(-1), /Lambert's Skeleton 2 strikes at Karl: 1 blow/);
});
