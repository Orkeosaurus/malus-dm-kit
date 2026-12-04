// Tests for food and water (issue #80, 2026-12-04): the module's Foundry side (malus-narrator/food.js) on a mocked
// Foundry: the sheets, the flags, the dawns, a PC's test written as waiting and applied on the table GM's window, a
// hireling's test rolled by code, pass's stop and refusal, travel's warning. Run: node --test tools/test/*.test.mjs
// The real check is the PC step (dm-kit/build-test/food/test-food.mjs).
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
let HOOKS = {}, CHAT = [], SAID = [], N = 0, ROLLS = [];
class Doc {
  constructor(o) { Object.assign(this, clone(o)); this.flags ??= {}; }
  getFlag(s, k) { return this.flags?.[s]?.[k]; }
  async setFlag(s, k, v) { await this.update({ [`flags.${s}.${k}`]: v }); }
  async unsetFlag(s, k) { await this.update({ [`flags.${s}.-=${k}`]: null }); }
  async update(u) {
    const ch = expand(u);
    merge(this, ch);
    if (this.documentName === "Actor") HOOKS.updateActor?.(this, ch);
  }
}
function actor(o) {
  const a = new Doc({ type: "character", documentName: "Actor", system: { characteristics: { t: { bonus: 3 } }, status: { wounds: { value: 12 }, advantage: { value: 0 } } }, ...o, items: undefined });
  a.items = new Coll(...(o.items ?? []).map(([name, q, type = "trapping"]) => { const it = new Doc({ id: `i${++N}`, name, type, system: { quantity: { value: q } } }); it.parent = a; it.toObject = () => clone({ ...it, parent: undefined }); return it; }));
  a.effects = new Coll();
  a.owner = o.owner ?? null;
  a.testUserPermission = (u) => u.id === a.owner;
  a.itemTypes = { skill: [{ name: "Endurance" }] };
  a.addSystemEffect = async (key) => { a.effects.push(Object.assign(new Doc({ id: `e${++N}`, name: key }), { statuses: new Set([key]) })); };
  a.removeSystemEffect = async (key) => { for (let i = a.effects.length - 1; i >= 0; i--) if (a.effects[i].statuses.has(key)) a.effects.splice(i, 1); };
  a.deleteEmbeddedDocuments = async (t, ids) => { for (const id of ids) { const i = a.effects.findIndex((e) => e.id === id); if (i >= 0) a.effects.splice(i, 1); } };
  a.createEmbeddedDocuments = async (t, list) => { for (const d of list) a.items.push(Object.assign(new Doc({ id: `i${++N}`, ...d }), { parent: a })); };
  a.hasCondition = () => false;
  a.addCondition = async (c) => { a.cond = c; };
  a.setupSkill = async (name, opts) => {
    const t = { preData: {}, opts, result: {}, succeeded: false };
    t.roll = async () => { const r = t.preData.roll ?? 50; t.result = { roll: r, SL: r <= 40 ? 1 : -2 }; t.succeeded = r <= 40; ROLLS.push([a.name, opts.fields.difficulty, r]); };
    return t;
  };
  return a;
}
const qty = (a, name) => a.items.find((i) => i.name === name)?.system.quantity.value;
const effs = (a) => [...a.effects].map((e) => [...e.statuses][0]).sort();

async function world() {
  HOOKS = {}; CHAT = []; SAID = []; N = 0; ROLLS = [];
  const ada = actor({ id: "aA", name: "Ada", owner: "uA", items: [["Rations", 3], ["Waterskin", 1]] });
  const bo = actor({ id: "aB", name: "Bo", owner: "uB", items: [["Rations", 0]] });
  const cy = actor({ id: "aC", name: "Cy", owner: "uC", items: [["Rations", 5]] });            // Cy's player is away
  const hire = actor({ id: "aH", name: "Porter", type: "npc", items: [] });
  const journals = { "DM Helper": new Doc({ name: "DM Helper" }), "DM Helper (Sandbox)": new Doc({ name: "DM Helper (Sandbox)" }) };
  const users = [{ id: "uG", name: "Gamemaster", isGM: true, active: true, isSelf: true }, { id: "uA", name: "PA", isGM: false, active: true },
    { id: "uB", name: "PB", isGM: false, active: true }, { id: "uC", name: "PC", isGM: false, active: false }];
  users.activeGM = users[0];
  const scenes = Object.assign([], { active: null });
  globalThis.foundry = { utils: { deepClone: clone } };
  globalThis.Hooks = { on: (n, f) => { HOOKS[n] = f; return 1; }, once() {} };
  globalThis.ChatMessage = { create: async (m) => { CHAT.push(m); return m; } };
  globalThis.DMHelperWatch = { say: (line, mode) => { SAID.push([mode, line]); return "queued"; } };
  globalThis.Roll = class { constructor(f) { this.f = f; } async roll() { this.total = 7; return this; } async toMessage() {} };
  globalThis.fetch = async () => ({ ok: false });
  delete globalThis.MalusFood; delete globalThis.MalusSpace; delete globalThis.CALENDARIA;
  globalThis.game = {
    user: users[0], users, scenes, actors: new Coll(ada, bo, cy, hire), time: { worldTime: dawnAt(1) - 20 * H },
    journal: { getName: (n) => journals[n] ?? null }, settings: { get: () => "" }, world: { id: "malus" },
    i18n: { localize: (k) => (k === "NAME.Endurance" ? "Endurance" : k) }, wfrp4e: { config: { systemEffects: {} } },
  };
  const F = await import(pathToFileURL(path.join(MOD, "food.js")).href + `?n=${Math.random()}`);
  F.initFood();
  const ctx = (o = {}) => ({ pcs: [ada, bo, cy], here: (a) => a.id !== "aC", hirelings: [{ actor: hire, employer: ada }], S, off: 0, sph: H, now: game.time.worldTime, ...o });
  return { F, ada, bo, cy, hire, journals, ctx };
}
const tick = () => new Promise((r) => setTimeout(r, 20));

test("Foundry: off, nothing is eaten; on, each dawn a day's food comes off the sheet (a hireling's off the employer's)", async () => {
  const w = await world();
  assert.deepEqual(await w.F.days("campaign", dawnAt(0), dawnAt(3), w.ctx()), [], "never switched on: nothing");
  assert.equal(qty(w.ada, "Rations"), 3);
  const on = await w.F.act("campaign", { op: "on", why: "the forest road" }, w.ctx());
  assert.match(on, /^Food and water are counted from now \(the forest road\)/);
  const lines = await w.F.days("campaign", game.time.worldTime, dawnAt(1), w.ctx({ dateOf: () => "day 1" }));
  assert.equal(lines.length, 1);
  assert.match(lines[0].line, /^Food and water at dawn \(day 1\): Ada: ate a day's food \(2 days left\)/);
  assert.match(lines[0].line, /Porter \(hireling\): ate a day's food from Ada's sheet \(1 day left\)/);
  assert.match(lines[0].line, /Bo: had no food, without food, day 1/);
  assert.ok(!/Cy/.test(lines[0].line), "an away player's PC is never counted");
  assert.equal(qty(w.ada, "Rations"), 1, "Ada's and the porter's day");
  assert.equal(qty(w.cy, "Rations"), 5);
  const priv = CHAT.filter((m) => m.whisper);
  assert.deepEqual(priv.map((m) => m.whisper), [["uA"], ["uB"]]);
  assert.match(priv[0].content, /^<p>Dawn: Ada ate a day's food and drank their fill\. Food left: 2 days\.<\/p>$/);
});

test("Foundry: the second dawn without food: Bo's test waits for the player; pass stops there, then is refused", async () => {
  const w = await world();
  await w.F.act("campaign", { op: "on" }, w.ctx());
  const from = game.time.worldTime;
  const pl = await w.F.plan("campaign", from, dawnAt(5), w.ctx());
  assert.equal(pl.stop, dawnAt(2), "Bo's first test falls on the second dawn");
  await w.F.days("campaign", from, dawnAt(2), w.ctx());
  const st = w.bo.getFlag("world", "malusFood");
  assert.equal(st.wait.length, 1);
  assert.equal(st.wait[0].diff, "challenging");
  assert.match((await w.F.plan("campaign", dawnAt(2), dawnAt(3), w.ctx())).refuse, /^Refused: Bo's Endurance test against hunger still waits/);
  assert.equal((await w.F.plan("campaign", dawnAt(2), dawnAt(2) + 5 * H, w.ctx())).refuse, undefined, "a pass before the next dawn is fine");
  assert.equal(w.F.statusLine("campaign", w.ctx()).includes("Bo no food day 2, test waiting"), true, w.F.statusLine("campaign", w.ctx()));
  assert.match(w.F.dueText(w.bo), /^without food \(day 2\): no natural healing/);
});

test("Foundry: the player's roll, written on the actor, is applied once on the table GM's window: Starvation 1, then 2+ and the damage", async () => {
  const w = await world();
  await w.F.act("campaign", { op: "on" }, w.ctx());
  await w.F.days("campaign", game.time.worldTime, dawnAt(2), w.ctx());
  await w.bo.setFlag("world", "malusFoodRolled", { need: "food", ok: false, sl: -2 });
  await tick();
  assert.deepEqual(effs(w.bo), ["starvation1"]);
  assert.equal(w.bo.getFlag("world", "malusFoodRolled"), undefined, "the roll is used once");
  assert.equal(w.bo.getFlag("world", "malusFood").wait.length, 0);
  assert.match(SAID.at(-1)[1], /^\[Food and water, from the DM Helper: Bo failed Endurance \(-2 SL\) against hunger .*Starvation 1 is on \(-10 S and T\)/);
  await w.F.days("campaign", dawnAt(2), dawnAt(4), w.ctx());
  assert.equal(w.bo.getFlag("world", "malusFood").wait[0].diff, "difficult");
  await w.bo.setFlag("world", "malusFoodRolled", { need: "food", ok: false, sl: -1 });
  await tick();
  assert.deepEqual(effs(w.bo), ["starvation2"]);
  assert.equal(w.bo.system.status.wounds.value, 8, "1d10 = 7, less Toughness Bonus 3: 4 Wounds");
  assert.match(SAID.at(-1)[1], /Starvation 2\+ is on in place of Starvation 1 .*4 Wounds lost \(1d10 = 7, less Toughness Bonus 3/);
  assert.ok(CHAT.some((m) => !m.whisper && /Bo weakens from hunger: Starvation 2\+, 4 Wounds lost/.test(m.content)));
});

test("Foundry: a hireling's test is rolled by code in the open; a full fed day lifts it all", async () => {
  const w = await world();
  w.ada.items[0].system.quantity.value = 0;
  await w.F.act("campaign", { op: "on" }, w.ctx());
  w.F.engine; globalThis.MalusFood.test.force([{ roll: 90 }]);
  const lines = await w.F.days("campaign", game.time.worldTime, dawnAt(2), w.ctx());
  assert.ok(ROLLS.some(([n, d, r]) => n === "Porter" && d === "challenging" && r === 90), JSON.stringify(ROLLS));
  assert.deepEqual(effs(w.hire), ["starvation1"]);
  assert.match(lines.at(-1).line, /Porter failed Endurance \(-2 SL\) against hunger/);
  w.ada.items[0].system.quantity.value = 4;
  const fed = await w.F.days("campaign", dawnAt(2), dawnAt(3), w.ctx());
  assert.deepEqual(effs(w.hire), [], "the penalty lifts after a full day of food and water");
  assert.match(fed[0].line, /Porter \(hireling\): ate a day's food from Ada's sheet.*every penalty lifts/);
});

test("Foundry: skip, fed, water scarce from the skins, fill; the strip and the travel warning", async () => {
  const w = await world();
  await w.F.act("campaign", { op: "on" }, w.ctx());
  assert.match(await w.F.act("campaign", { op: "skip", who: "Ada" }, w.ctx()), /^Ada goes without food today/);
  assert.match(await w.F.act("campaign", { op: "skip", who: "Cy" }, w.ctx()), /away/);
  assert.match(await w.F.act("campaign", { op: "fed", who: ["Bo"], why: "a farmer's table" }, w.ctx()), /^Fed today \(a farmer's table\): Bo\./);
  assert.match(await w.F.act("campaign", { op: "water", scarce: true, why: "a drought" }, w.ctx()), /water scarce \(a drought\): half a gallon a day each/);
  await w.F.days("campaign", game.time.worldTime, dawnAt(1), w.ctx());
  assert.equal(qty(w.ada, "Rations"), 2, "Ada skipped; only the porter ate off her sheet");
  assert.equal(w.bo.getFlag("world", "malusFood").noFood, 0, "Bo was fed");
  assert.equal(w.ada.getFlag("world", "malusFood").skins, 0.5);
  assert.equal(w.F.stripFor(w.ada).text, "No food, day 1 · Water 1 day");
  assert.equal(w.F.stripFor(w.ada).tone, "red");
  assert.match(await w.F.act("campaign", { op: "fill" }, w.ctx()), /^Every skin filled: Ada, Bo, Porter/);
  assert.equal(w.ada.getFlag("world", "malusFood").skins, null);
  const tl = w.F.travelLines("campaign", w.ctx(), 5).join("\n");
  assert.match(tl, /Ada is short of food for 2 \(with those they feed\): has 2 days, needs 10 days; water: carries a gallon, needs 2.5 gallons/);
  assert.match(tl, /Bo is short of food/);
  assert.match(tl, /Let the world say it before they set out/);
  assert.match(await w.F.act("campaign", { op: "forage", kind: "hunt", sl: 1 }, w.ctx()), /^That feeds 4 people/);
  assert.match(await w.F.act("campaign", { op: "off", why: "the inn" }, w.ctx()), /^Food and water are no longer counted \(the inn\)/);
  assert.equal(w.F.stripFor(w.ada), null, "the strip is hidden while it does not count");
});

test("Foundry: share moves food between sheets, on the player's word", async () => {
  const w = await world();
  await w.F.act("campaign", { op: "on" }, w.ctx());
  assert.match(await w.F.act("campaign", { op: "share", from: "Ada", to: "Bo", days: 2 }, w.ctx()), /^Ada gave 2 days of food to Bo/);
  assert.equal(qty(w.ada, "Rations"), 1);
  assert.equal(qty(w.bo, "Rations"), 2);
});
