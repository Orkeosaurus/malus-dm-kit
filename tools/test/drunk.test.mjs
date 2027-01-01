// Tests for drunk mode's Foundry half (issue #182): malus-narrator/drunk.js and drunk-view.js on a mocked Foundry and a
// mocked test engine. The table's window: the DM's line, a failed Test on the sheet, Stinking Drunk and the player's 1d10,
// one turn for a round of drinks, an NPC at once, an away player, the hours to a clean sheet, a hangover nobody can take
// off, a cure, a Fortune reroll. Each window: whose map sways and when it rests and stops, and a line that keeps its words
// and only looks slurred.
// Run: node --test tools/test/drunk.test.mjs. The real check is the PC step (dm-kit/build-test/drunk-mode/).
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const E = await import(MOD("drunk-engine.js"));
const H = 3600, NOON = 40 * 86400 + 12 * H, FLAG = "malusDrunk";
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } get contents() { return [...this]; } get activeGM() { return this.find((u) => u.isGM && u.active) ?? null; } }
const tick = (ms = 2) => new Promise((r) => setTimeout(r, ms));
const merge = (to, from) => { for (const [k, v] of Object.entries(from)) to[k] = v && typeof v === "object" && !Array.isArray(v) && to[k] && typeof to[k] === "object" ? merge(to[k], v) : v; return to; };
let n = 0, HOOKS, CHAT, SENT, GIVEN, OWED, HANDLERS, ROLLS, ERR;
const run = async (h, ...a) => { let ok = true; for (const f of HOOKS[h] ?? []) if ((await f(...a)) === false) ok = false; return ok; };

function actor(o) {
  const a = { type: "character", flags: {}, effects: [], owners: [], ...o };
  a.uuid = a.uuid ?? `Actor.${a.id}`;
  a.system = { characteristics: { t: { bonus: o.tb ?? 3 } } };
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.setFlag = async (s, k, v) => { const f = (a.flags[s] ??= {}); f[k] = f[k] && typeof f[k] === "object" ? merge(f[k], structuredClone(v)) : structuredClone(v); await run("updateActor", a, { flags: { [s]: { [k]: v } } }); };
  a.unsetFlag = async (s, k) => { delete a.flags?.[s]?.[k]; await run("updateActor", a, { flags: { [s]: { [`-=${k}`]: null } } }); };
  a.testUserPermission = (u) => a.owners.includes(u.id);
  a.statuses = { has: (k) => a.effects.some((e) => e.statuses.has(k)) };
  const put = (k, value) => { const e = { parent: a, statuses: new Set([k]), system: { condition: { value } } }; a.effects.push(e); return e; };
  const take = async (e) => { if (!(await run("preDeleteActiveEffect", e))) return false; a.effects = a.effects.filter((x) => x !== e); await run("deleteActiveEffect", e); return true; };
  a.take = take;
  a.addSystemEffect = async (k) => { put(k); };
  a.removeSystemEffect = async (k) => { for (const e of a.effects.filter((x) => x.statuses.has(k))) await take(e); };
  a.hasCondition = (k) => a.effects.find((e) => e.statuses.has(k));
  a.addCondition = async (k, v = 1) => { const e = a.hasCondition(k); if (e) e.system.condition.value += v; else await run("createActiveEffect", put(k, v)); };
  // as the system does it: the number goes down, and at 0 the effect is deleted
  a.removeCondition = async (k, v = 1) => {
    const e = a.hasCondition(k), change = { system: { condition: { value: (e?.system.condition.value ?? 0) - v } } };
    if (e && await run("preUpdateActiveEffect", e, change)) e.system.condition.value = change.system.condition.value;
    if (e && e.system.condition.value <= 0) await take(e);
  };
  a.keys = () => a.effects.map((e) => [...e.statuses][0]).sort();
  return a;
}

async function world({ me = "uC", table = me === "uC" || me === "uG" } = {}) {
  HOOKS = {}; CHAT = []; SENT = []; GIVEN = []; OWED = []; HANDLERS = {}; ROLLS = []; ERR = [];
  console.warn = (...a) => ERR.push(a);
  const users = new Coll(...[["uC", "Claude", true], ["uS", "Sable", false], ["uD", "Dustin", false], ["uR", "Riki", false]].map(([id, name, isGM]) => ({ id, name, isGM, active: id !== "uR" })));
  for (const u of users) u.isSelf = u.id === me;
  const miri = actor({ id: "aM", name: "Miri Starling", owners: ["uS"], tb: 2 }), gun = actor({ id: "aG", name: "Gundrik Gimlisnev", owners: ["uD"], tb: 3 });
  const lam = actor({ id: "aL", name: "Lambert Georgroch", owners: ["uR"] }), smith = actor({ id: "aS", name: "The Smith", type: "npc", tb: 1 });
  const scene = { id: "s1", name: "The Inn", flags: {}, getFlag: () => undefined }, yard = { id: "s2", name: "Yard", flags: {}, getFlag: () => undefined, tokens: new Coll() };
  scene.tokens = new Coll(...[miri, gun, lam, smith].map((a) => ({ id: `t${a.id}`, name: a.name, actor: a, actorLink: true, parent: scene })));
  const reg = {}, set = {}, time = { worldTime: NOON, components: null, calendar: {} };
  Object.defineProperty(time, "components", { get: () => ({ hour: Math.floor((time.worldTime % 86400) / H), minute: 0, second: 0 }) });
  globalThis.game = { user: users.get(me), users, actors: new Coll(miri, gun, lam, smith), scenes: Object.assign(new Coll(scene, yard), { active: scene }), messages: new Coll(), tables: [], time,
    activeTool: "select", combats: new Coll(), journal: { getName: () => null }, socket: { emit: () => {}, on: () => {} },
    settings: { register: (m, k, d) => { reg[k] = d; }, get: (m, k) => set[k] ?? reg[k]?.default, set: async (m, k, v) => { set[k] = v; reg[k]?.onChange?.(v); } } };
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); }, callAll: () => {} };
  globalThis.ui = { notifications: { info: (t) => CHAT.push({ notice: t }) }, chat: { updateMessage: () => {} } };
  globalThis.ChatMessage = { create: async (d) => { CHAT.push(d); return d; } };
  globalThis.fetch = async (url, o) => { SENT.push(JSON.parse(o.body)); return { ok: true }; };
  globalThis.fromUuidSync = (u) => game.actors.find((a) => a.uuid === u) ?? null;
  globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = Number(this.f); return this; } async toMessage(d) { ROLLS.push(d.flavor); } };
  const stage = { rotation: 0, position: { x: 500, y: 400, set(x, y) { this.x = x; this.y = y; } } };
  const ticks = new Set(), hud = { element: { style: {} }, align: () => {}, token: { rendered: false } };
  globalThis.canvas = { ready: true, scene, stage, hud, app: { screen: { width: 1000, height: 800 }, ticker: { add: (f) => ticks.add(f), remove: (f) => ticks.delete(f) } } };
  const windowOf = (a) => (a?.type === "character" ? users.find((u) => u.active && !u.isGM && a.owners.includes(u.id)) ?? null : null);
  globalThis.MalusTests = {
    windowOf, playerAway: (a) => a.type === "character" && !windowOf(a), onResult: (k, f) => { HANDLERS[k] = f; }, dice: [],
    giveTest: async (a, spec) => {
      GIVEN.push({ who: a.name, kind: spec.data.kind, difficulty: spec.difficulty, why: spec.why, hidden: !!spec.hidden });
      if (a.type !== "character") return { state: "rolled", result: MalusTests.dice.shift() };
      if (!windowOf(a)) return { state: "away" };
      const e = { id: `o${GIVEN.length}`, actorId: a.id, asker: spec.asker, why: spec.why, data: spec.data };
      OWED.push(e); return { state: "owed", id: e.id };
    },
    owed: ({ actor: a, asker } = {}) => OWED.filter((e) => (!a || e.actorId === a.id) && (!asker || e.asker === asker)),
    dropOwed: async ({ actor: a, asker, id }) => { const d = OWED.filter((e) => (id ? e.id === id : e.actorId === a.id && e.asker === asker)); OWED = OWED.filter((e) => !d.includes(e)); return d; },
  };
  const { registerDrunkSetting, V } = await import(MOD("drunk-view.js"));
  Object.assign(V, { degree: 0, on: false, soft: 0, ms: 0, at: 0, drawn: 0, base: null, put: null, held: false, dice: [] });
  const K = await import(MOD("drunk.js"));
  registerDrunkSetting();
  // which window acts as the table is table.js's: the hidden login is, when no Gamemaster is in
  const TB = await import(MOD("table.js"));
  TB.onStart?.(() => {});
  await tick();
  delete globalThis.MalusDrunk;
  K.initDrunk();
  const roll = async (a, ok, sl, r = ok ? 11 : 88) => { const e = OWED.find((x) => x.actorId === a.id); OWED = OWED.filter((x) => x !== e); return HANDLERS.drunk({ entry: e, actor: a, result: { ok, sl, roll: r, target: 40 } }); };
  return { K, V, D: globalThis.MalusDrunk, TB, miri, gun, lam, smith, scene, yard, stage, hud, roll, users, set,
    run: async (ms) => { const end = performance.now() + ms; while (performance.now() < end) { for (const f of [...ticks]) f(); await tick(6); } }, ticks };
}
afterEach(() => assert.deepEqual(ERR.map((e) => e.map(String).join(" ")), [], "nothing was swallowed on the way"));
const notes = (who) => CHAT.filter((m) => m.whisper?.includes(who)).map((m) => m.content.replace(/<[^>]+>/g, ""));
const last = () => SENT.at(-1);

test("a hand on the calendar: what fell due is given and told to the digest; a date switch between the spaces is no time passing", async () => {
  const w = await world();
  await w.K.line({ what: "ale" }, { actors: [w.gun] }); await w.roll(w.gun, false, -2);
  const told = SENT.length; GIVEN = [];
  globalThis.MalusSpace = { jumping: true };
  game.time.worldTime = NOON + 2 * H; await run("updateWorldTime", game.time.worldTime, 2 * H);
  await tick(1650); assert.equal(GIVEN.length, 0, "not while the date is switched");
  globalThis.MalusSpace = { jumping: false };
  await tick(1650); await w.D.settled();
  assert.deepEqual(GIVEN.map((g) => g.kind), ["sober"]);
  assert.equal(SENT.length, told + 1); assert.match(last().text, /Gundrik's Consume Alcohol Test is owed/); assert.equal(last().now, false);
  await run("updateWorldTime", game.time.worldTime, 6); await tick(1650); await w.D.settled();
  assert.equal(SENT.length, told + 1, "nothing twice");
  delete globalThis.MalusSpace;
});

test("a sheet put by (fallen, or in the Build bin) has no hours of its own", async () => {
  const w = await world();
  await w.K.line({ what: "ale" }, { actors: [w.gun] }); await w.roll(w.gun, false, -2);
  w.gun.flags.world.fallen = { at: 1 };
  assert.deepEqual(await w.K.days("campaign", NOON + 10 * H), []);
});

test("a PC's drink: the Test is owed, a failure goes on the sheet as the system's own effect, told to the player and the DM", async () => {
  const w = await world();
  assert.equal(w.TB.tableGM(), true, "the mock's window is the table");
  const ans = await w.K.line({ what: "ale" }, { actors: [w.gun] });
  assert.match(ans, /^ok: Consume Alcohol Test for Gundrik \(ale, Challenging \(\+0\)\), owed in their player's window/);
  assert.deepEqual(GIVEN[0], { who: "Gundrik Gimlisnev", kind: "drink", difficulty: "challenging", why: "A drink: ale", hidden: false });
  assert.deepEqual(w.gun.keys(), [], "nothing before the roll");
  assert.deepEqual(await w.roll(w.gun, false, -2), { quiet: true }, "the engine's own line is held back");
  assert.deepEqual(w.gun.keys(), ["consumealcohol1"]);
  assert.match(last().text, /^\[Drinking, from the DM Helper: Gundrik, ale: Consume Alcohol 88 against 40, -2 SL, failed: 1 failed Consume Alcohol Test, -10 to WS, BS, Ag, Dex and Int, on the sheet by code\. Nobody typed this\.\]$/);
  assert.equal(last().now, true);
  assert.match(notes("uD")[0], /^1 failed Consume Alcohol Test, -10 .* 1 Resolve puts the penalties aside/);
  assert.match(CHAT[0].content, /data-malus-drunk="view"/); assert.doesNotMatch(CHAT[0].content, /data-malus-drunk="roll"/);
  await w.K.line({ what: "ale" }, { actors: [w.gun] });
  await w.roll(w.gun, false, -1);
  assert.deepEqual(w.gun.keys(), ["consumealcohol2"], "one effect, never two beside each other");
  assert.match(await w.K.line({ what: "ale", strength: "lethal" }, { actors: [w.gun] }), /^failed: "lethal" is not a strength/);
});

test("Stinking Drunk: the 1d10 is the player's, by the note's button; its result is told, and the Turn it halves is read", async () => {
  const w = await world();
  for (const ok of [false, false]) { await w.K.line({ what: "wine" }, { actors: [w.miri] }); await w.roll(w.miri, ok, -1); }
  assert.match(last().text, /As many as their Toughness Bonus: Stinking Drunk\. Its 1d10 is their player's roll/);
  assert.match(CHAT.at(-1).content, /data-malus-drunk="roll"/);
  assert.equal(w.D.state(w.miri).stink.owed, true);
  const onDie = (die) => w.TB.press("drunkDie", { actorUuid: w.miri.uuid, die });     // as the player's window sends it
  onDie(6); await tick(20);
  assert.deepEqual(w.D.state(w.miri).stink, { owed: false, die: 6, key: "wobble" });
  assert.equal(E.wobbles(w.D.state(w.miri)), true);
  assert.match(last().text, /Miri is Stinking Drunk, 6: Why's Everything Wobbling! on their Turn either a Move or an Action, not both\. What they do with it is the player's\./);
  assert.match(notes("uS").at(-1), /^Stinking Drunk, 6: .* on your Turn either a Move or an Action, not both\./);
  const sent = SENT.length;
  onDie(1); await tick(20);
  assert.equal(SENT.length, sent, "a second die changes nothing"); assert.equal(E.wobbles(w.D.state(w.miri)), true);
});

test("a round of drinks is one turn of the DM; an away player's drink does not count; the dead drink nothing", async () => {
  const w = await world();
  const ans = await w.K.line({ what: "spirits", strength: "strong" }, { actors: [w.gun, w.miri, w.lam] });
  assert.match(ans, /Test for Gundrik, Miri \(spirits, Difficult \(-10\)\)/); assert.match(ans, /Lambert away: not counted/);
  await w.roll(w.gun, false, -1);
  assert.equal(last().now, false, "Miri still owes hers");
  await w.roll(w.miri, true, 2);
  assert.equal(last().now, true); assert.match(last().text, /Miri, spirits: .* passed: not drunk\./);
  assert.equal(w.D.state(w.miri), null, "nothing is left on her sheet"); assert.equal(w.D.state(w.lam), null);
  await w.gun.addCondition("dead");
  assert.match(await w.K.line({ what: "ale" }, { actors: [w.gun] }), /Gundrik dead: not counted/);
});

test("an NPC rolls at once in the open, its 1d10 too, and the line says so", async () => {
  const w = await world();
  w.V.dice.push(2);
  MalusTests.dice.push({ ok: false, sl: -3, roll: 77, target: 40 });
  const ans = await w.K.line({ what: "ale" }, { actors: [w.smith] });
  assert.match(ans, /^ok: The Smith, ale: .* failed: 1 failed .*The Smith is Stinking Drunk, 2: Marienburgher's Courage! \+20 to Cool/);
  assert.deepEqual(w.smith.keys(), ["consumealcohol1", "stinkingdrunk1"]); assert.equal(SENT.length, 0);
  assert.match(ROLLS[0], /^Stinking Drunk \(Core p\. 121\)/); assert.equal(CHAT.length, 0, "no private note for an NPC");
});

test("the hours to a clean sheet: each Test at its own time, a hangover nobody can take off, and nothing left at the end", async () => {
  const w = await world();
  await w.K.line({ what: "ale" }, { actors: [w.gun] });
  await w.roll(w.gun, false, -1);
  assert.deepEqual(await w.K.days("campaign", NOON + H / 2), [], "not within the hour");
  const due = await w.K.days("campaign", NOON + 10 * H);            // a pass is never stopped
  assert.match(due[0].line, /^Drinking: Gundrik's Consume Alcohol Test is owed .*an hour without a drink, at 13:00/);
  assert.deepEqual(await w.K.days("sandbox", NOON + 10 * H), [], "the other space's clock moves nobody here");
  game.time.worldTime = NOON + 10 * H;
  await w.roll(w.gun, true, 3);                                          // 7 hours from 13:00: it wore off at 20:00
  assert.match(SENT.at(-1).text, /it wears off in 7 hours, at 20:00\. Gundrik is sober again at 20:00: .*Gundrik's Consume Alcohol Test is owed .*the morning after/);
  assert.equal(SENT.at(-1).now, false, "nothing the DM must answer now");
  assert.deepEqual(w.gun.keys(), []);
  await w.roll(w.gun, false, -2);                                        // 7 hours from 20:00
  assert.match(SENT.at(-1).text, /hungover for 7 hours, until 03:00 tomorrow: Fatigued/);
  assert.deepEqual(w.gun.keys(), ["fatigued"]);
  const level = () => w.gun.hasCondition("fatigued")?.system.condition.value ?? 0;
  await w.gun.addCondition("fatigued", 2);                               // tired as well: that may go, the hangover's stays
  await w.gun.removeCondition("fatigued", 1); assert.equal(level(), 2);
  await w.gun.removeCondition("fatigued", 2); assert.equal(level(), 1, "the last one is the hangover's"); assert.match(CHAT.at(-1).notice, /hungover until 03:00 tomorrow/);
  await w.gun.removeCondition("fatigued", 1); assert.equal(level(), 1, "before its time it stays");
  assert.equal(await w.gun.take(w.gun.effects[0]), false, "a hand on the token neither");
  const end = await w.K.days("campaign", NOON + 15 * H);
  assert.match(end[0].line, /hangover has passed at 03:00 tomorrow/);
  assert.deepEqual(w.gun.keys(), []); assert.equal(w.D.state(w.gun), null, "a clean sheet");
  assert.equal(w.D.dueText(w.gun), "");
});

test("drinking on, a cure, and the DM's correction", async () => {
  const w = await world();
  await w.K.line({ what: "ale" }, { actors: [w.gun] }); await w.roll(w.gun, false, -1);
  await w.K.days("campaign", NOON + 2 * H); game.time.worldTime = NOON + 2 * H;
  assert.equal(OWED[0].data.kind, "sober");
  await w.K.line({ what: "ale" }, { actors: [w.gun] });
  assert.deepEqual(OWED.map((e) => e.data.kind), ["drink"], "the sobering Test is no longer due");
  await w.roll(w.gun, true, 0);
  assert.match(w.D.dueText(w.gun), /1 failed .*the sobering Test is due at 15:00/);
  await w.gun.take(w.gun.effects[0]); await w.D.settled();                 // a potion's own script takes the system's effect off
  assert.equal(w.D.state(w.gun), null, "sober");
  await w.K.line({ what: "a mug of Bugman's" }, { actors: [w.gun] });
  for (let i = 0; i < 4; i++) { assert.equal(OWED.length, 1, "one window at a time"); await w.roll(w.gun, false, -1); }
  assert.equal(w.D.state(w.gun).fails, 4); assert.equal(SENT.slice(-4).map((s) => s.now).join(), "false,false,false,true");
  assert.match(await w.K.line({ op: "sober" }, { actors: [w.gun] }), /^ok: Gundrik sober/);
  assert.equal(w.D.state(w.gun), null); assert.deepEqual(w.gun.keys(), []);
});

test("a Fortune reroll puts right what the first roll did", async () => {
  const w = await world();
  await w.K.line({ what: "ale" }, { actors: [w.miri] }); await w.roll(w.miri, false, -1);
  await w.K.line({ what: "ale" }, { actors: [w.miri] }); await w.roll(w.miri, false, -1);
  assert.equal(w.D.state(w.miri).stink.owed, true);
  await run("wfrp4e:rollTest", { actor: w.miri, context: { title: "Consume Alcohol Test - A drink: ale", fortuneUsedReroll: true, previousResult: { SL: "-1", outcome: "failure" } }, succeeded: true, result: { SL: "+1", roll: 20, target: 40 } });
  await tick(20);
  assert.equal(w.D.state(w.miri).fails, 1); assert.equal(w.D.state(w.miri).stink, null); assert.deepEqual(w.miri.keys(), ["consumealcohol1"]);
  assert.match(last().text, /rolled again with Fortune: 20 against 40, \+1 SL, passed\. Put right by code: Drunk: 1 failed/);
  const sent = SENT.length;
  await run("wfrp4e:rollTest", { actor: w.miri, context: { title: "Consume Alcohol Test", fortuneUsedReroll: true }, succeeded: false, result: { SL: "-1", roll: 90, target: 40 } });
  await tick(20);
  assert.equal(SENT.length, sent, "a Test of their own is none of code's");
});

test("the reroll of an earlier drink, and of the only one once the hour is up, puts that one right", async () => {
  const w = await world(), again = (was) => run("wfrp4e:rollTest", { actor: w.gun, context: { title: "Consume Alcohol Test - A drink: ale", fortuneUsedReroll: true, previousResult: was }, succeeded: true, result: { SL: "+2", roll: 20, target: 40 } });
  await w.K.line({ what: "ale" }, { actors: [w.gun] }); await w.K.line({ what: "ale" }, { actors: [w.gun] });
  await w.roll(w.gun, false, -3); await w.roll(w.gun, true, 1);
  await again({ SL: "-3", outcome: "failure" }); await tick(20); await w.D.settled();
  assert.equal(w.D.state(w.gun), null, "the first drink's failure is gone, though the second landed after it"); assert.deepEqual(w.gun.keys(), []);
  await w.K.line({ what: "ale" }, { actors: [w.gun] }); await w.roll(w.gun, false, -3);
  await w.K.days("campaign", NOON + H); assert.equal(OWED.length, 1, "the sobering Test is out");
  await again({ SL: "-3", outcome: "failure" }); await tick(20); await w.D.settled();
  assert.equal(w.D.state(w.gun), null); assert.equal(OWED.length, 0, "and it is called off: they were never drunk");
});

test("the sandbox makes a sheet anew: what the old one owed goes with it; started twice, it listens once", async () => {
  const w = await world();
  await w.K.line({ what: "ale" }, { actors: [w.gun] }); assert.equal(OWED.length, 1);
  await run("deleteActor", w.gun); await tick();
  assert.equal(OWED.length, 0);
  const n = HOOKS.deleteActor.length; w.K.initDrunk(); assert.equal(HOOKS.deleteActor.length, n);
});

test("the sway: only in the window that plays the drunk one, back to where the map stood when it ends", async () => {
  const drunk = async (w, fails) => { await w.miri.setFlag("world", FLAG, { fails, last: NOON }); };
  const other = await world({ me: "uD" });
  await drunk(other, 2); await other.run(40);
  assert.equal(other.V.on, false); assert.equal(other.stage.rotation, 0, "another player's map stands still");
  const w = await world({ me: "uS" });
  await w.run(20); assert.equal(w.ticks.size, 0, "sober: nothing runs at all");
  await drunk(w, 3); w.V.soft = 3; await w.run(200);
  assert.notEqual(w.stage.rotation, 0); assert.ok(Math.abs(w.stage.rotation) < 0.03); assert.notEqual(w.stage.position.x, 500);
  assert.equal(w.hud.element.style.rotate, `${w.stage.rotation}rad`, "the map's buttons turn with it");
  const still = async (on, off, why) => { on(); await w.run(20); const at = w.stage.rotation; await w.run(80); assert.equal(w.stage.rotation, at, why); off(); await w.run(80); assert.notEqual(w.stage.rotation, at); };
  await still(() => { w.V.held = true; }, () => { w.V.held = false; }, "it rests while the player drags");
  await still(() => { game.activeTool = "target"; }, () => { game.activeTool = "select"; }, "and while they aim");
  await still(() => { globalThis.MalusMapPoint = { picking: () => true }; }, () => { delete globalThis.MalusMapPoint; }, "and while they pick a spot");
  const straight = (why) => { assert.deepEqual([w.stage.rotation, w.stage.position.x, w.stage.position.y, w.ticks.size, w.hud.element.style.rotate], [0, 500, 400, 0, ""], why); };
  await game.settings.set("malus-narrator", "drunkView", false); straight("the switch stops it at once");
  await game.settings.set("malus-narrator", "drunkView", true); w.V.soft = 3; await w.run(100); assert.notEqual(w.stage.rotation, 0);
  await w.miri.unsetFlag("world", FLAG); straight("sober");
  await drunk(w, 1); w.V.soft = 1; await w.run(100); assert.notEqual(w.stage.rotation, 0);
  await w.miri.addCondition("dead"); straight("dead");
  w.miri.effects = []; await run("canvasReady"); await w.run(50);
  await run("canvasTearDown"); straight("the map goes");
  canvas.scene = w.yard; await run("canvasReady"); await w.run(50); straight("on a map their character is not on");
});

test("the sway sits on top of a map another module has turned", async () => {
  const w = await world({ me: "uS" });
  w.stage.rotation = 0.7854;
  await w.miri.setFlag("world", FLAG, { fails: 2, last: NOON }); w.V.soft = 2; await w.run(120);
  assert.ok(Math.abs(w.stage.rotation - 0.7854) < 0.03 && w.stage.rotation !== 0.7854);
  w.stage.rotation = 0; await w.run(60);                                  // its switch turned off meanwhile
  await game.settings.set("malus-narrator", "drunkView", false);
  assert.equal(w.stage.rotation, 0);
});

const textNode = (t) => ({ nodeType: 3, textContent: t });
function bodyOf(words) {
  const t = textNode(words), body = { childNodes: [{ nodeType: 1, childNodes: [t] }], dataset: {}, get textContent() { return t.textContent; } };
  return { t, body, el: { querySelector: () => body, querySelectorAll: () => [] } };
}
test("the slur: the stored line keeps its words; each window draws it, and the switch draws it as typed", async () => {
  const w = await world({ me: "uS" });
  await w.miri.setFlag("world", FLAG, { fails: 4, last: NOON, stink: { owed: true } });
  const typed = "So this is the last of Gundrik's seven silver shillings", made = [];
  const doc = (kind, o = {}) => ({ content: typed, whisper: [], speaker: { actor: "aM" }, flags: { world: { malusLine: { kind } } }, updateSource(c) { made.push(c); merge(this.flags, c.flags ?? {}); if (c.content) this.content = c.content; }, ...o });
  const said = doc("say"); await run("preCreateChatMessage", said);
  assert.equal(said.content, typed, "the DM, the log and the voice read the words as typed"); assert.equal(said.flags["malus-narrator"].drunk, 4);
  for (const d of [doc("act"), doc("say", { whisper: ["uC"] }), doc("say", { speaker: { actor: "aG" } }), doc("ooc"), { ...doc("say"), flags: {} }]) await run("preCreateChatMessage", d);
  assert.equal(made.length, 1, "no emote, whisper, sober speaker, table talk or anything else");
  const msg = { id: "m1", flags: said.flags, getFlag: () => undefined }, a = bodyOf(typed);
  await run("renderChatMessageHTML", msg, a.el);
  assert.notEqual(a.t.textContent, typed); assert.match(a.t.textContent, /^Sho thish ish /); assert.match(a.t.textContent, /Gundrik's seven/);
  assert.equal(a.body.title, `As typed: ${typed}`);
  assert.equal(w.D.drawnText(msg, typed), a.t.textContent, "the speech bubble asks for the same words as the chat's");
  const once = a.t.textContent; await run("renderChatMessageHTML", msg, a.el); assert.equal(a.t.textContent, once, "never slurred twice");
  await game.settings.set("malus-narrator", "drunkView", false);
  const b = bodyOf(typed); await run("renderChatMessageHTML", msg, b.el); assert.equal(b.t.textContent, typed);
  assert.equal(w.D.drawnText(msg, typed), typed, "switched off: the bubble too");
  await game.settings.set("malus-narrator", "drunkView", true);
  game.polyglot = { knownLanguages: new Set() };
  const c = bodyOf("xqz vrr"); await run("renderChatMessageHTML", { ...msg, flags: { ...said.flags, polyglot: { language: "khazalid" } } }, c.el);
  assert.equal(c.t.textContent, "xqz vrr", "a language this player does not know is Polyglot's to draw");
});

test("the note's buttons: the 1d10 for its player alone and once; the switch for whoever reads it", async () => {
  const draw = async (w) => {
    const bs = ["roll", "view"].map((k) => ({ dataset: { malusDrunk: k }, textContent: "x", addEventListener(_, f) { this.click = () => f({ preventDefault() {} }); } }));
    await run("renderChatMessageHTML", { id: "n1", flags: { "malus-narrator": { drunkNote: { actor: w.miri.uuid } } } }, { querySelector: () => null, querySelectorAll: () => bs });
    return bs;
  };
  const gm = await world({ me: "uD" });
  await gm.miri.setFlag("world", FLAG, { fails: 2, last: NOON, stink: { owed: true } });
  assert.equal((await draw(gm))[0].disabled, true, "nobody else rolls it");
  const w = await world({ me: "uS" });
  await w.miri.setFlag("world", FLAG, { fails: 2, last: NOON, stink: { owed: true } });
  const sent = []; game.socket.emit = (c, m) => sent.push(m);
  const [roll, view] = await draw(w);
  w.V.dice.push(9); roll.click(); await tick(20);
  assert.equal(roll.disabled, true); assert.match(ROLLS[0], /How Did I Get Here/); assert.match(JSON.stringify(sent), /"drunkDie".*"die":9|"die":9/);
  view.click(); await tick(); assert.equal(w.D.viewOn(), false); assert.equal((await draw(w))[1].textContent, "Sway and slur on my screen again");
});

test("after an F5: a note and a drunk line already in the log get their buttons and their slur", async () => {
  const w = await world({ me: "uS" });
  await w.miri.setFlag("world", FLAG, { fails: 2, last: NOON, stink: { owed: true } });
  const roll = { dataset: { malusDrunk: "roll" }, addEventListener(_, f) { this.click = f; } };
  const t = { nodeType: 3, textContent: "This is the best ale I have tasted" }, body = { dataset: {}, childNodes: [t], textContent: t.textContent };
  const nodes = { n1: { querySelector: () => null, querySelectorAll: () => [roll] }, l1: { querySelector: () => body, querySelectorAll: () => [] } };
  game.messages.push({ id: "n1", flags: { "malus-narrator": { drunkNote: { actor: w.miri.uuid } } } }, { id: "l1", flags: { "malus-narrator": { drunk: 4 } } }, { id: "gone", flags: { "malus-narrator": { drunk: 4 } } });
  globalThis.document = { querySelectorAll: (q) => Object.entries(nodes).filter(([id]) => q.includes(`"${id}"`)).map(([, n]) => n) };
  const again = []; globalThis.ui.chat.updateMessage = (m) => again.push(m.id);
  try {
    const VIEW = await import(MOD("drunk-view.js"));
    VIEW.initDrunkView();
    assert.equal(typeof roll.click, "function"); assert.notEqual(t.textContent, "This is the best ale I have tasted");
    VIEW.redraw(); assert.deepEqual(again, ["n1", "l1"], "a message the log does not show is not put at its end");
  } finally { delete globalThis.document; }
});
