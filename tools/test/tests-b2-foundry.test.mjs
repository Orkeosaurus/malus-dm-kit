// Tests for tests by code Build 2 (issue #90, brief project-files/briefs/tests-by-code.md): malus-narrator/tests.js on a
// mocked Foundry: an Opposed Test's other side rolled by code once a line (hidden, a bare number, a PC's owed in their
// window), the Extended Test made from a line and carried on, its total read after the system's update, "> Do:
// extended drop", the unseen roll (notice) and its refusals, and an NPC's rule window rolled as it stands.
// Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/tests-by-code/test-tests-b2.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

let HOOKS, SETTINGS, SENT, CHAT, ROLLS, SOCKET;
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } getName(n) { return this.find((x) => x.name === n); } }
let n = 0;
function actor(o) {
  const a = { type: "npc", flags: {}, effects: [], system: { status: { fate: { value: 2 }, fortune: { value: 0 } }, details: { size: { value: o.size ?? "avg" } },
    characteristics: { s: { value: 35 }, int: { value: 30 }, i: { value: 33 } } }, ...o };
  a.uuid = `Actor.${a.id}`;
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.testUserPermission = (u) => (a.owners ?? []).includes(u.id);
  a.items = new Coll(...(o.items ?? []));
  Object.defineProperty(a, "itemTypes", { get: () => ({ skill: a.items.filter((i) => i.type === "skill"), weapon: a.items.filter((i) => i.type === "weapon"), talent: a.items.filter((i) => i.type === "talent") }) });
  a.isOwner = true;
  a.createEmbeddedDocuments = async (kind, data) => data.map((d) => { const it = { ...structuredClone(d), id: `x${++n}` }; it.uuid = `${a.uuid}.Item.${it.id}`; a.items.push(it); return it; });
  a.deleteEmbeddedDocuments = async (kind, ids) => { for (const id of ids) { const i = a.items.findIndex((x) => x.id === id); const [it] = a.items.splice(i, 1); for (const f of HOOKS.deleteItem ?? []) f(it); } };
  const mk = (kind) => async (what, ctx) => {
    // as 10.1.2's SkillTest: the setup context kept whole as preData.options, read as test.options (no context.extended)
    const t = { actor: a, preData: { options: ctx }, context: { title: `${what} Test${ctx.appendTitle ?? ""}` }, ctx, result: {} };
    Object.defineProperty(t, "options", { get: () => t.preData.options });
    t.roll = async () => {
      const r = t.preData.roll ?? 27;
      t.result = { roll: r, target: 41, SL: r <= 41 ? "+1" : "-2", outcome: r <= 41 ? "Success" : "Failure" };
      t.succeeded = r <= 41;
      ROLLS.push([a.name, kind, what, ctx.fields?.difficulty ?? null, ctx.fields?.rollMode ?? null, !!ctx.skipDialog]);
      for (const f of HOOKS["wfrp4e:rollTest"] ?? []) f(t);
    };
    return t;
  };
  a.setupSkill = mk("skill"); a.setupCharacteristic = mk("characteristic");
  // the system's own: it rolls the test it sets up and returns nothing, then keeps the item's running total
  a.setupExtendedTest = async (item, ctx) => {
    ctx.extended = item.uuid;
    ctx.fields = { difficulty: item.system.difficulty.value || "challenging", rollMode: "publicroll" };   // set anew, as 10.1.2 does
    a.lastExtended = ctx;
    const t = await a.setupSkill(item.system.test.value, ctx);
    if (ctx.malusForce != null) t.preData.roll = ctx.malusForce;
    await t.roll();
    await new Promise((r) => setTimeout(r, 2));
    const sl = Number(t.result.SL);
    item.system.SL.current = Math.max(0, item.system.SL.current + sl);
    if (item.system.SL.current >= item.system.SL.target) await a.deleteEmbeddedDocuments("Item", [item.id]);
    else for (const f of HOOKS.updateItem ?? []) f(item);
  };
  return a;
}
async function world({ me = "uG" } = {}) {
  HOOKS = {}; SETTINGS = {}; SENT = []; CHAT = []; ROLLS = []; SOCKET = [];
  const users = new Coll(
    { id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uC", name: "Claude", isGM: true, active: true },
    { id: "uS", name: "Sable", isGM: false, active: true }, { id: "uR", name: "Riki", isGM: false, active: true }, { id: "uD", name: "Dee", isGM: false, active: false });
  const miri = actor({ id: "aM", name: "Miri Starling", type: "character", owners: ["uS"], items: [{ id: "s1", type: "skill", name: "Cool", system: { total: { value: 44 } } },
    { id: "s3", type: "skill", name: "Perception", system: { total: { value: 45 } } }, { id: "s4", type: "skill", name: "Pick Lock", system: { total: { value: 50 } } }] });
  const lam = actor({ id: "aL", name: "Lambert Georgroch", type: "character", owners: ["uR"], items: [{ id: "t1", type: "talent", name: "Sixth Sense" },
    { id: "s5", type: "skill", name: "Charm", system: { total: { value: 52 } } }] });
  const dee = actor({ id: "aD", name: "Dagna", type: "character", owners: ["uD"] });
  const orc = actor({ id: "aO", name: "Orc Boss", size: "lrg", items: [{ id: "s2", type: "skill", name: "Cool", system: { total: { value: 41 } } }] });
  users.get("uS").character = miri; users.get("uR").character = lam;
  const reg = {};
  globalThis.game = {
    user: users.get(me), users, actors: new Coll(miri, lam, dee, orc), world: { id: "malus" },
    settings: { register: (m, k, d) => { reg[`${m}.${k}`] = d; }, get: (m, k) => SETTINGS[`${m}.${k}`] ?? reg[`${m}.${k}`]?.default,
      set: async (m, k, v) => { SETTINGS[`${m}.${k}`] = JSON.parse(JSON.stringify(v)); } },
    socket: { emit: (c, m) => SOCKET.push(m), on: (c, f) => { HOOKS.socket = f; } },
    i18n: { localize: (s) => s },
  };
  const scene = { id: "sc1", tokens: [{ id: "k1", name: "Orc Boss", actor: orc, actorId: "aO" }, { id: "k2", name: "Miri Starling", actor: miri, actorId: "aM" },
    { id: "k3", name: "Lambert Georgroch", actor: lam, actorId: "aL" }] };
  game.scenes = new Coll(scene); game.scenes.active = scene;
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); return f; }, off: (h, f) => { HOOKS[h] = (HOOKS[h] ?? []).filter((x) => x !== f); },
    callAll: (h, ...a) => { for (const f of HOOKS[h] ?? []) f(...a); } };
  globalThis.fromUuidSync = (u) => game.actors.find((a) => a.uuid === u);
  globalThis.fetch = async (url, o) => { if (!o?.body) return { ok: false }; SENT.push({ url, ...JSON.parse(o.body) }); return { ok: true }; };
  globalThis.ChatMessage = { getSpeaker: ({ actor }) => ({ actor: actor.id }) };
  globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = /^\d+$/.test(this.f) ? Number(this.f) : 50; return this; }
    async toMessage(d, o) { CHAT.push({ ...d, ...o }); } };
  const T = await import(MOD("tests.js") + `?v=${Math.random()}`);
  T.registerTestsSettings(); T.initTests();
  return { T, miri, lam, dee, orc, users, scene };
}
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
// a PC's rolled test as the panel hands it on
const rolled = (a, { roll = 30, target = 44, sl = 1, ok = true } = {}) => ({ actor: a, succeeded: ok, context: { title: "Cool Test" },
  result: { roll, target, SL: sl >= 0 ? `+${sl}` : String(sl), outcome: ok ? "Success" : "Failure" } });
const offer = (o) => ({ line: "> Test for Miri: Cool, against the Orc Boss's Cool", at: 100, difficulty: "challenging", ...o });

test("Opposed against an NPC: the table's window rolls its side once a line, compares by Core p. 153, one roll turn", async () => {
  const { T, miri, lam } = await world();
  const o = offer({ against: { who: "the Orc Boss", test: "Cool" } });
  assert.equal(await T.opposed(rolled(miri), o, { text: "Miri rolled Cool: 30 against 44, +1 SL, Success.", fields: { skill: "Cool", src: "test" } }), "taken");
  assert.deepEqual(ROLLS, [["Orc Boss", "skill", "Cool", "challenging", "publicroll", true]], "the NPC's side: no dialog, in the open");
  assert.equal(SENT.length, 1);
  const s = SENT[0];
  assert.match(s.url, /\/say$/); assert.equal(s.kind, "roll"); assert.equal(s.src, "opposed"); assert.equal(s.mode, "campaign"); assert.equal(s.user_id, "uG");
  assert.match(s.text, /^Miri rolled Cool: 30 against 44, \+1 SL, Success\.\n\[Opposed Test, Core p\. 153: code rolled Orc Boss's Cool 41: rolled 27, \+1 SL, Success \(in the open\)\. Equal SL \(\+1\): Miri wins on the higher Cool \(44 against 41\)\./);
  // a second PC of the same line meets the same roll; a Fortune reroll too
  await T.opposed(rolled(lam, { roll: 80, sl: -3, ok: false }), o, { text: "Lambert rolled Cool: 80 against 44, -3 SL, Failure.", fields: { skill: "Cool" } });
  await T.opposed(rolled(miri, { roll: 12, sl: 3 }), o, { text: "Miri rolled Cool: 12 ...", fields: { skill: "Cool" }, reroll: true });
  assert.equal(ROLLS.length, 1, "the other side is rolled once a line");
  assert.match(SENT[1].text, /Orc Boss wins by 4 SL \(-3 against \+1\)/);
  assert.match(SENT[2].text, /Miri wins by 2 SL.*A Fortune reroll of Miri's side: the other side's roll stands/s);
  // the same words in a later reply are a new Opposed Test
  await T.opposed(rolled(miri), { ...o, at: 200 }, { text: "x", fields: { skill: "Cool" } });
  assert.equal(ROLLS.length, 2);
});

test("Opposed: the other side's difficulty, hidden to the Claude login, a bare number, and what code cannot roll", async () => {
  const { T, miri } = await world();
  await T.opposed(rolled(miri), offer({ against: { who: "Orc Boss", test: "Cool" }, them: { difficulty: "average", modifier: 0 }, hidden: true, difficulty: "hard" }),
    { text: "Miri rolled.", fields: { skill: "Perception" } });
  assert.deepEqual(ROLLS[0].slice(3, 5), ["average", "gmroll"]);
  assert.match(SENT[0].text, /\(hidden: the Claude login's alone: you hear who won, never by what numbers\)/);
  await T.opposed(rolled(miri), offer({ at: 2, against: { who: "Orc Boss", test: "Cool" }, difficulty: "hard" }), { text: "x", fields: { skill: "Cool" } });
  assert.equal(ROLLS[1][3], "hard", "no difficulty for them: the PC's");
  globalThis.MalusTests.forced.push({ roll: 50 });
  await T.opposed(rolled(miri, { sl: -1, ok: false, roll: 50 }), offer({ at: 3, against: { target: 45 } }), { text: "x", fields: { skill: "Cool" } });
  assert.match(SENT[2].text, /code rolled a d100 against 45 for the other side: rolled 50, -1 SL, Failure \(in the open\)\. Equal SL \(-1\): the other side wins on the higher chance \(45 against 44\)/);
  assert.equal(CHAT.at(-1).rollMode, "publicroll");
  await T.opposed(rolled(miri), offer({ at: 4, against: { who: "Nobody", test: "Cool" } }), { text: "Miri rolled.", fields: { skill: "Cool" } });
  assert.match(SENT[3].text, /^Miri rolled\.\n\[Opposed Test: code could not roll the other side \(no token or actor "Nobody" in the campaign\)/);
  assert.equal(SENT[3].src, "opposed");
});

test("a skill the other side lacks: its value comes back from the roll's target, less what the -30 limit left in it (Core p. 162)", async () => {
  const { T, miri } = await world();
  game.wfrp4e = { config: { difficultyModifiers: { challenging: 0, vhard: -30 } } };
  await T.opposed(rolled(miri), offer({ against: { who: "Orc Boss", test: "Charm" }, them: { difficulty: "vhard", modifier: -20 } }), { text: "x", fields: { skill: "Cool" } });
  assert.match(SENT[0].text, /on the higher Charm \(71 against 44\)/, "41 was rolled at -30, not at -50");
});

test("Opposed Strength: Size steps decide (Core p. 341)", async () => {
  const { T, miri } = await world();
  await T.opposed({ ...rolled(miri, { sl: 4 }), context: { title: "Strength Test" } }, offer({ at: 9, against: { who: "Orc Boss", test: "Strength" } }),
    { text: "Miri rolled Strength.", fields: { skill: "Strength" } });
  assert.match(SENT[0].text, /Size \(Core p\. 341\): Orc Boss is 1 Size step larger \(Large against Average\) and Miri rolled no Critical: Orc Boss wins\./);
});

test("Opposed from a player's window: sent to the table's window, which takes it and says so", async () => {
  const w = await world({ me: "uS" });
  const got = w.T.opposed(rolled(w.miri), offer({ against: { who: "Orc Boss", test: "Cool" } }), { text: "x", fields: { skill: "Cool" } });
  await tick();
  const m = SOCKET[0].tests;
  assert.equal(m.kind, "opposed"); assert.equal(m.by, "uS"); assert.equal(m.offer.against.who, "Orc Boss");
  HOOKS.socket({ tests: { kind: "opposedTaken", id: m.id, to: "uS" } });
  assert.equal(await got, "taken");
  assert.equal(ROLLS.length, 0, "a player's window rolls no NPC");
  const g = await world({ me: "uG" });
  HOOKS.socket({ tests: m });
  await tick(20);
  assert.equal(SOCKET[0].tests.kind, "opposedTaken"); assert.equal(SOCKET[0].tests.to, "uS");
  assert.equal(SENT[0].user_id, "uS", "the roll turn is the roller's");
  void g;
});

test("Opposed against another PC: never rolled by code, owed in their window, the outcome when they roll", async () => {
  const { T, lam, miri } = await world();
  const o = { line: "> Test for Lambert: Charm, against Miri's Cool", at: 5, difficulty: "challenging", against: { who: "Miri", test: "Cool" } };
  await T.opposed({ ...rolled(lam, { roll: 30, sl: 2 }), context: { title: "Charm Test" } }, o, { text: "Lambert rolled Charm: 30 against 52, +2 SL, Success.", fields: { skill: "Charm" } });
  assert.equal(ROLLS.length, 0, "Miri's side is her player's");
  const e = T.owed({ actor: miri })[0];
  assert.equal(e.asker, "opposed"); assert.equal(e.test.name, "Cool"); assert.equal(e.why, "Opposed Test: against Lambert's Charm");
  assert.equal(SOCKET[0].tests.kind, "open"); assert.equal(SOCKET[0].tests.to, "uS");
  assert.match(SENT[0].text, /the other side is Miri's Cool, a player's to roll: it is owed in their window \(a gold button\), and the outcome comes when they roll it\. Tell no outcome yet/);
  HOOKS.socket({ tests: { kind: "rolled", id: e.id, result: { roll: 60, target: 44, sl: -2, ok: false, outcome: "Failure" } } });
  await tick();
  assert.equal(T.owed().length, 0);
  const line = SENT.at(-1);
  assert.match(line.url, /round-end/);
  assert.match(line.text, /Miri's Cool for Opposed Test \(against Lambert's Charm\): 60 against 44, -2 SL, failed\. \[Opposed Test, Core p\. 153: Lambert's Charm \+2 SL against Miri's Cool -2 SL\. Lambert wins by 4 SL/);
  void miri;
});

test("Opposed against a PC whose player is away: nobody rolls it, the DM is told", async () => {
  const { T, lam } = await world();
  await T.opposed({ ...rolled(lam), context: { title: "Charm Test" } }, { line: "l", at: 1, against: { who: "Dagna", test: "Cool" } }, { text: "Lambert rolled.", fields: { skill: "Charm" } });
  assert.match(SENT[0].text, /Dagna's player is away: nobody rolls it/);
  assert.equal(T.owed().length, 0);
});

test("the Extended Test: made from the line once, carried on by name, the system's total read, dropped by a line", async () => {
  const { T, miri } = await world({ me: "uS" });
  const x = { name: "the strongroom lock", test: "Pick Lock", target: 5, difficulty: "hard", modifier: -10 };
  const seen = [];
  Hooks.on("wfrp4e:rollTest", (t) => { if (T.isExtended(t)) T.extendedResult(t, { ms: 200 }).then((r) => seen.push(r)); });
  assert.equal(await T.extendedRoll(miri, x, { roll: 20 }), "rolled");
  const items = T.extendedOn(miri);
  assert.equal(items.length, 1);
  assert.equal(items[0].name, "The strongroom lock"); assert.equal(items[0].system.difficulty.value, "hard");
  assert.equal(miri.lastExtended.malusOwed, true, "never the panel's preset on top"); assert.equal(miri.lastExtended.skipDialog, true);
  assert.deepEqual(miri.lastExtended.malusFields, { modifier: -10 }, "the line's modifier rides past the system's new fields (panel.js puts it back)");
  assert.equal(miri.lastExtended.fields.difficulty, "hard");
  await tick(20);
  assert.deepEqual(seen[0], { name: "the strongroom lock", test: "Pick Lock", sl: 1, total: 1, target: 5, done: false });
  assert.equal(T.extendedLabel(T.extendedFind(miri, "The Strongroom Lock")), "Pick Lock: the strongroom lock, 1 of 5");
  assert.equal(await T.extendedRoll(miri, { name: "strongroom lock", test: "Pick Lock", target: 9 }, { roll: 30 }), "rolled");
  assert.equal(T.extendedOn(miri).length, 1, "the same name carries on the same test");
  await tick(20);
  assert.equal(seen[1].total, 2);
  T.extendedFind(miri, "the strongroom lock").system.SL.current = 4;
  await T.extendedRoll(miri, { name: "the strongroom lock" }, { roll: 10 });
  await tick(20);
  assert.deepEqual(seen[2], { name: "the strongroom lock", test: "Pick Lock", sl: 1, total: 5, target: 5, done: true }, "done: off the sheet");
  assert.equal(T.extendedOn(miri).length, 0);
  assert.equal(await T.extendedRoll(miri, { name: "the gate" }), "no such Extended Test on the sheet");
  // the DM ends one
  await T.extendedRoll(miri, { name: "the gate", test: "Pick Lock", target: 3 }, { roll: 99 });
  await T.extendedRoll(miri, { name: "the chest", test: "Pick Lock", target: 3 }, { roll: 99 });
  assert.match(await T.extendedLine({ op: "drop", actor: miri }), /^failed: Miri has 2 \(the gate, the chest\): name one/);
  assert.equal(await T.extendedLine({ op: "drop", actor: miri, name: "The Gate" }), "ok: dropped Miri's the gate (0 of 3)");
  assert.match(await T.extendedLine({ op: "drop", actor: miri, name: "the vault" }), /^ok: Miri has no such Extended Test \(on the sheet: the chest\)/);
});

test("> Do: extended drop (do.js) runs the engine's line", async () => {
  const { T, miri } = await world();
  const D = await import(MOD("do.js"));
  await T.extendedRoll(miri, { name: "the gate", test: "Pick Lock", target: 3 }, { roll: 99 });
  const env = { mode: "campaign", scene: null, actors: [...game.actors], tests: T };
  assert.equal(await D.runLine({ form: "extended", args: { op: "drop", actor: "Miri", name: "the gate" } }, env), "ok: dropped Miri's the gate (0 of 3)");
  assert.match(await D.runLine({ form: "extended", args: { op: "drop", actor: "Miri" } }, { ...env, tests: null }), /not loaded/);
});

test("notice: the PCs' own sheets, whispered to the Claude login alone, everyone on the scene; the refusals", async () => {
  const { T, scene, miri } = await world({ me: "uC" });
  assert.match(await T.notice({ who: "Miri", test: "Endurance", cost: false }, { scene }), /^refused: "Endurance" is never rolled unseen/);
  assert.match(await T.notice({ who: "Miri", test: "Perception" }, { scene }), /^refused: say cost: false/);
  assert.match(await T.notice({ who: "Miri", test: "Perception", cost: true }, { scene }), /^refused: never for a test whose failing costs/);
  assert.match(await T.notice({ test: "Perception", cost: false }, { scene }), /^refused: notice needs who/);
  globalThis.MalusTests.forced.push({ roll: 20 }, { roll: 77 });
  const ans = await T.notice({ who: "everyone", test: "Perception", difficulty: "hard", why: "the tripwire", cost: false }, { scene });
  assert.deepEqual(ROLLS.map((r) => [r[0], r[2], r[3], r[4], r[5]]), [["Miri Starling", "Perception", "hard", "gmroll", true], ["Lambert Georgroch", "Perception", "hard", "gmroll", true]]);
  assert.match(ans, /^Unseen Perception, the tripwire \(the Claude login's alone: no player saw a die\): Miri 20 against 41, \+1 SL, passed; Lambert 77 against 41, -2 SL, failed\./);
  // the cards are the Claude login's alone
  const doc = { speaker: { actor: "aM" }, updateSource(u) { this.u = u; } };
  T.rollNPC(miri, { skill: "Perception", hidden: true });
  for (const f of HOOKS.preCreateChatMessage) f(doc);
  assert.deepEqual(doc.u.whisper, ["uC"]);
  await tick();
  const six = await T.notice({ who: "Miri and Lambert", test: "Sixth Sense", cost: false }, { scene });
  assert.match(six, /Unseen Intuition \(Sixth Sense\) \(the Claude login's alone: no player saw a die\): Miri: no Sixth Sense; Lambert \d+ against 41/);
  assert.match(await T.notice({ who: "Dagna, Zed", test: "Intuition", cost: false }, { scene }), /Dagna: away, not rolled; Zed: no PC by that name/);
});

test("a Skill the other side has in two kinds is not rolled on its characteristic: the DM hears which there are (#220)", async () => {
  const { T, miri, orc, scene } = await world();
  for (const [name, adv] of [["Stealth", 0], ["Stealth (Rural)", 10], ["Stealth (Urban)", 15]]) orc.items.push({ id: name, type: "skill", name, system: { advances: { value: adv }, total: { value: 30 + adv } } });
  await T.opposed(rolled(miri), offer({ against: { who: "Orc Boss", test: "Stealth" }, hidden: true }), { text: "Miri rolled Cool.", fields: { skill: "Cool" } });
  assert.match(SENT[0].text, /code could not roll the other side \(Orc has Stealth \(Urban\) and Stealth \(Rural\): name the one it is\)/);
  assert.match(await T.dmRoll({ who: "Orc Boss", test: "Stealth" }, { scene }), /^refused: Orc has Stealth \(Urban\) and Stealth \(Rural\)/);
  assert.deepEqual(ROLLS, []);
  await T.dmRoll({ who: "Orc Boss", test: "Stealth (Rural)" }, { scene });
  assert.equal(ROLLS[0][2], "Stealth (Rural)");
});

test("isUnseen: a hidden roll's test is marked, so no window makes a note, a tip or a turn of it", async () => {
  const { T, miri } = await world({ me: "uC" });
  let t = null;
  Hooks.on("wfrp4e:rollTest", (x) => { t = x; });
  await T.rollNPC(miri, { skill: "Perception", hidden: true });
  assert.equal(T.isUnseen(t), true); assert.equal(T.isEngineTest(t), true);
  await T.rollNPC(miri, { skill: "Perception" });
  assert.equal(T.isUnseen(t), false);
});

test("an NPC's rule window: rolled as it stands in the table's window; a sheet's own, a PC's and a player's window left", async () => {
  const { T, orc, miri } = await world();
  orc.effects = [{ name: "Black Lotus" }];
  const app = (actor, title) => { const a = { actor, title, bypass() {}, fields: {}, form: { requestSubmit() { a.sent = true; } } }; return a; };
  const w1 = app(orc, "Endurance Test - Black Lotus");
  assert.equal(T.onRuleWindow(w1), true);
  await tick();
  assert.equal(w1.sent, true); assert.equal(w1.fields.rollMode, "publicroll");
  const w2 = app(orc, "Cool Test");
  assert.equal(T.onRuleWindow(w2), false, "Dustin's own click on the sheet names no effect");
  miri.effects = [{ name: "Black Lotus" }];
  // a PC's (#94, a poison's resist): never rolled in a GM's window; closed unrolled and owed in their player's window
  const closed = [];
  T.setRuleCloser(async (a) => { closed.push(a.title); });
  const wp = app(miri, "Endurance Test \u2014 Spider Venom Arrow");
  wp.fields.difficulty = "difficult";
  assert.equal(T.onRuleWindow(wp), false, "an effect nobody on the map has: left alone");
  globalThis.canvas = { scene: { tokens: [{ actor: { uuid: "Actor.arch", items: [{ effects: [{ name: "Spider Venom Arrow" }] }] } }] } };
  assert.equal(T.onRuleWindow(wp), true, "the attacker's arrow names it");
  await tick(); await tick();
  assert.deepEqual(closed, ["Endurance Test \u2014 Spider Venom Arrow"]);
  assert.equal(wp.sent, undefined, "never submitted for them");
  const o = T.owed({ actor: miri, asker: "rule" });
  assert.equal(o.length, 1);
  assert.equal(o[0].test.name, "Endurance"); assert.equal(o[0].test.difficulty, "difficult"); assert.equal(o[0].data.effect, "Spider Venom Arrow");
  assert.equal(T.onRuleWindow(app(miri, "Endurance Test")), false, "a sheet's own click names no effect");
  assert.equal(T.onRuleWindow(app(miri, "Weapon Test - Hand Weapon")), false, "an item, not an effect on the map");
  delete globalThis.canvas;
  const { take } = await import(MOD("taken.js"));
  const w3 = app(orc, "Endurance Test - Black Lotus");
  assert.equal(T.onRuleWindow(w3), true);
  take(w3);                                     // round-end.js took it in the same moment
  await tick();
  assert.equal(w3.sent, undefined, "taken by round-end.js or fight.js: left to them");
  game.user = game.users.get("uS");
  assert.equal(T.onRuleWindow(app(orc, "Endurance Test - Black Lotus")), false, "a player's window never");
});

test("the table's window puts a new line's Extended Test on the sheets it names, once a line; an old line makes nothing", async () => {
  const { T, miri, lam } = await world();
  const x = { name: "the strongroom lock", test: "Pick Lock", target: 5, difficulty: "hard" };
  const at = Date.now() / 1000;
  assert.deepEqual(await T.extendedFromLine({ at, line: "> Test for Miri: Pick Lock, extended 5, the strongroom lock", put: [{ actor: miri, x }] }), ["Miri Starling"]);
  assert.equal(T.extendedOn(miri).length, 1);
  assert.equal(T.extendedFind(miri, "strongroom lock").system.SL.target, 5);
  assert.deepEqual(await T.extendedFromLine({ at, line: "> Test for Miri: Pick Lock, extended 5, the strongroom lock", put: [{ actor: miri, x }] }), [],
    "the same line again (the history read twice) makes nothing");
  assert.deepEqual(await T.extendedFromLine({ at: at + 1, line: "> Test for Miri: Pick Lock, extended 5, the strongroom lock", put: [{ actor: miri, x }] }), [],
    "a second line of the same name carries the one on the sheet on");
  assert.equal(T.extendedOn(miri).length, 1);
  assert.deepEqual(await T.extendedFromLine({ at: at - 3600, line: "> Test for Lambert: Research, extended 3", put: [{ actor: lam, x: { test: "Research", target: 3 } }] }), [],
    "a line an hour old (a reload replaying the history) makes nothing");
  const w = await world({ me: "uS" });
  assert.deepEqual(await w.T.extendedFromLine({ at, line: "l2", put: [{ actor: w.miri, x }] }), [], "a player's window makes nothing: the table's does");
});

test("Opposed: the tie-break for a skill the NPC lacks is the characteristic it rolled, not the target with the difficulty", async () => {
  const { T, miri } = await world();
  game.wfrp4e = { config: { difficultyModifiers: { challenging: 0, hard: -20, average: 20 } } };
  // the Orc Boss has no Intimidate: the system rolls its characteristic, target 41 in the mock; the line set Average (+20)
  await T.opposed({ ...rolled(miri, { roll: 30, target: 44, sl: 1 }), context: { title: "Cool Test" } },
    offer({ at: 31, against: { who: "Orc Boss", test: "Intimidate" }, them: { difficulty: "average", modifier: 0 } }), { text: "x", fields: { skill: "Cool" } });
  assert.match(SENT.at(-1).text, /Equal SL \(\+1\): Miri wins on the higher Cool \(44 against 21\)/);
});

test("Opposed Strength between two PCs: a second PC on the line meets the owed side with Size too", async () => {
  const { T, lam, miri } = await world();
  miri.system.details.size.value = "sml";
  const o = { line: "> Test for Lambert: Strength, against Miri's Strength", at: 41, difficulty: "challenging", against: { who: "Miri", test: "Strength" } };
  const str = (a, r) => ({ ...rolled(a, r), context: { title: "Strength Test" } });
  await T.opposed(str(lam, { roll: 30, sl: 0 }), o, { text: "Lambert rolled Strength.", fields: { skill: "Strength" } });
  const e = T.owed({ actor: miri })[0];
  HOOKS.socket({ tests: { kind: "rolled", id: e.id, result: { roll: 10, target: 44, sl: 3, ok: true, outcome: "Success" } } });
  await tick();
  assert.match(SENT.at(-1).text, /Size \(Core p\. 341\): Lambert is 1 Size step larger/);
  await T.opposed(str(lam, { roll: 20, sl: 1 }), o, { text: "Lambert rolled Strength again.", fields: { skill: "Strength" }, reroll: true });
  assert.match(SENT.at(-1).text, /Size \(Core p\. 341\): Lambert is 1 Size step larger/, "the reroll meets Miri's roll with the Size rule");
});

test("just after an owed roll, the PC's next test is not the engine's: an Extended Test rolled 0.6 s later still goes to the DM", async () => {
  const { T, miri } = await world({ me: "uS" });
  game.user.isGM = false;
  const entry = { id: "o1", actorId: "aM", actorUuid: "Actor.aM", name: "Miri Starling", space: "campaign", why: "Opposed Test", asker: "opposed",
    test: { skill: "Cool", name: "Cool", difficulty: "challenging", modifier: 0, slBonus: 0 }, turn: true };
  SETTINGS["malus-narrator.owedTests"] = [entry];
  const seen = [];
  Hooks.on("wfrp4e:rollTest", (t) => seen.push([t.result.roll, T.isEngineTest(t)]));   // as panel.js asks
  assert.equal(await T.openOwed("o1"), "rolled");
  const copy = { actor: miri, result: { roll: 27 } };   // another hook's copy of that same roll
  assert.equal(T.isEngineTest(copy), true, "the owed roll itself stays the engine's");
  const t = await miri.setupSkill("Pick Lock", { fields: {} });
  t.preData.roll = 55;
  await t.roll();
  assert.deepEqual(seen, [[27, true], [55, false]], "the next test, a different roll, is the player's own and goes to the DM");
});
