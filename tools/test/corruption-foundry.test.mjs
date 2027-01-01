// Tests for Corruption's Foundry half (issue #92): malus-narrator/corruption.js on a mocked Foundry and a mocked test
// engine: the DM's line (everyone on the map, named PCs, an away player, an NPC refused, an unknown name failing the
// whole line), one grouped line when the last has rolled (the engine's own lines held back), the "so far" line, the
// player's private line on every change of the count, the test for mutation over the limit (opened through the
// engine, once; dropped when the count falls back; raised again by a new gain; a failed and a passed one), the DM's
// sheet line, a player back in the game, the guard on the system's own test, the system's whisper dropped, and the
// fight's end (contact kept from the fight engine's blows, the line to the DM).
// Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/corruption/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

let HOOKS, CHAT, SENT, GIVEN, HANDLERS, OWED, SETTINGS, SYSTEM_TESTS;
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } }
let n = 0;
function actor(o) {
  const a = { type: "npc", flags: {}, ...o };
  a.uuid = `Actor.${a.id}`;
  a.items = new Coll(...(o.items ?? []));
  a.system = { status: { corruption: { value: o.corruption ?? 0, max: o.max ?? 6 } }, characteristics: { wp: { bonus: o.wpb ?? 3 } } };
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.setFlag = async (s, k, v) => { (a.flags[s] ??= {})[k] = v; };
  a.unsetFlag = async (s, k) => { delete a.flags?.[s]?.[k]; };
  a.testUserPermission = (u) => (a.owners ?? []).includes(u.id);
  return a;
}
const taint = (value) => ({ id: `t${++n}`, type: "trait", name: "Corruption", system: { specification: { value } } });
// the system writes a count (in some window): every window's updateActor hook sees it
async function write(a, v, options = {}) {
  a.system.status.corruption.value = v;
  for (const f of HOOKS.updateActor ?? []) await f(a, { system: { status: { corruption: { value: v } } } }, options, "u");
  await tick();
}
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
async function world({ me = "uG" } = {}) {
  HOOKS = {}; CHAT = []; SENT = []; GIVEN = []; HANDLERS = {}; OWED = []; SETTINGS = {}; SYSTEM_TESTS = [];
  const users = new Coll({ id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uC", name: "Claude", isGM: true, active: true },
    { id: "uS", name: "Sable", isGM: false, active: true }, { id: "uD", name: "Dustin", isGM: false, active: true },
    { id: "uR", name: "Riki", isGM: false, active: false });
  const miri = actor({ id: "aM", name: "Miri Starling", type: "character", owners: ["uS"], corruption: 2 });
  const gun = actor({ id: "aG", name: "Gundrik Gimlisnev", type: "character", owners: ["uD"], corruption: 5 });
  const lam = actor({ id: "aL", name: "Lambert Georgroch", type: "character", owners: ["uR"], corruption: 0 });
  const hans = actor({ id: "aH", name: "Hans the Porter" });
  const mutant = actor({ id: "aX", name: "Mutant", items: [taint("Minor")] });
  const scene = { id: "s1", name: "Yard", flags: {} };
  const tok = (id, name, a) => ({ id, name, actor: a, actorId: a.id });
  scene.tokens = new Coll(tok("tM", "Miri Starling", miri), tok("tG", "Gundrik Gimlisnev", gun), tok("tL", "Lambert Georgroch", lam),
    tok("tH", "Hans the Porter", hans), tok("tX1", "Mutant 1", mutant), tok("tX2", "Mutant 2", mutant));
  const combat = { id: "c1", round: 2, started: true, scene, flags: {},
    combatants: new Coll(...["tM", "tG", "tL", "tX1", "tX2"].map((id) => { const t = scene.tokens.get(id); return { tokenId: id, token: t, actor: t.actor, name: t.name }; })) };
  combat.getFlag = (s, k) => combat.flags?.[s]?.[k];
  combat.setFlag = async (s, k, v) => { (combat.flags[s] ??= {})[k] = JSON.parse(JSON.stringify(v)); };
  const reg = {};
  class CharacterModel { checkCorruption() { SYSTEM_TESTS.push(this.parent.name); return "system"; } }
  globalThis.CONFIG = { Actor: { dataModels: { character: CharacterModel } } };
  globalThis.game = {
    user: users.get(me), users, actors: new Coll(miri, gun, lam, hans, mutant), combats: new Coll(combat),
    scenes: Object.assign(new Coll(scene), { active: scene }),
    settings: { register: (m, k, d) => { reg[`${m}.${k}`] = d; }, get: (m, k) => SETTINGS[`${m}.${k}`] ?? reg[`${m}.${k}`]?.default,
      set: async (m, k, v) => { SETTINGS[`${m}.${k}`] = JSON.parse(JSON.stringify(v)); } },
    socket: { emit: () => {}, on: () => {} },
  };
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); } };
  globalThis.ChatMessage = { create: async (d) => { CHAT.push(d); } };
  globalThis.fetch = async (url, o) => { SENT.push(JSON.parse(o.body)); return { ok: true }; };
  // the test engine: a PC whose player is in owes it, an away one is "away"
  const away = (a) => !users.some((u) => u.active && !u.isGM && (a.owners ?? []).includes(u.id));
  globalThis.MalusTests = {
    onResult: (name, f) => { HANDLERS[name] = f; },
    giveTest: async (a, spec) => {
      GIVEN.push({ who: a.name, ...spec });
      if (away(a)) return { state: "away" };
      const old = OWED.find((e) => e.actorId === a.id && e.asker === spec.asker && e.why === spec.why);
      if (old) return { state: "owed", id: old.id };
      const e = { id: `o${GIVEN.length}`, actorId: a.id, asker: spec.asker, why: spec.why, test: { options: spec.options }, data: spec.data };
      OWED.push(e);
      return { state: "owed", id: e.id };
    },
    owed: ({ actor: a, asker }) => OWED.filter((e) => (!a || e.actorId === a.id) && (!asker || e.asker === asker)),
    dropOwed: async ({ actor: a, asker }) => { const d = OWED.filter((e) => e.actorId === a.id && e.asker === asker); OWED = OWED.filter((e) => !d.includes(e)); return d; },
  };
  const K = await import(`${MOD("corruption.js")}?w=${++n}`);
  K.registerCorruptionSettings();
  K.initCorruption();
  Object.assign(globalThis.MalusCorruption, { partialMs: 30, settleMs: 300 });
  // the engine lands a result in the table's window: the rule's handler, as tests.js land() runs it
  const land = async (id, result) => { const e = OWED.find((x) => x.id === id); OWED = OWED.filter((x) => x !== e); return HANDLERS[e.asker]({ entry: e, actor: game.actors.get(e.actorId), result }); };
  return { K, scene, combat, miri, gun, lam, hans, land, C: globalThis.MalusCorruption };
}
const whispers = () => CHAT.filter((m) => m.whisper?.length).map((m) => [m.whisper.join(","), m.content.replace(/<[^>]+>/g, "")]);

test("the line: everyone on the map gets the system's own test, owed in their window; an away player named; an NPC refused", async () => {
  const w = await world();
  const ans = await w.K.line({ strength: "minor", skill: "endurance", who: "everyone", source: "the warpstone shard" }, { scene: w.scene });
  assert.match(ans, /^ok: Corruption tests open for Miri and Gundrik \(owed until rolled\); Lambert is away: not tested; one line comes/);
  assert.deepEqual(GIVEN.map((g) => g.who), ["Miri Starling", "Gundrik Gimlisnev", "Lambert Georgroch"], "each PC's token, the NPCs left out");
  assert.deepEqual(GIVEN[0], { who: "Miri Starling", skill: "Endurance", difficulty: "challenging", why: "Corruption (Minor): the warpstone shard",
    asker: "corruption", data: { group: GIVEN[0].data.group }, options: { corruption: "minor" } });
  const named = await w.K.line({ strength: "moderate", skill: "cool", who: ["Miri", "Hans the Porter"], source: "the daemon's gaze" }, { scene: w.scene });
  assert.match(named, /^ok: Corruption tests open for Miri .*Hans the Porter refused: not a player's character \(NPC Corruption is not tracked\)/);
  assert.match(await w.K.line({ strength: "minor", skill: "cool", who: ["Hans"], source: "x" }, { scene: w.scene }), /^refused: Hans the Porter is not a player's character/);
  const before = GIVEN.length;
  assert.match(await w.K.line({ strength: "minor", skill: "cool", who: ["Miri", "Zed"], source: "x" }, { scene: w.scene }), /^failed: no PC "Zed"/);
  assert.equal(GIVEN.length, before, "an unknown name fails the whole line before anything starts");
  assert.match(await w.K.line({ strength: "minor", skill: "willpower", who: "everyone", source: "x" }, { scene: w.scene }), /^failed: .*Endurance .* or Cool/);
  assert.match(await w.K.line({ strength: "minor", skill: "cool", who: "everyone", source: "x" }, {}), /^failed: no map is up/);
});

test("everyone: a hidden PC token is not in the scene, so it is not tested", async () => {
  const w = await world();
  w.scene.tokens.get("tG").hidden = true;
  const ans = await w.K.line({ strength: "minor", skill: "endurance", who: "everyone", source: "the warpstone shard" }, { scene: w.scene });
  assert.deepEqual(GIVEN.map((g) => g.who), ["Miri Starling", "Lambert Georgroch"]);
  assert.match(ans, /^ok: Corruption tests open for Miri \(owed until rolled\); Lambert is away/);
  globalThis.foundry = { applications: { instances: new Map([["d1", { bypass() {}, actor: { name: "Miri Starling" }, title: "Endurance Test" }], ["s1", { title: "Sheet" }]]) } };
  assert.deepEqual(await w.K.ask("dialogs"), [{ actor: "Miri Starling", title: "Endurance Test" }], "only test windows are listed");
  delete globalThis.foundry;
});

test("the results: one grouped line when the last has rolled, the engine's own lines held back; each player told privately", async () => {
  const w = await world();
  await w.K.line({ strength: "minor", skill: "endurance", who: "everyone", source: "the warpstone shard" }, { scene: w.scene });
  const [m, g] = OWED;
  assert.deepEqual(await w.land(m.id, { roll: 22, target: 35, sl: 1, ok: true }), { quiet: true }, "no engine line: the rule tells the DM");
  assert.equal(SENT.length, 0, "Gundrik is still owed");
  await write(w.gun, 6);                                     // the system writes Gundrik's point in his window
  assert.deepEqual(await w.land(g.id, { roll: 71, target: 45, sl: -2, ok: false }), { quiet: true });
  assert.equal(SENT.length, 1);
  assert.equal(SENT[0].now, true); assert.equal(SENT[0].mode, "campaign");
  assert.match(SENT[0].text, /^\[Corruption, from the DM Helper: Minor, the warpstone shard \(Endurance\): Miri passed \(\+1 SL\), none\. Gundrik failed \(-2 SL\), \+1, now 6 of 6\. Lambert is away: not tested\./);
  assert.deepEqual(whispers(), [["uD", "Corruption 6 of 6: the next point brings the test for mutation."]]);
  assert.equal(CHAT[0].speaker.alias, "Corruption");
  assert.equal(GIVEN.filter((x) => x.asker === "corruption-mutate").length, 0, "at the limit is not over it");
});

test("what the last points came from is kept for the whispers (#187): the test's source, and nothing once a gain's source is not known", async () => {
  const w = await world(), cause = () => w.gun.getFlag("world", "corruptionCause");
  await w.K.line({ strength: "minor", skill: "endurance", who: ["Gundrik"], source: "the warpstone shard" }, { scene: w.scene });
  const landed = w.land(OWED[0].id, { roll: 71, target: 45, sl: -2, ok: false });
  await write(w.gun, 6);                                     // the system writes the point while the result lands here
  await landed;
  assert.equal(cause(), "the warpstone shard");
  await write(w.gun, 5);
  assert.equal(cause(), "the warpstone shard", "a point lost changes no cause");
  await write(w.gun, 6);                                     // a Dark Deal: nobody named a source
  assert.equal(cause(), undefined);
  await w.K.line({ strength: "minor", skill: "endurance", who: ["Miri"], source: "a daemon" }, { scene: w.scene });
  await w.land(OWED.find((e) => e.actorId === "aM").id, { roll: 12, target: 45, sl: 3, ok: true });
  assert.equal(w.miri.getFlag("world", "corruptionCause"), undefined, "a passed test gives no point and no cause");
});

test("someone still owed a while: a 'so far' line, then the whole line when it lands", async () => {
  const w = await world();
  await w.K.line({ strength: "minor", skill: "endurance", who: ["Miri", "Gundrik"], source: "the shard" }, { scene: w.scene });
  await w.land(OWED[0].id, { roll: 22, target: 35, sl: 1, ok: true });
  await tick(80);
  assert.equal(SENT.length, 1);
  assert.match(SENT[0].text, /^\[Corruption so far, .*Gundrik has not rolled yet/);
  await write(w.gun, 6);
  await w.land(OWED[0].id, { roll: 90, target: 45, sl: -5, ok: false });
  assert.equal(SENT.length, 2);
  assert.match(SENT[1].text, /^\[Corruption, from the DM Helper: .*Gundrik failed \(-5 SL\), \+1, now 6 of 6\./);
});

test("two results landing together: both kept, one whole line", async () => {
  const w = await world();
  await w.K.line({ strength: "minor", skill: "endurance", who: ["Miri", "Gundrik"], source: "the shard" }, { scene: w.scene });
  const [m, g] = OWED;
  // each handler waits for the system's write; the writes come late, so both wait at once
  setTimeout(() => { write(w.miri, 3); }, 40);
  setTimeout(() => { write(w.gun, 6); }, 60);
  await Promise.all([w.land(m.id, { roll: 80, target: 35, sl: -5, ok: false }), w.land(g.id, { roll: 90, target: 45, sl: -5, ok: false })]);
  const whole = SENT.filter((x) => x.text.startsWith("[Corruption, from"));
  assert.equal(whole.length, 1, "one whole line");
  assert.match(whole[0].text, /Miri failed \(-5 SL\), \+1, now 3 of 6\. Gundrik failed \(-5 SL\), \+1, now 6 of 6\./);
  assert.ok((await w.K.ask("state")).groups.at(-1).members.every((x) => x.state === "rolled"), "neither result was lost");
});

test("a test dropped unrolled: named, and the whole line goes; a first result after the minute goes as 'so far' at once", async () => {
  const w = await world();
  w.C.dropMs = 20;
  await w.K.line({ strength: "minor", skill: "endurance", who: ["Miri", "Gundrik"], source: "the shard" }, { scene: w.scene });
  const [m, g] = OWED;
  await w.land(m.id, { roll: 22, target: 35, sl: 1, ok: true });
  OWED = OWED.filter((e) => e !== g);                       // "> Do: owed drop Gundrik"
  for (const f of HOOKS.malusOwed ?? []) f();
  await tick(80);
  const whole = SENT.filter((x) => x.text.startsWith("[Corruption, from"));
  assert.equal(whole.length, 1);
  assert.match(whole[0].text, /Miri passed \(\+1 SL\), none\. Gundrik's test was dropped unrolled: no result\./);
  // nobody rolled in the first minute: the timer sent nothing; the first result then goes at once as "so far"
  SENT.length = 0;
  w.C.partialMs = 30;
  await w.K.line({ strength: "minor", skill: "cool", who: ["Miri", "Gundrik"], source: "the gaze" }, { scene: w.scene });
  await tick(60);
  assert.equal(SENT.length, 0, "nobody has rolled: no line");
  const [m2] = OWED.filter((e) => e.why === "Corruption (Minor): the gaze");
  await w.land(m2.id, { roll: 22, target: 35, sl: 1, ok: true });
  assert.equal(SENT.length, 1);
  assert.match(SENT[0].text, /^\[Corruption so far, .*Miri passed .*Gundrik has not rolled yet/);
});

test("over the limit: the test for mutation opens through the engine, once; a fall back drops it; a passed one waits for a new gain", async () => {
  const w = await world();
  await write(w.gun, 7);                                     // his own roll or a Dark Deal pushed him over
  assert.deepEqual(whispers().at(-1), ["uD", "Corruption 7 of 6: over the limit, the test for mutation is yours to roll now."]);
  const mut = GIVEN.filter((x) => x.asker === "corruption-mutate");
  assert.equal(mut.length, 1);
  assert.deepEqual(mut[0], { who: "Gundrik Gimlisnev", skill: "Endurance", difficulty: "challenging", why: "Corruption over the limit: 7 of 6",
    asker: "corruption-mutate", data: { value: 7, max: 6 }, options: { mutate: true } });
  await write(w.gun, 8);
  assert.equal(GIVEN.filter((x) => x.asker === "corruption-mutate").length, 1, "owed once while it stands");
  await write(w.gun, 6);                                     // Dark Whispers took one off (with another): back at the limit
  assert.equal(OWED.filter((e) => e.asker === "corruption-mutate").length, 0, "no longer owed");
  await write(w.gun, 7);
  const id = OWED.find((e) => e.asker === "corruption-mutate").id;
  const said = await w.land(id, { roll: 20, target: 45, sl: 2, ok: true });
  assert.match(said, /^Held off: Corruption stays 7 of 6, over the limit; the next gain brings the test again/);
  assert.equal(w.gun.flags.world.corruptionTested, 7, "the mark: rolled at 7");
  const n0 = GIVEN.length;
  await write(w.gun, 7, { skipCorruption: true });
  assert.equal(GIVEN.length, n0, "nothing new without a gain");
  await write(w.gun, 8);
  assert.equal(GIVEN.length, n0 + 1, "a new gain brings it again");
});

test("a failed test for mutation: the system's loss of Willpower Bonus is waited for, the mark is the count after it", async () => {
  const w = await world();
  await write(w.gun, 9);
  const id = OWED.find((e) => e.asker === "corruption-mutate").id;
  setTimeout(() => { write(w.gun, 6, { skipCorruption: true }); }, 50);   // the system takes WPB 3 off in his window
  const said = await w.land(id, { roll: 88, target: 45, sl: -4, ok: false });
  assert.match(said, /^Willpower Bonus \(3\) came off: Corruption now 6 of 6\. The mutation card went to their player/);
  assert.equal(w.gun.flags.world?.corruptionTested, undefined, "back at the limit: no mark");
  assert.equal(whispers().filter(([, t]) => /6 of 6/.test(t)).length, 0, "the loss is the system's: no private line for it");
  await write(w.gun, 7);
  assert.equal(GIVEN.filter((x) => x.asker === "corruption-mutate").length, 2, "over again: owed again");
});

test("the DM's sheet line: the player told, the test opened; an away player gets it when they are back", async () => {
  const w = await world();
  w.gun.system.status.corruption.value = 8;
  assert.match(await w.K.afterSheet(w.gun, 5, 8), /^ok: Gundrik Gimlisnev's Corruption is 8 of 6 \(their player was told privately\): over the limit, the test for mutation is open in their player's window/);
  assert.deepEqual(whispers().at(-1), ["uD", "Corruption 8 of 6: over the limit, the test for mutation is yours to roll now."]);
  assert.match(await w.K.afterSheet(w.miri, 2, 3), /^ok: Miri Starling's Corruption is 3 of 6 \(their player was told privately\)$/);
  w.lam.system.status.corruption.value = 7;
  assert.match(await w.K.afterSheet(w.lam, 4, 7), /over the limit, and their player is away: the test for mutation opens when they are back/);
  assert.equal(w.lam.flags.world.corruptionDue, true);
  game.users.get("uR").active = true;
  for (const f of HOOKS.userConnected) f(game.users.get("uR"), true);
  await tick(5200);
  assert.equal(OWED.filter((e) => e.actorId === "aL" && e.asker === "corruption-mutate").length, 1, "back in: the test opens");
  assert.equal(w.lam.flags.world.corruptionDue, undefined);
  assert.equal(await w.K.afterSheet(w.hans, 0, 2), "ok", "an NPC's count is the DM's own");
});

test("a window that is not the table's does nothing; the system's own test for mutation is guarded for a player's character", async () => {
  const w = await world({ me: "uC" });
  await write(w.gun, 7);
  assert.equal(GIVEN.length, 0, "the Gamemaster window is in: it gives the test, not the Claude login");
  assert.equal(CHAT.length, 0);
  const model = new CONFIG.Actor.dataModels.character();
  model.parent = w.gun;
  assert.equal(model.checkCorruption(), undefined, "a PC: left to code");
  model.parent = actor({ id: "aZ", name: "Nobody's Character", type: "character" });
  assert.equal(model.checkCorruption(), "system", "a character no player plays: the system's own");
  assert.deepEqual(SYSTEM_TESTS, ["Nobody's Character"]);
});

test("a fight's end: the system's whisper dropped; who had real contact, to the DM, nothing started", async () => {
  const w = await world();
  const drop = HOOKS.preCreateChatMessage[0];
  assert.equal(drop({ speaker: { alias: "End Combat - Corruption" }, content: "<p>x</p>@Corruption[Minor]<br>@Corruption[Moderate]" }), false);
  assert.equal(drop({ speaker: { alias: "Fear & Terror" }, content: "@Fear[2]" }), true);
  const blow = (a, d, more = {}) => ({ handlerId: `h${++n}`, sceneId: "s1", attacker: { tokenId: a }, defender: { tokenId: d }, item: { ranged: false }, wounds: 0, crits: [], ...more });
  for (const f of HOOKS.malusFightSettled) {
    f(blow("tG", "tX1")); f(blow("tX1", "tG")); f(blow("tX2", "tM", { wounds: 3 })); f(blow("tL", "tX2", { item: { ranged: true } }));
    f(blow("tM", "tH"));                                   // no tainted token in it: not kept
  }
  await tick(20);
  assert.equal(w.combat.flags.world.malusContact.length, 4);
  for (const f of HOOKS.deleteCombat) await f(w.combat);
  assert.equal(SENT.length, 1);
  assert.equal(SENT[0].now, false, "it rides on the next prompt");
  assert.match(SENT[0].text, /^\[Fight's end, from the DM Helper: Tainted: Mutant 1 and Mutant 2 \(Corruption, Minor\)\. Miri was wounded by Mutant 2 in melee\. Gundrik traded melee blows with Mutant 1\. Lambert: no contact \(only at range, with Mutant 2\)\./);
  assert.match(SENT[0].text, /`> Do: corruption minor, endurance, Miri and Gundrik, contact with Mutant 2 and Mutant 1`/);
  assert.equal(GIVEN.length, 0, "no test started by code");
  w.combat.combatants = new Coll(...w.combat.combatants.filter((c) => !/^tX/.test(c.tokenId)));
  for (const f of HOOKS.deleteCombat) await f(w.combat);
  assert.equal(SENT.length, 1, "no tainted creature: no line");
});
