// Tests for disease and healing (issue #94 Build 1, 2026-12-16): the module's Foundry side (malus-narrator/sick.js) on a
// mocked Foundry and a mocked test engine: the days of an illness and an injury, a PC's owed tests and pass's stop and
// refusal, the rest word, the rest offer, recurring NPCs and their catch-up, the Heal skill and the Heal line.
// Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/disease-and-healing/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const S = 86400, H = 3600;
const dawnAt = (n) => n * S + 6 * H;

const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
function merge(into, from) {
  for (const [k, v] of Object.entries(from)) {
    if (k.startsWith("-=")) { delete into[k.slice(2)]; continue; }
    if (v && typeof v === "object" && !Array.isArray(v) && into[k] && typeof into[k] === "object" && !Array.isArray(into[k])) merge(into[k], v);
    else into[k] = clone(v);
  }
  return into;
}
function expand(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    const parts = k.split(".");
    let cur = out;
    for (let i = 0; i < parts.length - 1; i++) cur = (cur[parts[i]] ??= {});
    cur[parts[parts.length - 1]] = v;
  }
  return out;
}
class Coll extends Array {
  get(id) { return this.find((x) => x.id === id); }
  get contents() { return [...this]; }
}
let HOOKS = {}, CHAT = [], SAID = [], N = 0, SENT = [], TOLD = [], T = null;
class Doc {
  constructor(o) { Object.assign(this, clone(o)); this.flags ??= {}; }
  getFlag(s, k) { return this.flags?.[s]?.[k]; }
  async setFlag(s, k, v) { await this.update({ [`flags.${s}.${k}`]: v }); }
  async update(u) {
    const ch = expand(u);
    if (this.documentName === "Actor") HOOKS.preUpdateActor?.(this, ch);
    merge(this, ch);
    if (this.documentName === "Actor") HOOKS.updateActor?.(this, ch);
  }
}
function item(a, o) {
  const it = new Doc({ id: `i${++N}`, ...o });
  it.toObject = () => clone({ id: it.id, name: it.name, type: it.type, system: it.system });
  it.delete = async () => { const i = a.items.indexOf(it); if (i >= 0) a.items.splice(i, 1); };
  return it;
}
const disease = (name, inc, dur, active, symptoms = "") => ({ name, type: "disease", system: { incubation: { value: inc, unit: "days" }, duration: { value: dur, unit: "days", active }, symptoms: { value: symptoms } } });
const injury = (name, days) => ({ name, type: "injury", system: { duration: { value: days } } });
function actor(o) {
  const a = new Doc({ type: "character", documentName: "Actor", ...o, items: undefined,
    system: { characteristics: { t: { bonus: 3 }, int: { bonus: 4 } }, status: { wounds: { value: o.wounds ?? 12, max: 12 } } } });
  a.items = new Coll();
  for (const d of o.items ?? []) a.items.push(item(a, d));
  a.owner = o.owner ?? null;
  a.uuid = `Actor.${a.id}`;
  a.testUserPermission = (u) => u.id === a.owner;
  a.createEmbeddedDocuments = async (t, list) => { for (const d of list) a.items.push(item(a, d)); };
  a.cond = { ...(o.cond ?? {}) };
  a.hasCondition = (k) => (a.cond[k] ? { conditionValue: a.cond[k] } : null);
  a.removeCondition = async (k, n = 1) => { a.cond[k] = Math.max(0, (a.cond[k] ?? 0) - n); };
  a.addCondition = async (k) => { a.cond[k] = (a.cond[k] ?? 0) + 1; };
  return a;
}
const wounds = (a) => a.system.status.wounds.value;
const itemOf = (a, name) => a.items.find((i) => i.name === name);

// the test engine, mocked: an NPC's test rolled now with the next forced die (50 when none), a PC's owed
function engine() {
  const t = { handlers: {}, list: [], forced: [], rolls: [], dropped: [] };
  const result = (spec) => {
    const f = t.forced.length ? t.forced.shift() : 50, target = (Number.isFinite(Number(spec.target)) && spec.target != null ? Number(spec.target) : 40) + ({ veasy: 60, easy: 40, average: 20, challenging: 0 }[spec.difficulty] ?? 0);
    const roll = typeof f === "object" ? f.roll : f;
    return { roll, target, sl: typeof f === "object" ? f.sl : Math.floor(target / 10) - Math.floor(roll / 10), ok: roll <= target };
  };
  t.onResult = (k, f) => { t.handlers[k] = f; };
  t.rollNPC = async (a, spec) => { const r = result(spec); t.rolls.push({ who: a?.name ?? spec.who, why: spec.why, hidden: !!spec.hidden, ...r }); return { state: "rolled", result: r }; };
  t.giveTest = async (a, spec) => {
    if (!game.users.some((u) => !u.isGM && u.id === a.owner)) return t.rollNPC(a, spec);
    if (!game.users.find((u) => u.id === a.owner).active) return { state: "away" };
    const same = t.list.find((e) => e.actorId === a.id && e.asker === spec.asker && e.why === spec.why);
    if (same) return { state: "owed", id: same.id };
    const e = { id: `o${++N}`, actorId: a.id, asker: spec.asker, why: spec.why, data: spec.data ?? null, spec, turn: spec.turn !== false };
    t.list.push(e);
    return { state: "owed", id: e.id };
  };
  t.owed = ({ actor: a, asker }) => t.list.filter((e) => e.actorId === a.id && (!asker || e.asker === asker));
  t.dropOwed = async ({ actor: a, asker, id }) => { const d = id ? t.list.filter((e) => e.id === id) : t.owed({ actor: a, asker }); t.list = t.list.filter((e) => !d.includes(e)); t.dropped.push(...d); return d; };
  t.land = async (e) => { t.list = t.list.filter((x) => x !== e); return t.handlers[e.asker]({ entry: e, actor: game.actors.get(e.actorId), result: result(e.spec) }); };
  return t;
}

async function world({ cards = [] } = {}) {
  HOOKS = {}; CHAT = []; SAID = []; N = 0; SENT = []; TOLD = [];
  const ada = actor({ id: "aA", name: "Ada Quick", owner: "uA" });
  const bo = actor({ id: "aB", name: "Bo", owner: "uB" });
  const cy = actor({ id: "aC", name: "Cy", owner: "uC", wounds: 5 });            // Cy's player is away
  const hire = actor({ id: "aH", name: "Porter", type: "npc" });
  const vil = Object.assign(actor({ id: "aV", name: "Rolf Brandt", type: "npc" }), { prototypeToken: { actorLink: true } });
  const thug = Object.assign(actor({ id: "aT", name: "Bandit", type: "npc", wounds: 4 }), { prototypeToken: { actorLink: false } });
  const journals = { "DM Helper": new Doc({ name: "DM Helper" }), "DM Helper (Sandbox)": new Doc({ name: "DM Helper (Sandbox)" }) };
  const users = [{ id: "uG", name: "Gamemaster", isGM: true, active: true, isSelf: true }, { id: "uA", name: "PA", isGM: false, active: true },
    { id: "uB", name: "PB", isGM: false, active: true }, { id: "uC", name: "PC", isGM: false, active: false }, { id: "uK", name: "Claude", isGM: true, active: true }];
  users.activeGM = users[0];
  globalThis.foundry = { utils: { deepClone: clone } };
  globalThis.Hooks = { on: (n, f) => { HOOKS[n] = f; return 1; }, once() {} };
  globalThis.ChatMessage = { create: async (m) => { CHAT.push(m); return m; } };
  globalThis.DMHelperWatch = { say: (line, mode) => { SAID.push([mode, line]); return "queued"; } };
  globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = /^\d+$/.test(this.f) ? Number(this.f) : 7; return this; } async toMessage(m) { CHAT.push(m); } };
  globalThis.fetch = async (url, o) => {
    if (String(url).includes("/recurring")) { if (cards === "down") throw new Error("down"); return { ok: true, json: async () => ({ cards }) }; }
    if (String(url).includes("/say")) { SENT.push(JSON.parse(o.body)); return { ok: true, json: async () => ({}) }; }
    if (String(url).includes("/round-end")) { TOLD.push(JSON.parse(o.body)); return { ok: true, json: async () => ({}) }; }
    return { ok: false };
  };
  delete globalThis.MalusSick; delete globalThis.MalusSpace;
  T = globalThis.MalusTests = engine();
  globalThis.game = {
    user: users[0], users, scenes: Object.assign([], { active: null }), actors: new Coll(ada, bo, cy, hire, vil, thug), items: new Coll(), packs: [],
    time: { worldTime: dawnAt(1) - 20 * H }, journal: { getName: (n) => journals[n] ?? null }, settings: { get: () => "" }, world: { id: "malus" },
    socket: { on() {}, emit() {} },
  };
  game.items.push(item({ items: [] }, disease("Festering Wound", "1d10", "1d10", false)), item({ items: [] }, disease("Minor Infection", "1d10", "1d10", false, "Lingering (Easy), Malaise, Wounded")));
  const K = await import(pathToFileURL(path.join(MOD, "sick.js")).href + `?n=${Math.random()}`);
  K.initSick();
  const ctx = (o = {}) => ({ pcs: [ada, bo, cy], here: (a) => a.id !== "aC", hirelings: [{ actor: hire }], S, off: 0, sph: H, spm: 60, dateOf: (t) => `day ${Math.floor(t / S)}`, ...o });
  return { K, ada, bo, cy, hire, vil, thug, journals, ctx };
}
const text = (lines) => lines.map((x) => x.line).join("\n");
const T0 = dawnAt(1) - 20 * H;

test("Foundry: an illness in incubation loses a day a dawn, takes hold at 0, then its days run down; an injury's days too", async () => {
  const w = await world();
  w.ada.items.push(item(w.ada, disease("Ratte Fever", "2", "3", false, "Fever")), item(w.ada, injury("Deep Cut", "2")));
  assert.deepEqual(await w.K.days("campaign", null, T0, w.ctx()), [], "the first look counts nothing");
  let lines = await w.K.days("campaign", T0, dawnAt(1), w.ctx());
  assert.match(text(lines), /^Sickness and injuries at dawn \(day 1\): Ada: Ratte Fever, incubation 1 day left, Deep Cut, 1 day left\./);
  lines = await w.K.days("campaign", dawnAt(1), dawnAt(2), w.ctx());
  assert.match(text(lines), /Ratte Fever takes hold: its symptoms are on, Deep Cut has run its days/);
  assert.equal(itemOf(w.ada, "Ratte Fever").system.duration.active, true);
  lines = await w.K.days("campaign", dawnAt(2), dawnAt(4), w.ctx());
  assert.match(text(lines), /2 dawns counted\): Ada: Ratte Fever, 1 day left\./, "only where it stands now");
  lines = await w.K.days("campaign", dawnAt(4), dawnAt(5), w.ctx());
  assert.match(text(lines), /Ratte Fever has run its days/);
  assert.equal(itemOf(w.ada, "Ratte Fever"), undefined, "no Lingering symptom: it is over");
  assert.deepEqual(await w.K.days("campaign", dawnAt(5), dawnAt(5), w.ctx()), []);
});

test("Foundry: the system's own counter is pressed where the item has one; a span in hours goes by the clock", async () => {
  const w = await world();
  const it = item(w.ada, { name: "Galloping Trots", type: "disease", system: { incubation: { value: "0", unit: "hours" }, duration: { value: "5", unit: "hours", active: true }, symptoms: { value: "Flux" } } });
  let clicks = 0;
  it.system.decrement = async () => { clicks++; it.system.duration.value = String(Number(it.system.duration.value) - 1); };
  w.ada.items.push(it);
  await w.K.days("campaign", null, T0, w.ctx());
  const lines = await w.K.days("campaign", T0, T0 + 3 * H + 600, w.ctx());
  assert.equal(clicks, 3);
  assert.match(text(lines), /^Sickness and injuries: Ada: Galloping Trots, 2 hours left\./);
  await w.K.days("campaign", T0 + 3 * H + 600, T0 + 4 * H + 60, w.ctx());
  assert.equal(clicks, 4, "the part of an hour left over is kept");
});

test("Foundry: a PC's last day with Lingering: pass stops at that dawn, the test is owed, the next pass is refused until it is rolled", async () => {
  const w = await world();
  w.ada.items.push(item(w.ada, disease("Minor Infection", "0", "2", true, "Lingering (Easy), Malaise")));
  w.hire.items.push(item(w.hire, disease("Minor Infection", "0", "1", true, "Lingering (Easy), Malaise")));
  await w.K.days("campaign", null, T0, w.ctx());
  assert.equal((await w.K.plan("campaign", T0, dawnAt(5), w.ctx(), {})).stop, dawnAt(2));
  T.forced.push(95);                                    // the hireling's own at the first dawn, in the open: a marginal failure
  let lines = await w.K.days("campaign", T0, dawnAt(2), w.ctx());
  assert.match(text(lines), /Porter \(hireling\): Minor Infection, Lingering test \(95 against 80, -1 SL, failed\): it lingers 7 more days, Minor Infection, 6 days left/);
  assert.equal(itemOf(w.hire, "Minor Infection").system.duration.value, "6");
  assert.equal(T.rolls[0].hidden, false);
  assert.match(text(lines), /Ada: Minor Infection is on its last day: the Lingering test, Endurance Easy \(\+40\): owed/);
  assert.match((await w.K.plan("campaign", dawnAt(2), dawnAt(3), w.ctx(), {})).refuse, /^Refused: Ada's Endurance test \(Lingering \(Minor Infection\)\) is still owed/);
  assert.equal((await w.K.plan("campaign", dawnAt(2), dawnAt(2) + 5 * H, w.ctx(), {})).refuse, undefined, "a pass before the next dawn is fine");
  T.forced.push({ roll: 92, sl: -3 });                  // fails by 2 to 5: a Festering Wound, the infection itself over
  const said = await T.land(T.list[0]);
  assert.match(said, /Minor Infection is over, and it turns into Festering Wound \(added to the sheet, already active\)\. Time can pass again\.$/);
  assert.equal(itemOf(w.ada, "Minor Infection"), undefined);
  assert.equal(itemOf(w.ada, "Festering Wound").system.duration.active, true);
  assert.equal((await w.K.plan("campaign", dawnAt(2), dawnAt(3), w.ctx(), {})).refuse, undefined);
});

test("Foundry: a symptom's daily step: a Wounded sore's test each dawn, a PC's owed with the stop, none when tended", async () => {
  const w = await world();
  w.ada.items.push(item(w.ada, disease("Minor Infection", "0", "6", true, "Lingering (Easy), Malaise, Wounded")));
  w.ada.system.status.wounds.value = 11;                // one short: the sore's own Wound
  await w.K.days("campaign", null, T0, w.ctx());
  assert.equal((await w.K.plan("campaign", T0, dawnAt(3), w.ctx(), {})).stop, dawnAt(1));
  assert.equal((await w.K.plan("campaign", T0, dawnAt(1), w.ctx(), {})).refuse, undefined, "the held Wound is not a wound that needs the rest word");
  const lines = await w.K.days("campaign", T0, dawnAt(1), w.ctx());
  assert.match(text(lines), /Ada: Wounded \(Minor Infection\), Endurance Average \(\+20\): owed, open in their player's window/);
  T.forced.push(90);
  assert.match(await T.land(T.list[0]), /^Wounded \(Minor Infection\), Endurance Average \(\+20\) \(90 against 60, -3 SL, failed\): the sore festers.*yours to apply\. Time can pass again\.$/);
  await w.K.days("campaign", dawnAt(1), dawnAt(1) + H, w.ctx());
  // a day's care: no test at the next dawn, and with an easy day one more day off the illness
  const flag = w.ada.getFlag("world", "malusSick");
  await w.ada.setFlag("world", "malusSick", { ...flag, tend: dawnAt(1) + H });
  assert.match(w.K.dueText(w.ada), /1 Wound stays open: Wounded \(Minor Infection\); tended/);
  assert.equal((await w.K.plan("campaign", dawnAt(1) + H, dawnAt(2), w.ctx(), { rest: "easy" })).stop, null);
  const l2 = await w.K.days("campaign", dawnAt(1) + H, dawnAt(2), w.ctx(), { rest: "easy" });
  assert.match(text(l2), /Ada: Minor Infection, 3 days left \(tended: a day more off\)/);
  assert.equal(T.list.length, 0);
  assert.equal(w.ada.getFlag("world", "malusSick").tend, null, "the care is spent");
});

test("Foundry: the rest word: refused with someone wounded and none; one dawn offers, the offer heals when rolled", async () => {
  const w = await world();
  w.ada.system.status.wounds.value = 5;
  await w.K.days("campaign", null, T0, w.ctx());
  assert.match((await w.K.plan("campaign", T0, dawnAt(1), w.ctx(), {})).refuse, /^Refused: this crosses a dawn and Ada is wounded\. Say rest: easy, sleep or rough/);
  assert.match((await w.K.plan("campaign", T0, dawnAt(1), w.ctx(), { rest: "doze" })).refuse, /not a kind of night/);
  assert.equal((await w.K.plan("campaign", T0, T0 + 2 * H, w.ctx(), {})).refuse, undefined, "no dawn crossed: no word needed");
  w.ada.system.status.wounds.value = 12;
  assert.equal((await w.K.plan("campaign", T0, dawnAt(1), w.ctx(), {})).refuse, undefined, "nobody wounded (the away PC does not count): no word needed");
  w.ada.system.status.wounds.value = 5;
  const lines = await w.K.days("campaign", T0, dawnAt(1), w.ctx(), { rest: "sleep" });
  assert.match(text(lines), /^Rest \(sleep\): Ada: a rest roll is offered in their player's window/);
  assert.equal(wounds(w.ada), 5, "nothing heals until the player rolls");
  assert.equal(T.list[0].asker, "sick-rest");
  assert.equal(T.list[0].turn, false);
  assert.equal(wounds(w.cy), 5, "an away player's PC is never counted");
  T.forced.push(35);                                    // 60: +3 SL, and Toughness Bonus 3
  assert.equal(await T.land(T.list[0]), "Rest: Ada: 1 night, healed 6, now 11 of 12.");
  assert.equal(wounds(w.ada), 11);
  assert.match(CHAT.at(-1).content, /Ada rests: healed 6, now 11 of 12/);
  assert.deepEqual(CHAT.at(-1).whisper, ["uA"]);
});

test("Foundry: an offer left unrolled is rolled by code at the next sleep, before that night's own; an offer goes at full Wounds", async () => {
  const w = await world();
  w.ada.system.status.wounds.value = 1;
  w.bo.system.status.wounds.value = 10;
  await w.K.days("campaign", null, T0, w.ctx());
  await w.K.days("campaign", T0, dawnAt(1), w.ctx(), { rest: "sleep" });
  assert.equal(T.list.length, 2);
  await w.bo.update({ "system.status.wounds.value": 12 });   // healed some other way
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(T.list.map((e) => e.actorId), ["aA"], "Bo's offer went with his Wounds full");
  T.forced.push(55);                                    // 60: +1 SL, healed 4
  const lines = await w.K.days("campaign", dawnAt(1), dawnAt(2), w.ctx(), { rest: "sleep" });
  assert.equal(T.rolls[0].why, "Rest (the night before)");
  assert.equal(wounds(w.ada), 5);
  assert.equal(T.list.length, 1, "and this night's own offer stands");
  assert.match(text(lines), /Ada: 1 night, healed 4, now 5 of 12 \(55 against 60, \+1 SL\); a rest roll is offered/);
});

test("Foundry: several dawns: code rolls each night in the open, easy days add Toughness Bonus, nothing past full; rough heals nobody", async () => {
  const w = await world();
  w.ada.system.status.wounds.value = 1;
  w.hire.system.status.wounds.value = 6;
  await w.K.days("campaign", null, T0, w.ctx());
  T.forced.push(65, 65, 45, 45);                       // Ada's two nights at +0 SL, the porter's two at +2 SL
  let lines = await w.K.days("campaign", T0, dawnAt(3), w.ctx(), { rest: "sleep", easy: "Ada" });
  // Ada: night 1: easy 3 (4), roll 3 (7); night 2: easy 3 (10), roll 3 -> 12 (2 healed); full
  assert.match(text(lines), /^Rest \(sleep\): Ada: 2 nights, healed 11, now 12 of 12 \(65 against 60, \+0 SL; 65 against 60, \+0 SL; 6 for the easy days\)\. Porter \(hireling\): 2 nights, healed 6, now 12 of 12 \(45 against 60, \+2 SL; 45 against 60, \+2 SL\)/);
  assert.equal(wounds(w.ada), 12);
  assert.equal(wounds(w.hire), 12);
  assert.equal(T.rolls.length, 4, "nobody rolls once they are full");
  assert.ok(T.rolls.every((r) => !r.hidden));
  w.ada.system.status.wounds.value = 4;
  lines = await w.K.days("campaign", dawnAt(3), dawnAt(4), w.ctx(), { rest: "rough" });
  assert.equal(text(lines), "Rest (rough): no good sleep, so nobody in the party healed.");
  assert.equal(wounds(w.ada), 4);
  // going without food or water: no healing
  await w.ada.setFlag("world", "malusFood", { noFood: 2 });
  lines = await w.K.days("campaign", dawnAt(4), dawnAt(6), w.ctx(), { rest: "easy" });
  assert.match(text(lines), /Ada: going without food or water: no healing/);
  assert.equal(wounds(w.ada), 4);
});

test("Foundry: a hand on the calendar counts the days and heals nobody, and says so", async () => {
  const w = await world();
  w.ada.system.status.wounds.value = 4;
  w.ada.items.push(item(w.ada, injury("Torn Muscle", "9")));
  await w.K.days("campaign", null, T0, w.ctx());
  const lines = await w.K.days("campaign", null, dawnAt(2), w.ctx(), { hand: true });
  assert.match(text(lines), /Ada: Torn Muscle, 7 days left/);
  assert.match(text(lines), /The calendar was moved by hand, with no rest word: nobody healed for those nights\. Give back what the story earned with `> Heal: <token>, N`\./);
  assert.equal(wounds(w.ada), 4);
});

test("Foundry: a recurring NPC: counted from the card, rolled hidden, a shared sheet skipped and said once, caught up after a missed run", async () => {
  const cards = [{ slug: "rolf-brandt", name: "Rolf Brandt", actor: "Rolf Brandt" }, { slug: "one-ear", name: "One-Ear", actor: "Bandit" }];
  const w = await world({ cards });
  w.vil.system.status.wounds.value = 2;
  w.vil.items.push(item(w.vil, disease("Ratte Fever", "5", "3", false, "Fever")));
  await w.K.days("campaign", null, T0, w.ctx());
  T.forced.push(45);
  let lines = await w.K.days("campaign", T0, dawnAt(1), w.ctx(), { rest: "rough" });
  assert.match(text(lines), /Rolf Brandt \(recurring NPC, yours alone\): Ratte Fever, incubation 4 days left/);
  assert.match(text(lines), /Rolf Brandt \(recurring NPC, yours alone\): 1 night, healed 5, now 7 of 12/, "rough is the party's night, not theirs");
  assert.match(text(lines), /One-Ear's card names the sheet "Bandit", which is shared/);
  assert.equal(T.rolls[0].hidden, true);
  assert.equal(wounds(w.thug), 4);
  assert.equal(CHAT.length, 0, "nothing at the table");
  // the bridge is down for a run: not counted, said so; then caught up, once
  w.K.initSick; globalThis.MalusSick.test.recurring("down");
  lines = await w.K.days("campaign", dawnAt(1), dawnAt(3), w.ctx(), { rest: "sleep" });
  assert.match(text(lines), /Recurring NPCs were not counted this time/);
  assert.ok(!/shared/.test(text(lines)));
  assert.equal(itemOf(w.vil, "Ratte Fever").system.incubation.value, "4");
  globalThis.MalusSick.test.recurring(cards);
  T.forced.push(99, 99, 99);
  lines = await w.K.days("campaign", dawnAt(3), dawnAt(4), w.ctx(), { rest: "sleep" });
  assert.equal(itemOf(w.vil, "Ratte Fever").system.incubation.value, "1", "three dawns in one: the two missed and this one");
  assert.ok(!/shared/.test(text(lines)), "said once");
  lines = await w.K.days("campaign", dawnAt(4), dawnAt(4) + H, w.ctx(), {});
  assert.equal(itemOf(w.vil, "Ratte Fever").system.incubation.value, "1", "nobody is counted twice");
});

test("Foundry: the Heal skill: Intelligence Bonus plus SL, one roll until Wounds are lost again, a cost below 0, staunch, tend, a Wound held back", async () => {
  const w = await world();
  w.bo.system.status.wounds.value = 3;
  const heal = (o = {}, result = { ok: true, sl: 3, roll: 12, target: 45 }) => globalThis.MalusSick.healRolled({ actor: w.ada, succeeded: result.ok, result: { SL: result.sl, roll: result.roll, target: result.target } },
    { heal: { on: "Bo", mode: "heal", used: [], ...o } }, { text: "Ada rolled Heal: 12 against 45, +3 SL, Success.", fields: { skill: "Heal" } });
  assert.equal(await heal(), "taken");
  assert.equal(wounds(w.bo), 10);
  assert.equal(SENT[0].kind, "roll");
  assert.match(SENT[0].text, /^Ada rolled Heal: 12 against 45, \+3 SL, Success\.\nHeal by Ada on Bo: healed 7 \(Intelligence Bonus 4 \+ 3 SL\)\. Bo now 10 of 12\. This was Bo's one Heal roll until they lose Wounds again \(Core p\. 123\)\. Already done by code/);
  await heal();
  assert.match(SENT[1].text, /they have had their one Heal roll since they last lost Wounds \(Core p\. 123\): nothing was healed\.$/);
  assert.equal(wounds(w.bo), 10);
  await w.bo.update({ "system.status.wounds.value": 8 });   // hurt again: the roll is free again
  assert.equal(w.bo.getFlag("world", "malusSick").heal, null);
  await heal({}, { ok: false, sl: -6, roll: 96, target: 45 });
  assert.equal(wounds(w.bo), 6, "4 - 6 is 2 below 0");
  assert.match(SENT[2].text, /failed badly: Bo loses 2 Wounds.*an Astounding Failure: Bo gains a Minor Infection \(added\)/);
  assert.ok(itemOf(w.bo, "Minor Infection"));
  // staunch: Bleeding off, nothing healed, and not the one Heal roll
  w.bo.cond.bleeding = 3;
  await heal({ mode: "staunch" }, { ok: true, sl: 1, roll: 30, target: 45 });
  assert.equal(w.bo.cond.bleeding, 1);
  assert.equal(wounds(w.bo), 6);
  assert.match(SENT[3].text, /staunch: 2 Bleedings taken off \(1 left\)\. No Wounds healed\./);
  await heal({ mode: "tend" }, { ok: true, sl: 0, roll: 40, target: 45 });
  assert.equal(w.bo.getFlag("world", "malusSick").tend, game.time.worldTime);
  // a Wounded sore holds one Wound back, whatever the route
  itemOf(w.bo, "Minor Infection").system.duration.active = true;
  await w.bo.update({ "system.status.wounds.value": 5 });
  await heal({}, { ok: true, sl: 6, roll: 1, target: 65 });
  assert.equal(wounds(w.bo), 11);
  assert.match(SENT.at(-1).text, /healed 6 .*Bo now 11 of 12\. 1 Wound stays open: Wounded \(Minor Infection\)/);
});

test("Foundry: a Fortune reroll of a Heal takes the first result back; an NPC healer by the DM Helper's roll; the Heal line", async () => {
  const w = await world();
  w.bo.system.status.wounds.value = 3;
  const MS = globalThis.MalusSick;
  const t1 = { actor: w.ada, succeeded: false, context: { title: "Heal" }, result: { SL: -5, roll: 95, target: 45 } };
  const offer = { heal: { on: "Bo", mode: "heal", used: [] } };
  const h1 = MS.healOffer(t1, offer, {});
  await MS.healRolled(t1, h1.offer, { text: "first", fields: {} });
  assert.equal(wounds(w.bo), 2, "4 - 5: one Wound lost");
  const t2 = { actor: w.ada, succeeded: true, context: { title: "Heal" }, result: { SL: 2, roll: 22, target: 45 } };
  const h2 = MS.healOffer(t2, null, { reroll: true });
  assert.equal(h2.reroll, true);
  await MS.healRolled(t2, h2.offer, { text: "second", fields: {}, reroll: h2.reroll });
  assert.equal(wounds(w.bo), 9, "3 again, then 6 healed");
  assert.match(SENT.at(-1).text, /A Fortune reroll: the first result was taken back/);
  assert.equal(MS.healOffer({ actor: w.bo, context: { title: "Heal" } }, null, { reroll: true }), null);
  // an NPC healer
  w.cy.system.status.wounds.value = 5;
  T.forced.push(15);
  const ans = await MS.npcHeal({ who: "Rolf", test: "Heal", on: "Cy" }, { space: "campaign" });
  assert.match(ans, /^Rolf Brandt rolled Heal: 15 against 40, \+3 SL, passed\.\nHeal by Rolf Brandt on Cy: healed 7 /);
  assert.equal(wounds(w.cy), 12);
  assert.match(await MS.npcHeal({ who: "Ada", test: "Heal", on: "Cy" }, {}), /^refused: Ada Quick is a player's character/);
  assert.match(await MS.npcHeal({ who: "A doktor", target: 55, on: "Cy" }, {}), /needs ib/);
  // the Heal line
  w.ada.system.status.wounds.value = 6;
  const r = await MS.healLine("> Heal: Ada, 4, a healing draught", "campaign");
  assert.deepEqual(r, { ok: true, text: "Heal line: Ada healed 4 (a healing draught), now 10 of 12." });
  assert.deepEqual(SAID.at(-1), ["campaign", r.text]);
  assert.equal((await MS.healLine("> Heal: Ada, 9", "campaign")).text, "Heal line: Ada healed 2, now 12 of 12. Already at full Wounds for the rest.");
  assert.equal((await MS.healLine("> Heal: Nobody, 2", "campaign")).ok, false);
  assert.equal((await MS.healLine("> Heal: Ada", "campaign")).ok, false);
});

// ---------- Build 2: a fight's end, the disease line ----------
// a started fight on one scene: tokens t<actor id>, the record kept on the fight as the hooks write it
function fight(w, actors) {
  const tokens = new Coll(...actors.map((a) => ({ id: `t${a.id}`, name: a.name, actor: a })));
  const scene = { id: "s1", tokens, getFlag: () => undefined };
  const c = new Doc({ id: "c1", started: true, sceneId: "s1" });
  c.scene = scene;
  c.combatants = actors.map((a) => ({ actor: a, tokenId: `t${a.id}`, token: tokens.get(`t${a.id}`), name: a.name }));
  game.scenes.push(scene); game.scenes.get = (id) => game.scenes.find((x) => x.id === id);
  game.combats = [c];
  return c;
}
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };

test("Foundry: a fight's end gives the infection tests: a PC's owed, a hireling's rolled, a recurring NPC's hidden; the system's whispers dropped", async () => {
  const w = await world({ cards: [{ name: "Rolf", actor: "Rolf Brandt" }] });
  w.journals["DM Helper"].flags = { world: { dmHelperLedger: [{ status: "employed", actorId: "aH", name: "Porter" }] } };
  const rat = Object.assign(actor({ id: "aR", name: "Giant Rat", type: "creature" }), { prototypeToken: { actorLink: false } });
  rat.items.push(item(rat, { name: "Infected", type: "trait", system: {} }), item(rat, { name: "Disease", type: "trait", system: { specification: { value: "Ratte Fever" } } }));
  game.actors.push(rat);
  const c = fight(w, [w.ada, w.bo, w.hire, w.vil, w.thug, rat]);
  // Ada and the thug take a Critical Wound; the rat wounds Bo, the hireling and Rolf; a miss on Ada records nothing
  HOOKS.createItem({ type: "critical", parent: w.ada });
  HOOKS.createItem({ type: "critical", parent: w.ada });
  HOOKS.createItem({ type: "critical", parent: w.thug });
  const stamped = item(w.bo, injury("Deep Cut", "3"));
  HOOKS.createItem(Object.assign(stamped, { parent: w.bo }));
  for (const d of ["aB", "aH", "aV"]) HOOKS.malusFightSettled({ sceneId: "s1", attacker: { tokenId: "taR" }, defender: { tokenId: `t${d}` }, wounds: 3 });
  HOOKS.malusFightSettled({ sceneId: "s1", attacker: { tokenId: "taR" }, defender: { tokenId: "taA" }, wounds: 0 });
  HOOKS.malusFightSettled({ sceneId: "s1", attacker: { tokenId: "taB" }, defender: { tokenId: "taR" }, wounds: 5 });
  await settle();
  assert.deepEqual(globalThis.MalusSick.fightRecord(c), { crits: ["taA", "taT"], infected: [{ d: "taB", by: "Giant Rat" }, { d: "taH", by: "Giant Rat" }, { d: "taV", by: "Giant Rat" }],
    diseased: [{ d: "taB", by: "Giant Rat", what: "Ratte Fever" }, { d: "taH", by: "Giant Rat", what: "Ratte Fever" }, { d: "taV", by: "Giant Rat", what: "Ratte Fever" }] });
  assert.equal(HOOKS.preCreateChatMessage({ speaker: { alias: "End Combat - Infections" }, content: "x" }), false);
  assert.equal(HOOKS.preCreateChatMessage({ speaker: { alias: "End Combat - Diseases" }, content: "x" }), false);
  assert.equal(HOOKS.preCreateChatMessage({ speaker: { alias: "Ada" }, content: "x" }), true);
  T.forced.push(99, 10);                                   // the hireling fails, Rolf passes
  HOOKS.deleteCombat(c);
  await settle();
  const told = TOLD.at(-1);
  assert.equal(told.mode, "campaign"); assert.equal(told.now, false);
  assert.match(told.text, /^\[Fight's end, from the DM Helper: Infection: Ada, a Critical Wound: owes a Very Easy \(\+60\) Endurance Test/);
  assert.match(told.text, /Infection: Bo, wounded by Giant Rat, Infected: owes an Easy \(\+40\) Endurance Test, open in their player's window; a fail adds Festering Wound\./);
  assert.match(told.text, /Infection: Porter, wounded by Giant Rat, Infected: Easy \(\+40\) Endurance Test \(99 against 80, -1 SL\), failed: Festering Wound added, its incubation running\./);
  assert.match(told.text, /Infection: Rolf Brandt, wounded by Giant Rat, Infected: .*passed, no infection \(to you alone\)\./);
  assert.match(told.text, /Disease: Giant Rat has the Disease trait \(Ratte Fever\) and wounded Bo, Porter and Rolf Brandt\./);
  assert.doesNotMatch(told.text, /Bandit/, "a nameless foe is not counted");
  assert.ok(itemOf(w.hire, "Festering Wound"));
  assert.equal(T.rolls.find((r) => r.who === "Rolf Brandt").hidden, true);
  assert.equal(T.rolls.find((r) => r.who === "Porter").hidden, false);
  // Bo fails the owed test: the Festering Wound goes on; Ada's is dropped by clean dressings
  const bo = T.list.find((e) => e.actorId === "aB");
  T.forced.push(98);
  assert.match(await T.land(bo), /^Infection: Bo, wounded by Giant Rat, Infected: Easy \(\+40\) Endurance Test \(98 against 80, -1 SL\), failed: Festering Wound added, its incubation running\.$/);
  assert.ok(itemOf(w.bo, "Festering Wound"));
  w.ada.system.status.wounds.value = 6;
  const MS = globalThis.MalusSick;
  const t1 = { actor: w.bo, succeeded: true, context: { title: "Heal" }, result: { SL: 1, roll: 30, target: 45 } };
  await MS.healRolled(t1, MS.healOffer(t1, { heal: { on: "Ada", mode: "dressed", used: [] } }, {}).offer, { text: "heal", fields: {} });
  assert.equal(T.list.filter((e) => e.actorId === "aA").length, 0, "the owed test is gone");
  assert.match(SENT.at(-1).text, /clean dressings: no Infection comes of these wounds \(the owed Endurance Test against infection is dropped\)/);
});

test("Foundry: How Did That Miss? takes the blow that never landed off the fight's record, and only that one; its undo puts it back (#171)", async () => {
  const w = await world();
  const rat = Object.assign(actor({ id: "aR", name: "Giant Rat", type: "creature" }), { prototypeToken: { actorLink: false } });
  rat.items.push(item(rat, { name: "Infected", type: "trait", system: {} }), item(rat, { name: "Disease (Ratte Fever)", type: "trait", system: {} }));
  game.actors.push(rat);
  const c = fight(w, [w.ada, w.bo, w.thug, rat]);
  const MS = globalThis.MalusSick, ada = { id: "taA" }, bo = { id: "taB" }, rec = () => MS.fightRecord(c);
  const crit = (a, id) => HOOKS.createItem({ id, type: "critical", parent: a });
  const blow = (by, on, wounds, crits = []) => HOOKS.malusFightSettled({ sceneId: "s1", attacker: { tokenId: `t${by}` }, defender: { tokenId: `t${on}` }, wounds, crits });
  // the night's case: his only Critical Wound of the fight was the Death that How Did That Miss? undid
  crit(w.ada, "k1"); blow("aT", "aA", 8, [{ on: "defender", death: true }]);
  await settle();
  assert.deepEqual(rec().crits, ["taA"]);
  const off = await MS.missed(ada, ["k1"]);
  assert.deepEqual(rec(), { crits: [], infected: [], diseased: [] });
  await MS.missedBack(off);
  assert.deepEqual(rec().crits, ["taA"], "undone: owed again");
  await MS.missed(ada, ["k1"]);
  // another Critical Wound of the same fight stays
  crit(w.bo, "k2"); crit(w.bo, "k3");
  await settle();
  await MS.missed(bo, ["k3"]);
  assert.deepEqual(rec().crits, ["taB"]);
  // Wounds from an Infected creature: the last blow's mark goes, an earlier one's stays
  blow("aR", "aA", 2); await settle();
  blow("aR", "aA", 3); await settle();
  assert.deepEqual(rec().infected, [{ d: "taA", by: "Giant Rat" }]);
  const two = await MS.missed(ada, []);
  assert.deepEqual(rec().infected, [{ d: "taA", by: "Giant Rat" }], "the first bite stands");
  assert.equal(two.off.length, 1);
  assert.equal(await MS.missed(ada, []), null, "nothing of a last blow is left to take off");
  blow("aR", "aB", 2); await settle();
  assert.deepEqual([rec().infected.length, rec().diseased.length], [2, 2]);
  const bite = await MS.missed(bo, []);
  assert.deepEqual([rec().infected.map((x) => x.d), rec().diseased.map((x) => x.d)], [["taA"], ["taA"]]);
  await MS.missedBack(bite);
  assert.deepEqual(rec().diseased.at(-1), { d: "taB", by: "Giant Rat", what: "Ratte Fever" });
  // a bandit's blow after the bite: missing that one leaves the bite
  crit(w.bo, "k4"); blow("aT", "aB", 0, [{ on: "defender", death: true }]);
  await settle();
  await MS.missed(bo, ["k4"]);
  assert.deepEqual(rec().infected.map((x) => x.d), ["taA", "taB"]);
  assert.equal(await MS.missed({ id: "nobody" }, ["k1"]), null, "no fight of theirs");
  // a blow whose Critical Wound was not Death: its mark goes with the blow, an earlier blow's stays
  const w2 = await world(), c2 = fight(w2, [w2.ada, w2.thug]), rec2 = () => globalThis.MalusSick.fightRecord(c2).crits, missed = () => globalThis.MalusSick.missed(ada, []);
  crit(w2.ada, "k5"); blow("aT", "aA", 6, [{ on: "defender" }]); await settle();
  crit(w2.ada, "k6"); blow("aT", "aA", 4, [{ on: "defender" }]); await settle();
  assert.deepEqual((await missed()).off.map((x) => x.item), ["k6"]);
  assert.deepEqual(rec2(), ["taA"], "the first Critical Wound still owes its test");
  assert.equal(await missed(), null);
  // a plain blow after it, or a Critical Wound no blow told of (one put on by hand): not the last blow's
  const w3 = await world(), c3 = fight(w3, [w3.ada, w3.thug]);
  crit(w3.ada, "k7"); blow("aT", "aA", 6, [{ on: "defender" }]); await settle();
  blow("aT", "aA", 2); await settle();
  assert.equal(await missed(), null, "the blow undone brought none");
  crit(w3.ada, "k8"); blow("aA", "aT", 0, [{ on: "attacker" }]); await settle();   // a defender's Critical on Ada, who struck
  assert.deepEqual((await missed()).off.map((x) => x.item), ["k8"]);
  assert.deepEqual(globalThis.MalusSick.fightRecord(c3).crits, ["taA"]);
});

test("Foundry: a fight with no Critical Wound and no Infected creature tells nothing", async () => {
  const w = await world();
  const c = fight(w, [w.ada, w.thug]);
  HOOKS.malusFightSettled({ sceneId: "s1", attacker: { tokenId: "taT" }, defender: { tokenId: "taA" }, wounds: 4 });
  await settle();
  HOOKS.deleteCombat(c);
  await settle();
  assert.equal(TOLD.length, 0);
  assert.equal(T.list.length, 0);
});

test("Foundry: the disease line: at once, by a test (owed for a PC, rolled for another), days, cured, a wrong name, an away player", async () => {
  const w = await world();
  game.items.push(item({ items: [] }, disease("Ratte Fever", "3d10", "1d10", false, "Fever")), item({ items: [] }, disease("The Black Plague", "1d10", "1d10", false, "Blight")));
  const MS = globalThis.MalusSick, line = (a) => MS.diseaseLine(a, { space: "campaign" });
  assert.equal(await line({ actor: "Ada", disease: "Black Plague", op: "add" }), "ok: Ada has The Black Plague: added to the sheet, its incubation running");
  assert.ok(itemOf(w.ada, "The Black Plague"));
  assert.equal(await line({ actor: "Ada", disease: "The Black Plague", op: "add" }), "refused: Ada already has The Black Plague");
  assert.equal(await line({ actor: "Ada", disease: "Rat Fever", op: "add" }), 'refused: "Rat Fever" is no disease in the books Dustin owns; near names: Ratte Fever');
  assert.match(await line({ actor: "Nobody", disease: "Ratte Fever", op: "add" }), /^refused: no single token/);
  // a test: owed, then failed
  assert.equal(await line({ actor: "Bo", disease: "Ratte Fever", op: "test", skill: "endurance", difficulty: "challenging" }),
    "ok: Bo, Ratte Fever, Endurance Challenging (+0): owed, open in their player's window; a fail adds Ratte Fever");
  assert.equal(itemOf(w.bo, "Ratte Fever"), undefined);
  T.forced.push(77);
  assert.equal(await T.land(T.list.at(-1)), "Bo, Ratte Fever, Endurance Challenging (+0) (77 against 40, -3 SL, failed): caught: Ratte Fever added to the sheet, its incubation running.");
  assert.ok(itemOf(w.bo, "Ratte Fever"));
  // someone code rolls for; a pass catches nothing
  T.forced.push(5);
  assert.equal(await line({ actor: "Porter", disease: "Ratte Fever", op: "test", skill: "endurance", difficulty: "easy" }), "ok: Porter, Ratte Fever, Endurance Easy (+40) (5 against 80, +8 SL, passed): not caught");
  assert.equal(itemOf(w.hire, "Ratte Fever"), undefined);
  assert.match(await line({ actor: "Cy", disease: "Ratte Fever", op: "test", skill: "endurance", difficulty: "easy" }), /^refused: Cy's player is away/);
  // days and cured
  const it = itemOf(w.bo, "Ratte Fever");
  it.system.incubation.value = "0"; it.system.duration = { value: "6", unit: "days", active: true };
  assert.equal(await line({ actor: "Bo", disease: "Ratte Fever", op: "days", by: -2 }), "ok: Bo's Ratte Fever: 6 to 4 days left");
  assert.equal(await line({ actor: "Bo", disease: "ratte fever", op: "days", by: -9 }), "ok: Bo's Ratte Fever: 4 to 1 day left (a treatment never takes the last day: `cured` ends it)");
  assert.equal(await line({ actor: "Bo", disease: "Ratte Fever", op: "days", by: 3 }), "ok: Bo's Ratte Fever: 1 to 4 days left");
  assert.equal(await line({ actor: "Bo", disease: "Ratte Fever", op: "cured" }), "ok: Bo's Ratte Fever is cured and off the sheet, its symptoms with it");
  assert.equal(itemOf(w.bo, "Ratte Fever"), undefined);
  assert.equal(await line({ actor: "Bo", disease: "Ratte Fever", op: "cured" }), 'refused: Bo has no "Ratte Fever" on the sheet (no illness at all)');
});

// ---------- Build 2: injuries ----------
test("Foundry: a broken bone: its end test is owed and pass stops there; failed, the loss stays for good; set in time, no test", async () => {
  const w = await world();
  const MS = globalThis.MalusSick;
  w.ada.items.push(item(w.ada, injury("Broken Bone (Minor)", "2")));
  w.hire.items.push(item(w.hire, injury("Broken Bone (Major)", "1")));
  w.bo.items.push(item(w.bo, injury("Broken Bone (Minor)", "1")));
  await w.K.days("campaign", null, T0, w.ctx());
  // Bo's is set by a healer within the week
  HOOKS.createItem(Object.assign(itemOf(w.bo, "Broken Bone (Minor)"), { parent: w.bo }));
  await settle();
  const t1 = { actor: w.ada, succeeded: true, context: { title: "Heal" }, result: { SL: 1, roll: 30, target: 65 } };
  await MS.healRolled(t1, MS.healOffer(t1, { heal: { on: "Bo", mode: "injury", what: "Broken Bone", used: [] } }, {}).offer, { text: "heal", fields: {} });
  assert.match(SENT.at(-1).text, /Heal by Ada on Bo, injury \(Broken Bone\): Broken Bone \(Minor\) is set \(passed, \+1 SL\): no Endurance Test at its end/);
  assert.equal((await w.K.plan("campaign", T0, dawnAt(5), w.ctx(), {})).stop, dawnAt(2), "Ada's end test falls due at the second dawn");
  T.forced.push(95);                                     // the hireling's is rolled at once, and fails
  let lines = await w.K.days("campaign", T0, dawnAt(1), w.ctx());
  assert.match(text(lines), /Bo: Broken Bone \(Minor\): set in time and healed well, off the sheet/);
  assert.equal(itemOf(w.bo, "Broken Bone (Minor)"), undefined);
  assert.match(text(lines), /Porter \(hireling\): Broken Bone \(Major\), Endurance Test at its end \(95 against 40, -5 SL, failed\): it has healed badly: a permanent loss by the book \(Core p\. 179\): -10 to Agility Tests/);
  const bad = itemOf(w.hire, "Broken Bone (Major), badly healed");
  assert.ok(bad); assert.equal(bad.flags.world.malusInjury.permanent, true);
  lines = await w.K.days("campaign", dawnAt(1), dawnAt(2), w.ctx());
  assert.match(text(lines), /Ada: Broken Bone \(Minor\) has run its days: the Endurance Test, Average \(\+20\): owed/);
  assert.match((await w.K.plan("campaign", dawnAt(2), dawnAt(3), w.ctx(), {})).refuse, /still owed/);
  T.forced.push(20);
  assert.match(await T.land(T.list.at(-1)), /it has set well and is healed, off the sheet\. Time can pass again\.$/);
  assert.equal(itemOf(w.ada, "Broken Bone (Minor)"), undefined);
  lines = await w.K.days("campaign", dawnAt(2), dawnAt(40), w.ctx());
  assert.ok(itemOf(w.hire, "Broken Bone (Major), badly healed"), "thirty days on it is still there");
  assert.doesNotMatch(text(lines), /badly healed/);
  assert.match(MS.dueText(w.hire), /carrying Broken Bone \(Major\), badly healed, for good/);
});

test("Foundry: a minor torn muscle takes the Heal skill's days once; a severed hand holds one Wound until a surgeon treats it, then the Endurance Test", async () => {
  const w = await world();
  const MS = globalThis.MalusSick;
  w.bo.items.push(item(w.bo, injury("Torn Muscle (Minor)", "20")), item(w.bo, injury("Severed Hand", "")));
  w.bo.system.status.wounds.value = 5;
  const heal = async (healer, what, mode, res) => {
    const t = { actor: healer, succeeded: res.ok, context: { title: "Heal" }, result: { SL: res.sl, roll: res.roll ?? 20, target: 45 } };
    await MS.healRolled(t, MS.healOffer(t, { heal: { on: "Bo", mode, what, used: [] } }, {}).offer, { text: "heal", fields: {} });
    return SENT.at(-1).text;
  };
  assert.match(await heal(w.ada, "Torn Muscle", "injury", { ok: true, sl: 3 }), /Torn Muscle \(Minor\): 4 days off \(1 and one for each SL, once: Core p\. 180\), 16 left/);
  assert.equal(itemOf(w.bo, "Torn Muscle (Minor)").system.duration.value, "16");
  assert.match(await heal(w.ada, "Torn Muscle", "injury", { ok: true, sl: 3 }), /once already/);
  assert.match(await heal(w.ada, "Wooden Leg", "injury", { ok: true, sl: 3 }), /Bo has no single "Wooden Leg" on the sheet \(Torn Muscle \(Minor\), Severed Hand\)/);
  // the hand: one Wound stays open
  await MS.healLine("> Heal: Bo, 20", "campaign");
  assert.equal(wounds(w.bo), 11);
  assert.match(MS.dueText(w.bo), /1 Wound stays open: 1 untreated amputation; carrying Torn Muscle \(Minor\), 16 days left; Severed Hand, for good; 1 Wound stays open until a surgeon treats it/);
  assert.match(await heal(w.ada, "Severed Hand", "surgery", { ok: true, sl: 1 }), /refused: the healer has no Surgery Talent/);
  w.ada.items.push(item(w.ada, { name: "Surgery", type: "talent", system: {} }));
  assert.match(await heal(w.ada, "Severed Hand", "surgery", { ok: true, sl: 1 }),
    /surgery \(Severed Hand\): Severed Hand: the stump is treated: the Wound it held back can heal now\. Bo, after surgery: owes an Average \(\+20\) Endurance Test, open in their player's window; a fail adds Minor Infection\./);
  await MS.healLine("> Heal: Bo, 5", "campaign");
  assert.equal(wounds(w.bo), 12);
  T.forced.push(99);
  assert.match(await T.land(T.list.at(-1)), /^Infection: Bo, after surgery: Average \(\+20\) Endurance Test \(99 against 60, -3 SL\), failed: Minor Infection added/);
  // an NPC healer with no Surgery is refused before any roll
  const n = T.rolls.length;
  assert.match(await MS.npcHeal({ who: "Rolf", test: "Heal", on: "Bo", ending: "surgery Severed Hand" }, { space: "campaign" }), /^refused: Rolf Brandt has no Surgery Talent/);
  assert.equal(T.rolls.length, n);
});

// ---------- Build 2: a healer for hire ----------
test("Foundry: a healer for hire: the fee's pay card first, the roll only when paid; a temple heals with no card; a PC pays for a hireling", async () => {
  const w = await world();
  const MS = globalThis.MalusSick;
  const bills = [];
  globalThis.MalusShop = { act: async (space, a) => { bills.push({ space, ...a }); return a.to === "Nobody" ? "bill needs to: a PC of the campaign" : `Pay card for ${a.amount} ("${a.for}") whispered to PB. When they press Pay your digest says so. Never take the coin yourself.`; } };
  w.bo.system.status.wounds.value = 2;
  const n = T.rolls.length;
  const ans = await MS.healer("campaign", { kind: "doktor", patient: "Bo", for: "heal" });
  assert.match(ans, /^a Guild doktor asks 5\/- \(Core p\. 309 .*\)\. Pay card for 60bp \("a Guild doktor: healing for Bo"\) whispered to PB\..* Nothing is rolled until it is paid/);
  assert.deepEqual(bills.at(-1), { space: "campaign", op: "bill", to: "Bo", amount: "60bp", for: "a Guild doktor: healing for Bo" });
  assert.equal(T.rolls.length, n, "nothing rolled"); assert.equal(wounds(w.bo), 2);
  assert.equal(MS.spaceState("campaign").jobs.length, 1);
  assert.equal(await MS.billPaid({ for: "a week at the inn", space: "campaign" }), null, "another bill is not ours");
  T.forced.push(21);                                     // 21 against 51: +3 SL, Intelligence Bonus 4
  const line = await MS.billPaid({ for: "a Guild doktor: healing for Bo", space: "campaign" });
  assert.match(line, /^\[Healer, from the DM Helper: a Guild doktor: healing for Bo is paid\. a Guild doktor rolled Heal: 21 against 51, \+3 SL, passed\. Heal by a Guild doktor on Bo: healed 7 /);
  assert.equal(wounds(w.bo), 9);
  assert.equal(TOLD.at(-1).now, true);
  assert.equal(MS.spaceState("campaign").jobs.length, 0);
  assert.equal(await MS.billPaid({ for: "a Guild doktor: healing for Bo", space: "campaign" }), null, "paid once");
  // the barber asks 3 shillings; a fee outside the book is refused; an apprentice does no surgery
  assert.match(await MS.healer("campaign", { kind: "barber", patient: "Bo", for: "tend", name: "Gotthard Neuber" }), /^Gotthard Neuber asks 3\/- \(Core pp\. 57, 309\)/);
  assert.match(await MS.healer("campaign", { kind: "doktor", patient: "Bo", fee: "1gc" }), /^refused: the book's fee .* from 4 to 6 shillings/);
  assert.match(await MS.healer("campaign", { kind: "apprentice", patient: "Bo", for: "surgery Severed Hand" }), /^refused: a physician's apprentice has no Surgery Talent/);
  // the temple: no card, healed at once; with a donation, the card for that sum
  w.ada.system.status.wounds.value = 4;
  const b0 = bills.length;
  T.forced.push(10);
  const temple = await MS.healer("campaign", { kind: "temple", patient: "Ada", for: "heal" });
  assert.match(temple, /^No fee \(Core pp\. 58, 189, 204, 210 .*\): no fee: a donation is expected, never demanded\..*\na priestess of Shallya rolled Heal: 10 against 40, \+3 SL, passed\.\nHeal by a priestess of Shallya on Ada: healed 6 /);
  assert.equal(bills.length, b0); assert.equal(wounds(w.ada), 10);
  await MS.healer("campaign", { kind: "temple", patient: "Ada", for: "tend", donation: "2ss" });
  assert.equal(bills.at(-1).amount, "24bp");
  // a hireling's fee: the DM says who pays
  w.hire.system.status.wounds.value = 3;
  assert.match(await MS.healer("campaign", { kind: "doktor", patient: "Porter" }), /^The fee is 5\/- .* Porter is no player's character, so code tracks no coin for them: say who pays\..* Nothing was rolled\.$/);
  await MS.healer("campaign", { kind: "doktor", patient: "Porter", payer: "Ada" });
  assert.equal(bills.at(-1).to, "Ada"); assert.equal(bills.at(-1).for, "a Guild doktor: healing for Porter");
  T.forced.push(30);
  assert.match(await MS.healer("campaign", { kind: "doktor", patient: "Porter", free: true }), /^The fee is 5\/- .*settled in the story, so no card was posted\.\na Guild doktor rolled Heal/);
  assert.equal(wounds(w.hire), 9);
  assert.match(await MS.healer("campaign", { kind: "doktor", patient: "Nobody" }), /^refused: no single token/);
});
