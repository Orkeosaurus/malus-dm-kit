// Tests for the Resolve mark (issue #99 Build 2, brief project-files/briefs/spend-reminders.md, "Build 2"):
// malus-narrator/resolve-mark.js on a mock of the few globals it reads: what a timed Resolve spend switches off, the
// mark it puts on the PC, its end, a mark deleted by hand, a wound or Fear that lands while it runs, an encounter's end.
// Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/spend-reminders/test-timed.mjs in the PC step (WFRP4e 10.1.2 in Foundry).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const M = await import(MOD("resolve-mark.js"));
M.T.late = 20;

const hooks = new Map();
globalThis.Hooks = { on: (n, f) => { if (!hooks.has(n)) hooks.set(n, []); hooks.get(n).push(f); return 1; }, off() {}, callAll() {} };
const fire = (n, ...a) => Promise.all((hooks.get(n) ?? []).map((f) => f(...a)));
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 2000) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await tick(10); } return !!fn(); }
const coll = (arr) => Object.assign(arr, { get(id) { return this.find((x) => x.id === id); } });
const posted = [];
globalThis.fetch = async (url, o) => { posted.push({ url, body: JSON.parse(o.body) }); return { json: async () => ({}) }; };

// an item's own effect, as warhammer-lib makes one (transferData.type "document" by default); a trigger is a name, or a
// whole script ({trigger, label, script, options})
const fx = (id, { disabled = false, statuses = [], type = "document", triggers = ["dialog"] } = {}) => ({
  id, disabled, statuses: new Set(statuses), updates: [],
  system: { transferData: { type }, scriptData: triggers.map((t) => (typeof t === "string" ? { trigger: t } : structuredClone(t))) },
  async update(d) { this.updates.push(structuredClone(d)); for (const [k, v] of Object.entries(d)) setPath(this, k, structuredClone(v)); },
});
const triggers = (e) => e.system.scriptData.map((x) => x.trigger);
const crit = (id, name, effects = []) => ({ id, type: "critical", name, effects: coll(effects) });
const fear = (id, of, effects = []) => ({ id, type: "extendedTest", name: "Fear", flags: { wfrp4e: { fear: true, fearName: of } }, effects: coll(effects) });
let seq = 0;
function actor(id, name, items = []) {
  const a = {
    id, uuid: `Actor.${id}`, name, documentName: "Actor", isToken: false, items: coll(items), effects: coll([]), made: [],
    async createEmbeddedDocuments(kind, list) {
      if (a.refuse) throw new Error("refused");
      const out = list.map((d) => {
        const e = { id: `ae${++seq}`, parent: a, ...structuredClone(d), deleted: null,
          async update(u) { for (const [k, v] of Object.entries(u)) setPath(e, k, v); },
          async delete(opts = {}) { a.effects.splice(a.effects.indexOf(e), 1); e.deleted = opts; await fire("deleteActiveEffect", e, opts, globalThis.game.user.id); } };
        a.effects.push(e);
        return e;
      });
      a.made.push(kind);
      return out;
    },
  };
  for (const i of items) i.parent = a;
  return a;
}
function setPath(o, k, v) { const p = k.split("."); let x = o; for (const s of p.slice(0, -1)) x = x[s] ??= {}; x[p.at(-1)] = v; }
const scene = (id, actors) => ({ id, tokens: actors.map((a) => ({ actorId: a.id, actor: a })) });
const encounter = (id, sc, cbs, round = 1) => ({ id, round, started: true, scene: sc, combatants: coll(cbs.map((a, n) => ({ id: `cb${n}`, name: a.name, actor: a }))) });
function setWorld({ me = "claude", combats = [], active = null } = {}) {
  const users = coll([{ id: "claude", isGM: true, active: true, get isSelf() { return globalThis.game.user.id === "claude"; } },
    { id: "gm", isGM: true, active: true, get isSelf() { return globalThis.game.user.id === "gm"; } }]);
  users.activeGM = users[0];
  globalThis.game = { user: users.get(me), users, combats: coll(combats), scenes: { active, get: () => null } };
}
M.initMarks();

test("switchable and offFor: a Critical Wound's own effects; never a Condition, one already off, or one that reaches others", () => {
  const own = fx("e1"), cond = fx("e2", { statuses: ["prone"] }), off = fx("e3", { disabled: true }), aura = fx("e4", { type: "aura" }),
    target = fx("e5", { type: "target" }), blank = fx("e6", { type: undefined });
  const pc = actor("p1", "Miri", [crit("i1", "Broken Arm", [own, cond, off, aura, target, blank]), fear("i2", "Troll", [fx("e7")])]);
  assert.deepEqual(M.offFor(pc, "crit").map((x) => x.effect.id), ["e1", "e6"]);
  assert.deepEqual(M.offFor(pc, "psych").map((x) => x.effect.id), ["e7"], "a Fear's one effect holds its -1 SL and its round-end test");
  assert.equal(M.switchable(fx("e8", { statuses: ["dead"] })), false);
  // a wound's effect that does more than modify (a script at a round's end, on damage, a button) stays on
  const more = fx("e9", { triggers: ["dialog", "endRound"] }), once = fx("e10", { triggers: ["immediate", "prepareData"] }), bare = fx("e11", { triggers: [] });
  const pc2 = actor("p1b", "Miri", [crit("i3", "Torn Muscles", [more, once, bare]), fear("i4", "Troll", [fx("e12", { triggers: ["dialog", "immediate", "endRound"] })])]);
  assert.deepEqual(M.offFor(pc2, "crit").map((x) => [x.effect.id, x.scripts ?? "off"]), [["e9", [0]], ["e10", "off"], ["e11", "off"]],
    "changes only, or scripts that modify: off; one that also does more stays on, only its modifying scripts held (#107)");
  assert.deepEqual(M.offFor(pc2, "psych").map((x) => x.effect.id), ["e12"], "a Fear's one effect goes off whole: its round-end test too");
  assert.equal(M.isFear({ type: "extendedTest", flags: { wfrp4e: { fearName: "" } } }), true, "a Fear with no name yet");
  assert.equal(M.isFear({ type: "extendedTest", name: "Pick the lock", flags: {} }), false, "another Extended Test");
});

test("spendPlan (#107): a wound's effect that also does more than modify stays on, and only its modifying scripts are held", () => {
  // the three of the core module's wounds whose kept effect carries the roll-window penalty (the #99 Build 2 PC step's probe)
  assert.deepEqual(M.spendPlan(fx("cb", { triggers: ["immediate", "takeDamage", "dialog"] }), "crit"), [2], "Concussive Blow: the dialog script");
  assert.deepEqual(M.spendPlan(fx("ch", { triggers: ["dialog", "manual", "immediate"] }), "crit"), [0], "Cleft Hand: not its immediate script, which ran when it landed");
  assert.deepEqual(M.spendPlan(fx("bh", { triggers: ["manual", "dialog"] }), "crit"), [1], "Bleeding Hand");
  assert.deepEqual(M.spendPlan(fx("m", { triggers: ["dialog", "prepareData", "endRound", "rollTest"] }), "crit"), [0, 1, 3], "every script that only modifies");
  assert.equal(M.spendPlan(fx("t", { triggers: ["manual", "endRound"] }), "crit"), null, "nothing to hold: left alone");
  assert.equal(M.spendPlan(fx("i", { triggers: ["immediate", "takeDamage"] }), "crit"), null, "an immediate script alone is not held");
  assert.equal(M.spendPlan(fx("d", { triggers: ["dialog"] }), "crit"), "off", "only modifies: off whole, as before");
  assert.equal(M.spendPlan(fx("f", { triggers: ["dialog", "endRound"] }), "psych"), "off", "a Fear's effect: off whole");
  assert.equal(M.spendPlan(fx("c", { triggers: ["dialog", "manual"], statuses: ["prone"] }), "crit"), null, "never a Condition");
  assert.equal(M.spendPlan(fx("a", { triggers: ["dialog", "manual"], type: "aura" }), "crit"), null, "never one that reaches others");
  assert.equal(M.spendPlan(fx("x", { triggers: ["dialog", "manual"], disabled: true }), "crit"), null, "never one already off");
  assert.equal(M.switchable(fx("bh2", { triggers: ["manual", "dialog"] }), "crit"), false, "a held one is not switched off");
});

test("make crit (#107): a kept effect stays on with its modifying scripts held; end puts back exactly what was there", async () => {
  const dialog = { trigger: "dialog", label: "Bleeding Hand: -10 to tests with that hand", script: "args.fields.modifier -= 10",
    options: { hideScript: "return false", activateScript: "return true", targeter: false } };
  const kept = fx("bh", { triggers: [{ trigger: "manual", label: "Drop what it holds", script: "this.actor.x()" }, dialog] });
  const whole = fx("ba");
  const pc = actor("p18", "Miri", [crit("i1", "Bleeding Hand", [kept]), crit("i2", "Broken Arm", [whole]), crit("i3", "Torn Ear", [])]);
  setWorld({ active: scene("s10", [pc]) });
  const before = structuredClone(kept.system.scriptData);
  const r = await M.make(pc, "crit");
  assert.deepEqual(r, { until: 1, off: ["Broken Arm"], held: ["Bleeding Hand"], words: ["Bleeding Hand", "Broken Arm", "Torn Ear"], fears: [] });
  assert.equal(kept.disabled, false, "the effect stays on: its button and its other scripts still work");
  assert.deepEqual(triggers(kept), ["manual", `${M.HELD}dialog`], "its dialog script is no roll window's any more");
  assert.deepEqual(kept.system.scriptData[1], { ...dialog, trigger: `${M.HELD}dialog` }, "nothing else of the script changed");
  assert.equal(whole.disabled, true);
  assert.deepEqual(M.markData(M.markOf(pc, "crit")).off, [
    { itemId: "i1", effectId: "bh", name: "Bleeding Hand", held: ["dialog"] },
    { itemId: "i2", effectId: "ba", name: "Broken Arm" }]);
  assert.deepEqual(M.offFor(pc, "crit"), [], "nothing more to do while it runs");
  await M.end(M.markOf(pc, "crit"));
  assert.deepEqual(kept.system.scriptData, before, "back exactly as it was");
  assert.equal(whole.disabled, false);
  kept.updates.length = 0;
  await M.restore(pc, [{ itemId: "i1", effectId: "bh", name: "Bleeding Hand", held: ["dialog"] }]);
  assert.deepEqual(kept.updates, [], "nothing held any more: left alone");
});

test("make crit (#107): a wound with one effect off and another held is named once, as held", async () => {
  const pc = actor("p19", "Miri", [crit("i1", "Cleft Hand", [fx("a1"), fx("a2", { triggers: ["dialog", "manual", "immediate"] })])]);
  setWorld({ active: scene("s11", [pc]) });
  const r = await M.make(pc, "crit");
  assert.deepEqual([r.off, r.held], [[], ["Cleft Hand"]]);
  assert.deepEqual(triggers(pc.items.get("i1").effects.get("a2")), [`${M.HELD}dialog`, "manual", "immediate"]);
});

test("#107: held scripts come back when the mark is deleted by hand, when its encounter ends, and a wound that lands meanwhile is held too", async () => {
  const kept = fx("k1", { triggers: ["manual", "dialog"] });
  const pc = actor("p20", "Miri", [crit("i1", "Bleeding Hand", [kept])]);
  const c = encounter("c11", scene("s12", [pc]), [pc], 3);
  setWorld({ combats: [c] });
  await M.make(pc, "crit");
  const late = crit("i2", "Concussive Blow", [fx("k2", { triggers: ["immediate", "takeDamage", "dialog"] })]);
  late.parent = pc;
  pc.items.push(late);
  await fire("createItem", late);
  assert.ok(await until(() => triggers(late.effects.get("k2"))[2] === `${M.HELD}dialog`), "the late wound's penalty is held");
  assert.deepEqual(M.markData(M.markOf(pc, "crit")).off.map((o) => [o.effectId, o.held]), [["k1", ["dialog"]], ["k2", ["dialog"]]]);
  const m = M.markOf(pc, "crit");
  pc.effects.splice(pc.effects.indexOf(m), 1);
  await fire("deleteActiveEffect", m, {}, "claude");
  assert.ok(await until(() => triggers(kept)[1] === "dialog" && triggers(late.effects.get("k2"))[2] === "dialog"), "deleted by hand: both back");
  await M.make(pc, "crit");
  assert.equal(triggers(kept)[1], `${M.HELD}dialog`);
  setWorld({ combats: [] });
  await fire("deleteCombat", c);
  assert.ok(await until(() => M.marksOf(pc).length === 0 && triggers(kept)[1] === "dialog"), "the encounter ended: back");
});

test("#107: a held trigger left with no mark is given back: by the next spend, by a wound that lands with one, when the game loads", async () => {
  const stray = fx("s1", { triggers: ["manual", `${M.HELD}dialog`] });
  const pc = actor("p21", "Miri", [crit("i1", "Bleeding Hand", [stray])]);
  setWorld({ active: scene("s13", [pc]) });
  const r = await M.make(pc, "crit");
  assert.deepEqual(triggers(stray), ["manual", `${M.HELD}dialog`], "given back, then held again by this spend");
  assert.deepEqual(r.held, ["Bleeding Hand"]);
  assert.deepEqual(M.markData(M.markOf(pc, "crit")).off, [{ itemId: "i1", effectId: "s1", name: "Bleeding Hand", held: ["dialog"] }], "and recorded, so its end gives it back");
  await M.end(M.markOf(pc, "crit"));
  assert.deepEqual(triggers(stray), ["manual", "dialog"]);
  const dragged = crit("i2", "Cleft Hand", [fx("s2", { triggers: [`${M.HELD}dialog`, "manual", "immediate"] })]);
  dragged.parent = pc;
  pc.items.push(dragged);
  await fire("createItem", dragged);
  assert.ok(await until(() => triggers(dragged.effects.get("s2"))[0] === "dialog"), "a wound that lands with a held script, no spend running: given back");
  const other = actor("p22", "Gundrik", [crit("i3", "Concussive Blow", [fx("s3", { triggers: ["immediate", "takeDamage", `${M.HELD}dialog`] })])]);
  const busy = actor("p23", "Lambert", [crit("i4", "Bleeding Hand", [fx("s4", { triggers: ["manual", "dialog"] })])]);
  setWorld({ active: scene("s14", [busy]) });
  await M.make(busy, "crit");
  assert.equal(await M.releaseStray([other, busy]), 1, "the game loads: one PC's stray given back");
  assert.equal(triggers(other.items.get("i3").effects.get("s3"))[2], "dialog");
  assert.equal(triggers(busy.items.get("i4").effects.get("s4"))[1], `${M.HELD}dialog`, "a PC whose spend still runs keeps it held");
});

test("immuneByTrait: the Immunity to Psychology trait, not a disabled one", () => {
  assert.equal(M.immuneByTrait(actor("p2", "Daemon", [{ id: "t1", type: "trait", name: "Immunity to Psychology", system: {} }])), true);
  assert.equal(M.immuneByTrait(actor("p3", "Bob", [{ id: "t1", type: "trait", name: "Immunity to Psychology", system: { disabled: true } }])), false);
  assert.equal(M.immuneByTrait(actor("p4", "Bob", [{ id: "t1", type: "trait", name: "Immunity (Poison)", system: {} }])), false);
});

test("timedHere and encounterFor: an encounter they are in, one on a map they stand on, or the players' map", () => {
  const pc = actor("p5", "Miri"), other = actor("p6", "Gundrik");
  const s1 = scene("s1", [pc]), s2 = scene("s2", [other]);
  setWorld({ active: s1 });
  assert.equal(M.timedHere(pc), true, "on the players' map: the round counter opens once the mark ticks");
  assert.equal(M.timedHere(other), false, "elsewhere, with nothing counting rounds there");
  assert.equal(M.encounterFor(pc), null);
  const c = encounter("c1", s2, [other], 3);
  setWorld({ active: s1, combats: [c] });
  assert.equal(M.encounterFor(other), c);
  assert.equal(M.timedHere(other), true);
  const c2 = encounter("c2", s1, [], 2);
  setWorld({ active: null, combats: [c2] });
  assert.equal(M.encounterFor(pc), c2, "a counter on their map they are not on yet");
  setWorld({ active: null, combats: [{ ...c2, started: false }] });
  assert.equal(M.timedHere(pc), false, "an encounter not started counts nothing");
});

test("make psych: the PC's Fears switched off, the mark to the end of next round, named for the sheet; one at a time", async () => {
  const f1 = fx("fe1"), f2 = fx("fe2");
  const pc = actor("p7", "Miri", [fear("i1", "Troll", [f1]), fear("i2", "Troll", [f2]), crit("i3", "Broken Arm", [fx("ce1")])]);
  const c = encounter("c3", scene("s3", [pc]), [pc], 2);
  setWorld({ combats: [c] });
  const r = await M.make(pc, "psych");
  assert.deepEqual(r, { until: 3, off: [], held: [], words: [], fears: ["Troll"] });
  assert.equal(f1.disabled, true);
  assert.equal(f2.disabled, true);
  assert.equal(pc.items.get("i3").effects.get("ce1").disabled, false, "a Critical Wound is not this use's");
  const m = M.markOf(pc, "psych");
  assert.equal(m.name, "Resolve: immune to Psychology to the end of round 3");
  assert.equal(m.img, "icons/svg/aura.svg");
  assert.deepEqual(M.markData(m).off.map((o) => o.effectId), ["fe1", "fe2"]);
  assert.equal(M.markData(m).combatId, "c3");
  assert.equal(m.statuses, undefined, "no status: nothing of Foundry's ends it by itself");
  assert.equal(m.duration, undefined);
  assert.equal(M.untilOf(pc, "psych"), 3);
  assert.deepEqual(M.running(pc), { psych: true, crit: false });
  await assert.rejects(M.make(pc, "psych"), /already runs/);
  await assert.rejects(M.make(pc, "luck"), /no such Resolve use/);
});

test("make crit with no encounter yet: round 1 is the one it covers; every wound is named for what it says in words", async () => {
  const e1 = fx("ce1");
  const pc = actor("p8", "Miri", [crit("i1", "Broken Arm", [e1]), crit("i2", "Torn Ear", [])]);
  setWorld({ active: scene("s4", [pc]) });
  const r = await M.make(pc, "crit");
  assert.deepEqual(r, { until: 1, off: ["Broken Arm"], held: [], words: ["Broken Arm", "Torn Ear"], fears: [] });
  assert.equal(M.markData(M.markOf(pc, "crit")).combatId, null, "no encounter yet");
  assert.equal(M.markOf(pc, "crit").name, "Resolve: Critical Wound penalties ignored to the start of round 2");
  assert.equal(e1.disabled, true);
});

test("make: a mark Foundry refuses puts back what was switched off", async () => {
  const e1 = fx("ce1");
  const pc = actor("p9", "Miri", [crit("i1", "Broken Arm", [e1])]);
  pc.refuse = true;
  setWorld({});
  await assert.rejects(M.make(pc, "crit"), /refused/);
  assert.equal(e1.disabled, false);
  assert.deepEqual(M.marksOf(pc), []);
});

test("end: what it switched off goes back on (not what someone else switched back already), the mark goes, the DM's words", async () => {
  const e1 = fx("fe1"), e2 = fx("fe2");
  const pc = actor("p10", "Miri", [fear("i1", "Troll", [e1]), fear("i2", "Ghoul", [e2])]);
  setWorld({});
  await M.make(pc, "psych");
  e2.disabled = false;
  e2.updates.length = 0;
  const r = await M.end(M.markOf(pc, "psych"));
  assert.equal(e1.disabled, false);
  assert.deepEqual(e2.updates, [], "already on: left alone");
  assert.deepEqual(M.marksOf(pc), []);
  assert.equal(r.use, "psych");
  assert.equal(r.words, "is no longer immune to Psychology (the Resolve spend ended): the Fear of Troll and Ghoul is back; " +
    "a creature that still causes Fear or Terror is yours to start by a line");
  assert.equal(await M.end({ flags: {} }), null, "not a mark");
});

test("endDue: only marks of that use whose last round has ended", async () => {
  const pc = actor("p11", "Miri", [crit("i1", "Broken Arm", [fx("ce1")])]);
  const c = encounter("c4", scene("s5", [pc]), [pc], 2);
  setWorld({ combats: [c] });
  await M.make(pc, "crit");     // round 2: to the start of round 3
  await M.make(pc, "psych");    // to the end of round 3
  assert.deepEqual(await M.endDue([pc], 1, "crit"), [], "round 1 is not the one it covers last");
  assert.deepEqual(await M.endDue([pc], 2, "psych"), []);
  const r = await M.endDue([pc], 2, "crit");
  assert.deepEqual(r.map((x) => [x.actor.name, x.use, x.words]), [["Miri", "crit", "has Critical Wound penalties again (the Resolve spend ended)"]]);
  assert.deepEqual(M.marksOf(pc).map((m) => M.markData(m).use), ["psych"]);
  assert.deepEqual(M.markedFor(c), [pc], "a combatant with a mark");
  const watcher = actor("p12", "Lambert");
  c.scene.tokens.push({ actorId: watcher.id, actor: watcher });
  await M.make(watcher, "psych");
  assert.deepEqual(M.markedFor(c).map((a) => a.name), ["Miri", "Lambert"], "and anyone with one on its map");
});

test("endDue: only the mark's own encounter's rounds count; one spent before any encounter is taken by the first whose round ends", async () => {
  const pc = actor("p17", "Miri", [crit("i1", "Broken Arm", [fx("ce1")])]);
  const sa = scene("s8", [pc]), sb = scene("s9", [pc]);
  const fight = encounter("c8", sa, [pc], 1), elsewhere = encounter("c9", sb, [], 7);
  setWorld({ combats: [fight, elsewhere] });
  await M.make(pc, "psych");                                  // the fight's round 1: to the end of round 2
  assert.equal(M.encounterOfMark(pc, "psych"), fight);
  assert.deepEqual(await M.endDue([pc], 7, "psych", elsewhere), [], "another map's encounter at round 7 does not end it");
  assert.equal(M.marksOf(pc).length, 1);
  assert.equal((await M.endDue([pc], 2, "psych", fight)).length, 1, "its own, at round 2");
  setWorld({ active: sa });
  await M.make(pc, "crit");                                   // no encounter: covers round 1
  const counter = encounter("c10", sa, [pc], 1);
  setWorld({ active: sa, combats: [counter, elsewhere] });
  assert.deepEqual(await M.endDue([pc], 0, "crit", counter), [], "round 0 is not the one it covers");
  assert.equal(M.markData(M.markOf(pc, "crit")).combatId, "c10", "taken by the counter");
  assert.deepEqual(await M.endDue([pc], 7, "crit", elsewhere), [], "then no other encounter's rounds");
  assert.equal((await M.endDue([pc], 1, "crit", counter)).length, 1);
});

test("a mark deleted by hand in this window switches back on what it switched off; code's own end does it once", async () => {
  const e1 = fx("ce1");
  const pc = actor("p13", "Miri", [crit("i1", "Broken Arm", [e1])]);
  setWorld({});
  await M.make(pc, "crit");
  const m = M.markOf(pc, "crit");
  pc.effects.splice(pc.effects.indexOf(m), 1);
  await fire("deleteActiveEffect", m, {}, "claude");
  assert.ok(await until(() => e1.disabled === false), "the DM took it off the sheet: the penalty is back");
  await M.make(pc, "crit");
  e1.updates.length = 0;
  const m2 = M.markOf(pc, "crit");
  pc.effects.splice(pc.effects.indexOf(m2), 1);
  await fire("deleteActiveEffect", m2, {}, "someone-else");
  await tick(20);
  assert.equal(e1.disabled, true, "another window's delete: that window puts it back");
  e1.disabled = false;
  await M.make(pc, "crit");
  e1.updates.length = 0;
  await M.end(M.markOf(pc, "crit"));
  await tick(20);
  assert.deepEqual(e1.updates, [{ disabled: false }], "switched back on once");
});

test("a Critical Wound that lands while that use runs is switched off too, and kept on the mark (the active GM's window)", async () => {
  const pc = actor("p14", "Miri", [crit("i1", "Broken Arm", [fx("ce1")])]);
  setWorld({});
  await M.make(pc, "crit");
  const late = crit("i2", "Cracked Rib", [fx("ce2"), fx("ce3", { statuses: ["stunned"] })]);
  late.parent = pc;
  pc.items.push(late);
  await fire("createItem", late);
  assert.ok(await until(() => late.effects.get("ce2").disabled === true));
  assert.equal(late.effects.get("ce3").disabled, false, "a Condition it gives stays");
  assert.deepEqual(M.markData(M.markOf(pc, "crit")).off.map((o) => o.effectId), ["ce1", "ce2"]);
  const f = fear("i3", "Troll", [fx("fe1")]);
  f.parent = pc;
  pc.items.push(f);
  await fire("createItem", f);
  await tick(20);
  assert.equal(f.effects.get("fe1").disabled, false, "a Fear while only the wound use runs: not switched off");
  setWorld({ me: "gm" });
  const other = crit("i4", "Lost Tooth", [fx("ce4")]);
  other.parent = pc;
  pc.items.push(other);
  await fire("createItem", other);
  await tick(20);
  assert.equal(other.effects.get("ce4").disabled, false, "not the active GM's window: left to it");
});

test("an encounter that ends with no other taking the PC on ends their marks, and the DM is told", async () => {
  const e1 = fx("ce1");
  const pc = actor("p15", "Miri", [crit("i1", "Broken Arm", [e1])]);
  const c = encounter("c5", scene("s6", [pc]), [pc], 4);
  setWorld({ combats: [c] });
  await M.make(pc, "crit");
  await M.make(pc, "psych");
  posted.length = 0;
  setWorld({ combats: [] });
  await fire("deleteCombat", c);
  assert.ok(await until(() => M.marksOf(pc).length === 0), "both ended");
  assert.equal(e1.disabled, false);
  assert.ok(await until(() => posted.length === 1));
  assert.equal(posted[0].url, "http://127.0.0.1:30777/round-end");
  assert.equal(posted[0].body.text, "[Spend, from the DM Helper: the encounter ended with no round counted after it. " +
    "Miri has Critical Wound penalties again (the Resolve spend ended with the encounter). Miri is no longer immune to Psychology " +
    "(the Resolve spend ended with the encounter): a creature that still causes Fear or Terror is yours to start by a line. " +
    "Done by code: change nothing.]");
  assert.equal(posted[0].body.now, false);
});

test("an encounter that ends while the round counter has taken the PC on hands the mark to it", async () => {
  const pc = actor("p16", "Miri", [crit("i1", "Broken Arm", [fx("ce1")])]);
  const sc = scene("s7", [pc]);
  const c = encounter("c6", sc, [pc], 2);
  setWorld({ combats: [c] });
  await M.make(pc, "crit");
  posted.length = 0;
  setWorld({ combats: [encounter("c7", sc, [pc], 2)] });
  await fire("deleteCombat", c);
  await tick(60);
  assert.equal(M.marksOf(pc).length, 1);
  assert.equal(M.markData(M.markOf(pc, "crit")).combatId, "c7", "its rounds are the counter's now (it carries the fight's count)");
  assert.deepEqual(posted, []);
});
