// Areas on a mocked Foundry (issue #178 Build 1): a cast of the DM's lands on everyone inside, once each, as its row and
// its item say. The finder and the table on their own: area-engine.test.mjs, area-rules.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "./area-table.mjs";
import { field, spell, effect, cast, passed, failed, last, settled } from "./area-table.mjs";
import * as S from "../../dm-kit/voice/foundry-module/malus-narrator/area-lasting.js";
import * as O from "../../dm-kit/voice/foundry-module/malus-narrator/area-ops.js";

const line = async (w, text, r = {}) => { A.NEXT.push(cast(r)); await w.M.line(text, "tutorial"); return last(); };
const onWhom = () => A.HITS.map((h) => h.on);

test("a damaging area cast at somebody lands on everyone within it, friends too, and the DM is told who", async () => {
  const w = await field();
  w.learn(w.magus, spell("Blast", { damage: 6, target: "AoE (8 yards)" }));
  const said = await line(w, "> Cast: Cult Magus, Blast on Lambert", { damage: 9 });
  assert.deepEqual(onWhom(), ["Lambert", "Sister Anna"], "4 yards around Lambert: Anna stands 3 off");
  assert.match(said, /The area: 8 yards across, on Lambert\./);
  assert.match(said, /Lambert: 9 damage/);
  assert.match(said, /Sister Anna: 9 damage/);
  assert.doesNotMatch(said, /No target was named|magic card/);
});

test("a spot that is no token is asked of the map, and out of range nothing is rolled", async () => {
  const w = await field(), asked = [];
  w.learn(w.magus, spell("Blast", { damage: 6, range: "20 yards" }));
  game.macros = { getName: () => ({ execute: async ({ args }) => { asked.push(args); return JSON.stringify(args.at === "well" || args.at === "the well" ? { x: 21 * 50, y: 500, name: "the well" } : args.at === "far gate" ? { x: 90 * 50, y: 500, name: "far gate" } : { error: `no place "${args.at}" on this map` }); } }) };
  let said = await line(w, "> Cast: Cult Magus, Blast at the well", { damage: 7 });
  assert.equal(asked[0].action, "point");
  assert.deepEqual(onWhom(), ["Goblin", "Orc"]);
  assert.match(said, /The caster's own side caught in it too: Goblin and Orc\./);
  A.HITS.length = 0;
  said = await line(w, "> Cast: Cult Magus, Blast at far gate");
  assert.match(said, /reaches 20 yards.*80 yards away.*Nothing was rolled/);
  A.NEXT.length = 0;
  said = await line(w, "> Cast: Cult Magus, Blast on the moon");
  assert.match(said, /no place "the moon"|no place "moon"/);
  A.NEXT.length = 0;
  said = await line(w, "> Cast: Cult Magus, Blast");
  assert.match(said, /needs a spot/);
  assert.equal(A.HITS.length, 0);
});

test("one centred on its caster takes no name; a row that spares allies spares them, and the hidden are the DM's", async () => {
  const w = await field();
  w.learn(w.magus, spell("Curse of Da Bad Moon", { range: "You", target: "AoE (100 yards)", effects: [effect("Bad Moon")] }));
  w.tok("tA").hidden = true;
  const said = await line(w, "> Cast: Cult Magus, Curse of Da Bad Moon");
  assert.deepEqual(A.APPLIED.map((x) => x.on), ["Lambert Georgroch"]);
  assert.match(said, /centred on Cult Magus/);
  assert.match(said, /untouched by its rules: .*Goblin/);
  assert.match(said, /Hidden in it, no player was told, left to you: Sister Anna/);
});

test("behind a wall from its middle: named, not hit", async () => {
  const w = await field();
  w.learn(w.magus, spell("Blast", { damage: 6, target: "AoE (8 yards)" }));
  A.WALLS.push(41.5 * 50);
  const said = await line(w, "> Cast: Cult Magus, Blast on Lambert", { damage: 9 });
  assert.deepEqual(onWhom(), ["Lambert"]);
  assert.match(said, /Behind a wall from its middle, left to you: Sister Anna/);
});

test("Conditions and a Test by its row: an NPC's rolled at once, a PC's owed and gone on with", async () => {
  const w = await field();
  w.learn(w.magus, spell("Gardener's Warcry", { target: "AoE (8 yards)" }));
  w.learn(w.magus, spell("Snare 'em Good", { target: "AoE (8 yards)" }));
  w.learn(w.magus, spell("Dwellers Below", { target: "AoE (8 yards)" }));
  w.learn(w.magus, spell("Blast of Corruption", { target: "AoE (8 yards)" }));
  await line(w, "> Cast: Cult Magus, Gardener's Warcry on Goblin");
  assert.equal(w.goblin.conds.bleeding, 1); assert.equal(w.orc.conds.bleeding, 1);
  assert.deepEqual(A.HITS.map((h) => h.amount), [10, 10]);
  await line(w, "> Cast: Cult Magus, Snare 'em Good on Goblin");
  assert.equal(w.orc.conds.entangled, 1);
  A.TESTS.push(passed(), failed());
  let said = await line(w, "> Cast: Cult Magus, Dwellers Below on Goblin");
  assert.match(said, /Goblin: .*passed/); assert.match(said, /Orc: .*failed: pulled underground/);
  said = await line(w, "> Cast: Cult Magus, Blast of Corruption on Lambert");
  assert.match(said, /Lambert: a Challenging Endurance Test is owed in their player's window/);
  const owed = A.GIVEN.filter((g) => g.who === "Lambert Georgroch").at(-1);
  assert.equal(owed.asker, "area-test");
  const words = await A.HANDLERS["area-test"]({ entry: { data: owed.data, name: "Lambert" }, result: failed() });
  assert.match(words, /Lambert: \+1 Corruption \(0 -> 1\)/);
  assert.match(await A.HANDLERS["area-test"]({ entry: { data: owed.data }, result: passed() }), /Nothing more comes of it/);
});

test("a spell's own effects go on each, a Lore's only on foes, and a wounding one only on who lost a Wound", async () => {
  const w = await field();
  w.learn(w.magus, spell("Bursting Coals", { damage: 6, target: "AoE (40 yards)", effects: [effect("Singed"), effect("Lore of Fire", { lore: "fire" })], wounding: [effect("Coal in the wound")] }));
  w.lambert.system.characteristics.t.bonus = 40;
  const harm = globalThis.MalusFight.harm;
  globalThis.MalusFight.harm = async (t, a, o) => (t.name === "Lambert" ? { amount: a, before: 12, after: 12, lost: 0, crits: [], notes: [] } : harm(t, a, o));
  await line(w, "> Cast: Cult Magus, Bursting Coals on Goblin and Sister Anna", { damage: 6 });
  const on = (name) => A.APPLIED.filter((x) => x.on === name).map((x) => x.what);
  assert.deepEqual(on("Goblin"), ["Singed", "Coal in the wound"]);
  assert.deepEqual(on("Lambert Georgroch"), ["Singed", "Lore of Fire"]);
  assert.deepEqual(on("Sister Anna"), ["Singed", "Lore of Fire", "Coal in the wound"]);
});

test("the three that were wrong: Firewall hurts once, Soul Vortex only the Undead, the Comet past armour and Toughness", async () => {
  const w = await field(), twice = effect("Its own damage", { type: "area" });
  w.learn(w.magus, spell("Firewall", { damage: 5, duration: "Willpower Bonus Rounds", areas: [twice] }));
  w.learn(w.magus, spell("Soul Vortex", { damage: 10, target: "AoE (12 yards)", areas: [twice] }));
  w.learn(w.magus, spell("Twin-tailed Comet", { damage: 9, target: "AoE (8 yards)", effects: [twice] }));
  await line(w, "> Cast: Cult Magus, Firewall on Goblin", { damage: 8 });
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount]), [["Goblin", 8]], "a wall across the way: the Goblin stands in it");
  assert.equal(w.goblin.conds.ablaze, 1);
  await w.M.area({ op: "end", who: "Cult Magus", spell: "Firewall" });
  A.HITS.length = 0;
  Object.assign(w.tok("tZ"), A.at(22, 12));
  await line(w, "> Cast: Cult Magus, Soul Vortex on Goblin", { damage: 13 });
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount, h.ignore]), [["Skeleton", 13, "all"]]);
  assert.equal(w.orc.conds.broken, 1);
  A.HITS.length = 0;
  await line(w, "> Cast: Cult Magus, Twin-tailed Comet on Lambert", { damage: 9, additionalDamage: 4 });
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount, h.ignore]), [["Lambert", 13, "all"], ["Sister Anna", 13, "all"]]);
  assert.equal(w.anna.conds.ablaze, 1);
  assert.equal(A.APPLIED.filter((x) => x.what === "Its own damage").length, 0);
});

test("a push: away from the middle, stopped by a wall and hurt by the yards it went, or by the edge of the map", async () => {
  const w = await field();
  w.learn(w.magus, spell("Push", { range: "You", target: "You" }));
  Object.assign(w.tok("tG"), A.at(12, 10));
  Object.assign(w.tok("tO"), A.at(10, 13));
  A.WALLS.push(15 * 50);
  const said = await line(w, "> Cast: Cult Magus, Push");
  assert.equal(w.tok("tO").y, A.at(10, 17).y, "4 yards south");
  assert.ok(w.tok("tG").x < 14 * 50 - 50 + 1, "short of the wall");
  assert.match(said, /Goblin: pushed 2 yards; into a wall; 2 damage/);
  assert.equal(w.goblin.conds.prone, 1);
  assert.equal(w.magus.conds.prone, undefined);
});

test("a line goes through them in order: less damage to each, and it stops at one it does not wound", async () => {
  const w = await field();
  w.learn(w.magus, spell("The Amber Spear", { damage: 12, target: "Special", range: "60 yards" }));
  let said = await line(w, "> Cast: Cult Magus, The Amber Spear on Goblin", { damage: 5 });
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount]), [["Goblin", 5], ["Orc", 4]]);
  assert.match(said, /Lambert: 3 damage does not get through: it stops here/);
  assert.doesNotMatch(said, /Sister Anna: \d/);
});

test("Chain Attack leaps from one at 0 Wounds to the next foe within reach, the line's name first", async () => {
  const w = await field();
  w.learn(w.magus, spell("Chain Attack", { damage: 6, target: "Special", range: "60 yards" }));
  w.lambert.system.status.wounds.value = 3;
  let said = await line(w, "> Cast: Cult Magus, Chain Attack on Lambert", { damage: 9 });
  assert.deepEqual(onWhom(), ["Lambert", "Sister Anna"]);
  assert.match(said, /Sister Anna still stands, so it leaps no further/);
  said = await line(w, "> Cast: Cult Magus, Chain Attack");
  assert.match(said, /goes at one creature first/);
});

test("Lightning arcs from whoever a Heavens spell hurt, within 2 yards, friend and foe, once", async () => {
  const w = await field();
  w.learn(w.magus, spell("Dart of Storm", { damage: 6, target: "1", lore: "heavens" }));
  Object.assign(w.tok("tA"), A.at(41.5, 10));
  const said = await line(w, "> Cast: Cult Magus, Dart of Storm on Lambert", { damage: 9 });
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount]), [["Lambert", 9], ["Sister Anna", 4]]);
  assert.match(said, /Sister Anna \(the lightning arcs from Lambert\): 4 damage/);
});

test("an unscripted area still gets its people named; two effects are a choice the line can change", async () => {
  const w = await field();
  w.learn(w.magus, spell("Smell of Roses", { target: "AoE (8 yards)" }));
  w.learn(w.magus, spell("Feather of Lead", { target: "AoE (8 yards)", effects: [effect("Heavy"), effect("Light")] }));
  assert.match(await line(w, "> Cast: Cult Magus, Smell of Roses on Goblin"), /In it: Goblin and Orc\..*No scripted effect/);
  await line(w, "> Cast: Cult Magus, Feather of Lead on Lambert");
  assert.deepEqual(A.APPLIED.map((x) => x.what), ["Heavy", "Heavy"]);
  A.APPLIED.length = 0;
  const said = await line(w, "> Cast: Cult Magus, Feather of Lead on Lambert, light");
  assert.deepEqual(A.APPLIED.map((x) => x.what), ["Light", "Light"]);
  assert.match(said, /lighten them; the other is ", weigh them down"/);
});

test("no yards on this map: nothing is measured, the DM is told to say who is in it", async () => {
  const w = await field();
  w.scene.grid.units = "mi";
  w.learn(w.magus, spell("Blast", { damage: 6, target: "AoE (8 yards)", areas: [effect("Smoke", { type: "area" })] }));
  const said = await line(w, "> Cast: Cult Magus, Blast on Lambert", { damage: 9 });
  assert.deepEqual(onWhom(), ["Lambert"]);
  assert.match(said, /cannot measure it on this map/);
});

test("a vortex strikes as the cast does: its Lore's arc too, the hidden it passes over are the DM's, and it strikes who walks in", async () => {
  const w = await field();
  S.L.moveMs = 0; S.primed();
  w.learn(w.magus, spell("Gehenna's Golden Globe", { target: "AoE (4 yards)", range: "Special", duration: "Willpower Bonus Rounds", effects: [effect("Gilded")] }));
  w.magus.items.at(-1).system.range.vortex = true;
  w.tok("tO").hidden = true;
  A.TESTS.push(passed()); A.DICE.push(12);
  const said = await line(w, "> Cast: Cult Magus, Gehenna's Golden Globe towards Goblin");
  assert.match(said, /On its way: Goblin: .*Gilded/i);
  assert.match(said, /Hidden there and left to you, no player was told: Orc/);
  assert.equal(w.goblin.effects.filter((e) => e.name === "Gilded").length, 1);
  const { x, y } = w.rec().shape.at;
  await w.tok("tL").update({ x: x - 50, y: y - 50 }); await settled(S.L);
  assert.equal(w.lambert.effects.filter((e) => e.name === "Gilded").length, 1);
});

test("Blue Fire of Tzeentch: who it drops to 0 Wounds is known to what comes after its own damage", async () => {
  const w = await field();
  w.learn(w.magus, spell("Blue Fire of Tzeentch", { damage: 6, target: "AoE (4 yards)" }));
  w.goblin.system.status.wounds.value = 2; w.tok("tO").hidden = true;
  assert.match(await line(w, "> Cast: Cult Magus, Blue Fire of Tzeentch on Goblin", { damage: 12 }), /Goblin: 12 damage.*at 0 Wounds: rolled/);
});

test("the Amber Spear goes past leather, no other armour", async () => {
  const layer = (kind) => ({ value: 2, armourType: kind, ignored: false, source: { system: { armorType: { value: kind } } } }), item = O.quiet({ runScripts: () => ["own"] }, [], ["leather"]);
  const armour = { 0: layer("softLeather"), 1: layer("mail"), 2: layer("boiledLeather") };
  assert.deepEqual(item.runScripts("preApplyDamage", { armour }), ["own"]);
  assert.deepEqual(Object.values(armour).map((l) => l.ignored), [true, false, true]);
});

test("'Ere We Go: a hobgoblin's is for hobgoblins, an orc's for orcs", async () => {
  const w = await field();
  w.magus.system.details.species.value = "Orc";
  Object.assign(w.tok("tO"), { ...w.tok("tO"), disposition: w.tok("tC").disposition });
  Object.assign(w.tok("tG"), { disposition: w.tok("tC").disposition });
  w.learn(w.magus, spell("'Ere We Go!", { target: "AoE (60 yards)", range: "You", duration: "Willpower Bonus Rounds", areas: [effect("Waaagh", { type: "area", stays: false })] }));
  await line(w, "> Cast: Cult Magus, 'Ere We Go!");
  assert.equal(w.orc.effects.length, 1); assert.equal(w.goblin.effects.length, 0);
  assert.equal(w.scene.regions.length, 0, "put on at once: no ring");
});

test("Great Fires of U'Zhul: what its own script puts on its target is told, those around by the row", async () => {
  const w = await field(), harm = globalThis.MalusFight.harm, cond = (id, n) => ({ isCondition: true, conditionId: id, isNumberedCondition: n !== true, conditionValue: n });
  w.learn(w.magus, spell("Great Fires of U'Zhul", { damage: 10, target: "AoE (8 yards)", duration: "2 Rounds" }));
  globalThis.MalusFight.harm = async (tok, amount, o) => { const r = await harm(tok, amount, o); if (tok.name === "Lambert") tok.actor.effects.push(cond("ablaze", 2), cond("prone", true)); return r; };
  A.TESTS.push(passed());
  const said = await line(w, "> Cast: Cult Magus, Great Fires of U'Zhul on Lambert", { damage: 13 });
  assert.match(said, /Lambert: 13 damage, body: Wounds \d+ -> \d+; Ablaze x2; Prone/);
  assert.match(said, /Sister Anna: .*8 damage/);
  assert.doesNotMatch(said, /Sister Anna: [^.]*Ablaze x2/);
});

// ---------- #178 Build 3: what the pictures are told (effects.js plays them; area-looks.test.mjs)
const shown = () => { const got = []; Hooks.on("malusAreaLands", (e) => got.push({ ...e, hits: A.HITS.length })); return got; };
test("a cast that lands says so before the harm: where, how big, on whom, off whose card; one that falls short says nothing", async () => {
  const w = await field(), got = shown();
  w.learn(w.magus, spell("Blast", { damage: 6, target: "AoE (8 yards)" }));
  await line(w, "> Cast: Cult Magus, Blast on Lambert", { damage: 9 });
  assert.equal(got.length, 1);
  const [e] = got;
  assert.deepEqual([e.what, e.sceneId, e.caster, e.item.name, e.targets, e.wall, e.hits], ["area", "s1", "tC", "Blast", ["tL", "tA"], false, 0]);
  assert.deepEqual([e.shape.kind, e.shape.r, e.shape.at], ["circle", 4, { x: 2000, y: 500 }]);
  assert.ok(e.cardId, "the card its circle played from");
});
test("the pictures of a wall, a line that stops, a chain and an arc: each as it went", async () => {
  const w = await field(), got = shown();
  w.learn(w.magus, spell("Firewall", { damage: 6, target: "Special" }));
  await line(w, "> Cast: Cult Magus, Firewall on Lambert", { damage: 9 });
  assert.deepEqual([got[0].wall, got[0].shape.kind], [true, "line"]);
  got.length = 0; A.HITS.length = 0;
  w.learn(w.magus, spell("The Amber Spear", { damage: 12, target: "Special", range: "60 yards" }));
  await line(w, "> Cast: Cult Magus, The Amber Spear on Goblin", { damage: 4 });
  assert.ok(got[0].hits >= 1, "seen once it is known how far it flew");
  assert.deepEqual([got[0].targets, got[0].shape.to], [["tG", "tO"], { x: 23 * 50, y: 500 }], "the Orc takes no Wound: it ends there, not at the end of its range");
  got.length = 0;
  w.learn(w.magus, spell("Chain Attack", { damage: 6, target: "Special", range: "60 yards" }));
  w.lambert.system.status.wounds.value = 3;
  await line(w, "> Cast: Cult Magus, Chain Attack on Lambert", { damage: 9 });
  assert.deepEqual(got.map((e) => [e.what, e.from, e.targets]), [["leap", null, ["tL"]], ["leap", "tL", ["tA"]]]);
  got.length = 0;
  w.learn(w.magus, spell("Dart of Storm", { damage: 6, target: "1", lore: "heavens" }));
  w.lambert.system.status.wounds.value = 12;
  Object.assign(w.tok("tA"), A.at(41.5, 10));
  await line(w, "> Cast: Cult Magus, Dart of Storm on Lambert", { damage: 9 });
  assert.deepEqual(got.map((e) => [e.what, e.pairs]), [["arcs", [["tL", "tA"]]]]);
});
test("lands: a DM's line and a player's cast by code leave the picture to the landing; a hand's roll, a spell on oneself and one with no area do not", async () => {
  const w = await field(), areas = globalThis.MalusMagic.areas;
  const blast = spell("Blast", { damage: 6 }), bolt = spell("Bolt", { damage: 6, target: "1" }), stair = spell("Spiral Stair", { range: "You" });
  const test = (item, malusLine = true, actor = w.magus) => ({ item, actor, result: {}, preData: { options: { malusLine }, rollClass: "CastTest" } });
  assert.deepEqual([areas.lands(test(blast), w.tok("tC")), areas.lands(test(blast, false), w.tok("tC")), areas.lands(test(bolt), w.tok("tC")), areas.lands(test(stair), w.tok("tC")), areas.lands(test(blast), null), areas.lands(null, null)],
    [true, false, false, false, false, false]);
  const pc = globalThis.MalusMagic.takes(test(blast, false, w.lambert));
  assert.equal(areas.lands(test(blast, false, w.lambert), w.tok("tL")), pc, "a player's: as the magic engine takes it");
});
test("a ring keeps which Lore's it is, for the loop inside it", async () => {
  const w = await field();
  w.learn(w.magus, spell("Flock of Doom", { damage: 4, target: "AoE (8 yards)", duration: "3 rounds", lore: "beasts", areas: [effect("Flock", { type: "area", stays: true })] }));
  await line(w, "> Cast: Cult Magus, Flock of Doom on Lambert", { damage: 4 });
  assert.equal(w.rec().lore, "beasts");
});
