// The creatures of the Winds of Magic rituals on a mocked Foundry (issue #176 Build 2): what comes once a ritual has been
// cast, its control Test, its days on the clock, and what stays with its maker. Build 1's spells: summon-foundry.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "./summon-table.mjs";
import { raising, calm, flag, cast, passed, failed, last, PC, castCard } from "./summon-table.mjs";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/summon-engine.js";

const line = async (w, text, r = {}) => { A.NEXT.push(cast(r)); await w.M.line(text, "tutorial"); await calm(); return last(); };
const doit = (a) => globalThis.MalusSummon.doSummon(a);
const buttons = (id = "uR") => { A.asPlayer(id); try { return globalThis.MalusMagic.offers(); } finally { A.asTable(); } };
const card = async (w, item, r = {}, o = {}) => { const m = castCard(w.lambert, item, { SL: "+3", ...r }, o); await PC.onCard(m); await calm(); return m; };
const send = async (m, q) => { const r = await PC.onOp({ op: "apply", id: m.id, from: "uR", ...q }); await calm(); return r; };
const told = () => A.S.lines.map((l) => l.text).join("\n");
const ritual = (w, who, name, lore = "") => w.learn(who, name, { target: "", range: "", lore });
const talent = (a, name) => (a.itemTypes.talent ??= []).push({ name, type: "talent", system: {} });

test("an Incarnate Elemental: Opposed Willpower against its Strength; won, it is its caster's for Willpower Bonus days", async () => {
  const w = await raising();
  ritual(w, w.magus, "Conjuration of the Jack O' Cinders", "fire");
  const wpb = w.magus.system.characteristics.wp.bonus;
  A.TESTS.push(failed(-2), passed(3));                             // its Strength, then their Willpower
  A.NEXT.push(cast());
  await w.M.line("> Cast: Cult Magus, Conjuration of the Jack O' Cinders", "tutorial"); await calm();
  assert.deepEqual(A.GIVEN.map((g) => [g.who, g.characteristic]), [["Incarnate Elemental of Fire", "s"], ["Cult Magus", "wp"]]);
  assert.match(last(), new RegExp(`One Incarnate Elemental of Fire is here now, around Cult Magus, ${wpb} days left\\.`));
  assert.equal(last().match(/yours to play/g).length, 1, "whose it is, said once");
  assert.match(last(), /Opposed Willpower \(.*\) against its Strength \(.*\): it obeys\. It is yours to play, on Cult Magus's side\./);
  assert.match(last(), /In Extreme Saturation its days count double/);
  assert.equal(w.rec().ends.time, 20 * 3600 + wpb * 86400);
  assert.equal(flag(w.up()[0]).hold, "full");
});

test("control lost: it goes for the nearest creature, whoever that is, and is nobody's ally", async () => {
  const w = await raising();
  ritual(w, w.magus, "Conjuration of the Jack O' Cinders", "fire");
  A.TESTS.push(passed(3), failed(-2)); A.NEXT.push(cast());
  await w.M.line("> Cast: Cult Magus, Conjuration of the Jack O' Cinders", "tutorial"); await calm();
  assert.match(last(), /control is lost\. It attacks the nearest creature, whoever that is, until the spell ends or it is destroyed: you play it\./);
  assert.equal(w.rec().hold, "feral");
  assert.equal(w.up()[0].disposition, -1);
  assert.match(globalThis.MalusMagic.statusLine(w.scene), /out of control: at the nearest creature/);
});

test("the Living Swamp follows orders with no Test; the clock ends it by the day, twice as late in Extreme Saturation, and sludge is left", async () => {
  const w = await raising();
  ritual(w, w.magus, "Materialize the Living Swamp", "death");
  const wpb = w.magus.system.characteristics.wp.bonus, start = game.time.worldTime;
  await line(w, "> Cast: Cult Magus, Materialize the Living Swamp");
  assert.doesNotMatch(last(), /Opposed/);
  assert.match(await doit({ op: "longer", who: "Cult Magus" }), /^ok: .*lasts twice as long/);
  assert.match(await doit({ op: "longer", who: "Cult Magus" }), /^refused: .*doubled already/);
  game.time.worldTime = start + wpb * 86400 + 60; await globalThis.MalusSummon.sweep(); await calm();
  assert.equal(w.up().length, 1, "its own days are over, the place holds it longer");
  game.time.worldTime = start + 2 * wpb * 86400 + 60; await globalThis.MalusSummon.sweep(); await calm();
  assert.equal(globalThis.MalusSummon.records().length, 0);
  assert.match(told(), /Materialize the Living Swamp \(Cult Magus\) is over: it has run its time\. One Fenbeast falls and stays as remains\./);
});

test("a Construct has no end but its destruction, and the DM is told what is left to their hand", async () => {
  const w = await raising();
  ritual(w, w.magus, "Create Construct", "");
  await line(w, "> Cast: Cult Magus, Create Construct");
  assert.match(last(), /One Construct is here now, around Cult Magus, until destroyed\..*Creature Traits its maker paid for.*yours to put on its sheet/);
  game.time.worldTime += 400 * 86400; await globalThis.MalusSummon.sweep(); await calm();
  assert.equal(w.up().length, 1);
  assert.match(await doit({ op: "longer", who: "Cult Magus" }), /^failed/, "nothing to lengthen");
  const t = w.up()[0]; t.actor.system.status.wounds.value = 0; await t.actor.addCondition("dead"); await calm(20);
  assert.equal(globalThis.MalusSummon.records().length, 0);
  assert.equal(flag(t).remains, true, "its wreck stays where it fell");
});

test("a Minor Elemental: Small, Magical, suffused with its maker's Wind, for days; loose, the DM says what it does", async () => {
  const w = await raising();
  ritual(w, w.magus, "Create Construct", "");
  w.magus.itemTypes.talent = []; talent(w.magus, "Arcane Magic (Fire)");
  A.TESTS.push(passed(3), failed(-2)); A.NEXT.push(cast());
  await w.M.line("> Cast: Cult Magus, Create Construct, bring minor elemental", "tutorial"); await calm();
  const asked = A.MADE.find((a) => a.creature === "Construct" && a.action === "summon" && a.sheet);
  assert.deepEqual([asked.sheet.name, asked.sheet.traits, asked.sheet.talents], ["Minor Elemental", [["Magical", ""], ["Size", "Small"]], ["Suffuse with Aqshy"]]);
  assert.match(last(), /One Minor Elemental is here now/);
  assert.match(last(), /control is lost\. What it does is yours to say: back to the Aethyr/);
  assert.match(last(), /twice the Casting Number/);
  assert.ok(w.rec().ends.time > game.time.worldTime);
});

test("Invocate Daemon waits for the one that was called by name; it stands there for Intelligence Bonus days and is nobody's", async () => {
  const w = await raising();
  ritual(w, w.magus, "Invocate Daemon", "daemonology");
  await line(w, "> Cast: Cult Magus, Invocate Daemon at the well");
  assert.match(last(), /Bring the one it was that they called by name: "> Do: summon daemon Cult Magus, <daemon>"/);
  assert.equal(w.up().length, 0);
  const said = await doit({ op: "animal", who: "Cult Magus", creature: "Bloodletter of Khorne" });
  assert.match(said, /^ok: One Bloodletter of Khorne is here now, at the well,.*It stands inside the Octagram and cannot leave it\./);
  assert.match(said, /It obeys nobody/);
  assert.equal(w.up()[0].disposition, 0, "neither side's");
  assert.equal(w.rec().ends.days, w.magus.system.characteristics.int.bonus);
  assert.match(await doit({ op: "done", who: "Bloodletter of Khorne" }), /^refused: .*under no one command/);
});

test("a player's familiar: a button for each kind their Lore can make; it is theirs, for good, and comes along to a new map", async () => {
  const w = await raising(), item = ritual(w, w.lambert, "Create Familiar", "");
  const m = await card(w, item);
  assert.deepEqual(buttons().map((b) => b.label).filter((l) => /^Create Familiar/.test(l)), ["Create Familiar: Power Familiar", "Create Familiar: Spell Familiar", "Create Familiar: Combat Familiar"]);
  await send(m, { pick: "Spell Familiar" });
  assert.equal(w.up().length, 1);
  assert.deepEqual(w.up()[0].actor.ownership, { default: 0, uR: 3 });
  assert.match(last(), /until destroyed\..*It is Lambert's player's to move and roll/);
  game.time.worldTime += 60 * 86400; await globalThis.MalusSummon.sweep(); await calm();
  assert.equal(w.up().length, 1);
  assert.ok(globalThis.MalusSummon.followsOf(w.up()[0]), "outside a fight it follows its maker");
});

test("a witch or a hedge witch makes a Power Familiar, a necromancer no Spell Familiar, a magister any", () => {
  const row = E.rowOf("Create Familiar"), all = row.from;
  assert.deepEqual(E.allowedOf(row, all, ["Witchcraft"]), ["Power Familiar"]);
  assert.deepEqual(E.allowedOf(row, all, ["Hedgecraft"]), ["Power Familiar"]);
  assert.deepEqual(E.allowedOf(row, all, ["necromancy"]), ["Power Familiar", "Combat Familiar"]);
  assert.deepEqual(E.allowedOf(row, all, ["Necromancy", "Death"]), all);
  assert.deepEqual(E.allowedOf(row, all, []), all, "nobody knows their Lore: the DM's judgement");
  assert.deepEqual(E.allowedOf(E.rowOf("Raise Dead"), ["Skeleton"], ["Witchcraft"]), ["Skeleton"]);
});

test("a ritual that failed brings nobody", async () => {
  const w = await raising();
  ritual(w, w.magus, "Create Construct", "");
  await line(w, "> Cast: Cult Magus, Create Construct", { SL: "-2", outcome: "failure", castOutcome: "failure" });
  assert.equal(w.up().length, 0);
  assert.equal(globalThis.MalusSummon.records().length, 0);
});
