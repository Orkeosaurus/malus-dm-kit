// Tests for a steed a spell calls up (issue #176, brief project-files/briefs/summoning.md "Steeds and beasts"):
// malus-narrator/mount-spell.js through mount.js, on a mocked Foundry (small-foundry.mjs). The real one is the PC step's
// (dm-kit/build-test/magic/test-summoning.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, reset, dustin, click, ops, load } from "./small-foundry.mjs";

const Spell = await load("mount-spell.js"), Food = await load("food.js"), Eng = await load("mount-engine.js");
const api = globalThis.MalusMount;
const RIDE = { "summon mount": { talent: "Animal Affinity", with: 20, without: -20 }, shadowsteed: { skill: "Language (Magick)" } };
let binned = [];
function table({ kind = "Field", rider = {} } = {}) {
  reset(); binned = [];
  game.scenes.length = 0; game.actors.length = 0; game.combats.length = 0;
  const sc = scene(kind, { indoor: kind === "Cellar" });
  game.scenes.active = sc; canvas.scene = sc;
  const pc = actor("Lambert Georgroch", { type: "character", owners: [dustin.id], skills: { Ride: 5 }, ...rider }), t = token(sc, pc, 500, 500, { disposition: 1 });
  dustin.character = pc;
  globalThis.MalusNPC = { putAway: async (td, o) => { binned.push([td.name, o.way]); td.hidden = true; (td.flags.world ??= {}).malusState = { gone: true }; }, isGone: (td) => !!td.flags?.world?.malusState?.gone, fightOn: () => null };
  const sheet = actor("Riding Horse", { type: "creature", size: "lrg", move: 7, proto: { width: 2, height: 2 } });
  sheet.toObject = () => ({ _id: sheet.id, name: sheet.name, type: "creature", system: structuredClone(sheet.system), prototypeToken: { width: 2, height: 2 }, flags: { world: { sceneMakerMade: true } } });
  return { sc, pc, t, sheet };
}
const call = (w, o = {}) => api.spellSteed({ scene: w.sc, ct: w.t, sheet: w.sheet, name: "Shadowsteed", ride: RIDE.shadowsteed, flag: { id: "r1", key: "shadowsteed", hold: "mount" }, ...o });

test("a player's steed is a mount of their own: beside them, their sheet, linked, and their panel's Mount works", async () => {
  const w = table(), r = await call(w), steed = game.actors.get(r.actorId);
  assert.equal(r.error, undefined);
  assert.equal(r.name, "Lambert's Shadowsteed");
  assert.equal(r.beside, true);
  assert.ok(steed.testUserPermission(dustin, "OWNER"));
  assert.equal(steed.flags.world.sceneMakerMade, undefined, "the Scene Maker's mark stays off the copy");
  assert.equal(w.pc.system.status.mount.id, steed.id);
  assert.ok([...w.sc.tokens].some((t) => t.actorId === steed.id));
  assert.ok(ops(w.pc, w.sc).includes("mount"), ops(w.pc, w.sc).join(", "));
  assert.ok(!ops(w.pc, w.sc).some((o) => /care|carer/i.test(o)), "a spell feeds it: no Care button");
  await click(dustin, w.pc, "mount", steed);
  assert.equal(w.pc.system.status.mount.mounted, true);
});

test("indoors it waits outside", async () => {
  const w = table({ kind: "Cellar" }), r = await call(w);
  assert.equal(r.beside, false);
  assert.equal(r.outside, true);
  assert.equal(Eng.stateOf(game.actors.get(r.actorId).flags.world.malusMount).state, "left");
});

test("Ride by the spell's words: another skill for its caster alone, a Talent held or not", async () => {
  const w = table(), other = actor("Anna", { type: "character" }), r = await call(w), steed = game.actors.get(r.actorId);
  assert.deepEqual(Spell.rideOf({ actor: steed }, w.pc), { skill: "Language (Magick)" });
  assert.deepEqual(Spell.rideOf({ actor: steed }, other), { skill: "Ride" });
  const m = table(), s = await call(m, { name: "Riding Horse", ride: RIDE["summon mount"] }), horse = game.actors.get(s.actorId);
  assert.equal(s.rideMod, -20);
  const friend = { id: "x", itemTypes: { talent: [{ name: "Animal Affinity" }] } };
  assert.deepEqual(Spell.rideOf({ actor: horse }, friend), { skill: "Ride", modifier: 20 });
  assert.deepEqual(Spell.rideOf({ actor: actor("Plain Horse") }, m.pc), { skill: "Ride" });
});

test("an NPC's steed is a token beside them with the spell's mark, on the sheet as it is", async () => {
  const w = table(), magus = actor("Cult Magus"), ct = token(w.sc, magus, 1500, 1500, { disposition: -1 }), n = game.actors.length;
  const r = await call(w, { ct });
  assert.ok(r.tokenId && !r.actorId);
  assert.equal(game.actors.length, n, "no sheet of its own");
  const td = w.sc.tokens.get(r.tokenId);
  assert.equal(td.flags["malus-narrator"].summon.id, "r1");
  assert.deepEqual(Spell.rideOf({ token: td }, magus), { skill: "Language (Magick)" });
});

test("it goes: the rider falls first, then the token, the link and the sheet", async () => {
  const w = table(), r = await call(w), steed = game.actors.get(r.actorId), falls = [];
  await click(dustin, w.pc, "mount", steed);
  const was = api.fight.thrown;
  api.fight.thrown = async (x, why) => { falls.push([x.rider?.name, x.as, why]); return `${x.rider?.name} falls.`; };
  let text;
  try { text = await api.spellSteedEnds({ actorId: steed.id, why: "Shadowsteed" }); } finally { api.fight.thrown = was; }
  assert.deepEqual(falls, [["Lambert Georgroch", "rider", "Shadowsteed is over"]]);
  assert.match(text, /falls/);
  assert.deepEqual(binned.map((b) => b[0]), ["Lambert's Shadowsteed"]);
  assert.notEqual(w.pc.system.status.mount.id, steed.id);
  assert.match(steed.name, /^\(bin\) /);
});

test("no meal and no day's care for it", async () => {
  const w = table(), r = await call(w), steed = game.actors.get(r.actorId);
  const named = Food.people("campaign", { pcs: [w.pc], hirelings: [], here: () => true }, { testHere: [], animals: [] }).map((p) => p.actor.name);
  assert.deepEqual(named, ["Lambert Georgroch"]);
  assert.deepEqual(await api.careDawn({ people: [{ actor: steed, kind: "animal", here: true }] }), []);
});
