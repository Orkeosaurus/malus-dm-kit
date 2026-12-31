// A Fate point spent to live (issue #138, brief project-files/briefs/die-another-day.md): the DM's "> Do: fate" line on a
// small Foundry, from the line to the tracker. Die Another Day (Core p. 170) takes the character out of the encounter; in a
// practice night the DM only said so, the foe struck again and killed the character a second time.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { actor, combat, load, scene, whispers } from "./small-foundry.mjs";

const D = await load("do.js"), N = await load("npc.js"), C = await load("combat.js");
N.initNPC();
(await load("fate.js")).initFate();

let sc, miri, troll, tm, tt, c;
const token = (a) => sc.tokens.find((t) => t.actor === a);
const run = (how, more = {}) => D.runLine({ form: "fate", args: { actor: "Miri Starling", how, ...more } }, { scene: sc, mode: "campaign", actors: [...globalThis.game.actors], isPlayerToken: N.isPCToken });
const sheet = (args) => D.runLine({ form: "sheet", args: { actor: "Miri Starling", field: "fate", ...args } }, { scene: sc, mode: "campaign", actors: [...globalThis.game.actors] });
const fate = () => miri.system.status.fate.value;

beforeEach(async () => {
  for (const k of ["actors", "scenes", "combats"]) globalThis.game[k].length = 0;
  whispers.length = 0;
  sc = scene("The Yard");
  miri = actor("Miri Starling", { type: "character", owners: ["u1"], status: { fate: { value: 3 } } });
  troll = actor("Troll");
  await sc.createEmbeddedDocuments("Token", [{ actorId: miri.id, x: 0, y: 0 }, { actorId: troll.id, x: 100, y: 0 }]);
  [tm, tt] = [token(miri), token(troll)];
  tt.disposition = -1;
  c = combat(sc, [tm, tt]);
});

test("Die Another Day: one Fate point, off the tracker, and out of this encounter for good", async () => {
  const r = await run("another day");
  assert.match(r, /^ok: Miri Starling spent 1 Fate \(2 left\) on Die Another Day \(Core p\. 170\)/);
  assert.match(r, /It is Troll's turn/, "their own turn ends with it");
  assert.equal(fate(), 2);
  assert.deepEqual(c.combatants.map((x) => x.actor.name), ["Troll"]);
  assert.equal(N.isOut(tm), true);
  assert.equal(N.isDown(tm), true, "Engaged with nobody, and counted by nobody");
  assert.match(whispers.map((w) => w.content).join(), /Miri spends a Fate point: Die Another Day/, "the table sees the spend");
});

test("a newcomer to the fight does not bring them back, nor does their own name", async () => {
  await run("another day");
  const goblin = actor("Goblin");
  await sc.createEmbeddedDocuments("Token", [{ actorId: goblin.id, x: 300, y: 0 }]);
  const r = await C.addTokens(c, sc, ["Goblin", "Miri Starling"], false);
  assert.deepEqual(r.made.map((x) => x.actor.name), ["Goblin"]);
  assert.match(C.outText(r.out), /Miri Starling.*Die Another Day.*"> Do: fate Miri Starling, undo"/);
  assert.equal(C.outText((await C.addTokens(c, sc, [], false)).out), "", "nobody named them: nothing to say");
});

test("the turn sheet of a foe leaves them out", async () => {
  assert.match(N.turnSheet(tt), /Reaches: Miri/);
  await run("another day");
  assert.doesNotMatch(N.turnSheet(tt), /Miri/);
});

test("the blow that waits to land goes with the line, and the answer says so", async () => {
  const asked = [];
  globalThis.MalusFight = { letGo: async (t, o = {}) => { asked.push([t.name, o.waiting ?? true]); return 1; } };
  try {
    assert.match(await run("missed"), /The hit still waiting to land is gone: nothing to put back\.$/);
    c.flags = {};
    assert.match(await run("another day"), /alive, and no further part/);
    assert.deepEqual(asked, [["Miri Starling", false], ["Miri Starling", true]]);
    await run("undo");
    await miri.addCondition("dead");
    await run("missed");
    assert.equal(asked.length, 2, "the point answers the blow that killed them, not the next one");
  } finally { delete globalThis.MalusFight; }
});

test("their own turn passes on with them: the same reply's \"> Combat: next\" passes nobody over", async () => {
  c.nextTurn = async function () { this.turn = (this.turn + 1) % this.combatants.length; };
  globalThis.game.scenes.active = sc;
  const goblin = actor("Goblin");
  await sc.createEmbeddedDocuments("Token", [{ actorId: goblin.id, x: 300, y: 0 }]);
  await C.addTokens(c, sc, ["Goblin"], false);
  await run("another day");
  assert.equal(c.combatant.actor.name, "Troll");
  assert.match(await C.combatLine("next"), /^It is Troll's turn: Miri Starling's ended as they left the encounter/);
  assert.equal(c.combatant.actor.name, "Troll");
  assert.equal(await C.combatLine("next"), null);
  assert.equal(c.combatant.actor.name, "Goblin", "the one after is an ordinary next");
});

test("what would still kill them after the fight is named: they survive", async () => {
  await miri.addCondition("bleeding", 2);
  await miri.addCondition("prone");
  const r = await run("another day");
  assert.match(r, /Still on them: Bleeding\. They survive, so it may not kill them after the fight: "> Do: condition Miri Starling, Bleeding, off"/);
  assert.doesNotMatch(r, /Prone/);
  await run("undo");
  await miri.removeCondition("bleeding", 2);
  assert.doesNotMatch(await run("another day"), /Still on them/);
});

test("the last of the party out: the DM is told the fight has nobody left", async () => {
  assert.match(await run("another day"), /Nobody of the party is left in the fight/);
});

test("others of the party fight on: no such word", async () => {
  const lambert = actor("Lambert", { type: "character", owners: ["u2"], status: { fate: { value: 1 } } });
  await sc.createEmbeddedDocuments("Token", [{ actorId: lambert.id, x: 200, y: 0 }]);
  c.combatants.push({ id: "cb9", tokenId: token(lambert).id, token: token(lambert), actorId: lambert.id, actor: lambert });
  assert.doesNotMatch(await run("another day"), /Nobody of the party/);
});

test("How Did That Miss?: one Fate point, still in the fight, and what the blow did is put back by the DM", async () => {
  const r = await run("missed");
  assert.match(r, /^ok: Miri Starling spent 1 Fate \(2 left\) on How Did That Miss\? \(Core p\. 170\)/);
  assert.match(r, /"> Heal: Miri Starling, N/);
  assert.equal(c.combatants.length, 2);
  assert.equal(N.isOut(tm), false);
});

test("How Did That Miss? taken back: the point again, once, and the blow is the DM's to write", async () => {
  c.combatants[0].update = async function (p) { Object.assign(this, p); };
  c.combatants[0].defeated = true;
  await run("missed");
  assert.equal(c.combatants[0].defeated, false, "they fight on");
  assert.equal(fate(), 2);
  assert.match(await run("undo"), /^ok: Miri Starling's How Did That Miss\? is taken back, and the Fate point is back \(3\)\. .*"> Damage: Miri Starling, N"/);
  assert.equal(fate(), 3);
  assert.match(await run("undo"), /^failed: Miri Starling /);
  assert.equal(fate(), 3);
  await run("missed", { spent: true });
  assert.match(await run("undo"), /is taken back\. /);
  assert.equal(fate(), 3, "no point was taken by the line");
});

test("the wound that was Death and the dead mark go with either; other wounds stay", async () => {
  for (const how of ["another day", "missed"]) {
    await miri.createEmbeddedDocuments("Item", [{ name: "Decapitated", type: "critical", system: { wounds: { value: "Death" } } }, { name: "Broken Nose", type: "critical", system: { wounds: { value: "2" } } }]);
    await miri.addCondition("dead");
    assert.match(await run(how), /Decapitated/, how);
    assert.deepEqual([...miri.items].map((i) => i.name), ["Broken Nose"], how);
    assert.equal(miri.hasCondition("dead"), null, how);
    miri.items.length = 0;
    c.flags = {};
  }
});

test("the encounter's end ends it: the next one takes them", async () => {
  await run("another day");
  globalThis.game.combats.length = 0;
  assert.equal(N.isOut(tm), false);
  const next = combat(sc, [tt]);
  assert.deepEqual((await C.addTokens(next, sc, [], false)).made.map((x) => x.actor.name), ["Miri Starling"]);
});

test("undo: the point back and the way in again; twice, or with nothing to undo, it says so", async () => {
  assert.match(await run("undo"), /^failed: Miri Starling is not out/);
  await run("another day");
  assert.match(await run("another day"), /^refused: Miri Starling is out of this encounter already/);
  assert.equal(fate(), 2, "one death, one point");
  assert.match(await run("undo"), /^ok: Miri Starling is not out of this encounter any more, and the Fate point is back \(3\)/);
  assert.equal(fate(), 3);
  assert.equal(N.isOut(tm), false);
});

test("a point the player took off the sheet themselves is not taken twice", async () => {
  assert.match(await run("another day", { spent: true }), /^ok: Miri Starling spent 1 Fate \(3 left\)/);
  assert.equal(fate(), 3);
  assert.match(await run("undo"), /any more\. /, "nor given back");
  assert.equal(fate(), 3);
});

test("refused: no Fate left, an NPC, a player who is away", async () => {
  miri.system.status.fate.value = 0;
  assert.match(await run("another day"), /^refused: Miri Starling has no Fate left/);
  assert.equal(c.combatants.length, 2);
  assert.match(await run("another day", { actor: "Troll" }), /^refused: Troll is no player's character/);
  miri.system.status.fate.value = 3;
  globalThis.game.users.find((u) => u.id === "u1").active = false;
  assert.match(await run("missed"), /^refused: .*not in the game/);
  globalThis.game.users.find((u) => u.id === "u1").active = true;
  assert.equal(fate(), 3);
});

test("no fight on: the point goes, and there is no tracker to speak of", async () => {
  globalThis.game.combats.length = 0;
  const r = await run("another day");
  assert.match(r, /^ok: Miri Starling spent 1 Fate \(2 left\) on Die Another Day/);
  assert.doesNotMatch(r, /tracker|'s turn/);
});

test("in a fight Fate goes down only by the option its player chose", async () => {
  assert.match(await sheet({ by: -1 }), /^refused: .*"> Do: fate Miri Starling, another day".*"> Do: fate Miri Starling, missed"/);
  assert.match(await sheet({ value: 2 }), /^refused/);
  assert.equal(fate(), 3);
  assert.equal(await sheet({ by: 1 }), "ok", "a rise is no spend");
  await run("another day");
  assert.match(await sheet({ by: -1 }), /^refused: .*out of this encounter already/, "the point is paid");
  await run("undo");
  globalThis.game.combats.length = 0;
  assert.equal(await sheet({ by: -1 }), "ok", "outside a fight the sheet line stands");
});

test("How Did That Miss? takes the blow's infection test off the fight, with the Death's own id; the undo puts it back (#171)", async () => {
  const asked = [];
  globalThis.MalusSick = { missed: async (t, items) => { asked.push(["missed", t.name, items]); return { combat: "c1", off: [{ d: t.id, item: items[0] }] }; }, missedBack: async (was) => { asked.push(["back", was.off[0].item]); } };
  try {
    await miri.createEmbeddedDocuments("Item", [{ name: "Cracked Skull", type: "critical", system: { wounds: { value: "Death" } } }]);
    const id = [...miri.items].at(-1).id;
    assert.match(await run("missed"), /Cracked Skull\) is off the sheet\..* Code takes the infection test it would have brought off the fight's record\.$/);
    assert.deepEqual(asked, [["missed", "Miri Starling", [id]]]);
    await run("undo");
    assert.deepEqual(asked.at(-1), ["back", id]);
    await run("undo");
    assert.equal(asked.length, 2, "once");
    await run("another day");
    assert.equal(asked.length, 2, "Die Another Day: the wound was real, so its test stands");
    // a hit still waiting never landed on the record either
    await run("undo");
    globalThis.MalusFight = { letGo: async () => 1 };
    await run("missed");
    assert.equal(asked.length, 2);
    // a Critical Wound of that blow's that was not Death is on the sheet still: the DM is told which
    globalThis.MalusFight = { letGo: async () => 0 };
    await miri.createEmbeddedDocuments("Item", [{ name: "Broken Nose", type: "critical", system: { wounds: { value: "1" } } }]);
    const nose = [...miri.items].at(-1).id;
    globalThis.MalusSick.missed = async (t) => ({ combat: "c1", off: [{ d: t.id, item: nose, last: true }] });
    await run("undo");
    assert.match(await run("missed"), /its Critical Wound \(Broken Nose\) by taking it off their sheet\. Code takes the infection test/);
  } finally { delete globalThis.MalusSick; delete globalThis.MalusFight; }
});
