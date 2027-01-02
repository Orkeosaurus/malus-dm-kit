// Falls from the air, a panicked mount up there, and flying by oneself (flying mounts #214 Build 1), on a small Foundry
// (small-foundry.mjs): flight-fall.js, and its doors in mount-fight.js, mount-spell.js, sky.js and mount.js. The rules are
// sky-engine.js's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, click, ops, as, reset, wait, fire, said, whispers, given, rolled, dice, handlers, gm, dustin, riki, load, combat, hooks } from "./small-foundry.mjs";

const Sky = await load("sky-engine.js"), ME = await load("mount-engine.js"), Fall = await load("flight-fall.js"), Spell = await load("mount-spell.js");
const big = { width: 2, height: 2 };
const hurts = [], damage = [];
globalThis.MalusFight = {
  hurt: async (tok, words) => { hurts.push(`${tok.name}: ${words}`); return { text: `${tok.name} took the fall` }; },
  damage: async (line) => { damage.push(line); },
};
const all = () => said.join("\n");
const clean = () => { reset(); hurts.length = 0; damage.length = 0; globalThis.game.combats.length = 0; };
// a PC on a Pegasus of theirs, an NPC on a Griffon, a foe on the ground, on a map outdoors
function stage({ up = 30, traits = ["Flight (80)", "Trained (Broken, Mount)"], skills = { "Ride (Horse)": 5 } } = {}) {
  clean();
  const sc = scene("Cliff road", { where: "outdoor" });
  globalThis.game.scenes.active = sc; globalThis.canvas.scene = sc;
  const pc = actor("Mina Rider", { type: "character", owners: [dustin.id], skills });
  const items = traits.filter((t) => /^Flight/.test(t)).map((t) => ({ name: "Flight", type: "trait", system: { specification: { value: /\d+/.exec(t)[0] } } }));
  const peg = actor("Mina's Pegasus", { traits, items, proto: big, size: "lrge", move: 8, owners: [dustin.id], flags: { malusMount: { owner: pc.id, state: "ridden", sheet: "Pegasus" } } });
  const P = token(sc, peg, 1000, 1000, { elevation: up }), R = token(sc, pc, 1000, 1000, { elevation: up, disposition: 1 });
  pc.system.status.mount = { id: peg.id, mounted: true, isToken: false };
  R.flags.wfrp4e = { mount: P.id };
  const foeA = actor("Bandit"), foe = token(sc, foeA, 400, 1050, { disposition: -1 });
  return { sc, pc, peg, P, R, foe };
}
function npcPair(sc, { up = 20, x = 2400, traits = ["Flight (60)"] } = {}) {
  const k = actor("Knight"), g = actor("Griffon", { traits, proto: big, size: "lrge", move: 6 });
  const G = token(sc, g, x, 2400, { elevation: up, disposition: -1 }), K = token(sc, k, x, 2400, { elevation: up, disposition: -1 });
  k.system.status.mount = { id: g.id, mounted: true, isToken: false };
  K.flags.wfrp4e = { mount: G.id };
  return { k, g, K, G };
}

test("the rules: what stops a flier, how far it drops, what a fall does", () => {
  assert.equal(Sky.grounded({ fly: 80 }), null);
  assert.equal(Sky.grounded({ down: ["prone"], fly: 80 }), "Prone");
  assert.equal(Sky.grounded({ flight: false, fly: 0 }), "its Flight is gone");
  assert.equal(Sky.grounded({ fly: 0, note: "Entangled: no Move (Core p. 168)" }), "Entangled");
  assert.deepEqual(Sky.drop(30, { yards: 10 }), { fell: 10, left: 20 });
  assert.deepEqual(Sky.drop(30, { yards: 90 }), { fell: 30, left: 0 });
  assert.deepEqual(Sky.drop(30, { all: true }), { fell: 30, left: 0 });
  assert.equal(Sky.fallWarning(30), "From here a fall is 1d10 + 90 Damage.");
  assert.equal(Sky.high(4), false); assert.equal(Sky.high(5), true);
  assert.equal(Sky.roundsLeft({ remaining: 1, units: "rounds" }), 1);
  assert.equal(Sky.roundsLeft({ remaining: 12, type: "seconds" }, { rounds: 4 }), 2);
  assert.equal(Sky.roundsLeft({ remaining: 3600, type: "seconds" }, { seconds: 3600 }), null, "an hour's spell ends in no Round");
  assert.equal(Sky.roundsLeft({}), null);
});

test("a flier knocked out: the DM is told who, how high and why, and nothing moves until the line", async () => {
  const { P, R, peg } = stage();
  await peg.addCondition("unconscious"); await wait();
  assert.match(all(), /Mina's Pegasus is 30 yards up with Mina Rider on its back and cannot fly: Unconscious/);
  assert.match(all(), /> Do: falls Mina's Pegasus, <N> yards.*all the way.*1d10 \+ 90 Damage/);
  assert.equal(P.elevation, 30); assert.equal(R.elevation, 30);
  assert.deepEqual([hurts, damage], [[], []]);
  assert.ok(R.actor.system.status.mount.mounted, "nobody is thrown: the pair falls together");
  const n = said.length;
  await fire("createActiveEffect", peg.fx("unconscious")); await wait();
  assert.equal(said.length, n, "told once");
});

test("a part of the way: the pair is lower and nobody is hurt yet; all the way: the whole fall is rolled for the mount, the PC's waits", async () => {
  const { P, R, peg, pc } = stage();
  await peg.addCondition("unconscious"); await wait(); reset();
  let r = await Fall.line(P, { yards: 10 });
  assert.match(r, /^ok: Mina's Pegasus fell 10 yards, Mina Rider with it: 20 yards up now\. No harm yet: only the ground hurts, and then for the whole fall/);
  assert.deepEqual([P.elevation, R.elevation, hurts.length], [20, 20, 0]);
  r = await Fall.line(R, { all: true });                   // the rider's name means the pair
  assert.match(r, /^ok: Mina's Pegasus fell 20 yards to the ground \(30 yards in all\), Mina Rider with it and out of the saddle/);
  assert.deepEqual([P.elevation, R.elevation], [0, 0]);
  assert.deepEqual(hurts, ["Mina's Pegasus: fall of 30 yards"]);
  assert.match(r, /Their player chooses, never you: the fall \("> Damage: Mina Rider, fall of 30 yards": 1d10 \+ 90 Damage\), or a Fate point \("> Do: fate Mina Rider, missed"\)/);
  assert.match(whispers.map((w) => w.content).join("\n"), /is falling 30 yards/);
  assert.equal(pc.system.status.mount.mounted, false);
  assert.match(await Fall.line(P, { all: true }), /^refused: .*on the ground/);
});

test("a mount killed in the air, its rider taken off by the system first: they still fall together", async () => {
  const { sc } = stage();
  const { k, g, K, G } = npcPair(sc);
  await fire("preUpdateActor", k, { system: { status: { mount: { mounted: false } } } }, {});
  await k.update({ "system.status.mount.mounted": false });
  await g.addCondition("dead"); await wait();
  assert.match(all(), /Griffon is 20 yards up with Knight on its back and cannot fly: it is dead/);
  assert.deepEqual(damage, [], "no saddle fall");
  const r = await Fall.line(G, { all: true });
  assert.match(r, /Griffon fell 20 yards to the ground, Knight with it/);
  assert.deepEqual(hurts, ["Knight: fall of 20 yards"], "the dead Griffon feels nothing");
  assert.deepEqual([K.elevation, G.elevation], [0, 0]);
});

test("its Flight gone (a spell's end), on the PC's own wings", async () => {
  clean();
  const sc = scene("Hill", { where: "outdoor" }); globalThis.game.scenes.active = sc; globalThis.canvas.scene = sc;
  const traits = ["Flight (60)"], pc = actor("Lena Wizard", { type: "character", owners: [dustin.id], traits }), t = token(sc, pc, 500, 500, { elevation: 12, disposition: 1 });
  traits.length = 0;
  await fire("deleteItem", { name: "Flight", type: "trait", parent: pc }); await wait(450);
  assert.match(all(), /Lena Wizard is 12 yards up and cannot fly: its Flight is gone/);
  assert.equal(t.elevation, 12);
  const r = await Fall.line(t, { all: true });
  assert.match(r, /Lena falls 12 yards to the ground\. Their player chooses/);
  assert.deepEqual(hurts, []);
  assert.equal(t.getFlag("world", "malusFall"), undefined, "nothing is owed once it is down");
});

test("its tokens on maps put away are no news: only the players' map, or one its fight is on", async () => {
  clean();
  const old = scene("Old map", { where: "outdoor" }), sc = scene("Hill now", { where: "outdoor" }); globalThis.game.scenes.active = sc; globalThis.canvas.scene = sc;
  const traits = ["Flight (60)"], pc = actor("Lena Elder", { type: "character", owners: [dustin.id], traits });
  const left = token(old, pc, 500, 500, { elevation: 20, disposition: 1 }), t = token(sc, pc, 500, 500, { elevation: 8, disposition: 1 });
  await pc.addCondition("prone"); await wait();
  assert.match(all(), /Lena Elder is 8 yards up/); assert.doesNotMatch(all(), /20 yards up/);
  assert.equal(left.getFlag("world", "malusFall"), undefined); assert.ok(t.getFlag("world", "malusFall"));
  await pc.removeCondition("prone"); reset();
  combat(old, [left]);
  traits.length = 0;
  await fire("deleteItem", { name: "Flight", type: "trait", parent: pc }); await wait(450);
  assert.match(all(), /20 yards up/, "its fight is on that map");
});

test("no Move at its Turn's start: told then, for the mount under a rider too; a free flier is left alone", async () => {
  const { sc, P, R, peg, foe } = stage();
  const c = combat(sc, [foe, R]);
  await peg.addCondition("entangled"); await wait();
  assert.equal(all(), "", "not at once");
  c.turn = 1; await fire("updateCombat", c, { turn: 1 }); await wait();
  assert.match(all(), /Mina's Pegasus is 30 yards up with Mina Rider on its back and cannot fly: Entangled/);
  await peg.removeCondition("entangled"); reset();
  c.round = 2; c.turn = 1; await fire("updateCombat", c, { round: 2, turn: 1 }); await wait();
  assert.equal(all(), "", "it flies: circling over its square is flying");
  assert.equal(P.elevation, 30);
});

test("a rider thrown high up falls from there: a PC's is held, an NPC's rolled; the mount stays up", async () => {
  const { sc, P, R, pc } = stage();
  await pc.addCondition("unconscious"); await wait();
  assert.match(all(), /Mina Rider falls from Mina's Pegasus \(.*\), 30 yards up\. Mina's Pegasus is still in the air, riderless\. Mina falls 30 yards to the ground\. Their player chooses/);
  assert.deepEqual([P.elevation, R.elevation, damage.length, hurts.length], [30, 0, 0, 0]);
  const { K, G, k } = npcPair(sc);
  await k.addCondition("prone"); await wait();
  assert.deepEqual([G.elevation, K.elevation], [20, 0]);
  assert.deepEqual(hurts, ["Knight: fall of 20 yards"]);
});

test("below 5 yards up a thrown rider falls as from any saddle, and the mount steps aside", async () => {
  const { R, P, pc } = stage({ up: 3 });
  await pc.addCondition("unconscious"); await wait();
  assert.equal(damage.length, 1);
  assert.match(damage[0], /^> Damage: Mina Rider, fall of \d yards$/);
  assert.equal(R.elevation, 0);
  assert.equal(P.elevation, 3);
  assert.notDeepEqual([P.x, P.y], [R.x, R.y]);
});

test("a horse on high ground is no flier: a rider thrown from it falls from the saddle alone", async () => {
  const { R, P, pc, peg } = stage({ up: 20, traits: [] });
  await pc.addCondition("unconscious"); await wait();
  assert.match(damage[0], /^> Damage: Mina Rider, fall of \d yards$/);
  assert.deepEqual([R.elevation, P.elevation], [20, 20], "up on its roof still");
  reset(); await peg.addCondition("unconscious"); await wait();
  assert.doesNotMatch(all(), /cannot fly/);
});

test("the falls line is for what cannot fly: refused for a sound flier, and a caught fall is behind it at its next Turn", async () => {
  const { sc, P, R, peg, foe } = stage(), c = combat(sc, [foe, R]);
  assert.match(await Fall.line(P, { all: true }), /^refused: Mina's Pegasus can still fly.*"> Move: Mina's Pegasus to here, land"/);
  await peg.addCondition("prone"); await wait();
  await Fall.line(P, { yards: 10 });
  assert.equal(P.getFlag("world", "malusFall").fell, 10);
  await peg.removeCondition("prone");
  c.turn = 1; await fire("updateCombat", c, { turn: 1 }); await wait();
  assert.equal(P.getFlag("world", "malusFall"), undefined);
  assert.match(await Fall.line(P, { all: true }), /^refused: .*can still fly/);
  assert.equal(P.elevation, 20);
});

test("a Broken mount in the air bolts by its Flight, at its height, over a wall outdoors, the PC with it", async () => {
  const { sc, P, R, foe } = stage({ traits: ["Flight (40)"] });
  sc.walls.push({ id: "w", c: [1400, 0, 1400, 4000], move: 20, door: 0, ds: 0 });
  const line = await globalThis.MalusMount.fight.bolt(R, P);
  assert.match(line, /bolted 40 yards through the air, 30 yards up, away from Bandit, carrying Mina Rider/);
  assert.deepEqual([P.x, P.y, P.elevation], [3000, 1000, 30]);
  assert.deepEqual([R.x, R.elevation], [3000, 30]);
  await P.actor.addCondition("entangled");
  assert.match(await globalThis.MalusMount.fight.bolt(R, P), /cannot fly now/);
  assert.equal(foe.x, 400);
});

test("Jump off high up says the fall first; the second press is the jump", async () => {
  const { sc, P, R, pc, peg } = stage();
  combat(sc, [R]);
  await peg.addCondition("broken", 2); await wait(); reset();
  const b = globalThis.MalusMount.rowFor(pc, sc).buttons.find((x) => x.op === "jump");
  assert.match(b.title, /From here a fall is 1d10 \+ 90 Damage/);
  let line = await click(dustin, pc, "jump", peg);
  assert.match(line, /From here a fall is 1d10 \+ 90 Damage\. Press Jump off again/);
  assert.equal(R.elevation, 30);
  line = await click(dustin, pc, "jump", peg);
  assert.match(line, /jumps from the saddle/);
  assert.equal(R.elevation, 0);
  assert.match(all(), /Mina falls 30 yards/);
  assert.equal(P.elevation, 30);
});

test("the mount's own Ride: asked where its rider has it; a horse keeps the plain one", () => {
  assert.equal(ME.rideFor(["Ride (Horse)", "Ride (Pegasus)"], "Mina's Pegasus / Pegasus"), "Ride (Pegasus)");
  assert.equal(ME.rideFor(["Ride (Horse)"], "Pegasus"), null);
  assert.equal(ME.rideFor(["Ride (Horse)"], "Riding Horse"), null);
  assert.equal(ME.rideFor(["Ride (Griffon)", "Ride (Horse)"], "Riding Horse"), "Ride (Horse)", "with two, a bare Ride would find neither");
  assert.equal(ME.rideFor(["Ride (Griffon)"], "Hippogryph"), null);
  const { P, pc } = stage({ skills: { "Ride (Horse)": 5, "Ride (Pegasus)": 3 } });
  assert.deepEqual(Spell.rideOf({ token: P }, pc), { skill: "Ride (Pegasus)" });
});

test("a PC with Flight of their own: Fly, Height and Land on their panel; the fall from there is said; the DM is told", async () => {
  clean();
  const sc = scene("Hill 2", { where: "outdoor" }); globalThis.game.scenes.active = sc; globalThis.canvas.scene = sc;
  const pc = actor("Otto Winged", { type: "character", owners: [riki.id], traits: ["Flight (40)"] }), t = token(sc, pc, 500, 500, { disposition: 1 });
  assert.deepEqual(ops(pc, sc), ["flyup"]);
  let line = await click(riki, pc, "flyup", { id: t.id }, { value: "20" });
  assert.match(line, /takes to the air\. From here a fall is 1d10 \+ 60 Damage\./);
  assert.equal(t.elevation, 20);
  assert.match(all(), /Otto Winged is 20 yards up\./); assert.doesNotMatch(all(), /rider/);
  assert.deepEqual(ops(pc, sc), ["flydown", "flyheight"]);
  line = await click(riki, pc, "flyheight", { id: t.id }, { value: "8" });
  assert.match(line, /8 yards up\. From here a fall is 1d10 \+ 24/);
  await click(riki, pc, "flydown", { id: t.id });
  assert.equal(t.elevation, 0);
  await pc.addCondition("entangled");
  assert.match(await click(riki, pc, "flyup", { id: t.id }, { value: "20" }), /cannot take to the air now \(Entangled\)/);
  assert.equal(t.elevation, 0);
  const walker = actor("Plain Walker", { type: "character", owners: [dustin.id] }), w = token(sc, walker, 900, 900, { disposition: 1 });
  assert.deepEqual(ops(walker, sc), []);
  assert.match(await click(dustin, walker, "flyup", { id: w.id }), /no Flight trait/);
});

test("a spell's Flight in its last Round is told as its Turn starts, and when it takes off after that (#214)", async () => {
  clean();
  const sc = scene("Hill 3", { where: "outdoor" }); globalThis.game.scenes.active = sc; globalThis.canvas.scene = sc;
  const pc = actor("Lena Wizard", { type: "character", owners: [dustin.id], traits: ["Flight (60)"], items: [{ name: "Flight", type: "trait", flags: { wfrp4e: { fromEffect: "fx1" } }, system: { specification: { value: "60" } } }] });
  const other = actor("Bandit"), t = token(sc, pc, 500, 500, { disposition: 1 }), o = token(sc, other, 900, 500);
  const spell = { id: "fx1", duration: { remaining: 2, units: "rounds" }, _source: { duration: { rounds: 2 } } }, get = pc.effects?.get;
  pc.effects = Object.assign([...(pc.effects ?? [])], { get: (i) => (i === "fx1" ? spell : get?.call(pc.effects, i)) });
  const c = combat(sc, [t, o]); c.turn = 0;
  await click(dustin, pc, "flyup", { id: t.id }, { value: "12" }); await wait();
  assert.doesNotMatch(all(), /Flight ends|ends with/i);
  await click(dustin, pc, "flydown", { id: t.id }); await wait(); reset();
  spell.duration.remaining = 1; c.round = 2;
  await fire("updateCombat", c, { round: 2, turn: 0 }); await wait();
  assert.equal(all(), "", "on the ground there is nothing to warn of");
  await click(dustin, pc, "flyup", { id: t.id }, { value: "12" }); await wait();
  const line = Sky.S.endsSoon("Lena Wizard", 12);
  assert.ok(said.some((s) => s.includes(line)), all());
  assert.ok(whispers.some((w) => w.content.includes(line.slice(0, 30))));
  const n = said.filter((s) => s.includes(line)).length;
  await click(dustin, pc, "flyheight", { id: t.id }, { value: "14" }); await wait();
  assert.equal(said.filter((s) => s.includes("Round")).length, n, "told once a Round");
});

test("an NPC stays on its mount in the air: the DM's dismount is refused there", async () => {
  const { sc } = stage(), { K } = npcPair(sc);
  const pick = (list, name) => { const hit = list.find((t) => t.name === name); return hit ? { hit } : { error: "none" }; };
  const r = await globalThis.MalusMount.line("dismount", { rider: "Knight" }, { scene: sc, isPlayerToken: () => false, pick });
  assert.match(r, /^refused: Griffon is in the air/);
  assert.equal(K.elevation, 20);
});
