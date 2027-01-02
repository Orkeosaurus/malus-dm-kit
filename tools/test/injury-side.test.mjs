// Tests for malus-narrator/injury-side.js (issue #207): an injury that asks "Left Eye or Right Eye?" in a window where
// nobody presses anything still lands. WFRP4e 10.1.2's own LocationalItemModel is written here as far as it asks.
// Node 18+:  node --test tools/test/injury-side.test.mjs. In Foundry: dm-kit/build-test/injury-side/test-injury-side.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.Hooks = { on() { return 1; }, once: (n, f) => { once[n] = f; }, off() {}, callAll() {} };
const once = {};
const DIR = "../../dm-kit/voice/foundry-module/malus-narrator/";
const S = await import(`${DIR}injury-side.js`);
const F = await import(`${DIR}fight.js`);

let asked = [];
class LocationalItemModel {                      // src/model/item/components/locational.js, its _preCreate and promptLocation
  constructor(parent, { prompt = true, key = "", value = "Eye" } = {}) { this.parent = parent; this.prompt = prompt; this.location = { key, value }; }
  async _preCreate() { if (!this.location.key && this.prompt) await this.promptLocation(); }
  async promptLocation() { asked.push(this.parent.name); return new Promise(() => {}); }        // a window nobody answers
}
class InjuryModel extends LocationalItemModel {}
class CriticalModel extends LocationalItemModel {}
const Model = { injury: InjuryModel, critical: CriticalModel };

const user = (id, name, isGM, active = true) => ({ id, name, isGM, active });
function table(me) {
  asked = [];
  const users = [user("gm", "Gamemaster", true), user("cl", "Claude", true), user("p1", "Sable", false, false)];
  globalThis.game = { user: users.find((u) => u.name === me), users, actors: new Map(), socket: { emit() {}, on() {} }, settings: { get: () => true },
    i18n: { localize: (k) => k } };
}
let n = 0;
// an actor whose sheet takes an injury as the system does: it lands when its _preCreate comes back
function actor(name, { pc = false, items = [] } = {}) {
  const a = { id: `a${++n}`, uuid: `Actor.a${n}`, name, type: pc ? "character" : "npc", items: [...items], getFlag: () => undefined, testUserPermission: (u) => pc && u.id === "p1" };
  a.add = async (item, part = {}, kind = "injury") => {
    const doc = { name: item, type: kind, actor: a };
    doc.system = new Model[kind](doc, part);
    doc.updateSource = (u) => { for (const [k, v] of Object.entries(u)) { const ps = k.split("."), last = ps.pop(); Object.assign(ps.reduce((o, p) => o[p], doc), { [last]: last === "location" ? { ...doc.system.location, ...v } : v }); } };
    await doc.system._preCreate();
    a.items.push(doc);
    return doc;
  };
  return a;
}
const soon = (p, ms = 60) => Promise.race([p, new Promise((r) => setTimeout(() => r("waits"), ms))]);
const at = (doc) => [doc.system.location.key, doc.system.location.value];
const coin = (...xs) => { S.S.coin = () => xs.shift() ?? true; };

test("the system's question is wrapped once, where it is written, for injuries and Critical Wounds both", () => {
  assert.equal(S.wrapPrompt(InjuryModel), true);
  assert.equal(S.wrapPrompt(CriticalModel), false, "one and the same");
  assert.equal(S.wrapPrompt(class {}), false);
});

test("the hidden login: an NPC's lost eye lands with a side by a die, and nobody is asked", async () => {
  table("Claude"); coin(true, false);
  assert.deepEqual(at(await soon(actor("Orc").add("Amputated Eye"))), ["lEye", "Left Eye"]);
  assert.deepEqual(at(await soon(actor("Orc").add("Amputated Ear", { value: "Ear" }))), ["rEar", "Right Ear"]);
  assert.deepEqual(asked, []);
});

test("an NPC who has lost one eye loses the other next; a second finger may go from either hand", async () => {
  table("Claude"); coin(true, true, true);
  const orc = actor("Orc");
  await orc.add("Amputated Eye"); await orc.add("Amputated Finger", { value: "Hand" });
  assert.deepEqual(at(await orc.add("Amputated Eye")), ["rEye", "Right Eye"], "not the die's left again");
  assert.deepEqual(at(await orc.add("Amputated Finger", { value: "Hand" })), ["lHand", "Left Hand"]);
});

test("the hidden login: a character's lost eye lands with no side, and says that it is owed; theirs to say, not a die's", async () => {
  table("Claude"); coin(true);
  const eye = await soon(actor("Lambert", { pc: true }).add("Amputated Eye"));
  assert.deepEqual(at(eye), ["", "Eye (side not settled)"]);
  assert.ok(S.sideOwed(eye));
  assert.match(S.sideAsk(eye), /ask their player, .*\{key: "lEye", value: "Left Eye"\} or \{key: "rEye", value: "Right Eye"\}$/);
  eye.updateSource({ "system.location": { key: "lEye", value: "Left Eye" } });
  assert.ok(!S.sideOwed(eye), "written on the sheet: nothing is owed");
  assert.equal(S.sideAsk(eye), "");
  assert.deepEqual(asked, []);
});

test("a window where somebody sits asks as before: a player's own, and a Gamemaster's for an injury put on by hand", async () => {
  table("Sable");
  assert.equal(await soon(actor("Lambert", { pc: true }).add("Amputated Eye")), "waits");
  table("Gamemaster");
  assert.equal(await soon(actor("Orc").add("Amputated Eye")), "waits");
  assert.deepEqual(asked, ["Amputated Eye"]);
});

test("an injury that knows its place asks nothing and keeps it", async () => {
  table("Claude");
  assert.deepEqual(at(await actor("Orc").add("Torn Muscle", { key: "rArm", value: "Arm" })), ["rArm", "Arm"]);
  assert.deepEqual(at(await actor("Orc").add("Broken Bone", { prompt: false, value: "Jaw" })), ["", "Jaw"]);
});

// putCrit: the Critical Wound lands at once, and its own script puts the injury on a moment after
const critical = (who, injury, part) => { who.createEmbeddedDocuments = async () => { setTimeout(() => who.add(injury, part), 5); return []; }; return who; };
const settled = () => new Promise((r) => setTimeout(r, 40));

test("a fight's Critical Wound on an NPC: no question in a Gamemaster's window either, and the blow's own side is the injury's", async () => {
  for (const me of ["Gamemaster", "Claude"]) {
    table(me); coin(true, true);
    const arm = critical(actor("Orc"), "Amputated Hand", { value: "Hand" }), head = critical(actor("Orc"), "Amputated Eye");
    assert.deepEqual(await F.putCrit(arm, { system: { location: { key: "rArm" } } }, { wait: 50 }), { landed: true });
    assert.deepEqual(await F.putCrit(head, { system: { location: { key: "head" } } }, { wait: 50 }), { landed: true });
    await settled();
    assert.deepEqual(at(arm.items[0]), ["rHand", "Right Hand"], me);
    assert.deepEqual(at(head.items[0]), ["lEye", "Left Eye"], me);
    assert.deepEqual(asked, []);
  }
});

test("a fight's Critical Wound on a character whose player is out: the blow's own side when it has one, else owed", async () => {
  table("Claude");
  const arm = critical(actor("Lambert", { pc: true }), "Amputated Hand", { value: "Hand" }), head = critical(actor("Lambert", { pc: true }), "Amputated Eye");
  await F.putCrit(arm, { system: { location: { key: "lArm" } } }, { wait: 50 });
  await F.putCrit(head, { system: { location: { key: "head" } } }, { wait: 50 });
  await settled();
  assert.deepEqual(at(arm.items[0]), ["lHand", "Left Hand"]);
  assert.ok(S.sideOwed(head.items[0]));
});

test("a blow gives its side once for each injury, and never to an eye: what comes by hand seconds later stands on its own", async () => {
  table("Claude"); coin(true, true);
  const orc = critical(actor("Orc"), "Amputated Hand", { value: "Hand" });
  await F.putCrit(orc, { system: { location: { key: "rArm" } } }, { wait: 50 });
  await settled();
  assert.deepEqual(at(await orc.add("Amputated Eye")), ["lEye", "Left Eye"], "the die's, not the arm's");
  assert.deepEqual(at(await orc.add("Amputated Hand", { value: "Hand" })), ["lHand", "Left Hand"], "the hand that is left");
});

test("a Gamemaster's window, a fight's Critical Wound on a character: the blow's own side is known, an eye's is asked", async () => {
  table("Gamemaster");
  const arm = critical(actor("Lambert", { pc: true }), "Amputated Hand", { value: "Hand" }), head = critical(actor("Lambert", { pc: true }), "Amputated Eye");
  await F.putCrit(arm, { system: { location: { key: "lArm" } } }, { wait: 50 });
  await F.putCrit(head, { system: { location: { key: "head" } } }, { wait: 50 });
  await settled();
  assert.deepEqual(at(arm.items[0]), ["lHand", "Left Hand"]);
  assert.deepEqual([head.items.length, asked], [0, ["Amputated Eye"]], "somebody sits there");
});

test("an owed side: a finger is told by its own key, a copy of it says so once", async () => {
  table("Claude");
  const lam = actor("Lambert", { pc: true }), finger = await lam.add("Amputated Finger", { value: "Hand" });
  finger.updateSource({ "system.location.key": `${finger.system.location.key[0]}Finger` });       // the injury's own script, after its _preCreate
  assert.match(S.sideAsk(finger), /\{key: "lFinger", value: "Left Hand"\} or \{key: "rFinger", value: "Right Hand"\}$/);
  assert.deepEqual(at(await lam.add("Amputated Eye", { value: "Eye (side not settled)" })), ["", "Eye (side not settled)"]);
});
