// Tests for the Foundry half of small boats at sea (sailing #132, Build 1; brief project-files/briefs/sailing.md):
// malus-narrator/sail.js against Foundry mocks. Setting out, a shift with a test owed, the clock's weather, a day and its
// bearings, the hands and sea sickness, rocks ahead, a whirlpool, a chase, a ramming, coming in, the panel's Push it and
// the weather on deck. The real Foundry is the PC step's (dm-kit/build-test/sailing/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { asText } from "./chat-dice.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");

// ---------------------------------------------------------------- a small Foundry
class Coll extends Array {
  get contents() { return [...this]; }
  get(id) { return this.find((d) => d.id === id); }
  getName(n) { return this.find((d) => d.name === n); }
}
function apply(obj, patch) {
  for (const [k, v] of Object.entries(patch)) {
    const parts = k.split(".");
    let o = obj;
    for (const p of parts.slice(0, -1)) o = o[p] ??= {};
    const last = parts.at(-1);
    if (last.startsWith("-=")) delete o[last.slice(2)];
    else if (v && typeof v === "object" && !Array.isArray(v) && o[last] && typeof o[last] === "object") apply(o[last], v);
    else o[last] = v;
  }
}
let nextId = 1;
const id = (p) => `${p}${nextId++}`;
function actor(name, { type = "character", owners = [], skills = {}, talents = [], tb = 3, w = 12, species = "Human", flags = {}, system = {} } = {}) {
  const items = Coll.from([
    ...Object.entries(skills).map(([n, [total, advances = 5]]) => ({ id: id("i"), name: n, type: "skill", system: { advances: { value: advances }, total: { value: total } } })),
    ...talents.map((n) => ({ id: id("i"), name: n, type: "talent", system: {} })),
  ]);
  const a = {
    id: id("a"), name, type, documentName: "Actor", flags: { world: { ...flags } }, items, conditions: [], effects: [],
    system: { details: { species: { value: species } }, characteristics: { t: { bonus: tb, value: tb * 10 }, ag: { bonus: 3 }, s: { bonus: 3 } }, status: { wounds: { value: w, max: w } }, ...system },
    get itemTypes() { return { skill: this.items.filter((i) => i.type === "skill") }; },
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async update(p) { apply(this, p); },
    testUserPermission(u) { return owners.includes(u.id); },
    get hasPlayerOwner() { return owners.length > 0; },
    async addCondition(c) { this.conditions.push(c); },
    hasCondition(c) { return this.conditions.includes(c); },
    async addSystemEffect(k) { this.effects.push(k); },
    async removeSystemEffect(k) { this.effects = this.effects.filter((x) => x !== k); },
  };
  game.actors.push(a);
  return a;
}
const boatSheet = (name, { sail = 6, oars = 3, t = 35, w = 20, man = 0, size = "sml", enc = 10, carries = 120, crew = 1 } = {}) => actor(name, { type: "vehicle", system: {
  details: { move: { sail: { value: sail, crew }, oars: { value: oars, crew: 1 } }, man: { value: man }, size: { value: size } },
  characteristics: { t: { value: t, bonus: Math.floor(t / 10) } }, status: { wounds: { value: w, max: w }, carries: { max: carries }, encumbrance: { current: enc } } } });

const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true };
const claude = { id: "cl", name: "Claude", isGM: true, active: true, isSelf: false };
const ann = { id: "u1", name: "Ann", isGM: false, active: true, isSelf: false };
const bea = { id: "u2", name: "Bea", isGM: false, active: true, isSelf: false };
const cards = [], said = [], clocks = new Map(), sent = [];
globalThis.game = {
  user: gm, users: Object.assign(Coll.from([gm, claude, ann, bea]), { activeGM: gm }), actors: new Coll(), scenes: new Coll(), folders: new Coll(), journal: new Coll(), packs: new Map(), items: new Coll(),
  settings: { get: () => "", register() {} }, socket: { on() {}, emit(ch, m) { sent.push(m); } }, i18n: { localize: (s) => s }, time: { worldTime: 0 },
  wfrp4e: { config: { systemEffects: { cold1: {}, cold2: {}, heat1: {}, heat2: {} } } },
};
const journal = { name: "DM Helper", flags: {}, getFlag(s, k) { return this.flags[s]?.[k]; }, async setFlag(s, k, v) { apply(this.flags, { [s]: { ...(this.flags[s] ?? {}), [k]: v } }); } };
game.journal.push(journal);
globalThis.Hooks = { on() {}, once() {}, callAll() {} };
globalThis.canvas = { scene: null };
globalThis.ui = { notifications: { info() {} } };
globalThis.ChatMessage = { create: async (m) => { cards.push(asText(m)); return m; } };
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } };
globalThis.DMHelperWatch = { say: (line) => said.push(line) };
globalThis.document = undefined;
globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = /d/.test(this.f) ? 5 : Number(this.f); return this; } };
globalThis.clockDatabase = { values: () => clocks.values(), addClock: async (c) => { const x = { id: id("c"), ...c }; clocks.set(x.id, x); }, update: async (c) => Object.assign(clocks.get(c.id), c), delete: async (i) => clocks.delete(i) };

// the test engine: a player's character owes, anyone else is rolled now; npc: the next results of code's own rolls
let owed = [], away = new Set(), npc = [], asked = [], handler = null;
const PASS = { roll: 21, target: 45, sl: 2, ok: true }, FAIL = { roll: 71, target: 45, sl: -3, ok: false };
globalThis.MalusTests = {
  onResult(asker, fn) { if (asker === "sail") handler = fn; },
  playerAway: (a) => away.has(a.id),
  owed: ({ asker, scope, space } = {}) => owed.filter((e) => (!asker || e.asker === asker) && (!scope || e.scope === scope) && (!space || e.space === space)),
  dropOwed: async ({ id: i, asker, scope }) => { const d = owed.filter((e) => (!i || e.id === i) && (!asker || e.asker === asker) && (!scope || e.scope === scope)); owed = owed.filter((e) => !d.includes(e)); return d; },
  rollNPC: async (a, spec) => { asked.push({ who: a?.name ?? spec.who, ...spec }); return { state: "rolled", result: npc.length ? npc.shift() : PASS }; },
  giveTest: async (a, spec) => {
    if (a.type !== "character") return MalusTests.rollNPC(a, spec);
    asked.push({ who: a.name, ...spec });
    if (away.has(a.id)) return { state: "away" };
    owed.push({ id: id("o"), actorId: a.id, name: a.name, asker: spec.asker, scope: spec.scope ?? null, space: "campaign", data: spec.data, test: spec, why: spec.why });
    return { state: "owed", id: owed.at(-1).id };
  },
};
// a player rolls what they owe -> the words that come back on the DM's line
async function rolls(a, result) {
  const e = owed.find((x) => x.actorId === a.id);
  assert.ok(e, `${a.name} owes a test`);
  owed = owed.filter((x) => x !== e);
  return handler({ entry: e, actor: a, result });
}

const S = await import(pathToFileURL(path.join(M, "sail.js")).href);
const api = S.initSail();
const H = 3600, DAY = 24 * H;
const ann1 = actor("Anna Reed", { owners: ["u1"], skills: { "Sail (Coastal)": [45], Perception: [40], Endurance: [35], "Lore (Oceans)": [34], Row: [50] } });
const bert = actor("Bert Holt", { owners: ["u2"], skills: { Navigation: [40], Endurance: [45], Perception: [50] } });
const ctx = (hour, day = 0) => { game.time.worldTime = day * DAY + hour * H; return { now: game.time.worldTime, S: DAY, sph: H, off: 0, season: "summer", pcs: [ann1, bert] }; };
const dice = (...list) => { api.test.dice.length = 0; api.test.dice.push(...list); };
const calm = [1, 5, 1, 2, 1];   // dry, mild, clear, a light breeze, from the west (the prevailing wind)
const rec = (b) => b.flags.world.malusVoyage;
function fresh() { owed = []; away = new Set(); npc = []; asked = []; cards.length = 0; said.length = 0; clocks.clear(); sent.length = 0; journal.flags = {}; dice(); for (const a of [ann1, bert]) { a.flags.world = {}; a.conditions = []; a.effects = []; a.system.status.wounds.value = 12; } for (const b of game.actors.filter((x) => x.type === "vehicle")) delete b.flags.world.malusVoyage; }
let n = 0;
const newBoat = (more) => boatSheet(`Gull ${++n}`, more);
async function setOut(boat, more = {}, hour = 8, weather = calm) {
  dice(...weather);
  const line = await api.act("campaign", { op: "out", boat: boat.name, to: "Far Haven", miles: 120, heading: "east", tiller: "Anna", navigator: "Bert", ...more }, ctx(hour));
  // both have been to sea before unless a test says otherwise
  return line;
}
const seasoned = () => { for (const a of [ann1, bert]) a.flags.world.malusSea = { used: true, sick: null, bare: null }; };

test("setting out: the weather is drawn in the open, the record stands on the boat's sheet, the players' words say who does what", async () => {
  fresh();
  const b = newBoat();
  const line = await setOut(b);
  assert.match(line, new RegExp(`^${b.name} puts out for Far Haven, 120 miles to the east, sailed by Anna, Bert navigating\\.`));
  assert.match(line, /The weather as they put out: Dry, clear/);
  assert.equal(rec(b).left, 120);
  assert.equal(rec(b).wind, "west");
  assert.deepEqual(rec(b).aboard, [ann1.id, bert.id]);
  assert.equal(cards.length, 1);
  assert.ok(!cards[0].whisper, "the weather is no secret");
  assert.doesNotMatch(cards[0].content, /code counts/);
  assert.match(await setOut(b), /^Refused: .* is at sea already/);
});

test("setting out: what is missing is asked for, never picked", async () => {
  fresh();
  const b = newBoat();
  assert.match(await setOut(b, { tiller: undefined }), /Refused: who has the tiller\?.*by the players' own word \(the best Sail aboard: Anna, 45\)/);
  assert.match(await setOut(b, { navigator: undefined }), /Refused: who navigates\?.*the best aboard: Bert, 40.*coast: true/);
  assert.match(await setOut(b, { tiller: "Bert" }), /Refused: Bert has no Sail, and nobody without it steers a sailing boat at sea.*Anna can\..*Bert may row/);
  assert.match(await setOut(b, { miles: undefined }), /Refused: how far is it\?/);
  assert.match(await setOut(b, { heading: "yonder" }), /Refused: which way does she head\?/);
  assert.match(await setOut(b, { tiller: "Nobody Known" }), /Refused: nobody of this table answers to "Nobody Known"/);
  assert.equal(rec(b), undefined, "a refusal leaves nothing behind");
  assert.match(await setOut(newBoat({ sail: 0, oars: 0 })), /Refused: .*gives no Move/);
  assert.match(await setOut(newBoat({ enc: 200, carries: 120 })), /Refused: .*not seaworthy/);
  assert.match(await setOut(b, { tiller: "Bert", how: "oars", rowers: ["Bert"], coast: true, navigator: undefined }), /rowed by Bert, the coast in sight/);
});

test("a shift: the tiller's test is owed in their own window, and the stretch is sailed when it is rolled", async () => {
  fresh(); seasoned();
  const b = newBoat();
  await setOut(b); seasoned();
  const line = await api.act("campaign", { op: "shift" }, ctx(8));
  assert.match(line, /Anna owes a test: handling the boat/);
  assert.deepEqual([asked[0].skill, asked[0].difficulty, asked[0].modifier, asked[0].slBonus], ["Sail (Coastal)", "average", 3, 0], "Lore (Oceans) 34 gives +3");
  assert.equal(rec(b).left, 120, "nothing moves before the roll");
  assert.match(await api.act("campaign", { op: "shift" }, ctx(8)), /Refused: Anna still owes a test/);
  const told = await rolls(ann1, PASS);   // +2 SL, a light breeze behind her
  assert.match(told, /makes \d+(\.5)? miles in 8 hours: Move /);
  assert.match(told, /They believe/);
  assert.match(told, /Now pass \{hours: 8\}/);
  const made = 120 - rec(b).left;
  assert.ok(made > 20 && made < 100, `${made} miles in eight hours`);
  assert.match(told, /Anna owes an Endurance test: a shift at the sails/);
  assert.match(await rolls(ann1, FAIL), /Fatigued \(on the sheet\)/);
  assert.deepEqual(ann1.conditions, ["fatigued"]);
  assert.match(await api.act("campaign", { op: "shift" }, ctx(9)), /Refused: The last stretch's hours have not passed: pass \{hours: 7\} first/);
});

test("the player away: nothing is rolled for them, and the DM is asked who else", async () => {
  fresh(); const b = newBoat(); await setOut(b);
  away.add(ann1.id);
  assert.match(await api.act("campaign", { op: "shift" }, ctx(8)), /Refused: Anna's player is not in the game, and the test is theirs/);
  assert.equal(asked.length, 0);
});

test("the light: a small boat lies to at night unless they sail on; a stretch stops at dusk", async () => {
  fresh(); const b = newBoat(); await setOut(b, {}, 15); seasoned();
  await api.act("campaign", { op: "shift" }, ctx(15));
  assert.match(await rolls(ann1, PASS), /in 3 hours/);
  assert.match(await api.act("campaign", { op: "shift" }, ctx(20)), /Refused: It is 20:00: a small boat lies to until dawn/);
  dice(5, 5, 5, 5);
  assert.match(await api.act("campaign", { op: "shift", night: true }, ctx(20)), /Anna owes a test/);
});

test("the clock: the wind's checks and each dawn's weather are drawn once, whatever is refused after", async () => {
  fresh(); const b = newBoat(); await setOut(b, {}, 14); seasoned();
  // dusk 1: a change, stronger; midnight; dawn 5 then rain 1, heat 5, sight 1, wind 9 (not used), from 7: north
  dice(1, 3, 5, 5, 1, 5, 1, 9, 7);
  const line = await api.act("campaign", { op: "shift", push: 5 }, ctx(8, 1));
  assert.match(line, /Refused: .*cannot be pushed 5/);
  assert.equal(rec(b).day, 2);
  assert.equal(rec(b).weather.wind, "fresh", "stronger at dusk, and the dawn's weather keeps the wind's own strength");
  assert.equal(rec(b).wind, "north");
  assert.equal(api.test.dice.length, 0);
  const again = await api.act("campaign", { op: "shift" }, ctx(8, 1));
  assert.doesNotMatch(again, /Dawn/, "drawn once");
  assert.equal(owed.length, 1);
  assert.match(owed[0].why, /tacking/, "a fresh wind on her side: she tacks first");
  assert.match(await rolls(ann1, FAIL), /Anna owes a test: handling the boat/);
  assert.match(await rolls(ann1, PASS), /the tack failed, so the wind gives nothing/);
});

test("a day: shift after shift to dusk, each when nobody owes a test of the last, then the navigator, whose mistake only the DM hears", async () => {
  fresh(); const b = newBoat(); await setOut(b, { miles: 400 }); seasoned();
  await api.act("campaign", { op: "day" }, ctx(8));
  dice(1, 9);   // the wind at midday: a change, weaker: none at all
  const first = await rolls(ann1, PASS);
  assert.match(first, /makes [\d.]+ miles in 8 hours/);
  assert.doesNotMatch(first, /Now pass/, "the day is not over");
  assert.match(first, /Anna owes an Endurance test: a shift at the sails\.$/, "the next shift waits for it");
  const told = await rolls(ann1, PASS);
  assert.match(told, /The wind at midday: a Light Breeze becomes no wind at all/, "the afternoon has its own wind");
  assert.match(told, /becalmed: under sail she does not move in 2 hours/);
  assert.match(told, /Bert owes a Navigation test: the day's bearings\. Say nothing/);
  assert.match(told, /Now pass \{hours: 10\}.* Then the night: pass \{hours: 12\} with its rest word to dawn/);
  rec(b).weather.wind = "light";
  dice(9, 2);   // a quarter further to go
  cards.length = 0;
  const nav = await rolls(bert, FAIL);
  assert.match(nav, /Yours alone: she is off course: floundering, a quarter further to go/);
  assert.match(nav, /The truth, yours alone: truly/);
  assert.equal(cards.length, 1);
  assert.deepEqual(cards[0].whisper, ["cl"], "the dice go to the hidden login alone");
  const v = rec(b);
  assert.ok(v.left > v.think.left);
  const card = api.cardFor(bert);
  assert.equal(card.title, b.name);
  assert.ok(card.lines.some((x) => x.includes(`${v.think.left} miles still to go`)), "the players' card shows what they believe");
  assert.ok(!card.lines.join(" ").includes(String(v.left)));
  assert.match(api.line("campaign"), /The truth, yours alone/);
  assert.match(await api.act("campaign", { op: "day" }, ctx(18)), /Refused: today's bearings are taken/);
});

test("at the oars: the best Row pulls, the others help, two hours at a time", async () => {
  fresh(); const b = newBoat();
  const crew = actor("Old Hans", { type: "npc", skills: { Row: [40, 5], Endurance: [40] } });
  await setOut(b, { tiller: undefined, how: "oars", rowers: ["Anna", "Old Hans"] }); seasoned();
  crew.flags.world.malusSea = { used: true };
  await api.act("campaign", { op: "shift", push: 2 }, ctx(8));
  assert.match(asked[0].why, /pushing for speed/);
  assert.deepEqual([asked[0].skill, asked[0].difficulty, asked[0].modifier], ["Row", "vhard", 10], "the push is no Boat Handling Test: help counts, Lore (Oceans) does not");
  await rolls(ann1, PASS);
  assert.deepEqual([asked[1].skill, asked[1].difficulty, asked[1].modifier], ["Row", "average", 13]);
  npc = [FAIL];
  const told = await rolls(ann1, PASS);
  assert.match(told, /in 2 hours: .*pushed \+2/);
  assert.match(told, /Old Hans, two hours at the oars: 71 against 45, -3 SL: Fatigued/);
  assert.equal(asked.find((x) => x.who === "Old Hans").difficulty, "difficult", "harder after a push");
  assert.match(await api.act("campaign", { op: "day", close: true }, ctx(10)), /Refused: Anna still owes a test of the last stretch/);
});

test("a first voyage: sea sick on a failed test, a sheet's illness, used to it for good after a day", async () => {
  fresh(); const b = newBoat(); await setOut(b);
  const ill = [];
  globalThis.MalusSick = { seaSick: async (a, on) => { ill.push([a.name, on]); return on ? "on the sheet" : "off the sheet"; } };
  await api.act("campaign", { op: "day" }, ctx(8));
  const told = await rolls(ann1, PASS);
  assert.match(told, /Bert owes an Endurance test: sea sickness, a first voyage/);
  assert.equal(asked.filter((x) => /sea sickness/.test(x.why)).length, 1, "Anna has Sail: the sea is nothing new");
  const sick = await rolls(bert, FAIL);
  assert.match(sick, /sea sick \(on the sheet\)/);
  assert.doesNotMatch(sick, /Navigation/, "Anna still owes hers: the afternoon comes first");
  assert.deepEqual(ill, [["Bert Holt", true]]);
  // each day's end: the test that gets them used to it
  await rolls(ann1, PASS); await rolls(ann1, PASS);
  const bertOwes = () => owed.find((e) => e.actorId === bert.id)?.why;
  assert.equal(bertOwes(), "a day at sea, getting used to it");
  assert.match(await rolls(bert, FAIL), /still sea sick\. Bert owes a Navigation test/, "one window at a time");
  await rolls(bert, PASS);
  assert.equal(owed.length, 0);
  dice(5, 5, 5, 1, 5, 1, 2, 1);   // dusk, midnight, dawn, then the dawn's weather
  await api.act("campaign", { op: "day" }, ctx(8, 1));
  while (!bertOwes()) await rolls(ann1, PASS);
  assert.match(await rolls(bert, PASS), /over it, and used to the sea for good \(off the sheet\)/);
  assert.deepEqual(bert.flags.world.malusSea.used, true);
  delete globalThis.MalusSick;
});

test("cold on deck: once a stretch, each failure worse, Wounds from the third", async () => {
  fresh(); const b = newBoat(); await setOut(b, {}, 8, [1, 9, 1, 2, 1]); seasoned();
  const chilly = rec(b).weather.heat;
  assert.notEqual(chilly, "mild");
  for (const [k, want] of [[1, /-10 to Ballistic Skill, Agility and Dexterity \(on the sheet\)|Intelligence and Willpower/], [2, /every other Characteristic too/], [3, /Wounds? from the (?:cold|heat), \d+ left/]]) {
    await b.update({ "flags.world.malusVoyage.until": 0, "flags.world.malusVoyage.at": 8 * H, "flags.world.malusVoyage.worked": 0 });
    await api.act("campaign", { op: "shift", hours: 4 }, ctx(8));
    await rolls(ann1, PASS);
    if (k === 3) dice(9);
    assert.match(await rolls(bert, FAIL), want);
    while (owed.length) await rolls(game.actors.get(owed[0].actorId), PASS);
  }
  assert.equal(bert.effects.length, 2);
  assert.equal(bert.system.status.wounds.value, 6, "9 less Toughness Bonus 3");
});

test("something ahead: three chances to see it, whose window never says what, then the helm, then the rocks", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  const line = await api.act("campaign", { op: "sight", hazard: "rocks", lookout: "Bert" }, ctx(9));
  assert.match(line, /Bert owes a test: Perception, keeping watch ahead \(100 yards off rocks\)\. Say nothing/);
  assert.equal(asked[0].why, "keeping watch ahead");
  assert.equal(asked[0].difficulty, "hard");
  assert.match(await rolls(bert, FAIL), /Nothing seen at that distance\. Bert owes a test: Perception/);
  assert.equal(asked[1].difficulty, "challenging");
  assert.match(await rolls(bert, PASS), /Rocks, seen at 50 yards\. Anna owes a test: Manoeuvre, to steer clear/);
  assert.equal(asked[2].difficulty, "average");
  dice(15);   // aground on 20 or less
  const hit = await rolls(ann1, FAIL);
  assert.match(hit, /runs onto rocks\. .* takes \d+ Damage in the Hull/);
  assert.match(hit, /hard aground \(15 on 20\).*Strength test at -10/);
  assert.ok(b.system.status.wounds.value < 20);
  assert.match(await api.act("campaign", { op: "shift" }, ctx(9)), /Refused: .* is aground/);
  assert.match(await api.act("campaign", { op: "hull", aground: false }, ctx(9)), /is no longer aground\.\nBert owes a Navigation test: finding the course again/, "past the rocks at last");
  await rolls(bert, PASS);
  assert.match(await api.act("campaign", { op: "shift" }, ctx(9)), /Anna owes a test/);
});

test("steered clear: the navigator finds the course again", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  assert.match(await api.act("campaign", { op: "sight", hazard: "an iceberg", at: 60 }, ctx(9)), /Refused: who keeps watch\? lookout: "<name>", by the players' own word \(the best Perception aboard: Bert, 50\)/);
  assert.equal(asked.length, 0, "nobody is picked");
  await api.act("campaign", { op: "sight", hazard: "an iceberg", at: 60, lookout: "Bert" }, ctx(9));
  assert.equal(asked[0].difficulty, "challenging", "first seen at 50 yards");
  await rolls(bert, PASS);
  assert.match(await rolls(ann1, PASS), /She is past it\. Bert owes a Navigation test: finding the course again/);
  await rolls(bert, PASS);
  assert.match(await api.act("campaign", { op: "sight", hazard: "a dragon" }, ctx(9)), /Refused: what lies ahead is rocks, shallows, an iceberg or flotsam/);
});

test("a whirlpool: a public clock, a test a Round, out past its path", async () => {
  fresh(); const b = newBoat({ sail: 40 }); await setOut(b); seasoned();
  assert.match(await api.act("campaign", { op: "sight", hazard: "gentle rotation" }, ctx(9)), /is caught by a gentle rotation/);
  assert.equal([...clocks.values()][0].value, 25);
  assert.match(await api.act("campaign", { op: "shift" }, ctx(9)), /Refused: .* is in a gentle rotation/);
  await api.act("campaign", { op: "round" }, ctx(9));
  assert.match(await rolls(ann1, FAIL), /Round 1: she is 23 from the centre/);
  assert.equal([...clocks.values()][0].value, 23);
  await api.act("campaign", { op: "round" }, ctx(9));
  assert.match(await rolls(ann1, PASS), /Round 2: she breaks out of a gentle rotation/);
  assert.equal(clocks.size, 0);
  assert.equal(rec(b).whirl, null);
});

test("a chase: both sides' tests, the Distance on a clock, away past the water's number", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  npc = [FAIL];
  const line = await api.act("campaign", { op: "chase", quarry: b.name, pursuer: { name: "The Black Cog", move: 4, skill: 40 }, yards: 600, water: "open" }, ctx(9));
  assert.match(line, /The Black Cog is after .*, 600 yards behind\. 1000 yards and they are away/);
  assert.match(line, /Anna owes .*'s Boat Handling test/);
  assert.equal([...clocks.values()][0].value, 60);
  assert.match(await api.act("campaign", { op: "chase" }, ctx(9)), /Refused: .*still owes? this step's/);
  const told = await rolls(ann1, PASS);
  assert.match(told, /After 10 Rounds/);
  assert.match(api.line("campaign") || "over", /a chase: The Black Cog|over|At sea/);
  await api.act("campaign", { op: "chase", end: "the fog came down" }, ctx(9));
  assert.equal(clocks.size, 0);
});

test("a chase: one wind for both, on the course of the boat at sea; the ocean's lore and the rule of Sail are the sea's alone", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  Object.assign(rec(b).weather, { wind: "near" });   // from the west, behind her: 25% more under sail
  npc = [{ ...PASS, sl: 0 }];
  await api.act("campaign", { op: "chase", quarry: b.name, pursuer: { name: "The Black Cog", move: 6, skill: 40 }, distance: 40 }, ctx(9));
  assert.equal(asked[0].modifier, 3, "Lore (Oceans)");
  assert.match(await rolls(ann1, { ...PASS, sl: 0 }), /400 yards apart/, "the wind is behind them both");
  Object.assign(rec(b).weather, { wind: "storm" }); rec(b).strait = "average";
  npc = [{ ...PASS, sl: 6 }];
  await api.act("campaign", { op: "chase" }, ctx(9));
  assert.equal(owed[0].test.slBonus, -2, "the strait counts at both tillers");
  assert.match(await rolls(ann1, { ...PASS, sl: 0 }), /300 yards apart/, "sails down, a Move of 6 is one and a half, and only the better crew gains");
  await api.act("campaign", { op: "chase", end: true }, ctx(9));
  assert.match(await api.act("campaign", { op: "chase", quarry: b.name, pursuer: { name: "The Black Cog", move: 6, tiller: "Bert" }, distance: 40 }, ctx(9)), /Refused: Bert has no Sail, and nobody without it steers a sailing boat at sea/);
  fresh(); const punt = newBoat();   // on a river: no voyage, no ocean, and anyone may steer
  await api.act("campaign", { op: "chase", quarry: { boat: punt.name, tiller: "Anna" }, pursuer: { name: "The Toll Boat", move: 6, tiller: "Bert" }, distance: 40 }, ctx(9));
  assert.deepEqual(asked.map((x) => [x.who, x.modifier]), [["Anna Reed", 0], ["Bert Holt", 0]]);
  await api.act("campaign", { op: "chase", end: true }, ctx(9));
});

test("a ramming: the steering is the players' word, both hulls take it", async () => {
  fresh(); const b = newBoat(), c = newBoat({ w: 60, t: 45 }); await setOut(b); seasoned();
  const line = await api.act("campaign", { op: "ram", by: { name: c.name, skill: 40 }, into: b.name, where: "amidships", steer: { into: "softer" } }, ctx(9));
  assert.match(line, /Anna owes .*'s Manoeuvre test to soften it/);
  assert.equal(b.system.status.wounds.value, 20, "nothing before the roll");
  const told = await rolls(ann1, PASS);
  assert.match(told, /runs into .*, amidships\./);
  assert.ok(b.system.status.wounds.value < 20);
});

test("a boat with a ram strikes and takes no harm by it", async () => {
  fresh(); const b = newBoat(), c = newBoat({ w: 60, t: 45 });
  b.items = [...b.items, { type: "vehicleMod", name: "Ram (Small)" }];
  const line = await api.act("campaign", { op: "ram", by: { boat: b.name, tiller: "Anna" }, into: { boat: c.name, skill: 40 }, where: "amidships" }, ctx(9));
  assert.match(line, /'s ram takes the shock: no harm to her/);
  assert.equal(b.system.status.wounds.value, 20);
  assert.ok(c.system.status.wounds.value < 60);
});

test("coming in: refused short of the place, then the voyage is closed and what the sea did passes", async () => {
  fresh(); const b = newBoat(); await setOut(b, { miles: 20 }); seasoned();
  assert.match(await api.act("campaign", { op: "in" }, ctx(9)), /Refused: Far Haven is still 20 miles off/);
  await api.act("campaign", { op: "shift" }, ctx(8));
  const told = await rolls(ann1, PASS);
  assert.match(told, /Far Haven is reached/);
  bert.flags.world.malusSea = { used: true, sick: null, bare: { kind: "cold", fails: 2 } }; bert.effects = ["cold1", "cold2"];
  while (owed.length) await rolls(game.actors.get(owed[0].actorId), PASS);
  assert.match(await api.act("campaign", { op: "in" }, ctx(12)), /is in at Far Haven after 1 day and 20 miles/);
  assert.equal(rec(b), undefined);
  assert.deepEqual(bert.effects, []);
  assert.equal(api.line("campaign"), "");
  assert.equal(api.cardFor(bert), null);
});

test("Push it: only the hand at the tiller, and the next stretch asks for it", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  assert.equal(api.cardFor(bert).push, null);
  assert.deepEqual(api.cardFor(ann1).push, { how: "sail", choices: [1], on: 0 });
  assert.match(api.press(ann1, 1), /You push her/);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(rec(b).push, 0, "the Gamemaster's window does not press for a player's character it does not play");
  // from Ann's own window it goes to the table's Gamemaster window
  await b.update({ "flags.world.malusVoyage.push": 1 });
  await api.act("campaign", { op: "shift" }, ctx(8));
  assert.match(owed[0].why, /pushing for speed/);
  assert.match(api.press(bert, 1), /not yours/);
});

test("a cart, a wagon or a skycraft never puts to sea, a boat with a wagon's name does", async () => {
  fresh(); const dry = (name, more = {}) => { const b = boatSheet(name); b.system.details.move = {}; Object.assign(b.system, more.system); b.flags.world = { ...b.flags.world, ...more.flags }; return b; };
  const out = (boat) => api.act("campaign", { op: "out", boat, to: "Far Haven", miles: 120, heading: "east", tiller: "Anna", navigator: "Bert" }, ctx(8));
  const wagon = dry("Anna's Light Wagon"), renamed = dry("Old Bess", { flags: { malusVehicle: { sheet: "Coach" } } }), flier = dry("Copper Bird", { system: { vehicleType: "air" } });
  for (const v of [wagon, renamed, flier]) {
    let said; try { said = await out(v.name); } catch (e) { said = e.message; }
    assert.match(String(said), /no boat's sheet of this table is called/, v.name);
    assert.equal(rec(v) ?? null, null, v.name);
  }
  const ship = boatSheet("The Black Coach"); dice(...calm);
  await out("The Black Coach"); assert.ok(rec(ship), "she has sails: a boat, whatever she is called");
});

test("a boat goes to sea by the rules' name for her sheet too, but a boat of that very name comes first", async () => {
  fresh(); seasoned();
  const b = boatSheet("Skiff");
  dice(...calm);
  assert.match(await api.act("campaign", { op: "out", boat: "Fishing Skiff", to: "Far Haven", miles: 120, heading: "east", tiller: "Anna", navigator: "Bert" }, ctx(8)), /^Skiff puts out/);
  assert.ok(rec(b));
  const own = boatSheet("Anna's Fishing Skiff");
  assert.equal(api.boat("Fishing Skiff", "campaign")?.id, own.id);
  assert.equal(api.boat("Skiff", "campaign")?.id, b.id);
  assert.equal(api.boat("Coracle", "campaign"), null);
});

test("a mast gone by the board: she makes no way under sail, and the DM hears what broke and what she still has", async () => {
  fresh(); seasoned();
  const b = newBoat();
  await setOut(b); seasoned();
  b.items.push({ id: "crit1", name: "Broken Mast", type: "critical", system: {} });   // as its own effect leaves her sheet
  b.system.details.move.sail.value = 0;
  const why = /Refused: Gull \d+'s sheet gives no Move under sail \(on it: Broken Mast\)\. At the oars she has 3: how: "oars"\./;
  assert.match(await api.act("campaign", { op: "shift" }, ctx(8)), why);
  assert.match(await api.act("campaign", { op: "day" }, ctx(8)), why);
  assert.equal(asked.length, 0, "nobody rolls for a boat that cannot sail");
  assert.match(await api.act("campaign", { op: "chase", quarry: b.name, pursuer: { name: "The Black Cog", move: 4, skill: 40 }, yards: 600, water: "open" }, ctx(8)), new RegExp(`${why.source} quarry: \\{name: "Gull \\d+", move: 5, tiller, skill: 45\\} gives her one\\.`));
  assert.match(await api.act("campaign", { op: "shift", how: "oars", rowers: ["Bert", "Anna"] }, ctx(8)), /Anna owes a test: handling the boat/, "rowed, she goes on");
});

test("a broken tiller counts at sea as on a map: -30 on her Boat Handling until it is mended", async () => {
  fresh(); seasoned();
  const b = newBoat();
  await setOut(b); seasoned();
  await api.act("campaign", { op: "shift" }, ctx(8));
  const was = asked.at(-1).modifier;
  owed = []; seasoned();
  const c = newBoat();
  await setOut(c); seasoned();
  c.flags.world.malusBoat = { rudderless: true };
  await api.act("campaign", { op: "shift", boat: c.name }, ctx(8));
  assert.equal(asked.at(-1).modifier, was - 30);
});

test("a mast gone by the board: the wind and a current still take her", async () => {
  fresh(); seasoned();
  const b = newBoat();
  await setOut(b); seasoned();
  b.system.details.move.sail.value = 0;
  rec(b).weather.wind = "strong"; rec(b).heading = "north";
  assert.doesNotMatch(await api.act("campaign", { op: "shift" }, ctx(8)), /Refused/, "a gale abeam");
  const c = newBoat();
  await setOut(c); seasoned(); owed = [];
  c.system.details.move.sail.value = 0;
  assert.doesNotMatch(await api.act("campaign", { op: "shift", boat: c.name, strait: "weak", current: "west" }, ctx(8)), /Refused/, "in a strait");
});

test("the hands a boat's Move takes are read off her sheet, by the way she goes", async () => {
  fresh(); const b = boatSheet("Heron", { crew: 3 });
  assert.match(await setOut(b), /Her book Move needs 3 hands and she has 1: what that costs her is your ruling/);
  assert.deepEqual([api.hullOf(b, "sail").crew, api.hullOf(b, "oars").crew], [3, 1]);
  const steamer = boatSheet("Kettle", { crew: 12 }); steamer.system.details.move.custom = { label: "Steam", value: 5, crew: 8 };
  assert.deepEqual([api.hullOf(steamer, "engine").base, api.hullOf(steamer, "engine").crew], [5, 8]);
  assert.equal(api.hullOf(b, "engine").crew, 3, "no engine of her own on the sheet: the sails' crew");
});

test("on deck: rain and fog count on any test of someone aboard, the sea's lore on a Sail test from the sheet", async () => {
  fresh(); const b = newBoat(); await setOut(b);
  Object.assign(rec(b).weather, { rain: "heavy", sight: "foggy" });
  const f = (...a) => api.onDeck(...a).fields ?? {};
  assert.deepEqual(f(bert, "skill", "Navigation", {}), { modifier: -10, slBonus: -2 });
  assert.deepEqual(f(bert, "skill", "Climb", { fields: { modifier: 5 } }), { modifier: -15 });
  assert.deepEqual(f(bert, "skill", "Gossip", {}), {});
  assert.deepEqual(f(ann1, "skill", "Sail (Coastal)", {}), { modifier: -7 });
  assert.deepEqual(f(ann1, "skill", "Sail (Coastal)", {}, { owed: true }), { modifier: -10 }, "sail.js's own test carries the lore already");
  assert.deepEqual(f(bert, "skill", "Perception", {}, { notes: "listening for breakers" }), { modifier: -10 });
  const stranger = actor("Someone Ashore", { type: "npc" });
  assert.deepEqual(f(stranger, "skill", "Climb", {}), {});
});

test("on deck: a shot in fog is measured from where the tokens are, not from where a covered window still draws them", async () => {
  fresh(); const b = newBoat(); await setOut(b);
  Object.assign(rec(b).weather, { rain: "none", sight: "foggy" });
  // drawn: 10 yards apart; set down: 120 yards apart
  const at = (drawn, x) => ({ center: { x: drawn, y: 0 }, document: { x: drawn - 50, y: -50, width: 1, height: 1, _source: { x: x - 50, y: -50, width: 1, height: 1 } } });
  const me = at(0, 0), foe = at(500, 6000), was = [globalThis.canvas, game.user.targets, bert.getActiveTokens];
  Object.assign(globalThis, { canvas: { grid: { size: 100, distance: 2 } } });
  game.user.targets = new Set([foe]); bert.getActiveTokens = () => [me];
  const bow = { system: { attackType: "ranged", weaponGroup: { value: "bow" } } };
  try {
    assert.deepEqual(api.onDeck(bert, "weapon", "Bow", {}, { item: bow }).fields, { modifier: 0, slBonus: -2 });
    foe.document._source.x = 450;   // set down 10 yards off after all
    assert.deepEqual(api.onDeck(bert, "weapon", "Bow", {}, { item: bow }), {});
  } finally { [globalThis.canvas, game.user.targets, bert.getActiveTokens] = was; }
});

test("a test the DM dropped is not asked again behind another", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  Object.assign(rec(b).weather, { wind: "strong" }); rec(b).wind = "west"; rec(b).heading = "north";
  await api.act("campaign", { op: "shift", hours: 1 }, ctx(8));
  await rolls(ann1, PASS);                   // battened down in time; the gale then turns Bert's stomach
  assert.match(owed.find((e) => e.actorId === bert.id).why, /sea sickness, rough weather/);
  await MalusTests.dropOwed({ asker: "sail" });
  await api.act("campaign", { op: "sight", hazard: "rocks", at: 50, lookout: "Bert" }, ctx(8));
  await rolls(bert, PASS);
  const told = await rolls(ann1, PASS);
  assert.match(told, /She is past it\. Bert owes a Navigation test/);
});

test("a player quicker than the login that asked: their roll waits for the voyage's record", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  await api.act("campaign", { op: "shift" }, ctx(8));
  const kept = rec(b).st;
  rec(b).st = null;                          // the other window has not kept it yet
  const said = rolls(ann1, PASS);
  await new Promise((r) => setTimeout(r, 300));
  rec(b).st = kept;
  assert.match(await said, /makes \d+/);
  api.test.wait = 0;
  assert.match(await handler({ entry: { data: { boat: b.id, step: "tack" } }, actor: ann1, result: PASS }), /given up/);
  api.test.wait = 4000;
});

test("a strait: its current first, and SL off the helm; a new course on the way", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  assert.match(await api.act("campaign", { op: "shift", strait: "wild" }, ctx(8)), /Refused: strait is weak, average or dire/);
  await api.act("campaign", { op: "shift", strait: "weak", current: "west", hours: 1 }, ctx(8));
  assert.equal(owed[0].test.slBonus, -1);
  const told = await rolls(ann1, PASS);
  assert.match(told, /The current \(weak, Move 4\) carries her 3 miles to the west/);
  while (owed.length) await rolls(game.actors.get(owed[0].actorId), PASS);
  rec(b).until = 0;
  await api.act("campaign", { op: "shift", heading: "north", to: "Near Haven", miles: 30 }, ctx(9));
  assert.deepEqual([rec(b).heading, rec(b).to, rec(b).think.left], ["north", "Near Haven", 30]);
});

test("a day in a gale is an hour at a time; the DM's words and the push hold for all of it; it stops where the place should be", async () => {
  fresh(); const b = newBoat(); await setOut(b, { tiller: { name: "A hired sailor", skill: 60 }, lookout: "Anna", miles: 1000 }, 15); seasoned();
  Object.assign(rec(b).weather, { wind: "strong" }); rec(b).rough = [ann1.id, bert.id];
  const gale = await api.act("campaign", { op: "day", push: 1, lighthouse: true, bell: true }, ctx(15));
  assert.match(gale, /^A gale calls for a test every hour: each one here stands for 1 hour \(hours: N/);
  assert.equal(gale.match(/A gale calls/g).length, 1);
  assert.equal(asked.filter((x) => x.why === "handling the boat").length, 3);
  assert.equal(asked.filter((x) => x.why === "pushing for speed").length, 3, "a push named with the day is for each of its stretches");
  assert.match(gale, /Now pass \{hours: 3\}/);
  assert.deepEqual([owed[0].name, owed[0].test.skill, owed[0].test.slBonus], ["Bert Holt", "Navigation", 2], "the bell tower heard at dusk");
  fresh(); const c = newBoat(); await setOut(c, { miles: 30 }); seasoned();
  rec(c).left = 90;                          // truly far off still
  await api.act("campaign", { op: "day" }, ctx(8));
  const told = await rolls(ann1, PASS);
  assert.match(told, /They believe Far Haven should be in sight by now\. The truth, yours alone/);
  assert.match(told, /Now pass \{hours: 8\}/);
  assert.equal(rec(c).run, null, "what they do now is theirs to say");
  fresh(); const d = newBoat(); await setOut(d); seasoned();
  assert.match(await api.act("campaign", { op: "shift", seas: "maw" }, ctx(8)), /^These waters call for a test every Round: each one here stands for 1 hour/);
});

test("a navigator who is no player's character rolls unseen", async () => {
  fresh(); const b = newBoat(), pilot = actor("Old Pieter", { type: "npc", skills: { Navigation: [55] } });
  await setOut(b, { navigator: "Old Pieter" }, 19); seasoned();
  npc = [FAIL]; dice(5, 1);
  assert.match(await api.act("campaign", { op: "day" }, ctx(19)), /Old Pieter, the day's bearings: 71 against 45, -3 SL\. Yours alone: she is off course/);
  assert.equal(asked.at(-1).hidden, true);
  await api.act("campaign", { op: "shift", night: true, navigator: { name: "A pilot", skill: 40 } }, ctx(19));
  owed = []; asked = [];
  await api.act("campaign", { op: "day", again: true, close: true }, ctx(20, 0));
  while (owed.length) await rolls(game.actors.get(owed[0].actorId), PASS);
  rec(b).navDay = null; rec(b).until = 0;
  await api.act("campaign", { op: "day" }, ctx(20));
  assert.deepEqual([asked.at(-1).who, asked.at(-1).hidden], ["A pilot", true]);
  assert.ok(pilot);
});

test("a player who is away fails nothing: the sight is given again to whoever takes their place", async () => {
  fresh(); const b = newBoat(); await setOut(b, { lookout: "Bert" }); seasoned();
  away.add(bert.id);
  assert.match(await api.act("campaign", { op: "sight", hazard: "rocks" }, ctx(9)), /Bert's test could not be given \(their player is not in the game\)\. Ask the players who else keeps watch, then sail \{op: "sight", hazard: "rocks", at: 100, lookout: "<name>"\}/);
  away.clear();
  await api.act("campaign", { op: "sight", hazard: "rocks" }, ctx(9));
  away.add(ann1.id);
  assert.match(await rolls(bert, PASS), /Rocks, seen at 100 yards\. Anna's test could not be given .*who else takes the tiller, then sail \{op: "sight", hazard: "rocks", at: 100, tiller: "<name>"\}: nothing has happened yet/);
  assert.equal(b.system.status.wounds.value, 20);
  assert.match(await api.act("campaign", { op: "sight", hazard: "rocks", at: 100, tiller: { name: "A hired sailor", skill: 60 } }, ctx(9)), /Bert owes a test: Perception/);
  assert.match(await rolls(bert, PASS), /A hired sailor, steering clear: 21 against 45, \+2 SL\. She is past it/);
});

test("the weather counts once for everyone who tests in it: on deck by the panel, ashore of the record here", async () => {
  fresh(); const b = newBoat(); await setOut(b); seasoned();
  Object.assign(rec(b).weather, { rain: "heavy" });
  const master = actor("Red Olga", { type: "npc", skills: { "Sail (Coastal)": [50] } });
  await api.act("campaign", { op: "chase", quarry: b.name, pursuer: { name: "The Black Cog", move: 6, tiller: "Red Olga" }, distance: 40 }, ctx(9));
  assert.deepEqual(asked.map((x) => [x.who, x.modifier]), [["Anna Reed", 3], ["Red Olga", -10]], "Anna's -10 is added by onDeck when her test is set up");
  assert.ok(master);
});

test("a strait counts on every test at the tiller; a becalmed boat drifts onto a thing without her speed; a voyage closed in a whirlpool leaves no countdown", async () => {
  fresh(); const b = newBoat(); await setOut(b, { lookout: "Bert" }); seasoned();
  await api.act("campaign", { op: "shift", strait: "dire", hours: 1 }, ctx(8));
  await rolls(ann1, PASS);
  while (owed.length) await rolls(game.actors.get(owed[0].actorId), PASS);
  await api.act("campaign", { op: "sight", hazard: "flotsam" }, ctx(9));
  await rolls(bert, PASS);
  assert.equal(owed[0].test.slBonus, -3);
  rec(b).m = 0; dice(90);
  assert.match(await rolls(ann1, FAIL), /takes 3 Damage in the Hull/, "flotsam's 3 and no Move");
  await rolls(bert, PASS);
  await api.act("campaign", { op: "sight", hazard: "whirlpool" }, ctx(9));
  assert.equal(clocks.size, 1);
  await api.act("campaign", { op: "in", at: "the bottom of the sea" }, ctx(9));
  assert.equal(clocks.size, 0);
});

test("a strait's current can bring her in", async () => {
  fresh(); const b = newBoat(); await setOut(b, { miles: 10 }); seasoned();
  await api.act("campaign", { op: "shift", strait: "dire", hours: 1 }, ctx(8));
  const told = await rolls(ann1, PASS);
  assert.match(told, /The current \(dire, Move 16\) carries her 10 miles to the east\. Far Haven is reached/);
  assert.doesNotMatch(told, /makes/);
});

test("becalmed, battened down, and a leap of the calendar", async () => {
  fresh(); const b = newBoat(); await setOut(b, {}, 8, [1, 5, 1, 1, 1]); seasoned();
  rec(b).weather.wind = "doldrums";
  assert.match(await api.act("campaign", { op: "shift" }, ctx(8)), /is becalmed/);
  assert.equal(owed.length, 0, "no wind, no test");
  rec(b).weather.wind = "storm"; rec(b).until = 0; rec(b).rough = [ann1.id, bert.id];
  assert.match(await api.act("campaign", { op: "shift" }, ctx(8)), /getting the sails down in time/);
  assert.match(await rolls(ann1, FAIL), /a Critical Hit to them now.*battened down and driven/);
  while (owed.length) await rolls(game.actors.get(owed[0].actorId), PASS);
  dice();
  cards.length = 0;
  await api.act("campaign", { op: "shift" }, ctx(8, 400));
  assert.ok(cards.length < 40, `${cards.length} cards for a leap of 400 days`);
});
