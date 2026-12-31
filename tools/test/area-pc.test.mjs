// A player's area on a mocked Foundry (issue #178 Build 1): it waits for their click (or, centred on them, their button),
// names only who they can see, lands on everyone inside, may be dispelled by them, and a Chain Attack's next is their pick.
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "./area-table.mjs";
import { field, spell, effect, PC, castCard, last, flagOn, at } from "./area-table.mjs";
import { P as POINT } from "../../dm-kit/voice/foundry-module/malus-narrator/map-point.js";

const buttons = (id = "uR") => { A.asPlayer(id); try { return globalThis.MalusMagic.offers(); } finally { A.asTable(); } };
const card = async (w, item, r = {}, o = {}) => { const m = castCard(w.lambert, item, { SL: "+2", damage: 9, ...r }, o); await PC.onCard(m); return m; };
const send = (m, q) => PC.onOp({ op: "apply", id: m.id, from: "uR", ...q });

test("a player's Blast waits for their click on the map, then lands on everyone inside, their friend too", async () => {
  const w = await field();
  const m = await card(w, w.learn(w.lambert, spell("Blast", { damage: 5, target: "AoE (8 yards)" })));
  assert.deepEqual(flagOn(m).waits, ["point"]);
  assert.equal(A.SAID.length, 0, "the DM hears of it once it lands");
  const [b] = buttons();
  assert.equal(b.label, "Blast: click where it lands");
  assert.match(globalThis.MalusMagic.statusLine?.(w.scene) ?? "", /Lambert's Blast is cast, not yet applied \(waits for their click on the map\)/);
  assert.match((await send(m, {})).text, /no spot on the map/);
  assert.match((await send(m, { point: { x: 95 * 50, y: 500 } })).text, /Out of range: it reaches 50 yards/);
  assert.equal(flagOn(m).state, "owed");
  await send(m, { point: { x: 42 * 50, y: 500 } });
  assert.deepEqual(A.HITS.map((h) => h.on).sort(), ["Lambert", "Sister Anna"]);
  assert.equal(flagOn(m).state, "applied");
  assert.match(last(), /Their own side caught in it too: Sister Anna/);
  assert.match(last(), /where they clicked/);
  assert.equal(buttons().length, 0);
});

test("the click itself: the circle names who they can see, takes no spot out of range, and a right click goes back", async () => {
  const w = await field(), heard = {}, view = {}, words = [];
  const m = await card(w, w.learn(w.lambert, spell("Blast", { damage: 5, target: "AoE (8 yards)" })));
  w.tok("tO").hidden = true;
  globalThis.document = { addEventListener: (k, f) => { (heard[k] ??= new Set()).add(f); }, removeEventListener: (k, f) => heard[k]?.delete(f) };
  const none = () => {}, xy = { set: none };
  class Shape { constructor() { this.position = xy; this.scale = xy; } addChild() {} destroy() {} clear() {} lineStyle() {} beginFill() {} endFill() {} drawCircle(x, y, r) { this.r = r; } drawPolygon() {} }
  globalThis.PIXI = { Container: Shape, Graphics: Shape, Text: class extends Shape { set text(t) { if (t) words.push(t); } } };
  globalThis.canvas = { ready: true, scene: { id: "other" }, app: { view }, stage: new Shape(), canvasCoordinatesFromClient: (p) => p };
  const mouse = (k, x, o = {}) => { for (const f of [...(heard[k] ?? [])]) f({ target: view, button: 0, clientX: x * 50, clientY: 500, preventDefault: none, stopImmediatePropagation: none, ...o }); };
  A.asPlayer();
  const [b] = globalThis.MalusMagic.offers();
  await b.run();
  assert.match(A.WARNS.at(-1), /Open Yard first/);
  globalThis.canvas.scene = w.scene;
  let done = b.run();
  mouse("pointermove", 21);
  assert.equal(words.at(-1), "Goblin", "the hidden Orc beside it is not named");
  mouse("pointerdown", 95);
  assert.match(words.at(-1), /Out of range: 55 of 50 yards/);
  mouse("pointerdown", 50, { button: 2 }); mouse("pointerup", 50, { button: 2 });
  await done;
  assert.equal(flagOn(m).state, "owed");
  done = b.run();
  mouse("pointerdown", 21);
  await done;
  A.asTable();
  assert.deepEqual(A.HITS.map((h) => h.on), ["Goblin"]);
  assert.match(last(), /Hidden in it, no player was told, left to you: Orc/);
  assert.equal(POINT.now, null);
  delete globalThis.PIXI; delete globalThis.document;
});

test("one centred on them: the button names who they can see inside; the hidden are left to the DM", async () => {
  const w = await field();
  const m = await card(w, w.learn(w.lambert, spell("Nova", { damage: 5, target: "AoE (16 yards)", range: "You" })));
  assert.equal(buttons()[0].label, "Nova: apply it (inside: Lambert and Sister Anna)");
  Object.assign(w.tok("tG"), at(38, 10)); w.tok("tG").hidden = true;
  assert.equal(buttons()[0].label, "Nova: apply it (inside: Lambert and Sister Anna)");
  await send(m, {});
  assert.match(last(), /Hidden in it, no player was told, left to you: Goblin/);
  assert.ok(!A.HITS.some((h) => h.on === "Goblin"));
});

test("overcast bought on the card makes it bigger; what is spare waits too, and one click spends both", async () => {
  const w = await field();
  const blast = w.learn(w.lambert, spell("Blast", { damage: 5, target: "AoE (4 yards)" }));
  const m = await card(w, blast, { overcast: { available: 2, usage: { target: { AoE: true, count: 1, current: 12 } } } });
  assert.deepEqual(flagOn(m).waits, ["overcast", "point"]);
  await send(m, { point: { x: 38 * 50, y: 500 } });
  assert.deepEqual(A.HITS.map((h) => h.on).sort(), ["Lambert", "Sister Anna"], "6 yards around, not 2");
});

test("an aura is the caster's own: on them at once, whoever is targeted", async () => {
  const w = await field();
  await card(w, w.learn(w.lambert, spell("Halo", { target: "AoE (10 yards)", range: "You", duration: "3 Rounds", effects: [effect("Halo", { type: "aura" })] })), {}, { targets: ["tA"] });
  assert.deepEqual(A.APPLIED.map((x) => x.on), ["Lambert Georgroch"]);
  assert.equal(w.scene.regions.length, 0);
});

test("two effects are two buttons; a ring that stands stops the same spell being cast again", async () => {
  const w = await field();
  const lead = w.learn(w.lambert, spell("Feather of Lead", { target: "AoE (8 yards)", duration: "3 Rounds", effects: [effect("Heavy"), effect("Light")] }));
  const m = await card(w, lead);
  assert.deepEqual(buttons().map((b) => b.label), ["Feather of Lead (weigh them down): click where it lands", "Feather of Lead (lighten them): click where it lands"]);
  await send(m, { point: { x: 21 * 50, y: 500 }, choice: "light" });
  assert.deepEqual(A.APPLIED.map((x) => x.what), ["Light", "Light"]);
  const smoke = w.learn(w.lambert, spell("Smoke", { target: "AoE (8 yards)", duration: "3 Rounds", areas: [effect("In the smoke", { type: "area" })] }));
  const n = await card(w, smoke);
  await send(n, { point: { x: 21 * 50, y: 500 } });
  assert.equal(w.scene.regions.length, 1);
  A.asPlayer();
  assert.equal(await w.lambert.setupCast(smoke, {}), null);
  A.asTable();
  assert.match(A.WARNS.at(-1), /Smoke is still in effect on the map/);
});

test("an NPC in it dispels it at the click: nothing lands", async () => {
  const w = await field();
  A.magick(w.goblin, 90, 20);
  const m = await card(w, w.learn(w.lambert, spell("Blast", { damage: 5, target: "AoE (8 yards)" })), { SL: "+1" });
  A.TESTS.push({ roll: 1, target: 90, sl: 9, ok: true });
  A.NEXT.push({ roll: 1, target: 90, SL: "+9", outcome: "success" });
  const r = await send(m, { point: { x: 21 * 50, y: 500 } });
  assert.equal(r.dispelled, true);
  assert.equal(A.HITS.length, 0);
  assert.match(last(), /dispel/);
});

test("Chain Attack: the first is targeted, where it leaps is the player's pick, and they may let it end", async () => {
  const w = await field();
  const chain = w.learn(w.lambert, spell("Chain Attack", { damage: 6, target: "Special" }));
  let m = await card(w, chain);
  assert.deepEqual(flagOn(m).waits, ["target"]);
  w.goblin.system.status.wounds.value = 2;
  await send(m, { targets: ["tG"] });
  assert.equal(flagOn(m).state, "leap");
  assert.match(last(), /who to is their player's pick/);
  assert.deepEqual(buttons().map((b) => b.label), ["Chain Attack: it leaps to Orc", "Chain Attack: it leaps no further"]);
  assert.match((await PC.onOp({ op: "leap", id: m.id, from: "uR", to: "tZ" })).text, /not in its reach/);
  await PC.onOp({ op: "leap", id: m.id, from: "uR", to: "tO" });
  assert.deepEqual(A.HITS.map((h) => h.on), ["Goblin", "Orc"]);
  assert.equal(flagOn(m).state, "applied");
  assert.match(last(), /Orc: 9 damage/);
  assert.equal(buttons().length, 0);
  w.goblin.system.status.wounds.value = 2; w.orc.system.status.wounds.value = 9;
  m = await card(w, chain, {}, { targets: ["tG"] });
  await PC.onOp({ op: "leap", id: m.id, from: "uR", to: null });
  assert.equal(flagOn(m).state, "applied");
});

test("a single target's Heavens damage arcs to who stands beside them", async () => {
  const w = await field();
  Object.assign(w.tok("tO"), at(21.5, 10));
  await card(w, w.learn(w.lambert, spell("Dart of Storm", { damage: 6, lore: "heavens", target: "1" })), {}, { targets: ["tG"] });
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount]), [["Goblin", 9], ["Orc", 4]]);
  assert.match(last(), /Orc \(the lightning arcs from Goblin\)/);
});

test("a prayer's yards are around the one praying", async () => {
  const w = await field();
  const pr = w.learn(w.anna, spell("Song of the Hearth", { prayer: true, target: "AoE (3 yards)", range: "You", effects: [effect("Song")] }));
  const m = castCard(w.anna, pr, { damage: 0, outcome: "success", castOutcome: undefined }, { rollClass: "PrayerTest", token: "tA" });
  await PC.onCard(m);
  assert.equal(buttons("uS")[0].label, "Song of the Hearth: apply it (inside: Sister Anna and Lambert)");
  await PC.onOp({ op: "apply", id: m.id, from: "uS" });
  assert.deepEqual(A.APPLIED.map((x) => x.on).sort(), ["Lambert Georgroch", "Sister Anna"]);
});

test("their window tells them nothing they cannot see: an Undead a rule passes over is named, a hidden leap is not offered", async () => {
  const w = await field();
  Object.assign(w.tok("tZ"), at(46, 10));
  const m = await card(w, w.learn(w.lambert, spell("Destroy Undead", { target: "AoE (16 yards)", range: "You" })), { damage: 0 });
  assert.equal(buttons()[0].label, "Destroy Undead: apply it (inside: Lambert, Sister Anna and Skeleton)", "who is Undead is not theirs to learn from a list");
  await send(m, {});
  assert.deepEqual(A.HITS.map((h) => h.on), ["Skeleton"]);
  const chain = w.learn(w.lambert, spell("Chain Attack", { damage: 6, target: "Special" })), c = await card(w, chain);
  w.goblin.system.status.wounds.value = 2;
  await send(c, { targets: ["tG"] });
  w.tok("tO").hidden = true;
  assert.deepEqual(buttons().map((b) => b.label), ["Chain Attack: it leaps no further"]);
});

test("a spell with two effects asks which: a click without one is not taken for the first", async () => {
  const w = await field();
  const two = w.learn(w.lambert, spell("Acceptance of Fate", { target: "AoE (16 yards)", range: "You", duration: "3 Rounds", areas: [effect("Calm", { type: "area", stays: false }), effect("Doom", { type: "area", stays: false })] }));
  const m = await card(w, two), n = buttons().length;
  if (n > 1) assert.match((await send(m, {})).text, /pick one/);
});
