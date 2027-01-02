// Spells that move somebody in one jump (#214 Build 2): the pure parts, hop-engine.js.
// Run: node --test tools/test/hop-engine.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/hop-engine.js";

const c = { wp: 45, wpb: 4 };

test("every row of the brief is in the table, by any of its names", () => {
  for (const n of ["Teleport", "Teleport (Shadow)", "teleport (Daemonology)", "Shadowstep", "Earthpool", "Grey Wings", "Bridge of Shadows", "The Hand of Gork", "Hand of Gork"]) assert.ok(E.rowOf(n), n);
  for (const n of ["Flight", "Dart", "Skitterleap", "constructor", "toString"]) assert.equal(E.rowOf(n), null, n);
  assert.equal(E.rowOf("Teleport (Life)"), E.rowOf("Teleport"));
});

test("how far each goes, by the book, at several SL", () => {
  const T = E.rowOf("Teleport");
  assert.equal(E.reachOf(T, c), 4, "Willpower Bonus yards");
  assert.equal(E.reachOf(T, c, { other: { count: 2 } }), 12, "that much again for each +2 SL");
  assert.equal(E.reachOf(T, c, { other: { count: 2, current: 13 } }), 13, "the system's own sum wins when it gives one");
  assert.equal(E.reachOf(E.rowOf("Shadowstep"), c), 45, "Willpower yards");
  assert.equal(E.reachOf(E.rowOf("Shadowstep"), c, { range: { count: 1 } }), 90, "its Range bought once");
  assert.equal(E.reachOf(E.rowOf("Earthpool"), c, { other: { count: 1 } }), 90);
  const G = E.rowOf("Grey Wings");
  assert.equal(E.reachOf(G, c), 100);
  assert.equal(E.reachOf(G, c, { other: { count: 3 } }), 400);
  assert.equal(E.withinOf(G, c), 45, "the other one within Willpower yards");
  const B = E.rowOf("Bridge of Shadows");
  assert.deepEqual([E.reachOf(B, c), E.withinOf(B, c), E.acrossOf(B, c)], [45, 45, 4]);
  const H = E.rowOf("The Hand of Gork");
  assert.deepEqual([E.reachOf(H, c), E.togetherOf(H, c), H.count], [45, 4, "1d10"]);
  assert.equal(E.withinOf(T, c), null);
});

test("what bars a spot: range, walls by the spell, a taken square, no earth underground", () => {
  const ok = (name, o) => E.judge({ row: E.rowOf(name), yards: 10, off: 8, ...o });
  assert.deepEqual(ok("Teleport", {}), { ok: true });
  assert.deepEqual(ok("Teleport", { off: 10.4 }), { ok: true }, "half a yard of slack");
  assert.match(ok("Teleport", { off: 12 }).why, /out of range: 12 of 10 yards/);
  for (const n of ["Teleport", "Shadowstep", "Grey Wings", "The Hand of Gork"]) assert.equal(ok(n, { wall: true }).ok, true, `${n} goes past a wall`);
  assert.match(ok("Bridge of Shadows", { wall: true }).why, /not through/);
  assert.match(ok("Earthpool", { wall: true }).why, /not stone/);
  assert.match(ok("Earthpool", { underground: true }).why, /underground/);
  assert.equal(ok("Teleport", { underground: true }).ok, true);
  assert.match(ok("Shadowstep", { taken: true }).why, /somebody stands there/);
  assert.match(ok("Shadowstep", { onMap: false }).why, /off the map/);
  assert.match(E.tooFar(E.rowOf("Grey Wings"), 45, 60, "Otto"), /Otto is 60 yards off, and it reaches 45/);
  assert.equal(E.tooFar(E.rowOf("Grey Wings"), 45, 45.3), null);
  assert.equal(E.tooFar(E.rowOf("Teleport"), null, 500), null);
});

test("a place too far off: as far that way as the spell reaches", () => {
  assert.deepEqual(E.clamp({ x: 0, y: 0 }, { x: 300, y: 400 }, 4, 50), { x: 120, y: 160, short: true });
  assert.deepEqual(E.clamp({ x: 0, y: 0 }, { x: 120, y: 160 }, 4, 50), { x: 120, y: 160, short: false });
});

test("the DM's line: who, the area, the place", () => {
  assert.deepEqual(E.parseWhere("Teleport to the door"), { on: [], at: null, to: "the door" });
  assert.deepEqual(E.parseWhere("Grey Wings on Lambert to the well"), { on: ["Lambert"], at: null, to: "the well" });
  assert.deepEqual(E.parseWhere("The Hand of Gork on Orc 1, Orc 2 and Orc 3 to the gate."), { on: ["Orc 1", "Orc 2", "Orc 3"], at: null, to: "the gate" });
  assert.deepEqual(E.parseWhere("Bridge of Shadows at the cart to the tower"), { on: [], at: "the cart", to: "the tower" });
  assert.deepEqual(E.parseWhere("Shadowstep"), { on: [], at: null, to: null });
  assert.deepEqual(E.parseWhere("Grey Wings on Otto"), { on: ["Otto"], at: null, to: null });
});

test("Rule Zero: code moves no other player's character without their own click", () => {
  const G = E.rowOf("Grey Wings"), B = E.rowOf("Bridge of Shadows"), H = E.rowOf("The Hand of Gork");
  const pc = (side) => ({ pc: true, side }), npc = (side) => ({ pc: false, side });
  assert.equal(E.consentOf({ row: G, mover: { same: true, pc: true, side: 1 }, caster: { side: 1 } }), "go", "the caster's own click");
  for (const row of [G, B, H]) assert.equal(E.consentOf({ row, mover: pc(1), caster: { side: 1 } }), "ask", "a friend's spell: Go along");
  assert.equal(E.consentOf({ row: G, mover: pc(1), caster: { side: -1 } }), "dodge", "an enemy's Grey Wings: the Easy Dodge Test");
  assert.equal(E.consentOf({ row: H, mover: pc(1), caster: { side: -1 } }), "carried", "The Hand of Gork: their own button");
  assert.equal(E.consentOf({ row: B, mover: pc(1), caster: { side: -1 } }), "stays", "the Bridge takes only the willing");
  assert.equal(E.consentOf({ row: H, mover: npc(-1), caster: { side: -1 } }), "go");
  assert.equal(E.consentOf({ row: G, mover: npc(-1), caster: { side: 1 } }), "dodge");
  assert.equal(E.consentOf({ row: G, mover: npc(-1), caster: { side: 1 }, willing: true }), "go", "the DM's word for an NPC");
  assert.equal(E.consentOf({ row: G, mover: pc(1), caster: { side: -1 }, willing: true }), "dodge", "never the DM's word for a PC");
  assert.equal(E.consentOf({ row: B, mover: npc(1), caster: { side: 1 }, willing: false }), "stays");
  assert.equal(E.afterDodge({ pc: true, avoided: false }), "carried");
  assert.equal(E.afterDodge({ pc: false, avoided: false }), "go");
  assert.equal(E.afterDodge({ pc: true, avoided: true }), "stays");
  for (const how of ["go", "ask", "dodge", "carried", "stays"]) if (how !== "go") assert.notEqual(how, "go");
});

test("a Go along lapses with the next Round; what is owed does not", () => {
  const rec = { combatId: "c", round: 2 };
  assert.equal(E.lapsed({ how: "ask" }, rec, { combatId: "c", round: 2 }), false);
  assert.equal(E.lapsed({ how: "ask" }, rec, { combatId: "c", round: 3 }), true);
  assert.equal(E.lapsed({ how: "carried" }, rec, { combatId: "c", round: 9 }), false);
  assert.equal(E.lapsed({ how: "ask", ok: true }, { ...rec, late: true }, { combatId: "c", round: 3 }), false);
});

test("the words: the button, the mouse, the DM's answer", () => {
  assert.equal(E.buttonLabel({ spell: "Teleport", row: E.rowOf("Teleport") }), "Teleport: click where you appear");
  assert.equal(E.buttonLabel({ spell: "Grey Wings", row: E.rowOf("Grey Wings"), name: "Otto" }), "Grey Wings: click where Otto appears");
  assert.match(E.buttonLabel({ spell: "Bridge of Shadows", row: E.rowOf("Bridge of Shadows") }), /click the area, then where they land/);
  assert.match(E.buttonTitle({ row: E.rowOf("Earthpool"), yards: 45 }), /Up to 45 yards, through earth and water, not stone\..*next Round starts/);
  assert.equal(E.mouseWords({ ok: true, off: 7.6, yards: 12 }), "You appear here: 8 of 12 yards");
  assert.equal(E.mouseWords({ ok: false, why: "somebody stands there" }), "Somebody stands there");
  const t = E.landedText({ spell: "Shadowstep", yards: 45, moved: [{ name: "Grey Seer", yards: 30, unsaddled: "Wolf" }], surprised: ["Otto", "Mina"], aside: true });
  assert.match(t, /Grey Seer is 30 yards off now, moved by code, out of the saddle \(Wolf stays\)\./);
  assert.match(t, /Otto and Mina are Surprised/);
  assert.match(t, /Yours alone: somebody hidden/);
  assert.match(t, /no yards of the Round used, no free attack/);
  const w = E.landedText({ spell: "Grey Wings", yards: 100, waits: [{ name: "Lambert", how: "dodge", test: "an Easy (+40) Dodge Test" }, { name: "Miri", how: "ask" }, { name: "Gundrik", how: "carried" }] });
  assert.match(w, /Lambert owes an Easy \(\+40\) Dodge Test/);
  assert.match(w, /Miri goes only if their player presses "Go along"/);
  assert.match(w, /Gundrik is carried off: their player has a button/);
  assert.doesNotMatch(w, /moved by code/);
  assert.match(E.landedText({ spell: "Earthpool", yards: 45, late: "under", who: ["Magus"] }), /off the map until the next Round starts/);
  assert.match(E.landedText({ spell: "Teleport", yards: 4, noMap: true }), /up to 4 yards: this map has no yards/);
  assert.match(E.landedText({ spell: "Bridge of Shadows", none: true }), /nobody was moved/);
  assert.ok(E.laterLine("x").startsWith(E.TAG));
});
