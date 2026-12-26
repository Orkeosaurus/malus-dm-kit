// Tests for the Foundry half of big ships with a crew (sailing #132, Build 2; brief project-files/briefs/sailing.md):
// malus-narrator/ship.js and its parts against Foundry mocks. Signing on, jobs aboard, a Crew Test owed all at once and its
// sum, Fortune before it stands, days under way, stores, Mood and Morale, a week's Endeavour, a voyage in one roll, a
// broadside and who it strikes, loading, a chase of two crews, the panel's "My job aboard". The rules are
// ship-engine.test.mjs's; the real Foundry is the PC step's (dm-kit/build-test/sailing/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { asText } from "./chat-dice.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const load = (f) => import(pathToFileURL(path.join(M, f)).href);

// ---------------------------------------------------------------- a small Foundry
class Coll extends Array {
  get contents() { return [...this]; }
  get(id) { return this.find((d) => d.id === id); }
  getName(n) { return this.find((d) => d.name === n); }
}
function apply(obj, patch) {
  for (const [k, v] of Object.entries(patch)) {
    const parts = k.split("."), last = parts.at(-1);
    let o = obj;
    for (const p of parts.slice(0, -1)) o = o[p] ??= {};
    if (last.startsWith("-=")) delete o[last.slice(2)];
    else if (v && typeof v === "object" && !Array.isArray(v) && o[last] && typeof o[last] === "object") apply(o[last], v);
    else o[last] = v;
  }
}
let nextId = 1;
const id = (p) => `${p}${nextId++}`;
const skillItem = (n, [total, advances = 5]) => ({ id: id("i"), name: n, type: "skill", system: { advances: { value: advances }, total: { value: total } } });
function actor(name, { type = "character", owners = [], skills = {}, talents = [], tb = 3, w = 12, fortune = 0, system = {}, add = true } = {}) {
  const items = Coll.from([...Object.entries(skills).map(([n, x]) => skillItem(n, x)), ...talents.map((n) => ({ id: id("i"), name: n, type: "talent", system: {} }))]);
  const a = {
    id: id("a"), name, type, documentName: "Actor", flags: { world: {} }, items, mainArmLoc: "rArm",
    system: { details: { species: { value: "Human" } }, characteristics: { t: { bonus: tb, value: tb * 10 }, ag: { bonus: 3 }, s: { bonus: 3, value: 30 }, i: { value: 30 }, fel: { value: 30 } }, status: { wounds: { value: w, max: w }, fortune: { value: fortune } }, ...system },
    get itemTypes() { return { skill: this.items.filter((i) => i.type === "skill") }; },
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async update(p) { apply(this, p); },
    async createEmbeddedDocuments(_, list) { for (const x of list) this.items.push({ id: id("i"), ...x, async update(p) { apply(this, p); } }); },
    testUserPermission(u) { return owners.includes(u.id); },
    get hasPlayerOwner() { return owners.length > 0; },
    async addCondition() {}, hasCondition: () => false,
  };
  if (add) game.actors.push(a);
  return a;
}
const shipSheet = (name, { sail = 7, oars = null, t = 50, w = 90, man = 0, enc = 100, carries = 1000, minCrew = 20, length = 25, items = [] } = {}) => {
  const b = actor(name, { type: "vehicle", system: {
    details: { move: { sail: { value: sail, crew: minCrew }, oars: { value: oars, crew: 1 } }, man: { value: man }, size: { value: "enor" }, length: { value: length } },
    characteristics: { t: { value: t, bonus: Math.floor(t / 10) } }, status: { wounds: { value: w, max: w }, carries: { max: carries }, encumbrance: { current: enc } } } });
  b.items.push(...items);
  return b;
};
const pack = (packageName, type, docs) => ({ metadata: { packageName, type }, index: docs.map((d) => ({ _id: d.id, name: d.name, type: d.type })), getDocument: async (i) => docs.find((d) => d.id === i) });
const gun = (name, { range, damage, enc, crew, reload, group = "blackpowder", more = {} }) => ({ id: id("g"), name, type: "weapon", system: { range: { value: String(range) }, damage: { value: `+${damage}` }, encumbrance: { value: enc }, weaponGroup: { value: group },
  properties: { qualities: {}, flaws: { crewed: { value: crew }, reload: { value: reload } }, ...more } }, toObject() { return { name, type: "weapon", system: JSON.parse(JSON.stringify(this.system)) }; } });

const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true }, claude = { id: "cl", name: "Claude", isGM: true, active: true, isSelf: false };
const ann = { id: "u1", name: "Ann", isGM: false, active: true, isSelf: false }, bea = { id: "u2", name: "Bea", isGM: false, active: true, isSelf: false };
const cards = [], said = [], told = [], struck = [], sent = [];
globalThis.game = {
  user: gm, users: Object.assign(Coll.from([gm, claude, ann, bea]), { activeGM: gm }), actors: new Coll(), scenes: new Coll(), folders: new Coll(), journal: new Coll(), packs: [], items: new Coll(),
  settings: { get: () => "", register() {} }, socket: { on() {}, emit(ch, m) { sent.push(m); } }, i18n: { localize: (s) => s }, time: { worldTime: 0 },
  wfrp4e: { config: { systemEffects: {} }, tables: { findTable: (key) => ({ "shipboard-events": { results: [{ range: [-65, 0], description: "<b>Grim</b>: a grim thing" }, { range: [1, 150], description: "A <b>fair</b> thing, @UUID[a.b]{a calm} of [[/r 1d10]] hours" }] },
    "port-stay-events": { results: [{ range: [1, 21], description: "A thing in port" }] }, "quick-voyage": { results: [{ range: [0, 0], description: "Disastrous Voyage" }, { range: [1, 20], description: "A voyage" }] } })[key] } },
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
globalThis.clockDatabase = { values: () => [], addClock: async () => {}, update: async () => {}, delete: async () => {} };
globalThis.MalusFight = { harm: async (tok, amount, o) => { struck.push({ name: tok.name, amount, ...o }); return { lost: amount - 3, before: 12, after: 12 - (amount - 3), crits: [], notes: [] }; } };

let owed = [], away = new Set(), npc = [], asked = [];
const handlers = {}, PASS = { roll: 21, target: 45, sl: 2, ok: true }, FAIL = { roll: 74, target: 45, sl: -3, ok: false };
globalThis.MalusTests = {
  onResult(asker, fn) { handlers[asker] = fn; },
  tell: async (text) => { told.push(text); },
  playerAway: (a) => away.has(a.id),
  owed: ({ asker } = {}) => owed.filter((e) => !asker || e.asker === asker),
  dropOwed: async ({ id: i } = {}) => { const d = owed.filter((e) => !i || e.id === i); owed = owed.filter((e) => !d.includes(e)); return d; },
  rollNPC: async (a, spec) => { asked.push({ who: a?.name ?? spec.who, ...spec }); return { state: "rolled", result: npc.length ? npc.shift() : PASS }; },
  giveTest: async (a, spec) => {
    if (a.type !== "character") return MalusTests.rollNPC(a, spec);
    asked.push({ who: a.name, ...spec });
    if (away.has(a.id)) return { state: "away" };
    owed.push({ id: id("o"), actorId: a.id, name: a.name, asker: spec.asker, scope: spec.scope ?? null, space: "campaign", data: spec.data, why: spec.why });
    return { state: "owed", id: owed.at(-1).id };
  },
};
// a player rolls what they owe -> what comes back on the DM's line
async function rolls(a, result) {
  const e = owed.find((x) => x.actorId === a.id);
  assert.ok(e, `${a.name} owes a test`);
  owed = owed.filter((x) => x !== e);
  return handlers[e.asker]({ entry: e, actor: a, result });
}

game.packs.push(
  pack("wfrp4e-soc", "Actor", [actor("Sailor", { type: "npc", add: false, tb: 3, w: 12, skills: { Sail: [40], Row: [40], "Entertain (Singing)": [35] } }), actor("Officer", { type: "npc", add: false, w: 13, skills: { Leadership: [50], Navigation: [45], Sail: [55], "Ranged (Blackpowder)": [45] } })]),
  pack("wfrp4e-soc", "Item", [gun("Cannon (small)", { range: 50, damage: 10, enc: 30, crew: 2, reload: 4 }), gun("Cannon (medium)", { range: 75, damage: 14, enc: 50, crew: 3, reload: 5 }), gun("Swivel Gun", { range: 30, damage: 14, enc: 5, crew: 1, reload: 3 }), gun("Ballista", { range: 100, damage: 12, enc: 20, crew: 2, reload: 3, group: "crossbow" }), gun("Mortar", { range: 100, damage: 0, enc: 50, crew: 3, reload: 4 })]));
const api = (await load("sail.js")).initSail(), ship = globalThis.MalusShip, SH = await load("ship.js"), D = await load("ship-days.js");
api.test.wait = 0;
api.test.hold = 30;
const H = 3600, DAY = 24 * H;
const anna = actor("Anna Reed", { owners: ["u1"], fortune: 1, skills: { "Sail (Coastal)": [45], Perception: [40], Leadership: [35, 0], "Ranged (Blackpowder)": [50] } });
const bert = actor("Bert Holt", { owners: ["u2"], skills: { Navigation: [40], Leadership: [55], Haggle: [50] } });
const ctx = (hour, day = 0) => { game.time.worldTime = day * DAY + hour * H; return { now: game.time.worldTime, S: DAY, sph: H, off: 0, season: "summer", pcs: [anna, bert] }; };
const act = (args, at = ctx(8)) => api.act("campaign", args, at);
const dice = (...list) => { api.test.dice.length = 0; api.test.dice.push(...list); };
const rec = (b) => b.flags.world.malusShip, trip = (b) => b.flags.world.malusVoyage, secret = () => cards.filter((c) => c.whisper).map((c) => c.content);
function fresh() {
  owed = []; away = new Set(); npc = []; asked = []; journal.flags = {}; dice();
  for (const x of [cards, said, told, struck, sent]) x.length = 0;
  for (const a of [anna, bert]) { a.flags.world = { malusSea: { used: true, sick: null, bare: null } }; a.system.status.fortune.value = 0; }
  for (const b of game.actors.filter((x) => x.type === "vehicle")) b.flags.world = {};
}
let n = 0;
async function crewed({ crew = "20 Sailor, 2 Officer", jobs = { Anna: "Helm", Bert: "Captain" }, ...more } = {}) {
  const b = shipSheet(`Carrack ${++n}`, more);
  const line = await act({ op: "crew", boat: b.name, crew, jobs });
  assert.doesNotMatch(line, /^Refused/, line);
  return b;
}
const calm = [1, 5, 1, 2, 1];   // dry, mild, clear, a light breeze from the west, behind her
async function atSea(b, more = {}) {
  dice(...calm, 9);   // the last: days to the first event
  const line = await act({ op: "out", boat: b.name, to: "Far Haven", miles: 900, heading: "east", ...more });
  assert.doesNotMatch(line, /^Refused/, line);
  dice();
  return line;
}

// ---------------------------------------------------------------- signing on
test("a crew signs on: her hands from the book's profiles, the party aboard, jobs by their word", async () => {
  fresh();
  const b = shipSheet("Osprey");
  assert.match(await act({ op: "crew", boat: "Osprey" }), /Refused: Osprey has no crew signed on: crew: "20 Sailor/);
  assert.match(await act({ op: "crew", boat: "Osprey", crew: "20 Merfolk" }), /Refused: no sheet and no book's profile is called "Merfolk"/);
  const line = await act({ op: "crew", boat: "Osprey", crew: "20 Sailors, 2 Officer" });
  assert.match(line, /Osprey's crew: 20 Sailor and 2 Officer\./);
  assert.match(line, /No job yet: Anna and Bert/);
  assert.match(line, /Morale 75, a contented crew/);
  assert.match(line, /She sails by Crew Tests now/);
  assert.deepEqual(rec(b).kinds.map((k) => [k.name, k.n, k.officer, k.w]), [["Sailor", 20, false, 12], ["Officer", 2, true, 13]]);
  assert.match(await act({ op: "crew", jobs: { Anna: "Navigator, Helm" } }), /Refused: Anna cannot be Navigator|Jobs: Anna/);
  assert.match(await act({ op: "crew", jobs: { Anna: "Surgeon" } }), /Refused: Anna cannot be Surgeon: nobody tries Heal untrained/);
  assert.match(await act({ op: "crew", jobs: { Anna: "Helm", Bert: ["Captain", "Navigator"] } }), /Jobs: Anna Helm, Bert Captain and Navigator/);
  assert.match(await act({ op: "crew", jobs: { Bert: ["Captain", "Navigator", "Lookout"] } }), /Refused: Bert can hold two jobs at the most/);
  assert.match(await act({ op: "crew", jobs: { Bert: "Admiral" } }), /Refused: "Admiral" is no job aboard: Captain, Helm/);
  assert.match(await act({ op: "crew", more: "3 Sailor", lost: 5 }), /Lost from the crew: 5 Sailor\..*18 Sailor/s);
  assert.match(await act({ op: "crew", crew: "none" }), /paid off: she is handled as a small boat again/);
  assert.equal(rec(b), undefined);
});

test("a hand with no profile goes by the skill the DM gives; an NPC aboard has a job too", async () => {
  fresh();
  const b = await crewed({ crew: [{ name: "Corsair", n: 15, skill: 48, jobs: ["helm", "deckhand", "gunner"] }], jobs: { "Old Hans": { jobs: "Captain", skill: 60 } } });
  assert.deepEqual(Object.keys(rec(b).kinds[0].jobs), ["helm", "deckhand", "gunner"]);
  assert.deepEqual(rec(b).people.map((p) => [p.name, p.skill, p.roles]), [["Anna", null, []], ["Bert", null, []], ["Old Hans", 60, ["captain"]]]);
});

// ---------------------------------------------------------------- the Crew Test
test("a Crew Test: every player's part is owed at once, the crew does the rest, and the sum stands when the last has rolled", async () => {
  fresh();
  const b = await crewed();
  dice(33, 51, 29);   // the crew's own rolls, by its best hand at each job
  const line = await act({ op: "test", kind: "manoeuvre", why: "coming about under their guns" });
  assert.match(line, /Bert and Anna owe their parts of the Crew Test/);
  assert.deepEqual(owed.map((e) => [e.name, e.scope, e.data.role]), [["Bert Holt", "crew:captain", "captain"], ["Anna Reed", "crew:helm", "helm"]]);
  assert.deepEqual(asked.map((x) => [x.skill, x.difficulty]), [["Leadership", "challenging"], ["Sail (Coastal)", "challenging"]]);
  assert.match(cards.at(-1).content, /the crew's part: Navigator 33 against 45, \+1 SL, Deckhand 51 against 55, 0 SL and Chantyman 29 against 35, \+1 SL/);
  assert.match(await act({ op: "test", kind: "manoeuvre" }), /Refused: .*has a Crew Test on already, waiting for Bert and Anna/);
  assert.deepEqual(await rolls(bert, PASS), { quiet: true }, "nobody hears of a sum before it is one");
  const sum = await rolls(anna, { ...PASS, sl: 3 });
  assert.match(sum, /^Carrack \d+, Boat Handling for Manoeuvres: /);
  assert.match(sum, /Anna, Helm \+3 \(counts double: \+6\)/, "the Helm is the vital job of a Manoeuvre");
  assert.match(sum, /SL in all, a success/);
  assert.equal(b.flags.world.malusCrewTest, undefined);
});

// Fortune is spent in the roller's own window
const spends = (user, test) => { game.user = user; try { return ship.takes(test); } finally { game.user = gm; } };
test("someone failed and has Fortune: the sum waits, a reroll takes the place of the roll, and then it stands", async () => {
  fresh();
  anna.system.status.fortune.value = 1;
  const b = await crewed();
  await act({ op: "test", kind: "manoeuvre" });
  await rolls(bert, PASS);
  assert.deepEqual(await rolls(anna, FAIL), { quiet: true });
  assert.ok(b.flags.world.malusCrewTest.due > 0, "held for her");
  assert.equal(globalThis.MalusTable.state().held, "a Crew Test's sum", "the table does not change hands meanwhile (#135)");
  assert.match(await act({ op: "test", kind: "chase" }), /Refused: everyone has rolled .* its sum stands in a few seconds/);
  assert.equal(ship.takes({ actor: anna, context: {}, skill: { name: "Sail (Coastal)" }, result: { SL: "+4" } }), false, "a plain roll goes to the DM as ever");
  anna.system.status.fortune.value = 0;
  assert.equal(spends(bea, { actor: anna, context: { fortuneUsedReroll: true }, skill: { name: "Sail (Coastal)" }, result: { SL: "+6", roll: 2, outcome: "success" } }), true, "sent, and not counted: it is not hers");
  assert.equal(spends(ann, { actor: anna, context: { fortuneUsedReroll: true }, skill: { name: "Sail (Coastal)" }, result: { SL: "+4", roll: 12, outcome: "success" } }), true);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(told.length, 1);
  assert.match(told[0], /^\[Crew Test, from the DM Helper: .*Anna, Helm \+4 \(counts double: \+8\).*a success\. Already done by code/);
  assert.equal(b.flags.world.malusCrewTest, undefined);
  assert.equal(ship.takes({ actor: anna, context: { fortuneUsedReroll: true }, result: {} }), false, "too late");
  assert.equal(globalThis.MalusTable.state().held, null);
});

test("Fortune spent while the others still roll counts as well; with nothing failed the sum waits half as long for a last +1 SL", async () => {
  fresh();
  anna.system.status.fortune.value = 1;
  await crewed();
  await act({ op: "test", kind: "manoeuvre" });
  await rolls(anna, FAIL);
  anna.system.status.fortune.value = 0;
  assert.equal(spends(ann, { actor: anna, context: { fortuneUsedReroll: true }, skill: { name: "Sail (Coastal)" }, result: { SL: "+1", roll: 31, outcome: "success" } }), true);
  await new Promise((r) => setTimeout(r, 20));
  assert.match(await rolls(bert, PASS), /Anna, Helm \+1 \(counts double: \+2\)/);
  const b = await crewed({ jobs: { Anna: "Helm", Bert: "none" } });
  anna.system.status.fortune.value = 1;
  await act({ op: "test", boat: b.name, kind: "manoeuvre" });
  const t = Date.now();
  assert.deepEqual(await rolls(anna, { ...PASS, sl: 3 }), { quiet: true });
  const left = b.flags.world.malusCrewTest.due - t;
  assert.ok(left >= 10 && left <= 25, `half of 30: ${left}`);
  spends(ann, { actor: anna, context: { fortuneUsedAddSL: true }, skill: { name: "Sail (Coastal)" }, result: { SL: "+4", roll: 21, outcome: "success" } });
  await new Promise((r) => setTimeout(r, 120));
  assert.match(told.at(-1), /Anna, Helm \+4 \(counts double: \+8\)/);
});

test("nobody spends anything: the sum stands by itself when the time is over", async () => {
  fresh();
  anna.system.status.fortune.value = 1;
  await crewed();
  await act({ op: "test", kind: "manoeuvre" });
  await rolls(bert, FAIL);
  await rolls(anna, FAIL);
  await new Promise((r) => setTimeout(r, 150));
  assert.match(told[0], /Anna, Helm -3 \(counts double: -6\)/);
});

test("a player who is away, or who will not roll: the crew does that part", async () => {
  fresh();
  await crewed();
  away.add(anna.id);
  assert.match(await act({ op: "test", kind: "manoeuvre" }), /Bert owes a part of the Crew Test.*Anna is not in: the crew does that part/);
  away.clear();
  const line = await act({ op: "test", without: "Bert" });
  assert.match(line, /the crew, Captain/);
  assert.equal(owed.length, 0);
  assert.match(await act({ op: "test", without: "Bert" }), /Refused: no Crew Test is waiting for anyone/);
});

test("two jobs in one test: both parts from the same player, one after the other, each two steps harder", async () => {
  fresh();
  await crewed({ jobs: { Anna: ["Helm", "Lookout"], Bert: ["Captain", "Navigator"] } });
  await act({ op: "test", kind: "progress" });
  assert.equal(owed.filter((e) => e.actorId === bert.id).length, 1);
  assert.equal(asked.find((x) => x.who === "Bert Holt").difficulty, "hard", "two steps above Challenging");
  await rolls(bert, PASS);
  assert.deepEqual(owed.filter((e) => e.actorId === bert.id).map((e) => e.data.role), ["navigator"]);
});

test("short hands, Morale and a saboteur count on the sum; hard going wears Morale down", async () => {
  fresh();
  const b = await crewed({ crew: "9 Sailor, 1 Officer", jobs: { Bert: "Navigator" } });
  await act({ op: "morale", set: 40 });
  dice(60, 60);
  const line = await act({ op: "test", kind: "hard", saboteur: 2 });
  assert.match(line, /Bert owes a part/);
  const sum = await rolls(bert, { ...FAIL, sl: -9 });
  assert.match(sum, /short hands -\d/);
  assert.match(sum, /someone aboard works against it -2/);
  assert.ok(cards.some((c) => /something is amiss -2/.test(c.content)) && !cards.some((c) => /works against/.test(c.content)), "the table reads that something is wrong, not what");
  assert.match(sum, /Morale falls by \d+, to \d+/);
  assert.ok(rec(b).morale < 40);
});

// ---------------------------------------------------------------- a voyage with a crew
test("a crewed ship sets out without a tiller or a navigator named, and what is secret stays the DM's", async () => {
  fresh();
  const b = await crewed();
  const line = await atSea(b);
  assert.match(line, /puts out for Far Haven, 900 miles to the east, sailed by her crew\./);
  assert.match(line, /Her days go by sail \{op: "day", days: N\}/);
  assert.deepEqual(trip(b).aboard, [anna.id, bert.id]);
  assert.equal(rec(b).event.next, 9);
  assert.ok(secret().some((c) => /days at sea to the next Shipboard Event/.test(c)));
  assert.ok(cards.filter((c) => !c.whisper).every((c) => !/Mood|Event/.test(c.content)));
  assert.deepEqual(rec(b).mood, { did: [], other: 0 });
});

test("the day she puts out counts with Manann by itself, and only the DM hears of it", async () => {
  fresh();
  const b = await crewed();
  b.items.push({ id: "ban", name: "Bananas", type: "cargo", system: {} });
  dice(...calm, 9);
  await act({ op: "out", boat: b.name, to: "Far Haven", miles: 900, heading: "east" }, { ...ctx(8), weekday: "Festag", monthDay: 13, moon: "Full Moon" });
  assert.deepEqual(rec(b).mood.did.map((d) => d.key).sort(), ["bananas aboard", "full moon", "sailed on a Festag", "sailed on the 13th"]);
  assert.ok(cards.filter((c) => /Mood/.test(c.content)).every((c) => c.whisper));
});

test("a shift of a crewed ship is one Crew Test, and tires nobody by name; the bearings are the DM's alone", async () => {
  fresh();
  const b = await crewed();
  await atSea(b);
  const line = await act({ op: "shift" });
  assert.match(line, /Bert and Anna owe their parts of the Crew Test: handling the boat\. The stretch goes on/);
  await rolls(bert, PASS);
  const out = await rolls(anna, PASS);
  assert.match(out, /miles in 8 hours/);
  assert.match(out, /Bert, Captain \+2 \(counts double: \+4\)/, "progress: the Captain is the vital job");
  assert.doesNotMatch(out, /Endurance/);
  assert.equal(owed.length, 0);
});

test("a run of days: one test for the way made, the days go by with stores and the count, and it stops at an event", async () => {
  fresh();
  const b = await crewed();
  await act({ op: "stores", barrels: 20, tack: 1000 });
  await atSea(b, { miles: 9000 });
  const line = await act({ op: "day", days: 6 });
  assert.match(line, /Crew Test: making way for Far Haven\. The days go on when it is in/);
  assert.equal(trip(b).left, 9000, "nothing moves before the rolls");
  const wind = [];
  for (let i = 0; i < 40; i++) wind.push(5);   // no change of the wind; a plain day's weather
  await rolls(bert, PASS);
  dice(...wind);
  const out = await rolls(anna, PASS);
  assert.match(out, /is 6 days on: \d+ miles made\./);
  assert.match(out, /Now pass \{hours: 144\}/);
  assert.match(out, /owe[s]? .*of the Crew Test: the day's bearings\. Say nothing of how it went/);
  assert.equal(rec(b).port, 6);
  assert.equal(rec(b).stores.water, 20 * 32 - 6 * 24, "a gallon a head a day");
  assert.equal(rec(b).event.gone, 6);
  assert.equal(cards.filter((c) => /Dawn, day/.test(c.content)).length, 1, "all the weather on one card");
  assert.match(await act({ op: "day", days: 6 }, ctx(8, 6)), /Refused: Bert.* still owes? a test/);
});

test("the count runs out: the event comes to the DM alone, and the rest of the days wait", async () => {
  fresh();
  const b = await crewed({ jobs: { "Old Hans": { jobs: "Captain", skill: 60 } } });
  await atSea(b, { miles: 9000 });
  b.flags.world.malusShip.event = { next: 3, gone: 1 };
  b.flags.world.malusShip.people = b.flags.world.malusShip.people.filter((p) => !p.id);   // nobody of the party has a part
  const line = await act({ op: "day", days: 5 });
  assert.match(line, /is 2 days on: .*\(5 days asked for: something comes first\)/);
  assert.match(line, /A SHIPBOARD EVENT, yours alone \(5\): (?:A fair thing, a calm of 1d10 hours|Grim: a grim thing)/);
  assert.ok(secret().some((c) => /Shipboard Events, 5/.test(c)));
  assert.ok(cards.filter((c) => !c.whisper).every((c) => !/Shipboard Events/.test(c.content)));
  assert.equal(rec(b).event.gone, 0, "the next count begins");
});

test("a gale: the crew battens down once, whatever is asked for, and she is driven while it blows", async () => {
  fresh();
  const b = await crewed({ jobs: { "Old Hans": { jobs: "Captain", skill: 60 } } });
  b.flags.world.malusShip.people = b.flags.world.malusShip.people.filter((p) => !p.id);
  await atSea(b, { miles: 9000 });
  trip(b).weather.wind = "storm";
  dice(...Array(60).fill(5));
  const line = await act({ op: "day", days: 2 });
  assert.equal(line.match(/Batten Down/g)?.length, 1, line);
  assert.match(line, /Day 1: battened down, driven \d+(\.\d)? miles\./);
  assert.doesNotMatch(line, /making way|for Progress/);
  assert.match(line, /is 2 days on/);
});

test("landfall in the middle of a day stops there, and the clock is told the hours; stores that run out stop them too", async () => {
  fresh();
  const b = await crewed({ jobs: { "Old Hans": { jobs: "Captain", skill: 60 } } });
  b.flags.world.malusShip.people = b.flags.world.malusShip.people.filter((p) => !p.id);
  await atSea(b, { miles: 200 });
  dice(99, 99, 99, 99);   // the crew's own part is poor: near her plain speed
  const line = await act({ op: "day", days: 5 });
  assert.match(line, /Far Haven is reached: tell the landfall/);
  assert.match(line, /Now pass \{hours: \d+/);
  assert.doesNotMatch(line, /bearings/);
  const c = await crewed({ jobs: {} });
  c.flags.world.malusShip.people = [];
  await act({ op: "stores", boat: c.name, water: 24 * 2, tack: 500 });
  delete b.flags.world.malusVoyage;
  await atSea(c, { miles: 9000 });
  const dry = await act({ op: "day", days: 9 });
  assert.match(dry, /Stores are running low: water for|There is not water for everyone/);
});

test("rocks ahead of a big ship: the watch and the helm are the crew's, and what is there is on no player's window", async () => {
  fresh();
  const b = await crewed({ jobs: { Anna: "Lookout", Bert: "Captain" } });
  await atSea(b);
  assert.match(await act({ op: "sight", hazard: "rocks", at: 50 }), /Anna owes a part of the Crew Test: Perception, keeping watch ahead \(50 yards off rocks\)\. Say nothing/);
  assert.equal(owed[0].why, "keeping watch ahead (Lookout)");
  const seen = await rolls(anna, PASS);
  assert.match(seen, /Rocks, seen at 50 yards\. Bert owes a part of the Crew Test: Manoeuvre, to steer clear/);
  const past = await rolls(bert, PASS);
  assert.match(past, /She is past it\. Bert.* owe.* of the Crew Test: finding the course again\. Say nothing of how it went/);
});

test("a week at sea: Morale by what was true of it, and one Endeavour for each player", async () => {
  fresh();
  const b = await crewed({ jobs: { "Old Hans": { jobs: "Captain", skill: 60 }, Bert: "none" } });
  await atSea(b, { miles: 9000 });
  Object.assign(b.flags.world.malusShip.week, { days: 7, food: "tack" });
  b.flags.world.malusShip.event = { next: 9, gone: 0 };
  const line = await act({ op: "day", days: 3 });
  assert.match(line, /A week at sea\. Morale: sail \{op: "morale", was: \[/);
  assert.deepEqual(rec(b).endeavour, [anna.id, bert.id]);
  owed = [];
  assert.match(await act({ op: "morale" }), /Refused: what was true of the crew's week\?/);
  assert.match(await act({ op: "morale", was: ["free beer"] }), /Refused: "free beer" is not on the book's list/);
  dice(2, 3, 4, 5, 6, 7, 8, 9);
  const m = await act({ op: "morale", was: ["regular pay"] });
  assert.match(m, /The week's Morale: .*regular pay \+\d+/);
  assert.match(m, /Morale \d+/);
  assert.equal(rec(b).week.days, 0);
});

test("stores: what is aboard, for how long, and the words when it runs low", async () => {
  fresh();
  const b = await crewed();
  assert.match(await act({ op: "stores" }), /has no stores counted.*24 aboard drink a gallon/);
  assert.match(await act({ op: "stores", water: 96, preserves: 240 }), /96 gallons of water, 0 rations of hard tack, 240 of preserves.*4 days for 24 aboard, water first/);
  await act({ op: "stores", spoiled: 50 });
  assert.equal(rec(b).stores.water, 48);
});

test("Manann's Mood: each thing counts once, only the DM hears, and it is never on a card the players see", async () => {
  fresh();
  const b = await crewed();
  assert.match(await act({ op: "mood", did: ["whistling"] }), /Refused: "whistling" is not on the book's list: Stromfels' folk thwarted/);
  dice(7);
  assert.match(await act({ op: "mood", did: ["birth caul aboard"] }), /Now: birth caul aboard [+]\d+/);
  assert.match(await act({ op: "mood", did: ["hat overboard"] }), /hat overboard -\d+\. All of it: birth caul aboard/);
  assert.match(await act({ op: "mood", did: ["hat overboard"] }), /Counted already, or bettered: hat overboard/);
  dice();
  await act({ op: "mood", change: "-2d10", why: "a gull shot" });
  assert.equal(rec(b).mood.other, -10);
  assert.ok(cards.filter((c) => /Mood/.test(c.content)).every((c) => c.whisper));
});

test("shore leave: a d100 a hand against Morale's row; a voyage in one roll takes its toll", async () => {
  fresh();
  const b = await crewed();
  await act({ op: "morale", set: 20 });
  dice(1, 2, 90);
  assert.match(await act({ op: "leave", given: true }), /shore leave granted\. (Lost from the crew: \d+ Sailor|They all come back)/);
  assert.match(await act({ op: "leave" }), /Refused: given: true or false/);
  await act({ op: "crew", crew: "20 Sailor, 2 Officer", jobs: { Bert: "Navigator" } });
  dice(99, 99);
  const q = await act({ op: "quick", to: "Far Haven", miles: 900 });
  assert.match(q, /Bert owes a part of the Crew Test: Hard Going/);
  const w = b.system.status.wounds.value;
  dice(5, 1);
  const out = await rolls(bert, { ...FAIL, sl: -9 });
  assert.match(out, /is \d+(\.\d)? days to Far Haven\. Yours alone, -?\d+ on Quick Voyage: (Disastrous Voyage|A voyage)/);
  assert.match(out, /Now pass \{days: \d+\}/);
  assert.ok(b.system.status.wounds.value <= w);
});

test("Endeavours of a week at sea: teaching the crew is two tests of the teacher's own; a trade is three", async () => {
  fresh();
  const b = await crewed();
  assert.match(await act({ op: "week", who: "Anna", do: "train", skill: "Sail" }), /Refused: Anna has no Endeavour open/);
  b.flags.world.malusShip.endeavour = [anna.id, bert.id];
  assert.match(await act({ op: "week", who: "Anna", do: "train", skill: "Sail" }), /^Anna owes a Leadership test: teaching the crew/);
  assert.match(await rolls(anna, PASS), /Next: Anna owes a Sail \(Coastal\) test: showing them Sail \(Coastal\)/);
  const taught = await rolls(anna, PASS);
  assert.match(taught, /The crew's Sail is 2 better from now on.*44 shillings/);
  assert.equal(rec(b).trained.Sail, 2);
  assert.match(await act({ op: "test", kind: "manoeuvre", without: undefined }), /owe/);
  assert.match(cards.at(-1).content, /Deckhand \d+ against 57/, "an Officer's Sail 55, and what they were taught");
  await act({ op: "test", without: "all" });
  assert.match(await act({ op: "week", who: "Bert", do: "trade", put: 100 }), /^Bert owes a Haggle test: a trade on the way, try 1 of 3/);
  await rolls(bert, { ...PASS, sl: 6 });
  await rolls(bert, { ...PASS, sl: 6 });
  assert.match(await rolls(bert, PASS), /14 of 10 SL in three tries: of 100 GC put in, 110 come back/);
  assert.deepEqual(rec(b).endeavour, []);
});

test("coming in: the port's own event is the DM's, and the days since a port start again", async () => {
  fresh();
  const b = await crewed();
  await atSea(b);
  b.flags.world.malusShip.port = 12;
  const line = await act({ op: "in", at: "Far Haven" });
  assert.match(line, /Within 10 hours of docking, yours alone \(\d+ on Port Stay Events\): A thing in port/);
  assert.match(line, /Does the captain grant the crew shore leave\?/);
  assert.equal(rec(b).port, 0);
  assert.equal(trip(b), undefined);
});

// ---------------------------------------------------------------- the guns
test("the guns: each on a side of her, on her sheet for its weight; too many on one side slows her", async () => {
  fresh();
  const b = await crewed();
  assert.match(await act({ op: "guns" }), /mounts no guns: set:/);
  assert.match(await act({ op: "guns", set: ["4 Cannon (medium)"] }), /Refused: "Cannon": which way|Refused: .*which way does it point/);
  assert.match(await act({ op: "guns", set: ["2 Culverin port"] }), /Refused: no book of ours has a gun called "Culverin"/);
  assert.match(await act({ op: "guns", set: ["6 Cannon (medium) port", "Swivel Gun any"] }), /6 Cannon \(medium\) to port, 1 Swivel Gun that bear any way.*Too much of it on one side: -1 Move/);
  assert.equal(rec(b).guns.length, 7);
  assert.equal(b.items.find((i) => i.name === "Cannon (medium)").system.quantity.value, 6);
  assert.equal(api.hullOf(b, "sail").m, 6);
  assert.doesNotMatch(await act({ op: "guns", ballast: true }), /Too much/);
  assert.equal(api.hullOf(b, "sail").m, 7);
});

test("a broadside: one test, every gun that bears hits a part of its own, and is empty until it is loaded", async () => {
  fresh();
  const b = await crewed({ jobs: { Anna: "Gunner" } }), foe = await crewed({ crew: "10 Sailor", jobs: {} });
  await act({ op: "guns", boat: b.name, set: ["3 Cannon (medium) port", "2 Cannon (medium) starboard"], ballast: true });
  assert.match(await act({ op: "battery", boat: b.name, at: foe.name, yards: 60 }), /Refused: on which side of/);
  assert.match(await act({ op: "battery", boat: b.name, at: foe.name, yards: 500, side: "port" }), /out of reach of every gun to port/);
  dice(50, 50, 50, 50, 50, 50);
  const line = await act({ op: "battery", boat: b.name, at: foe.name, yards: 60, side: "port" });
  assert.match(line, /3 Cannon \(medium\) bear on .*, 60 yards off \(the Gunner's roll at \+60 for the range and her size\)/);
  assert.deepEqual([asked.at(-1).skill, asked.at(-1).modifier], ["Ranged (Blackpowder)", 60]);
  dice(30, 33, 5, 1);   // hull, a double in the hull, a hand on deck: the first of them
  const sum = await rolls(anna, { ...PASS, sl: 5 });
  assert.match(sum, /Every gun hits/);
  assert.match(sum, /Critical Hits to draw, one each: `table \{name: "Critical Hits - Hull"\}`/);
  assert.match(sum, /1 Sailor of .*'s crew is down and out of it \(9 hands left\)/);
  assert.ok(foe.system.status.wounds.value < 90);
  assert.equal(rec(b).guns.filter((g) => g.load > 0).length, 3);
  assert.match(await act({ op: "battery", boat: b.name, at: foe.name, yards: 60, side: "port" }), /Refused: the guns to port are not loaded yet/);
  assert.match(await act({ op: "load", boat: b.name, rounds: 2 }), /2 Rounds of loading \(\+2, \+2 SL\)\. Still to load: 3 Cannon \(medium\) \(1 SL more\)/);
  assert.match(await act({ op: "load", boat: b.name }), /A Round of loading.*Every gun is loaded/);
});

test("what is fired counts: the units die on a ball's Damage, the ball's burst on deck, a swivel gun's bullets in the hull", async () => {
  fresh();
  const b = await crewed({ jobs: { Anna: "Gunner" } }), foe = await crewed({ crew: "10 Sailor", jobs: {} });
  await act({ op: "guns", boat: b.name, set: ["Cannon (medium) port", "Swivel Gun starboard", "Mortar bow"], ballast: true });
  await act({ op: "battery", boat: b.name, at: foe.name, yards: 60, side: "port" });
  dice(5, 1);   // a hand on deck
  const line = await rolls(anna, { ...PASS, roll: 27, sl: 4 });
  const sl = Number(/: ([+-]\d+) SL in all/.exec(line)[1]), hit = 14 + sl + 7;
  assert.match(line, new RegExp(`Everyone else within 2 yards of it on deck is struck as well, yours to say how many: sail \\{op: "struck", boat: "${foe.name}", n, damage: ${hit}\\}`));
  assert.ok(cards.some((c) => c.content.includes(`5 Crew, ${hit} Damage`)), "14, the test's SL and the 7 of her roll");
  assert.match(await act({ op: "battery", boat: b.name, at: foe.name, yards: 20, side: "starboard", shot: "grapeshot" }), /Refused: none of these guns fires "grapeshot": each takes its own/);
  await act({ op: "battery", boat: b.name, at: foe.name, yards: 20, side: "starboard" });
  dice(50);
  const was = foe.system.status.wounds.value, swivel = await rolls(anna, { ...PASS, sl: 5 });
  assert.match(swivel, /in the Hull/);
  assert.match(swivel, /Critical Hits to draw/, "Impale: any round ten");
  assert.ok(foe.system.status.wounds.value < was, "artillery, however small");
  await act({ op: "battery", boat: b.name, at: foe.name, yards: 80, side: "bow" });
  dice(70);
  assert.match(await rolls(anna, { ...PASS, sl: 5 }), /in the Fixtures.* Everyone else within 5 yards of it on deck is struck as well/);
});

test("ballistas are another Skill's: a battery of their own, which anyone may shoot; Engineering serves powder", async () => {
  fresh();
  const b = await crewed({ jobs: {} }), foe = shipSheet("Prey");
  assert.match(await act({ op: "crew", boat: b.name, jobs: { Bert: "Gunner" } }), /Refused: Bert cannot be Gunner: nobody tries Ranged \(Blackpowder\) or Ranged \(Engineering\) untrained/);
  await act({ op: "guns", boat: b.name, set: ["2 Cannon (medium) port", "Ballista port"], ballast: true });
  bert.system.characteristics.bs = { value: 33 };
  assert.match(await act({ op: "crew", boat: b.name, jobs: { Bert: "Gunner" } }), /Bert Gunner/, "a ballista is anyone's");
  const line = await act({ op: "battery", boat: b.name, at: "Prey", yards: 60, side: "port" });
  assert.match(line, /^2 Cannon \(medium\) bear on Prey.*Her 1 Ballista: another Skill's work, a battery of its own \(with: "Ballista"\)/);
  assert.equal(owed.length, 0, "he cannot serve powder: the crew's own Gunner does");
  assert.match(line, /the crew, Gunner/);
  await act({ op: "battery", boat: b.name, at: "Prey", yards: 60, side: "port", with: "ballista" });
  assert.deepEqual([owed[0].name, asked.at(-1).skill, asked.at(-1).modifier], ["Bert Holt", "Ranged (Crossbow)", 60]);
  await rolls(bert, PASS);
  assert.match(await act({ op: "load", boat: b.name, rounds: 9 }), /of loading .*of loading .*Every gun is loaded/, "each kind by its own hands");
  delete bert.system.characteristics.bs;
});

test("a Dwarf steamship: turrets that bear any way, a sealed hull with nobody on deck, an engine among her fixtures", async () => {
  fresh();
  const b = await crewed({ jobs: { Anna: "Gunner" } }), foe = shipSheet("Ironclad");
  foe._stats = { compendiumSource: "Compendium.wfrp4e-dwarfs.actors.Actor.x" };
  await act({ op: "crew", boat: "Ironclad", crew: "10 Sailor", party: false });
  assert.match(await act({ op: "guns", boat: "Ironclad", set: ["2 Cannon (medium)"] }), /2 Cannon \(medium\) that bear any way/);
  assert.deepEqual(rec(foe).guns.map((g) => g.facing), ["any", "any"]);
  assert.match(await act({ op: "crew", boat: "Ironclad" }), /She is sealed: nobody is exposed on her deck/);
  await act({ op: "guns", boat: b.name, set: ["2 Cannon (medium) port"] });
  dice();
  await act({ op: "battery", boat: b.name, at: "Ironclad", yards: 60, side: "port" });
  dice(5, 66);   // where a hand would be, and her fixtures on a double
  const line = await rolls(anna, { ...PASS, sl: 5 });
  assert.match(line, /in the Hull, \d+ in the Fixtures/);
  assert.match(line, /`table \{name: "Steam Malfunction"\}` too/);
  assert.equal(rec(foe).kinds[0].n, 10, "nobody struck");
  await act({ op: "load", boat: b.name, rounds: 3 });
  await act({ op: "battery", boat: b.name, at: "Ironclad", yards: 40, side: "port", shot: "grapeshot" });
  assert.match(await rolls(anna, { ...PASS, sl: 5 }), /shot that sweeps a deck finds nobody/);
  assert.equal(rec(foe).kinds[0].n, 10);
  assert.match(await act({ op: "guns", boat: b.name, set: ["2 Cannon (medium)"] }), /Refused: "2 Cannon \(medium\)": which way does it point/, "an open ship's guns point somewhere");
  await act({ op: "crew", boat: b.name, sealed: true });
  assert.match(await act({ op: "crew", boat: b.name }), /She is sealed/, "or by the DM's word");
});

test("a misfire: the Gunner's failed even double bursts a gun, and everyone at it is struck", async () => {
  fresh();
  const b = await crewed({ jobs: { Anna: "Gunner" } }), foe = shipSheet("Prize");
  anna.system.status.fortune.value = 0;
  await act({ op: "guns", boat: b.name, set: ["2 Cannon (medium) port"] });
  await act({ op: "battery", boat: b.name, at: "Prize", yards: 60, side: "port" });
  const line = await rolls(anna, { roll: 88, target: 45, sl: -30, ok: false });
  assert.match(line, /Not a shot of it touches Prize/);
  assert.match(line, /A misfire \(the Gunner's 88\): Cannon \(medium\) bursts and is gone/);
  assert.deepEqual(struck, [{ name: "Anna", amount: 22, loc: "rArm" }]);
  assert.match(line, /2 (Sailor|Officer).* down and out of it|1 Sailor/);
  assert.equal(rec(b).guns.length, 1);
  assert.equal(foe.system.status.wounds.value, 90);
});

test("Splinters: who is struck is drawn from everyone on deck, a player's character among them", async () => {
  fresh();
  const b = await crewed({ crew: "3 Sailor", jobs: {} });
  dice(4, 1);   // the fourth of five on deck is Anna; then the first Sailor
  const line = await act({ op: "struck", boat: b.name, n: 2, damage: 9 });
  assert.deepEqual(struck.map((x) => [x.name, x.amount]), [["Anna", 9]]);
  assert.match(line, /1 Sailor is hurt but on their feet\. Anna is struck for 9 Damage, 6 Wounds/);
  assert.equal(rec(b).kinds[0].n, 3);
  away.add(anna.id); away.add(bert.id);
  struck.length = 0;
  dice(3, 2, 1);
  assert.match(await act({ op: "struck", boat: b.name, n: 5, damage: 9 }), /3 Sailor are hurt but on their feet\.$/);
  assert.deepEqual(struck, [], "nobody whose player is away is ever struck");
});

// ---------------------------------------------------------------- two crews
test("a chase of two crews: each side a Crew Test, theirs rolled at once; its guns know the distance and the side", async () => {
  fresh();
  const b = await crewed({ jobs: { Anna: "Helm" } }), foe = await crewed({ crew: "22 Sailor", jobs: {} });
  assert.deepEqual(rec(foe).people, [], "the party has a ship already");
  await act({ op: "guns", boat: foe.name, set: ["1 Cannon (small) bow"] });
  await atSea(b);
  const line = await act({ op: "chase", quarry: b.name, pursuer: foe.name, distance: 9, water: 30, reach: 10 });
  assert.match(line, /Anna owes a part of the Crew Test/);
  assert.match(line, new RegExp(`^${foe.name}, Boat Handling for Progress in Pursuits: the crew, Chantyman`, "m"));
  const step = await rolls(anna, PASS);
  assert.match(step, /After 1 Round they are \d+ yards apart/);
  assert.match(await act({ op: "battery", boat: foe.name, at: b.name }), /Refused: nobody aboard .* can serve a gun/);
  await act({ op: "crew", boat: foe.name, more: "1 Officer" });
  assert.match(await act({ op: "battery", boat: foe.name, at: b.name }), new RegExp(`1 Cannon \\(small\\) bear on ${b.name}, \\d+ yards off`), "the chase knows how far, and that the hunter's bow points at them");
});

// ---------------------------------------------------------------- what the review found (12-23)
const noParty = (b) => { b.flags.world.malusShip.people = b.flags.world.malusShip.people.filter((p) => !p.id); };
const plain = () => Array(80).fill(5);   // a day's weather that changes nothing
test("the party comes aboard once: whoever went ashore stays there, a later call takes nobody along, a voyage may name them", async () => {
  fresh();
  const b = await crewed();
  await act({ op: "crew", boat: b.name, ashore: ["Anna"] });
  assert.deepEqual(rec(b).people.map((p) => p.name), ["Bert"]);
  await act({ op: "crew", boat: b.name, more: "2 Sailor" });
  assert.deepEqual(rec(b).people.map((p) => p.name), ["Bert"], "she stays ashore");
  await atSea(b);
  assert.deepEqual(trip(b).aboard, [bert.id], "and is not at sea with them");
  delete b.flags.world.malusVoyage;
  await atSea(b, { aboard: ["Anna", "Bert"] });
  assert.deepEqual(rec(b).people.map((p) => p.name), ["Bert", "Anna"]);
  await act({ op: "crew", boat: b.name, ashore: ["Anna"] });
  await act({ op: "crew", boat: b.name, party: true });
  assert.deepEqual(rec(b).people.map((p) => p.name), ["Bert", "Anna"]);
});

test("a test given up takes its gold buttons with it: a crew paid off, a voyage ended, a chase over", async () => {
  fresh();
  const b = await crewed();
  await atSea(b);
  await act({ op: "test", kind: "manoeuvre" });
  assert.equal(owed.length, 2);
  await act({ op: "crew", boat: b.name, crew: "none" });
  assert.equal(owed.length, 0);
  await act({ op: "crew", boat: b.name, crew: "20 Sailor, 2 Officer", jobs: { Anna: "Helm" } });
  const foe = await crewed({ crew: "22 Sailor", jobs: {} });
  await act({ op: "chase", quarry: b.name, pursuer: foe.name, distance: 9, water: 30, reach: 10 });
  assert.equal(owed.length, 1);
  const cardsNow = cards.length, line = await act({ op: "chase" });
  assert.match(line, /Refused: Anna Reed still owes this step's Boat Handling test/);
  assert.equal(cards.length, cardsNow, "and nothing was rolled for the other side");
  await act({ op: "chase", end: "fog" });
  assert.equal(owed.length, 0);
  assert.equal(b.flags.world.malusCrewTest, undefined);
});

test("hours at the tiller count as days too: stores, the week and the next event go by the clock", async () => {
  fresh();
  const b = await crewed({ jobs: { "Old Hans": { jobs: "Captain", skill: 60 } } });
  noParty(b);
  await act({ op: "stores", water: 1000, tack: 1000 });
  await atSea(b, { miles: 9000 });
  const heads = SH.crewHeads(rec(b));
  dice(...plain());
  await act({ op: "shift" });
  assert.equal(rec(b).port, 0, "the first day is not over");
  dice(...plain());
  await act({ op: "shift" }, ctx(8, 1));
  assert.deepEqual([rec(b).port, rec(b).stores.water, rec(b).event.gone], [1, 1000 - heads, 1]);
  dice(...plain());
  await act({ op: "day", days: 2 }, ctx(16, 1));
  assert.deepEqual([rec(b).port, rec(b).event.gone], [3, 3], "a run counts its own days, and no day twice");
  dice(...plain());
  await act({ op: "shift" }, ctx(16, 3));
  assert.equal(rec(b).port, 3);
  dice(...plain());
  await act({ op: "in", at: "a cove" }, ctx(9, 4));
  assert.equal(rec(b).stores.water, 1000 - 4 * heads, "and the last one as she comes in");
});

test("the week ends for every crew: Morale is owed until it is reckoned, and one that keeps none starts the next at once", async () => {
  fresh();
  const b = await crewed({ jobs: { "Old Hans": { jobs: "Captain", skill: 60 } } });
  noParty(b);
  await atSea(b, { miles: 9000 });
  b.flags.world.malusShip.event = { next: 10, gone: 0 };
  Object.assign(b.flags.world.malusShip.week, { days: 7, food: "tack", was: ["leave refused"] });
  dice(...plain());
  assert.match(await act({ op: "day", days: 1 }), /A week at sea\. Morale: sail/);
  assert.deepEqual([rec(b).week.days, rec(b).week.due, rec(b).week.was], [0, true, ["leave refused"]]);
  assert.match(ship.shipText(b), /The week is over and not reckoned: sail \{op: "morale"/);
  dice(...plain());
  await act({ op: "day", days: 1 }, ctx(8, 1));
  dice(...plain());
  const m = await act({ op: "morale", was: ["Manann displeased", "regular pay"] });
  assert.match(m, /Manann displeased -10/, "the DM's line has it");
  assert.match(m, /leave refused -10/);
  const card = cards.findLast((c) => /The week's Morale/.test(c.content)).content;
  assert.match(card, /omens -10/);
  assert.doesNotMatch(card, /Manann/);
  assert.deepEqual([rec(b).week.days, rec(b).week.due], [1, false], "the day since is the next week's");
  const c = await crewed({ jobs: { "Old Hans": { jobs: "Captain", skill: 60 } } });
  noParty(c);
  await act({ op: "crew", boat: c.name, zealous: true });
  delete b.flags.world.malusVoyage;
  await atSea(c, { miles: 9000 });
  c.flags.world.malusShip.event = { next: 10, gone: 0 };
  c.flags.world.malusShip.week.days = 7;
  dice(...plain());
  const line = await act({ op: "day", days: 1 });
  assert.match(line, /A week at sea\. *$|A week at sea\.(?! Morale)/);
  assert.deepEqual([rec(c).week.days, rec(c).week.due], [0, false]);
});

test("a lesson is in a Skill the crew works by; an Endeavour is spent when its test is given; the crew mends once a week", async () => {
  fresh();
  const b = await crewed();
  b.flags.world.malusShip.endeavour = [bert.id];
  assert.match(await act({ op: "week", who: "Bert", do: "train", skill: "Haggle" }), /Refused: none of her hands works by Haggle: a lesson is worth it in .*Sail/);
  const give = MalusTests.giveTest;
  MalusTests.giveTest = async () => ({ state: "refused", why: "something else is owed" });
  assert.match(await act({ op: "week", who: "Bert", do: "train", skill: "Navigation" }), /could not be given \(something else is owed\)/);
  MalusTests.giveTest = give;
  assert.deepEqual(rec(b).endeavour, [bert.id], "his still");
  await act({ op: "week", who: "Bert", do: "train", skill: "Navigation" });
  assert.deepEqual(rec(b).endeavour, []);
  owed = [];
  await atSea(b);
  assert.match(await act({ op: "week", who: "crew", do: "repair", parts: 4 }), /Refused: the crew has had its try: at sea there is one with each full week/);
  b.flags.world.malusShip.crewMends = true;
  assert.match(await act({ op: "week", who: "crew", do: "repair", parts: 4 }), /owe.* of the Crew Test: mending the ship/);
  assert.equal(rec(b).crewMends, false);
});

test("what the DM calls counts how she handles; an enemy with no voyage of its own is in the same rain", async () => {
  fresh();
  const b = await crewed({ jobs: {} }), foe = await crewed({ crew: "22 Sailor, 1 Officer", jobs: {} });
  await atSea(b);
  b.flags.world.malusFoul = 5;
  const h = api.hullOf(b, "sail").handling;
  assert.ok(h < 0);
  assert.match(await act({ op: "test", boat: b.name, kind: "progress" }), new RegExp(`how she handles ${h}`));
  assert.doesNotMatch(await act({ op: "test", boat: b.name, kind: "perception" }), /how she handles/);
  const gunner = async (rain) => { trip(b).weather.rain = rain; return (await ship.crewTest(foe, { kind: "fire", guns: "powder" })).result.rolls.find((r) => r.role === "gunner").target; };
  assert.deepEqual([await gunner("none"), await gunner("heavy")], [45, 25], "wet powder");
});

test("a Dwarf ship by her book's table, whatever she is called: a steel ram on all but the gunboat, and the crew she takes", async () => {
  fresh(); const steam = (name, id) => { const b = shipSheet(name); b.system.details.move = { value: 6, sail: { value: null, crew: null }, oars: { value: null, crew: null }, custom: { label: "Steam Engine", value: 6, crew: null }, primary: "sail" };
    b._stats = { compendiumSource: `Compendium.wfrp4e-dwarfs.actors.Actor.${id}` }; return b; };
  const iron = steam("The Black Anvil", "NoEyipqMm7I9rezt"), gunboat = steam("Grudge", "YBap2SdTac1i6dpX"), h = (b) => api.hullOf(b, "engine");
  assert.deepEqual([h(iron).base, h(iron).ram, h(iron).crew], [6, true, 75]);
  assert.deepEqual([h(gunboat).base, h(gunboat).ram, h(gunboat).crew], [6, false, 8]);
  assert.match(await act({ op: "crew", boat: iron.name, crew: "10 Sailor", party: false }), /She is sealed/);
  assert.match(await act({ op: "crew", boat: iron.name }), /75/, "ten hands of the seventy-five");
  assert.doesNotMatch(await act({ op: "crew", boat: gunboat.name, crew: "8 Sailor", party: false }), /She is sealed/);
  assert.equal(h(shipSheet("Ironclad of Marienburg")).ram, false, "a name alone makes no Dwarf ship");
});

test("no hand can serve the guns: the refusal names whoever has the Gunner's job", async () => {
  fresh(); const b = await crewed({ jobs: { Anna: "Gunner" } });
  await act({ op: "guns", boat: b.name, set: ["3 Cannon (medium) port"] });
  await b.update({ "flags.world.malusShip.guns": rec(b).guns.map((g) => ({ ...g, load: g.reload })) });
  await act({ op: "crew", boat: b.name, crew: "20 Sailor" });
  assert.match(await act({ op: "load", boat: b.name }), /Refused: none of .* hands can serve a gun: who: "Anna"/);
  assert.match(await act({ op: "load", boat: b.name, who: "Anna" }), /Anna.* owes a test: loading the guns/);
});

test("a Dwarf's steamship goes by her engine when nobody says, and Manann has no say over a Dwarf captain's crew", async () => {
  fresh();
  const b = shipSheet("Gunboat Grom", { sail: 5 });
  b._stats = { compendiumSource: "Compendium.wfrp4e-dwarfs.actors.Actor.y" };
  await act({ op: "crew", boat: b.name, crew: "20 Sailor", dwarfs: true, party: false });
  await atSea(b);
  assert.equal(trip(b).how, "engine");
  await act({ op: "mood", change: 40 });
  assert.match(ship.shipText(b), /A Dwarf's ship: Manann's Mood, yours alone, neither helps nor hurts her/);
  b.flags.world.malusShip.event = { next: 1, gone: 0 };
  dice(...plain());
  assert.match(await act({ op: "day", days: 1 }), /A SHIPBOARD EVENT, yours alone \(5\):/, "no +40 on it");
});

test("officers are those signed on as such, and the Captain", async () => {
  fresh();
  const b = await crewed({ crew: "19 Sailor", jobs: { Bert: "Captain" } }), T = await load("ship-table.js");
  assert.equal(T.officersOf(rec(b)), 1);
  dice(...plain());
  assert.doesNotMatch(await act({ op: "morale", was: ["regular pay"] }), /officer/, "one to nineteen: neither good nor bad");
});

// ---------------------------------------------------------------- the panel
test("My job aboard: the player's own pick, what their sheet can do, two at the most", async () => {
  fresh();
  const b = await crewed({ jobs: {} });
  const c = ship.jobsFor(anna);
  assert.equal(c.title, `My job aboard ${b.name}`);
  assert.match(c.lines[0], /Choose your work aboard/);
  assert.ok(c.jobs.some((j) => j.role === "helm" && /Helm \(Sail \(Coastal\) 45\)/.test(j.label)));
  assert.ok(!c.jobs.some((j) => j.role === "surgeon"), "no Heal, no Surgeon");
  game.user = ann; gm.isSelf = false; ann.isSelf = true;
  assert.match(ship.press(anna, { role: "helm" }), /You are Helm/);
  assert.deepEqual(sent.at(-1).shipAsk, { pc: anna.id, boat: b.id, role: "helm", hand: null, user: "u1" });
  game.user = gm; gm.isSelf = true; ann.isSelf = false;
  ship.press(anna, { role: "helm" });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(rec(b).people.find((p) => p.id === anna.id).roles, [], "a GM who is not playing her has no say");
  assert.equal(ship.press(anna, { role: "surgeon" }), "That is not yours to press now.");
});

test("the DM's line at sea has the ship on it; one that is paid off is a small boat again", async () => {
  fresh();
  const b = await crewed();
  await atSea(b);
  assert.match(api.line("campaign"), new RegExp(`${b.name}'s crew: 20 Sailor and 2 Officer`));
  await act({ op: "crew", crew: "none" });
  assert.match(await act({ op: "shift" }), /Refused: who has the tiller\?/);
  assert.match(await act({ op: "shift", tiller: "Anna", navigator: "Bert" }), /Anna owes a test: handling the boat/);
});

test("a captain's Leadership goes by the crew's Morale, also outside a Crew Test", async () => {
  fresh();
  const b = await crewed();
  await act({ op: "morale", set: 120 });
  const more = SH.captainSL(bert, "Leadership");
  assert.ok(more > 0);
  assert.equal(api.onDeck(bert, "skill", "Leadership", {}).fields.slBonus, more);
  assert.deepEqual(api.onDeck(anna, "skill", "Leadership", {}), {});
  assert.ok(D.DAY_OPS.morale && b);
});
