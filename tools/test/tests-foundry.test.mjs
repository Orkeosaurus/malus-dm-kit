// Tests for the test engine's Foundry half (issue #90 Build 1): malus-narrator/tests.js on a mocked Foundry: an NPC's
// test rolled by code, a PC's opened in the window that plays them and owed until rolled, an away PC left alone, the
// owed list kept in a world setting, a rule's handler run once, the fight's end, "> Do: owed drop" (do.js), the DM
// Helper's roll and its refusals. Run: node --test tools/test/*.test.mjs
// The real check is the PC step (dm-kit/build-test/tests-by-code/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

let HOOKS, SETTINGS, SENT, CHAT, ROLLS, SOCKET;
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } getName(n) { return this.find((x) => x.name === n); } }
function actor(o) {
  const a = { type: "npc", flags: {}, system: { status: { fate: { value: 2 }, fortune: { value: 0 } } }, ...o };
  a.uuid = `Actor.${a.id}`;
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.testUserPermission = (u) => (a.owners ?? []).includes(u.id);
  a.items = new Coll(...(o.items ?? []));
  a.itemTypes = { skill: a.items.filter((i) => i.type === "skill"), weapon: a.items.filter((i) => i.type === "weapon"), talent: a.items.filter((i) => i.type === "talent") };
  a.isOwner = true;
  a.update = async (u) => { for (const [k, v] of Object.entries(u)) if (k === "system.status.fortune.value") a.system.status.fortune.value = v; };
  const mk = (kind) => async (what, ctx) => {
    if (a.closeNext) { a.closeNext = false; return undefined; }   // the dialog closed unrolled
    const t = { actor: a, preData: {}, context: { title: `${what} Test${ctx.appendTitle ?? ""}` }, ctx, result: {} };
    t.roll = async () => {
      const r = t.preData.roll ?? 27;
      t.result = { roll: r, target: 41, SL: r <= 41 ? "+1" : "-2", outcome: r <= 41 ? "Success" : "Failure" };
      t.succeeded = r <= 41;
      ROLLS.push([a.name, kind, what, ctx.fields.difficulty, ctx.fields.rollMode ?? null, !!ctx.skipDialog]);
      for (const f of HOOKS["wfrp4e:rollTest"] ?? []) f(t);
    };
    return t;
  };
  a.setupSkill = mk("skill"); a.setupCharacteristic = mk("characteristic");
  return a;
}
async function world({ me = "uG" } = {}) {
  HOOKS = {}; SETTINGS = {}; SENT = []; CHAT = []; ROLLS = []; SOCKET = [];
  const users = new Coll(
    { id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uC", name: "Claude", isGM: true, active: true },
    { id: "uS", name: "Sable", isGM: false, active: true }, { id: "uR", name: "Riki", isGM: false, active: false });
  const miri = actor({ id: "aM", name: "Miri Starling", type: "character", owners: ["uS"], items: [{ id: "s1", type: "skill", name: "Cool" }] });
  const lam = actor({ id: "aL", name: "Lambert Georgroch", type: "character", owners: ["uR"] });
  const orc = actor({ id: "aO", name: "Orc Boss", items: [{ id: "s2", type: "skill", name: "Cool" }, { id: "w1", type: "weapon", name: "Choppa" }] });
  users.get("uS").character = miri;
  const reg = {};
  globalThis.game = {
    user: users.get(me), users, actors: new Coll(miri, lam, orc),
    settings: { register: (m, k, d) => { reg[`${m}.${k}`] = d; }, get: (m, k) => SETTINGS[`${m}.${k}`] ?? reg[`${m}.${k}`]?.default,
      set: async (m, k, v) => { SETTINGS[`${m}.${k}`] = JSON.parse(JSON.stringify(v)); } },
    socket: { emit: (c, m) => SOCKET.push(m), on: (c, f) => { HOOKS.socket = f; } },
    scenes: { active: null }, i18n: { localize: (s) => s },
  };
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); }, callAll: (h, ...a) => { for (const f of HOOKS[h] ?? []) f(...a); } };
  globalThis.fromUuidSync = (u) => game.actors.find((a) => a.uuid === u);
  globalThis.fetch = async (url, o) => { SENT.push({ url, ...JSON.parse(o.body) }); return { ok: true }; };
  globalThis.ChatMessage = { getSpeaker: ({ actor }) => ({ actor: actor.id }) };
  globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = /^\d+$/.test(this.f) ? Number(this.f) : 50; return this; }
    async toMessage(d, o) { CHAT.push({ ...d, ...o }); } };
  const T = await import(MOD("tests.js") + `?v=${Math.random()}`);
  T.registerTestsSettings(); T.initTests();
  return { T, miri, lam, orc, users };
}
const tick = () => new Promise((r) => setTimeout(r, 5));

test("an NPC's test is rolled at once by the system: no dialog, public, the result back to the caller", async () => {
  const { T, orc } = await world();
  const r = await T.giveTest(orc, { skill: "Cool", why: "the bluff", asker: "x" });
  assert.equal(r.state, "rolled");
  assert.deepEqual(r.result, { roll: 27, target: 41, sl: 1, ok: true, outcome: "Success", title: "Cool Test - the bluff" });
  assert.deepEqual(ROLLS, [["Orc Boss", "skill", "Cool", "challenging", "publicroll", true]]);
  assert.equal(T.owed().length, 0, "nothing is owed for an NPC");
  assert.equal(SENT.length, 0, "the caller has the result: no line to the DM");
});

test("a PC whose player is in: owed, opened in their window by socket, never rolled here; an away PC: nothing", async () => {
  const { T, miri, lam } = await world();
  const r = await T.giveTest(miri, { skill: "Cool", why: "Fear 2: the troll", asker: "fear", scope: "combat:c1" });
  assert.equal(r.state, "owed");
  assert.equal(ROLLS.length, 0, "code never rolls a PC's test");
  assert.equal(T.owed({ actor: miri }).length, 1);
  assert.equal(SOCKET[0].tests.kind, "open"); assert.equal(SOCKET[0].tests.to, "uS");
  assert.match(T.owedLine("campaign"), /Miri, Cool for Fear 2 \(the troll\)/);
  assert.equal(T.owedLine("sandbox"), null);
  assert.equal((await T.giveTest(miri, { skill: "Cool", why: "Fear 2: the troll", asker: "fear" })).id, r.id, "owed once");
  assert.deepEqual(await T.giveTest(lam, { skill: "Cool", why: "Fear 2: the troll" }), { state: "away" });
  assert.equal(T.owed().length, 1);
  assert.equal((await T.giveTest(miri, { target: 35 })).state, "refused");
});

test("a test whose reason is its player's and the DM's alone: the owed list has it, the card everyone sees has other words", async () => {
  const gm = await world();
  await gm.T.giveTest(gm.miri, { skill: "Cool", why: "a Grudge against Otto", title: "a name in the book", asker: "grudge" });
  const [entry] = gm.T.owed();
  assert.equal(entry.why, "a Grudge against Otto");
  const { T } = await world({ me: "uS" });
  game.user.isGM = false;
  SETTINGS["malus-narrator.owedTests"] = [entry];
  let title = null;
  Hooks.on("wfrp4e:rollTest", (t) => { title = t.context.title; });
  await T.openOwed(entry.id);
  assert.equal(title, "Cool Test - a name in the book");
});

test("the player's window: closing leaves it owed; rolling it reports once; the table's window lands it", async () => {
  const { T, miri } = await world({ me: "uS" });
  game.user.isGM = false;
  const entry = { id: "o1", actorId: "aM", actorUuid: "Actor.aM", name: "Miri Starling", space: "campaign", why: "Fear 2: the troll", asker: "fear",
    test: { skill: "Cool", name: "Cool", difficulty: "hard", modifier: 0, slBonus: 0 }, turn: true };
  SETTINGS["malus-narrator.owedTests"] = [entry];
  miri.closeNext = true;
  assert.equal(await T.openOwed("o1"), "closed");
  assert.equal(SOCKET.length, 0);
  let seen = null;
  Hooks.on("wfrp4e:rollTest", (t) => { seen = T.isEngineTest(t); });   // as panel.js asks
  assert.equal(await T.openOwed("o1"), "rolled");
  assert.deepEqual(ROLLS, [["Miri Starling", "skill", "Cool", "hard", null, false]], "the dialog is shown, at the rule's difficulty");
  assert.equal(seen, true, "no roll turn of its own");
  assert.equal(SOCKET.length, 1);
  assert.equal(SOCKET[0].tests.kind, "rolled"); assert.equal(SOCKET[0].tests.result.sl, 1);
  // the table GM's window
  const g = await world({ me: "uG" });
  SETTINGS["malus-narrator.owedTests"] = [entry];
  const calls = [];
  g.T.onResult("fear", ({ entry: e, actor, result }) => { calls.push([e.id, actor.name, result.ok]); return "Miri is no longer afraid."; });
  HOOKS.socket({ tests: { kind: "rolled", id: "o1", result: { roll: 27, target: 21, sl: 1, ok: true, outcome: "Success" } } });
  HOOKS.socket({ tests: { kind: "rolled", id: "o1", result: { roll: 27, target: 21, sl: 1, ok: true, outcome: "Success" } } });
  await tick();
  assert.deepEqual(calls, [["o1", "Miri Starling", true]], "the handler runs once");
  assert.equal(g.T.owed().length, 0, "the entry goes");
  assert.equal(SENT.length, 1);
  assert.equal(SENT[0].now, true); assert.equal(SENT[0].mode, "campaign");
  assert.match(SENT[0].text, /Miri's Cool for Fear 2 \(the troll\): 27 against 21, \+1 SL, passed\. Miri is no longer afraid\. Already done by code/);
});

test("a window that is not the table's leaves a result alone; a fight's end drops its scope and says which", async () => {
  const { T, miri } = await world({ me: "uC" });
  await T.giveTest(miri, { skill: "Cool", why: "Fear 2: the troll", scope: "combat:c1" });
  await T.giveTest(miri, { skill: "Endurance", why: "Thirst", asker: "food" });
  HOOKS.socket({ tests: { kind: "rolled", id: T.owed()[0].id, result: { roll: 1, target: 2, sl: 1, ok: true } } });
  await tick();
  assert.equal(T.owed().length, 2, "the Gamemaster login is in: it lands results, not the Claude login");
  for (const f of HOOKS.deleteCombat) await f({ id: "c1" });
  assert.equal(SENT.length, 0);
  game.user = game.users.get("uG");
  for (const f of HOOKS.deleteCombat) await f({ id: "c1" });
  assert.deepEqual(T.owed().map((e) => e.test.name), ["Endurance"]);
  assert.match(SENT[0].text, /the fight is over: Miri's Cool for Fear 2 \(the troll\)/);
  assert.equal(SENT[0].now, false);
  assert.equal(await T.line({ op: "drop", actor: miri, test: "Endurance" }), "ok: dropped Miri's Endurance for Thirst");
  assert.equal(await T.line({ op: "drop", actor: miri }), "ok: Miri owed no such test");
});

test("the DM Helper's roll with why \"mending <vehicle>\": the vehicle gets what an NPC's Test gave (#131)", async () => {
  const { T, orc } = await world(), asked = [];
  const scene = { tokens: [{ id: "t1", name: "Orc Boss", actor: orc }] };
  const V = await import("../../dm-kit/voice/foundry-module/malus-narrator/vehicle-drive.js");
  globalThis.MalusVehicle = { engine: V, mend: async (m) => { asked.push(m); return "Orc Boss mended it."; } };
  try {
    assert.match(await T.dmRoll({ who: "Orc Boss", test: "Cool", why: "mending the Light Wagon" }, { scene }), /rolled 27, \+1 SL, Success \(rolled in the open\)\. Orc Boss mended it\.$/);
    assert.deepEqual([asked[0].who, asked[0].vehicle, asked[0].skill, asked[0].ok, asked[0].sl, asked[0].space], ["Orc Boss", "Light Wagon", "Cool", true, 1, "campaign"]);
    await T.dmRoll({ who: "Orc Boss", test: "Cool", why: "the bluff" }, { scene });
    assert.equal(asked.length, 1);
  } finally { delete globalThis.MalusVehicle; }
});

test("the DM Helper's roll: real dice for an NPC, hidden to the Claude login, a bare target, and its refusals", async () => {
  const { T, orc } = await world();
  const scene = { tokens: [{ id: "t1", name: "Orc Boss", actor: orc }] };
  assert.equal(await T.dmRoll({ who: "Orc Boss", test: "Cool", why: "the bluff" }, { scene }), "Orc Boss Cool 41: rolled 27, +1 SL, Success (rolled in the open)");
  globalThis.MalusTests.forced.push({ roll: 77 });
  assert.match(await T.dmRoll({ who: "orc", test: "Cool", hidden: true }, { scene }), /rolled 77, -2 SL, Failure \(hidden/);
  assert.equal(ROLLS[1][4], "gmroll");
  const doc = { speaker: { actor: "aO" }, updateSource(u) { this.u = u; } };
  T.rollNPC(orc, { skill: "Cool", hidden: true });   // marks the next card
  for (const f of HOOKS.preCreateChatMessage) f(doc);
  assert.deepEqual(doc.u, { whisper: ["uC"], blind: false, flags: { "malus-narrator": { hiddenRoll: true } } }, "the card goes to the Claude login alone");
  const wide = { whisper: ["uC", "uG"], content: "redrawn" };   // a later redraw may not widen who sees it
  for (const f of HOOKS.preUpdateChatMessage) f({ flags: { "malus-narrator": { hiddenRoll: true } } }, wide);
  assert.deepEqual(wide.whisper, ["uC"]);
  const el = { style: {}, classList: { add() {} } };   // and no other window draws it
  for (const f of HOOKS.renderChatMessageHTML) f({ flags: { "malus-narrator": { hiddenRoll: true } } }, el);
  assert.equal(el.style.display, "none");
  const other = { whisper: ["uG"] };
  for (const f of HOOKS.preUpdateChatMessage) f({ flags: {} }, other);
  assert.deepEqual(other.whisper, ["uG"], "any other card is left alone");
  await tick();
  assert.match(await T.dmRoll({ who: "a beggar", target: 35 }, { scene }), /^a beggar d100 35: rolled 50, -2 SL, Failure/);
  assert.equal(CHAT[0].rollMode, "publicroll");
  assert.match(await T.dmRoll({ who: "Miri", test: "Cool" }, { scene }), /^refused: Miri Starling is a player's character/);
  assert.match(await T.dmRoll({ who: "Orc Boss", test: "Melee (Basic)" }, { scene }), /^refused: an attack/);
  assert.match(await T.dmRoll({ who: "Orc Boss", test: "Choppa" }, { scene }), /^refused: an attack/);
  assert.match(await T.dmRoll({ who: "Nobody", test: "Cool" }, { scene }), /^refused: no token or actor/);
  assert.match(await T.dmRoll({ who: "Orc Boss" }, { scene }), /^refused: roll needs test/);
  assert.match(await T.dmRoll({ who: "Orc Boss", test: "Cool", difficulty: "frosty" }, { scene }), /not a difficulty/);
});

test("> Do: owed drop (do.js): the engine's answer, a bad name fails, no engine says so", async () => {
  const { T, miri } = await world();
  const D = await import(MOD("do.js"));
  await T.giveTest(miri, { skill: "Cool", why: "Fear 2: the troll" });
  const env = { mode: "campaign", scene: null, actors: [...game.actors], tests: T };
  assert.equal(await D.runLine({ form: "owed", args: { op: "drop", actor: "Miri", test: "Cool" } }, env), "ok: dropped Miri's Cool for Fear 2 (the troll)");
  assert.match(await D.runLine({ form: "owed", args: { op: "drop", actor: "Zed" } }, env), /^failed: no actor/);
  assert.match(await D.runLine({ form: "owed", args: { op: "drop", actor: "Miri" } }, { ...env, tests: null }), /not loaded/);
});

test("a rule's options ride on the system's test (Corruption #92); a forced die reaches a player's owed test; a quiet handler tells the DM itself", async () => {
  const { T, orc, miri } = await world({ me: "uG" });
  let ctx = null;
  const real = orc.setupSkill;
  orc.setupSkill = async (what, c) => { ctx = c; return real(what, c); };
  await T.giveTest(orc, { skill: "Cool", why: "Corruption (Minor): the shard", options: { corruption: "Minor" } });
  assert.equal(ctx.corruption, "minor", "the system reads the strength from the test's context");
  assert.equal(ctx.fields.difficulty, "challenging");
  // the player's window: a die the PC step forces (empty in play)
  const p = await world({ me: "uS" });
  game.user.isGM = false;
  const entry = { id: "o2", actorId: "aM", actorUuid: "Actor.aM", name: "Miri Starling", space: "sandbox", why: "Corruption (Minor): the shard", asker: "q",
    test: { skill: "Cool", name: "Cool", difficulty: "challenging", modifier: 0, slBonus: 0, options: { corruption: "minor" } }, turn: true };
  SETTINGS["malus-narrator.owedTests"] = [entry];
  let pctx = null;
  const mreal = p.miri.setupSkill;
  p.miri.setupSkill = async (what, c) => { pctx = c; return mreal(what, c); };
  globalThis.MalusTests.forced.push({ roll: 88 });
  assert.equal(await p.T.openOwed("o2"), "rolled");
  assert.equal(pctx.corruption, "minor", "the gold button opens the same test, its options kept");
  assert.equal(SOCKET[0].tests.result.roll, 88);
  assert.equal(SOCKET[0].tests.result.ok, false);
  // the table's window: the rule's code sends its own line, so the engine sends none
  const g = await world({ me: "uG" });
  SETTINGS["malus-narrator.owedTests"] = [entry];
  g.T.onResult("q", () => ({ quiet: true }));
  HOOKS.socket({ tests: { kind: "rolled", id: "o2", result: { roll: 88, target: 41, sl: -4, ok: false, outcome: "Failure" } } });
  await tick();
  assert.equal(g.T.owed().length, 0);
  assert.equal(SENT.length, 0, "no engine line: the rule's code tells the DM");
  void miri;
});

// Fifth practice night, 2027-01-02, #231: the tests that wait for a PC in this window, so the DM's words about one lead to it
test("what waits for a PC here: the owed list and a rule's own open window, never a window of their own or a blow's", async () => {
  const { T, miri, lam } = await world();
  await game.settings.set("malus-narrator", "owedTests", [{ id: "o1", actorId: "aM", actorUuid: "Actor.aM", name: miri.name, why: "Fear 2",
    test: { skill: "Cool", name: "Cool", difficulty: "hard", modifier: 0 } }]);
  const win = (more) => ({ bypass() {}, rendered: true, actor: lam, fields: { difficulty: "difficult" }, data: { characteristic: "t", skill: { name: "Endurance" } },
    context: { title: "Endurance Test - Clean Break" }, ...more });
  const mine = win();
  globalThis.foundry = { applications: { instances: new Map([["a", mine], ["b", win({ context: { title: "Endurance Test" } })],
    ["c", win({ actor: miri, context: { title: "Cool Test - Terror" }, data: { skill: { name: "Cool" } } })],
    ["d", win({ weapon: {}, context: { title: "Weapon Test - Dagger" } })], ["e", win({ rendered: false })],
    ["f", win({ data: { characteristic: "t" }, context: { title: "Toughness Test - Bad Cut" } })], ["g", { rendered: true, actor: lam }]]) } };
  try {
    assert.deepEqual(T.waitingTests(lam).map((w) => [w.test, w.difficulty, w.title, w.app === mine]),
      [["Endurance", "difficult", "Endurance Test - Clean Break", true], ["Toughness", "difficult", "Toughness Test - Bad Cut", false]]);
    assert.deepEqual(T.waitingTests(miri).map((w) => [w.test, w.difficulty, w.id ?? w.title]), [["Cool", "hard", "o1"], ["Cool", "difficult", "Cool Test - Terror"]]);
    assert.deepEqual(T.waitingTests(null), []);
  } finally { delete globalThis.foundry; }
});

// #232: a sandbox reset makes the copies new under their old ids, and what waited on the old ones landed on the new
test("an actor made new owes nothing the old one did: its windows shut with no answer, its owed tests off the list", async () => {
  const { T, lam, miri } = await world();
  const entry = (id, a, space) => ({ id, actorId: a.id, actorUuid: a.uuid, name: a.name, space, why: "the fall", asker: "x", test: { skill: "Ride", name: "Ride", difficulty: "hard", modifier: 0 } });
  await game.settings.set("malus-narrator", "owedTests", [entry("o1", lam, "sandbox"), entry("o2", miri, "sandbox"), entry("o3", miri, "campaign")]);
  const closed = [], win = (a) => { const w = { bypass() {}, rendered: true, actor: a, options: { resolveClose: true }, context: { title: "Endurance Test - Bleeding" }, close: async () => closed.push([a.id, w.options.resolveClose, w.__malusClosing]) }; return w; };
  globalThis.foundry = { applications: { instances: new Map([["a", win(lam)], ["b", win(miri)]]) } };
  try {
    Hooks.callAll("deleteActor", lam);
    await tick();
    assert.deepEqual(closed, [["aL", false, true]]);
    assert.deepEqual(T.owed().map((e) => e.id), ["o2", "o3"]);
    assert.equal(await T.dropSpace("sandbox"), "Tests still owed from before it dropped: Miri's Ride for the fall.");
    assert.deepEqual(T.owed().map((e) => e.id), ["o3"]);
    assert.equal(await T.dropSpace("sandbox"), "");
  } finally { delete globalThis.foundry; }
});
test("a test rolled for a character who is gone gives nothing, and the DM hears nothing of it", async () => {
  const { T, lam } = await world();
  const took = [];
  T.onResult("x", () => { took.push(1); });
  await game.settings.set("malus-narrator", "owedTests", [{ id: "o9", actorId: "gone", actorUuid: "Actor.gone", name: "Lambert (Tutorial)", space: "sandbox", why: "the fall", asker: "x", test: { name: "Ride" } }]);
  HOOKS.socket({ tests: { kind: "rolled", id: "o9", result: { roll: 90, target: 30, sl: -6, ok: false } } });
  await tick();
  assert.deepEqual([took, T.owed(), SENT, !!lam], [[], [], [], true]);
});
test("a card from before the copies were made new has dead buttons; the campaign's and a newer one's work", async () => {
  const { lam } = await world();
  Object.assign(lam.flags, { world: { tutorialCopy: true, sandbox: true, madeAt: 5000 } });
  const card = (timestamp, actor) => { const b = { style: {} }; for (const f of HOOKS.renderChatMessageHTML) f({ timestamp, speaker: { actor }, flags: {} }, { querySelectorAll: () => [b] }); return !!b.disabled; };
  assert.deepEqual([card(4000, "aL"), card(6000, "aL"), card(4000, "aM")], [true, false, false]);
});
// play copies are made of the tutorial's own: each goes by its own mark, and no old copy beside them keeps the cards alive
test("a play copy's card goes by that copy's own mark; a card with no character by the play copies'", async () => {
  const { lam, miri } = await world();
  Object.assign(lam.flags, { world: { tutorialCopy: true, sandbox: true, tutorialPlay: true, madeAt: 9000 } });
  Object.assign(miri.flags, { world: { tutorialCopy: true, sandbox: true, madeAt: 2000 } });
  game.scenes = { get: () => ({ getFlag: () => true, flags: { world: { sandbox: true } } }) };
  const card = (timestamp, speaker) => { const b = { style: {} }; for (const f of HOOKS.renderChatMessageHTML) f({ timestamp, speaker, flags: {} }, { querySelectorAll: () => [b] }); return !!b.disabled; };
  assert.deepEqual([card(5000, { actor: "aL", scene: "s" }), card(9500, { actor: "aL", scene: "s" }), card(5000, { actor: "aM", scene: "s" })], [true, false, false]);
});
test("a Critical Wound taken off while its test stands open: the window shuts with no answer, no other does", async () => {
  const { lam, miri } = await world();
  const closed = [], win = (a, title) => { const w = { bypass() {}, rendered: true, actor: a, options: { resolveClose: true }, context: { title }, close: async () => closed.push([a.id, title, w.options.resolveClose]) }; return w; };
  globalThis.foundry = { applications: { instances: new Map([["a", win(lam, "Endurance Test - Clean Break")], ["b", win(lam, "Endurance Test - Bleeding")], ["c", win(miri, "Endurance Test - Clean Break")]]) } };
  try {
    Hooks.callAll("deleteItem", { type: "critical", name: "Clean Break", parent: lam });
    Hooks.callAll("deleteItem", { type: "trapping", name: "Bleeding", parent: lam });
    await tick();
    assert.deepEqual(closed, [["aL", "Endurance Test - Clean Break", false]]);
  } finally { delete globalThis.foundry; }
});
