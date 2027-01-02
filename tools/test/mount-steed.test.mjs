// A mount won in the story (flying mounts #214 Build 1): the DM's "> Do: steed" line, mount-steed.js through mount.js and
// do.js, on a small Foundry (small-foundry.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, reset, wait, said, whispers, dustin, load, combat, apply } from "./small-foundry.mjs";

const ME = await load("mount-engine.js"), D = await load("do.js");
const trait = (name, spec = "", more = {}) => ({ _id: `${name}${spec}`.replace(/\W/g, ""), type: "trait", name, system: { specification: { value: spec }, disabled: false, ...more } });
const sheets = {
  "wfrp4e-core.actors": [{ name: "Pegasus", size: "lrg", items: [trait("Flight", "100"), trait("Skittish"), trait("Trained", "Broken, Drive, Mount, War", { disabled: true })] },
    { name: "Giant Rat", size: "ltl", items: [] }, { name: "Griffon", size: "lrg", items: [trait("Flight", "80")] }],
  "wfrp4e-zoo.actors": [{ name: "Hippogryph", size: "lrg", items: [trait("Flight", "100")] }, { name: "Pegasus", size: "enor", items: [] }],
};
for (const [key, list] of Object.entries(sheets)) globalThis.game.packs.set(key, {
  getIndex: async () => list.map((s) => ({ _id: s.name, name: s.name, type: "creature" })),
  getDocument: async (id) => { const s = list.find((x) => x.name === id); return { toObject: () => structuredClone({ _id: id, name: s.name, type: "creature", system: { details: { size: { value: s.size }, move: { value: 8 } } }, items: s.items, prototypeToken: { width: 2, height: 2 } }) }; },
});
globalThis.MalusNPC = {
  putAway: async (td) => { apply(td, { hidden: true, "flags.world.malusState": { gone: true } }); },
  bringBack: async (td) => { apply(td, { hidden: false }); delete td.flags.world.malusState.gone; },
};
const sc = scene("Foothills", { where: "outdoor" });
globalThis.game.scenes.active = sc;
const mina = actor("Mina Rider", { type: "character", owners: [dustin.id] }), M = token(sc, mina, 1000, 1000, { disposition: 1 });
const env = { scene: sc, mode: "campaign", actors: globalThis.game.actors, isPlayerToken: (t) => t.actor?.type === "character", isPC: (a) => a.type === "character" };
const steed = (args) => D.runLine({ form: "steed", args: { pc: "Mina", ...args } }, env);
const mine = () => globalThis.MalusMount.animalsOf(mina);
const trained = (a) => Array.from(a.items).filter((i) => /^trained/i.test(i.name)).map((i) => [i.system.specification.value, !!i.system.disabled]);

test("breaking a creature in: one Trained trait, what it had on kept, what nobody took left out", () => {
  const words = (items, o, system = {}) => ME.breakIn({ items, system }, o).items.filter((i) => /^trained/i.test(i.name)).map((i) => `${i.system.specification.value}${i.system.disabled ? " off" : ""}`);
  assert.deepEqual(words([]), ["Broken, Mount"]);
  assert.deepEqual(words([trait("Trained", "Broken, Drive, Mount, War", { disabled: true })]), ["Broken, Mount"]);
  assert.deepEqual(words([trait("Trained (War)"), trait("Trained (Mount)", "", { disabled: true })]), ["War, Broken, Mount"]);
  assert.deepEqual(words([trait("Trained", "Broken")], { war: true }), ["Broken, Mount, War"]);
  const t = trait("Trained", "Magic"), d = ME.breakIn({ items: [t], system: { excludedTraits: [t._id, "other"] } });
  assert.deepEqual(d.items.map((i) => i.system.specification.value), ["Broken, Mount"]);
  assert.deepEqual(d.system.excludedTraits, ["other"]);
});

test("a sheet's own numbers: its size by its Size trait, the Griffon's Move by the book, its training in words", () => {
  const size = (v, items = [], system = {}) => ME.sizeOfData({ items, system: { details: { size: { value: v } }, ...system } });
  assert.deepEqual([size("avg", [trait("Size", "Enormous")]), size("avg", [trait("Size (Small)")]), size("lrg"), size("avg", [trait("Size", "Large", { disabled: true })]), ME.sizeOfData({})], ["enor", "sml", "lrg", "avg", "avg"]);
  assert.equal(size("avg", [trait("Size", "Large")], { excludedTraits: ["SizeLarge"] }), "avg");
  const move = (pack, name) => ME.byTheBook({ system: { details: { move: { value: 4 } } } }, { pack, name }).system.details.move.value;
  assert.deepEqual([move("wfrp4e-core.actors", "Griffon"), move("wfrp4e-core.actors", "Wyvern"), move("wfrp4e-zoo.actors", "Griffon"), move(null, "Griffon")], [6, 4, 4, 4]);
  assert.equal(ME.trainedWords(ME.breakIn({ items: [trait("Trained", "Broken, Mount, Shock Cavalry, War")] })), "Trained (Broken, Mount, Shock Cavalry, War)");
});

test("from an owned sheet: the player's own, trained, beside them on the map, linked and not mounted; how it came is kept", async () => {
  reset();
  const r = await steed({ creature: "Pegasus", name: "Snow", how: "a gift of the Elector" });
  assert.match(r, /^ok: Mina's Pegasus is theirs: "Snow" was made from the Core Rulebook sheet, Trained \(Broken, Mount\), owned by their player, beside Mina on the map\. How it came: a gift of the Elector\./);
  const [a] = mine();
  assert.equal(a.name, "Snow");
  assert.equal(a.system.details.size.value, "lrg", "Core's sheet before the Zoo's");
  assert.deepEqual(trained(a), [["Broken, Mount", false]]);
  assert.ok(a.testUserPermission(dustin));
  assert.equal(a.getFlag("world", "malusMount").how, "a gift of the Elector");
  assert.equal(a.getFlag("world", "malusMount").item, null);
  assert.deepEqual([mina.system.status.mount.id, mina.system.status.mount.mounted], [a.id, false]);
  assert.ok(sc.tokens.some((t) => t.actorId === a.id));
  assert.match(whispers.map((w) => w.content).join(), /Snow is yours/);
  assert.equal(await globalThis.MalusMount.sold(mina, { itemId: "x", name: "Pegasus" }), null, "a sale of something else never takes it");
});

test("the Imperial Zoo's sheets count for this line; war training with \"war\"", async () => {
  const r = await steed({ creature: "hippogryph", war: true, how: "taken as a chick" });
  assert.match(r, /"Mina's Hippogryph" was made from the Imperial Zoo sheet, Trained \(Broken, Mount, War\)/);
  assert.deepEqual(trained(mine().find((a) => /Hippogryph/.test(a.name))), [["Broken, Mount, War", false]]);
});

test("a creature on the map: that very one, its Wounds kept; its own token put away and given back by undo", async () => {
  const wild = actor("Griffon", { type: "creature", size: "lrg", proto: { width: 2, height: 2 }, status: { wounds: { value: 5, max: 40 } } });
  wild.toObject = () => structuredClone({ _id: wild.id, name: wild.name, type: "creature", system: wild.system, items: [trait("Flight", "80")], flags: { "malus-narrator": { sheet: 1 } }, prototypeToken: { width: 2, height: 2 } });
  wild.system.details.move = { value: 4 }; wild._stats = { compendiumSource: "Compendium.wfrp4e-core.actors.Actor.Griffon" };      // cast from Core's sheet
  const W = token(sc, wild, 2000, 1600, { name: "Old Beak" });
  const r = await steed({ creature: "Old Beak", how: "fed through the winter" });
  assert.match(r, /^ok: Mina's Griffon is theirs: "Mina's Griffon" was made from Old Beak on the map, its Wounds and Conditions kept, .*, where it stood\. How/);
  const a = mine().find((x) => /Griffon/.test(x.name)), t = sc.tokens.find((x) => x.actorId === a.id);
  assert.equal(a.system.status.wounds.value, 5);
  assert.equal(a.system.details.move.value, 6, "the book's Move here too");
  assert.equal(a.flags["malus-narrator"], undefined, "the Scene Maker's mark stays off it");
  assert.deepEqual([t.x, t.y], [2000, 1600]);
  assert.equal(W.hidden, true);
  const u = await steed({ undo: true });
  assert.match(u, /^ok: Mina's Griffon is no longer Mina's: its sheet is in the Build bin, and Old Beak stands on its map again as it was/);
  assert.equal(W.hidden, false);
  assert.ok(!mine().includes(a));
  assert.ok(t.hidden, "its token is put away");
  assert.ok(globalThis.game.actors.includes(a), "nothing is deleted");
});

test("refused: too small, no such sheet, no PC, a player's own, one in the fight or ridden", async () => {
  assert.match(await steed({ creature: "Giant Rat", how: "x" }), /^refused: a Giant Rat is smaller than Mina/);
  assert.match(await steed({ creature: "Pegasos", how: "x" }), /^refused: no owned book has a creature sheet called "Pegasos"/);
  assert.match(await steed({ creature: "Winged Pegasus", how: "x" }), /like it: Pegasus/);
  actor("Otto Innkeeper");
  assert.match(await D.runLine({ form: "steed", args: { pc: "Otto", creature: "Pegasus", how: "x" } }, env), /^refused: Otto Innkeeper is no player's character/);
  assert.match(await steed({ creature: "Snow", how: "x" }), /^refused: Snow is a player's own animal already/);
  assert.match(await steed({ creature: "Mina Rider", how: "x" }), /^refused: .*Rule Zero/);
  const wolf = actor("Dire Wolf", { type: "creature", size: "lrg" }), w = token(sc, wolf, 3000, 3000);
  const c = combat(sc, [w]);
  assert.match(await steed({ creature: "Dire Wolf", how: "x" }), /^refused: Dire Wolf is in the fight/);
  c.started = false;
  const before = mine().length;
  assert.equal(before, 2);
  await steed({ undo: true }); await steed({ undo: true });
  assert.equal(mine().length, 0);
  assert.match(await steed({ undo: true }), /^refused: no steed line made Mina a mount/);
  await wait();
});

test("the falls line: through do.js to the flier's own file", async () => {
  const g = actor("Wyvern", { type: "creature", traits: ["Flight (80)"], size: "enor" }); const w = token(sc, g, 500, 3000, { elevation: 12 });
  globalThis.MalusFight = { hurt: async (t, words) => ({ text: `${t.name}: ${words}` }) };
  assert.match(await D.runLine({ form: "falls", args: { token: "Wyvern", all: true } }, env), /^refused: Wyvern can still fly/);
  assert.equal(w.elevation, 12);
  await g.addCondition("unconscious");
  assert.match(await D.runLine({ form: "falls", args: { token: "Wyvern", all: true } }, env), /^ok: Wyvern fell 12 yards to the ground\. Wyvern: fall of 12 yards/);
  assert.match(await D.runLine({ form: "falls", args: { token: "Wyvern", all: true } }, env), /^refused: Wyvern is on the ground/);
  assert.match(await D.runLine({ form: "falls", args: { token: "Nobody", all: true } }, env), /^failed: no token/);
});
