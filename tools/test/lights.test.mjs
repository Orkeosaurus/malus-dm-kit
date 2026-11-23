// Tests for lights that burn down (issue #51, 2026-11-23; brief project-files/briefs/lights-burn.md): the engine
// (malus-narrator/lights-engine.js) on made-up carriers, and the module's Foundry side (lights.js) on a mocked
// Foundry. Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
// The real check is the PC step (the brief's "How to check it worked").
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const E = await import(pathToFileURL(path.join(MOD, "lights-engine.js")).href);

const H = 3600, M = 60;
const T0 = 1000 * H;                                   // a game time, in seconds: 16:00 on day 41
const hm = (t) => { const s = ((t % 86400) + 86400) % 86400; return `${String(Math.floor(s / H)).padStart(2, "0")}:${String(Math.floor((s % H) / M)).padStart(2, "0")}`; };
const ctx = (o = {}) => ({ now: T0, space: "campaign", who: "Lambert", strict: true, have: {}, clock: hm, ...o });
const lit = (source, have = {}, o = {}) => {
  const r = E.light(null, { source, ...(o.req ?? {}) }, ctx({ have, ...o }));
  assert.equal(r.ok, true, r.text);
  return r;
};

// ---------- what each light holds ----------
test("each source burns for its time: candle 2 h, torch 1 h, lantern 4 h, Davrich lamp 8 h, a spell its minutes", () => {
  assert.equal(E.timeLeft(lit("candle", { candle: 3 }).st.lit, T0), 2 * H);
  assert.equal(E.timeLeft(lit("torch", { torch: 1 }).st.lit, T0), 1 * H);
  assert.equal(E.timeLeft(lit("lantern", { lantern: 1 }).st.lit, T0), 4 * H);
  assert.equal(E.timeLeft(lit("storm lantern", { "storm lantern": 1 }).st.lit, T0), 4 * H);
  assert.equal(E.timeLeft(lit("davrich lamp", { "davrich lamp": 1 }).st.lit, T0), 8 * H);
  assert.equal(E.timeLeft(lit("spell", {}, { req: { minutes: 12 } }).st.lit, T0), 12 * M);
});

test("turning a lantern low halves how fast it burns: two hours of oil is four turned low, and back again", () => {
  const r = lit("lantern", { lantern: 1 });
  const two = E.settle(r.st, T0 + 2 * H).st;                      // two hours at a full flame
  assert.equal(E.timeLeft(two.lit, T0 + 2 * H), 2 * H);
  const low = E.setMode(two, { low: true }, ctx({ now: T0 + 2 * H }));
  assert.equal(low.ok, true, low.text);
  assert.equal(E.timeLeft(low.st.lit, T0 + 2 * H), 4 * H);
  assert.match(low.text, /turned low, 10 yards, 4 h left/);
  const up = E.setMode(low.st, { low: false }, ctx({ now: T0 + 4 * H }));   // two hours turned low = one of oil
  assert.equal(E.timeLeft(up.st.lit, T0 + 4 * H), 1 * H);
});

test("put out and lit again: the same candle keeps its time, and no fresh one comes off the sheet", () => {
  const r = lit("candle", { candle: 2 });
  assert.equal(r.use.item, 1);
  const o = E.out(r.st, ctx({ now: T0 + 40 * M }));
  assert.equal(o.ok, true);
  assert.match(o.text, /candle is out: 1 h 20 min left in it/);
  assert.equal(o.st.lit, null);
  const again = E.light(o.st, { source: "candle" }, ctx({ now: T0 + 3 * H, have: { candle: 1 } }));
  assert.equal(again.ok, true);
  assert.equal(again.use.item, 0);
  assert.equal(E.timeLeft(again.st.lit, T0 + 3 * H), 80 * M);
  assert.match(again.chat, /lights the candle again: about 1 hour 20 minutes left/);
});

test("low at 15 minutes left, or a quarter of a short light's time", () => {
  const lantern = lit("lantern", { lantern: 1 }).st;
  assert.equal(E.settle(lantern, T0 + 3 * H + 44 * M).events.length, 0);
  const s = E.settle(lantern, T0 + 3 * H + 50 * M);
  assert.deepEqual(s.events.map((e) => [e.kind, e.at]), [["low", T0 + 3 * H + 45 * M]]);
  assert.equal(E.settle(s.st, T0 + 3 * H + 55 * M).events.length, 0, "low is said once");
  const spell = lit("spell", {}, { req: { minutes: 30 } }).st;
  assert.equal(E.lowMark(spell.lit), 450);                         // a 30 minute spell gutters for its last 7.5
  assert.equal(E.settle(spell, T0 + 22 * M).events.length, 0);
  assert.equal(E.settle(spell, T0 + 23 * M).events[0].kind, "low");
});

test("a move past the end reports when it ran out, and the lamp is dry", () => {
  const st = lit("lantern", { lantern: 1 }).st;
  const s = E.settle(st, T0 + 4 * H + 25 * M);
  assert.deepEqual(s.events.map((e) => [e.kind, e.at]), [["out", T0 + 4 * H]], "only the end, not the low it passed");
  assert.equal(s.st.lit, null);
  assert.equal(s.st.left.lantern, 0);
  const line = E.eventLine(s.events[0], T0 + 4 * H + 25 * M, "Lambert", { clock: hm });
  assert.equal(line, "Lambert's lantern ran dry at 20:00, 25 min before now; the token is dark. Say it in the story.");
  const candle = E.settle(lit("candle", { candle: 1 }).st, T0 + 5 * H);
  assert.equal(candle.st.left.candle, null, "a candle burnt away leaves nothing to relight");
  assert.match(E.eventLine(candle.events[0], T0 + 5 * H, "Gundrik", { clock: hm }), /^Gundrik's candle burnt out at 18:00, 3 h before now/);
});

test("going back in time gives a burning light its time back and relights nothing that was spent", () => {
  const st = lit("lantern", { lantern: 1 }).st;
  const low = E.settle(st, T0 + 3 * H + 50 * M).st;
  assert.equal(low.lit.said, "low");
  const back = E.settle(low, T0 + 2 * H);
  assert.equal(back.changed, true);
  assert.equal(back.st.lit.said, null, "no longer low: the flame is a full one again");
  assert.equal(E.timeLeft(back.st.lit, T0 + 2 * H), 2 * H);
  const spent = E.settle(st, T0 + 5 * H).st;
  const before = E.settle(spent, T0 + 1 * H);
  assert.equal(before.st.lit, null);
  assert.equal(before.events.length, 0);
});

test("a spell needs no fuel and no sheet, and ends by itself", () => {
  const r = E.light(null, { source: "spell", minutes: 12, as: "lantern" }, ctx({ have: {} }));
  assert.equal(r.ok, true);
  assert.deepEqual(r.use, { item: 0, oil: 0 });
  assert.equal(E.lightConfig(r.st, T0).dim, 20);
  assert.match(r.text, /Light spell: 12 min \(no fuel; it ends by itself, Core p\. 241\)/);
  assert.match(E.light(null, { source: "spell" }, ctx()).text, /needs minutes/);
  const s = E.settle(r.st, T0 + 13 * M);
  assert.equal(s.events[0].kind, "out");
  assert.match(E.eventLine(s.events[0], T0 + 13 * M, "Lambert", { clock: hm }), /Light spell faded/);
  assert.equal(E.out(r.st, ctx()).text, "Lambert's Light spell ends.");
});

test("a lantern never lit holds one fill; after that a dry one takes a Lamp Oil, and none is refused", () => {
  const first = lit("lantern", { lantern: 1, "lamp oil": 2 });
  assert.equal(first.use.oil, 0, "decision 8: the first fill is in it");
  assert.match(first.text, /4 h of oil, its first fill/);
  assert.equal(first.chat, "Lambert lights a lantern: about 4 hours of oil.");
  const dry = E.settle(first.st, T0 + 5 * H).st;
  const none = E.light(dry, { source: "lantern" }, ctx({ now: T0 + 5 * H, have: { lantern: 1 } }));
  assert.equal(none.ok, false);
  assert.match(none.text, /lantern is dry and the sheet holds no Lamp Oil/);
  const filled = E.light(dry, { source: "lantern" }, ctx({ now: T0 + 5 * H, have: { lantern: 1, "lamp oil": 2 } }));
  assert.equal(filled.ok, true);
  assert.equal(filled.use.oil, 1);
  assert.match(filled.text, /1 Lamp Oil taken off the sheet, 1 left/);
  assert.equal(filled.chat, "Lambert lights a lantern: about 4 hours of oil. 1 Lamp Oil used, 1 left.");
});

test("only what the sheet holds can be lit for a PC; an NPC the DM gave one is lit without the sheet", () => {
  const r = E.light(null, { source: "candle" }, ctx({ have: { lantern: 1 } }));
  assert.equal(r.ok, false);
  assert.match(r.text, /^Refused: Lambert's sheet holds no candle\./);
  assert.equal(E.light(null, { source: "storm lantern" }, ctx({ have: { lantern: 1 } })).ok, false);
  const npc = E.light(null, { source: "torch" }, ctx({ who: "Watchman", strict: false, have: {} }));
  assert.equal(npc.ok, true);
  assert.equal(npc.chat, null, "no chat line for an NPC's light");
  assert.match(npc.text, /None on the sheet: given in the story/);
  assert.match(npc.text, /20 yards, the Dwarf Bundle .*1 hour is a table rule/);
  // a lantern the DM gave an NPC in the story (the PC step, 2026-11-23: it said "its first fill", a sheet's word)
  const lamp = E.light(null, { source: "lantern" }, ctx({ who: "Watchman", strict: false, have: {} }));
  assert.equal(lamp.ok, true);
  assert.equal(lamp.use.oil, 0);
  assert.match(lamp.text, /^Watchman lights a lantern: 4 h of oil\. None on the sheet: given in the story/);
  assert.doesNotMatch(lamp.text, /first fill/);
  assert.equal(E.timeLeft(lamp.st.lit, T0), 4 * 3600);
});

test("a refill tops a lantern up from one Lamp Oil and says what did not fit; a full one is refused", () => {
  const r = lit("lantern", { lantern: 1, "lamp oil": 1 });
  assert.equal(E.refill(r.st, {}, ctx({ have: { lantern: 1, "lamp oil": 1 } })).ok, false, "a never-used lantern is full");
  const st = E.settle(r.st, T0 + 3 * H).st;                        // 1 h of oil left
  const f = E.refill(st, {}, ctx({ now: T0 + 3 * H, have: { lantern: 1, "lamp oil": 1 } }));
  assert.equal(f.ok, true, f.text);
  assert.equal(E.timeLeft(f.st.lit, T0 + 3 * H), 4 * H);
  assert.match(f.text, /refilled: 4 h of oil, still lit\. 1 Lamp Oil taken off the sheet, 0 left\. 1 h of that flask did not fit and is lost\./);
  assert.equal(f.chat, "Lambert refills a lantern: about 4 hours of oil. 1 Lamp Oil used, 0 left.");
  const dry = E.settle(f.st, T0 + 8 * H).st;
  const noOil = E.refill(dry, {}, ctx({ now: T0 + 8 * H, have: { lantern: 1 } }));
  assert.equal(noOil.ok, false);
  assert.match(noOil.text, /sheet holds no Lamp Oil/);
  const given = E.refill(dry, {}, ctx({ now: T0 + 8 * H, have: { lantern: 1, "lamp oil": 3 }, oilFrom: "Miri" }));
  assert.match(given.text, /1 Lamp Oil taken from Miri's sheet, 2 left/);
});

test("refill, turn low, seven hours: still lit, low after 7 h 45 min, out at 8 h (the brief's check 5)", () => {
  const st = E.settle(lit("lantern", { lantern: 1 }).st, T0 + 4 * H + 20 * M).st;    // dry
  const f = E.refill(st, {}, ctx({ now: T0 + 4 * H + 20 * M, have: { lantern: 1, "lamp oil": 1 } }));
  const on = E.light(f.st, { source: "lantern", low: true }, ctx({ now: T0 + 4 * H + 20 * M, have: { lantern: 1 } }));
  const t1 = T0 + 4 * H + 20 * M;
  assert.equal(E.settle(on.st, t1 + 7 * H).events.length, 0);
  assert.equal(E.settle(on.st, t1 + 7 * H + 45 * M).events[0].kind, "low");
  assert.deepEqual(E.settle(on.st, t1 + 8 * H).events.map((e) => [e.kind, e.at]), [["out", t1 + 8 * H]]);
});

test("a storm lantern aims 30 yards in a 90 degree arc or shuts dark while it burns; a candle has no shutters", () => {
  const r = lit("storm lantern", { "storm lantern": 1 });
  const aimed = E.setMode(r.st, { aimed: true }, ctx());
  assert.deepEqual([E.lightConfig(aimed.st, T0).dim, E.lightConfig(aimed.st, T0).angle], [30, 90]);
  const shut = E.setMode(aimed.st, { shut: true }, ctx({ now: T0 + H }));
  assert.equal(E.lightConfig(shut.st, T0 + H).dim, 0);
  assert.equal(E.timeLeft(shut.st.lit, T0 + H), 3 * H, "shut or not, it burns");
  assert.match(E.setMode(lit("candle", { candle: 1 }).st, { shut: true }, ctx()).text, /Only a storm lantern has shutters/);
  assert.match(E.setMode(lit("torch", { torch: 1 }).st, { low: true }, ctx()).text, /Only a lantern or a storm lantern turns low/);
});

test("one lit light at a time", () => {
  const r = lit("candle", { candle: 1 });
  const two = E.light(r.st, { source: "torch" }, ctx({ have: { torch: 1 } }));
  assert.equal(two.ok, false);
  assert.match(two.text, /already carries a lit candle \(2 h left\)\. One lit light at a time/);
});

// ---------- set down and picked up (decision 12) ----------
test("a light set down burns on where it lies and is picked up with the time it has left", () => {
  const r = lit("torch", { torch: 1 });
  const d = E.setDown(r.st, ctx({ now: T0 + 10 * M }));
  assert.equal(d.ok, true);
  assert.equal(d.st.lit, null, "the carrier no longer has it");
  assert.equal(d.down.down.by, "Lambert");
  const later = E.settle(d.down, T0 + 40 * M).st;                 // 30 minutes on the floor
  assert.equal(E.timeLeft(later.lit, T0 + 40 * M), 20 * M);
  assert.equal(E.lightConfig(later, T0 + 40 * M).dim, 20);
  const p = E.pickUp(null, later, ctx({ who: "Miri", now: T0 + 40 * M }));
  assert.equal(p.ok, true, p.text);
  assert.equal(p.text, "Miri picks up the torch Lambert set down: 20 min left, still lit.");
  assert.equal(E.timeLeft(p.st.lit, T0 + 40 * M), 20 * M);
  assert.equal(p.down.gone, true);
  assert.equal(E.pickUp(null, p.down, ctx()).ok, false, "gone is gone");
  const busy = E.pickUp(lit("candle", { candle: 1 }).st, later, ctx({ now: T0 + 40 * M }));
  assert.match(busy.text, /already carries a lit candle/);
});

test("setting a lamp down leaves the carrier's lamp dry, so lighting 'another' takes oil, never a free first fill", () => {
  const d = E.setDown(lit("lantern", { lantern: 1 }).st, ctx());
  assert.equal(d.st.left.lantern, 0);
  assert.equal(E.light(d.st, { source: "lantern" }, ctx({ have: { lantern: 1 } })).ok, false);
});

test("a lit light is not picked up by someone holding a used one of the same kind: its time would be lost", () => {
  const down = E.setDown(lit("torch", { torch: 1 }, { who: "Miri" }).st, ctx({ who: "Miri" })).down;
  const half = E.out(lit("torch", { torch: 1 }).st, ctx({ now: T0 + 20 * M })).st;            // a torch put out, 40 min in it
  const p = E.pickUp(half, down, ctx({ now: T0 + 20 * M }));
  assert.equal(p.ok, false);
  assert.match(p.text, /already holds a used torch/);
  assert.equal(E.pickUp(null, down, ctx({ now: T0 + 20 * M })).ok, true, "with empty hands it is picked up");
});

test("a refill needs the lamp on the sheet, even one lit before", () => {
  const dry = E.settle(lit("lantern", { lantern: 1 }).st, T0 + 5 * H).st;
  const r = E.refill(dry, { source: "lantern" }, ctx({ now: T0 + 5 * H, have: { lantern: 0, "lamp oil": 1 } }));
  assert.equal(r.ok, false);
  assert.match(r.text, /^Refused: Lambert's sheet holds no lantern/);
  assert.doesNotMatch(r.text, /decision/, "the DM's answer names no design decision");
});

// ---------- what the map shows ----------
test("the token's light: the book's reach, guttering and a quarter less when low, dark when out", () => {
  const st = lit("lantern", { lantern: 1 }).st;
  assert.deepEqual(E.lightConfig(st, T0), { dim: 20, bright: 10, angle: 360, color: "#ffc477", alpha: 0.4, animation: { type: "torch", speed: 2, intensity: 2 } });
  const low = E.lightConfig(st, T0 + 3 * H + 50 * M);
  assert.equal(low.dim, 15);
  assert.equal(low.animation.type, "flame");
  assert.equal(E.lightConfig(st, T0 + 5 * H).dim, 0);
  assert.equal(E.lightConfig(lit("torch", { torch: 1 }).st, T0).dim, 20, "a torch lights 20 yards (the Dwarf Bundle, which replaced decision 2's 15)");
  assert.equal(E.lightConfig(lit("spell", {}, { req: { minutes: 12 } }).st, T0).dim, 20, "the Light spell: a torch's light");
  assert.equal(E.lightConfig(lit("spell", {}, { req: { minutes: 12, as: "candle" } }).st, T0).dim, 10);
  assert.equal(E.lightConfig(lit("davrich lamp", { "davrich lamp": 1 }).st, T0).animation.type, null, "a steady flame");
  // a light whose space is not the world clock's shows its last said state
  assert.equal(E.lightConfig(E.settle(st, T0 + 3 * H + 50 * M).st, null).dim, 15);
  assert.equal(E.lightConfig(st, null).dim, 20);
  assert.equal(E.sameLight({ dim: 20, bright: 10, angle: 360, color: "#FFC477", animation: { type: "torch", speed: 2, intensity: 2 } }, E.lightConfig(st, T0)), true);
  assert.equal(E.sameLight({ dim: 20, bright: 10 }, E.lightConfig(st, T0 + 3 * H + 50 * M)), false);
  assert.equal(E.sameLight({ dim: 0, bright: 0, animation: { type: "torch" } }, E.DARK), true);
});

test("the Lights line and the names lit through a long pass", () => {
  const a = E.entryOf(E.settle(lit("lantern", { lantern: 1 }).st, T0 + 50 * M).st, T0 + 50 * M, "Lambert");
  const b = E.entryOf(E.settle(lit("candle", { candle: 1 }).st, T0 + 80 * M).st, T0 + 80 * M, "Gundrik");
  const c = E.entryOf(E.setDown(lit("torch", { torch: 1 }).st, ctx()).down, T0 + 40 * M, "Miri", true);
  assert.equal(E.lightsLine([a, b, c]), "Lights: Lambert lantern 3 h 10 min; Gundrik candle 40 min; torch set down by Miri 20 min");
  const lowB = E.entryOf(lit("candle", { candle: 1 }).st, T0 + 110 * M, "Gundrik");
  assert.equal(E.lightsLine([lowB]), "Lights: Gundrik candle 10 min, low");
  assert.equal(E.lightsLine([null]), "");
  assert.equal(E.litNames([a, c]), "Lambert's lantern, the torch Miri set down");
});

test("the sheet's items are known by their names", () => {
  assert.deepEqual(["Candle", "Candles", "Lamp Oil", "Lantern", "Storm Lantern", "Lantern (Storm)", "Davrich Lamp", "Torch", "Candlestick", "Oil of Bugman", "Rope"].map(E.itemKind),
    ["candle", "candle", "lamp oil", "lantern", "storm lantern", "storm lantern", "davrich lamp", "torch", null, null, null]);
  assert.deepEqual(["Storm-Lantern", "davrich", "LIGHT", "Lanterns"].map(E.sourceOf), ["storm lantern", "davrich lamp", "spell", "lantern"]);
});

// ---------- the module (lights.js) on a mocked Foundry ----------
// Updates merge the way Foundry's do (nested objects merged key by key, null and plain values replaced), so a state
// written with every key is checked against the real behaviour, not a plain assignment.
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
function merge(into, from) {
  for (const [k, v] of Object.entries(from)) {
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
  get size() { return this.length; }
  get contents() { return [...this]; }
}
class Doc {
  constructor(o) { Object.assign(this, clone(o)); this.flags ??= {}; }
  getFlag(s, k) { return this.flags?.[s]?.[k]; }
  async setFlag(s, k, v) { merge(this, { flags: { [s]: { [k]: v } } }); }
  async update(u) { merge(this, expand(u)); }
}
let N = 0;
class Scene extends Doc {
  constructor(o) { super({ grid: { size: 100, distance: 2 }, ...o, tokens: undefined, lights: undefined }); this.tokens = new Coll(); this.lights = new Coll(); }
  addToken(o) { const t = new Doc({ x: 0, y: 0, width: 1, height: 1, light: {}, ...o }); t.parent = this; Object.defineProperty(t, "actor", { get: () => game.actors.get(t.actorId) }); this.tokens.push(t); return t; }
  async updateEmbeddedDocuments(type, ups) {
    const coll = type === "Token" ? this.tokens : this.lights;
    for (const u of ups) { const d = coll.get(u._id); const { _id, ...rest } = u; merge(d, expand(rest)); }
    (this.writes ??= []).push([type, ups.length]);
  }
  async createEmbeddedDocuments(type, list) {
    return list.map((o) => { const d = new Doc({ id: `L${++N}`, ...o }); d.parent = this; this.lights.push(d); return d; });
  }
}
function item(name, qty) { const it = new Doc({ id: `i${++N}`, name, system: { quantity: { value: qty } } }); return it; }
function actor(o) {
  const a = new Doc({ type: "character", items: undefined, ...o });
  a.items = new Coll(...(o.items ?? []).map(([n, q]) => item(n, q)));
  a.owner = o.owner ?? null;
  a.hasPlayerOwner = !!a.owner;
  a.testUserPermission = (u) => u.id === a.owner;
  return a;
}
const qty = (a, name) => a.items.find((i) => i.name === name)?.system.quantity.value;
let CHAT = [], HOOKS = {}, SAID = [];
async function world({ sandboxActive = false } = {}) {
  N = 0; CHAT = []; HOOKS = {}; SAID = [];
  const cave = new Scene({ id: "s1", name: "Drip Cave" });
  const road = new Scene({ id: "s2", name: "Road" });
  const sand = new Scene({ id: "s3", name: "Sandbox cellar", flags: { world: { tutorial: true } } });
  const lambert = actor({ id: "aL", name: "Lambert", owner: "uR", items: [["Lantern", 1], ["Lamp Oil", 2], ["Candle", 1]] });
  const miri = actor({ id: "aM", name: "Miri", owner: "uS", items: [["Lamp Oil", 3]] });
  const copy = actor({ id: "aC", name: "Lambert (Tutorial)", owner: "uR", flags: { world: { tutorialCopy: true, tutorialOf: "aL" } }, items: [["Torch", 2]] });
  const watch = actor({ id: "aW", name: "Watchman", type: "npc" });
  cave.addToken({ id: "tL", name: "Lambert", actorId: "aL", actorLink: true, x: 1000, y: 1000 });
  cave.addToken({ id: "tM", name: "Miri", actorId: "aM", actorLink: true, x: 1100, y: 1000 });
  cave.addToken({ id: "tW", name: "Watchman", actorId: "aW", actorLink: false, x: 3000, y: 1000 });
  road.addToken({ id: "tL2", name: "Lambert", actorId: "aL", actorLink: true });
  sand.addToken({ id: "tC", name: "Lambert (Tutorial)", actorId: "aC", actorLink: true });
  const journals = { "DM Helper": new Doc({ name: "DM Helper" }), "DM Helper (Sandbox)": new Doc({ name: "DM Helper (Sandbox)" }) };
  const users = Object.assign([{ id: "uC", name: "Claude", isGM: true, active: true, isSelf: true }, { id: "uR", name: "Riki", isGM: false, active: true }, { id: "uS", name: "Sable", isGM: false, active: true }],
    { activeGM: null });
  users.activeGM = users[0];
  const scenes = Object.assign([cave, road, sand], { active: sandboxActive ? sand : cave });
  scenes.get = (id) => scenes.find((s) => s.id === id);
  globalThis.foundry = { utils: { deepClone: clone } };
  globalThis.Hooks = { on: (n, f) => { HOOKS[n] = f; return 1; }, once() {} };
  globalThis.ChatMessage = { create: async (m) => { CHAT.push(m); return m; } };
  globalThis.DMHelperWatch = { say: (line, mode) => { SAID.push([mode, line]); return "queued"; } };
  delete globalThis.MalusLights; delete globalThis.MalusSpace; delete globalThis.CALENDARIA;
  globalThis.game = {
    user: users[0], users, scenes, actors: new Coll(lambert, miri, copy, watch), time: { worldTime: T0 },
    journal: { getName: (n) => journals[n] ?? null }, settings: { get: () => "" }, world: { id: "malus" },
  };
  const M = await import(pathToFileURL(path.join(MOD, "lights.js")).href + `?n=${Math.random()}`);
  M.initLights();
  return { M, cave, road, sand, lambert, miri, copy, watch, journals };
}

test("Foundry: a PC lights a never-lit lantern: no oil used, one chat line, every token of theirs lights 20 yards", async () => {
  const w = await world();
  const r = await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" });
  assert.match(r, /^Lambert lights a lantern: 4 h of oil, its first fill/);
  assert.equal(qty(w.lambert, "Lamp Oil"), 2, "decision 8: nothing off the sheet");
  assert.equal(CHAT.length, 1);
  assert.equal(CHAT[0].content, "<p>Lambert lights a lantern: about 4 hours of oil.</p>");
  assert.deepEqual(CHAT[0].flags, { "malus-narrator": { machine: true } });
  assert.equal(w.cave.tokens.get("tL").light.dim, 20);
  assert.equal(w.road.tokens.get("tL2").light.dim, 20, "the same carrier on another map of the campaign");
  assert.equal(w.sand.tokens.get("tC").light.dim, undefined, "the sandbox copy is another carrier");
  assert.equal(w.lambert.getFlag("world", "malusLight").lit.space, "campaign");
});

test("Foundry: a pass settles before the clock moves: low, then dark, with the game time it happened", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" });
  const low = await w.M.settle("campaign", T0 + 3 * H + 50 * M);
  assert.equal(low.length, 1);
  assert.match(low[0].line, /^Lambert's lantern began to gutter at 19:45, 5 min before now: 10 min left now/);
  const t = w.cave.tokens.get("tL");
  assert.deepEqual([t.light.dim, t.light.animation.type], [15, "flame"]);
  game.time.worldTime = T0 + 3 * H + 50 * M;
  const out = await w.M.settle("campaign", T0 + 4 * H + 10 * M);
  assert.equal(out[0].line, "Lambert's lantern ran dry at 20:00, 10 min before now; the token is dark. Say it in the story.");
  assert.equal(t.light.dim, 0);
  assert.equal(w.road.tokens.get("tL2").light.dim, 0);
  game.time.worldTime = T0 + 4 * H + 10 * M;
  assert.deepEqual(await w.M.settle("campaign"), [], "the hook after the move finds nothing left to say");
});

test("Foundry: a hand on the calendar sends the lines to the DM's next digest from the table GM's window", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "candle" });
  game.time.worldTime = T0 + 3 * H;
  HOOKS.updateWorldTime();
  await new Promise((r) => setTimeout(r, 1700));
  assert.equal(SAID.length, 1);
  assert.equal(SAID[0][0], "campaign");
  assert.match(SAID[0][1], /^Lambert's candle burnt out at 18:00, 1 h before now/);
});

test("Foundry: the sheet decides: a candle comes off it, a candle not on it is refused, an NPC is given one", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "candle" });
  assert.equal(qty(w.lambert, "Candle"), 0);
  assert.equal(w.lambert.items.length, 3, "nothing is deleted: the quantity goes to 0");
  assert.match(CHAT[0].content, /Lambert lights a candle: about 2 hours\. 1 candle used, 0 left\./);
  assert.match(await w.M.light("campaign", w.cave, { who: "Miri", source: "torch" }), /^Refused: Miri's sheet holds no torch/);
  const npc = await w.M.light("campaign", w.cave, { who: "Watchman", source: "torch" });
  assert.match(npc, /None on the sheet: given in the story/);
  assert.equal(CHAT.length, 1, "no chat line for an NPC");
  assert.equal(w.cave.tokens.get("tW").getFlag("world", "malusLight").lit.source, "torch", "an unlinked NPC keeps it on its token");
});

test("Foundry: put out keeps the candle's time, and a merging update clears it again when relit", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "candle" });
  game.time.worldTime = T0 + 30 * M;
  assert.match(await w.M.light("campaign", w.cave, { who: "Lambert", source: "none" }), /candle is out: 1 h 30 min left in it/);
  assert.equal(w.cave.tokens.get("tL").light.dim, 0);
  assert.equal(w.lambert.getFlag("world", "malusLight").left.candle, 90 * M);
  game.time.worldTime = T0 + 2 * H;
  assert.match(await w.M.light("campaign", w.cave, { who: "Lambert", source: "candle" }), /lights the candle again: 1 h 30 min left/);
  const st = w.lambert.getFlag("world", "malusLight");
  assert.equal(st.left.candle, null);
  assert.equal(st.lit.source, "candle");
});

test("Foundry: a refill takes the Lamp Oil, from another PC's sheet when that player hands it over", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" });
  game.time.worldTime = T0 + 5 * H;
  await w.M.settle("campaign");
  const r = await w.M.light("campaign", w.cave, { who: "Lambert", refill: true, from: "Miri" });
  assert.match(r, /refilled: 4 h of oil\. 1 Lamp Oil taken from Miri's sheet, 2 left\./);
  assert.deepEqual([qty(w.miri, "Lamp Oil"), qty(w.lambert, "Lamp Oil")], [2, 2]);
  assert.match(await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern", low: true }), /lights the lantern again: 8 h left in it\. 10 yards, turned low/);
});

test("Foundry: a light of the other space is left alone, and is lit only on its own clock", async () => {
  const w = await world();
  assert.match(await w.M.light("sandbox", w.sand, { who: "Lambert", source: "torch" }), /^Refused: the world clock is the campaign's/);
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "candle" });
  w.copy.flags.world.malusLight = { lit: { source: "torch", fuel: 3600, full: 3600, at: T0 - 10 * H, space: "sandbox" }, left: {} };
  const lines = await w.M.settle("campaign", T0 + 30 * M);
  assert.equal(lines.length, 0);
  assert.equal(w.copy.getFlag("world", "malusLight").lit.source, "torch", "the sandbox's torch did not burn on the campaign's clock");
  assert.deepEqual(await w.M.settle("sandbox", T0 + 30 * M), [], "nor is it settled while the campaign holds the clock");
});

test("Foundry: a torch set down burns on, stays where it lies, and is picked up within reach with its time", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Miri", source: "torch" }).catch(() => {});
  w.miri.items.push(item("Torch", 1));
  await w.M.light("campaign", w.cave, { who: "Miri", source: "torch" });
  const d = await w.M.light("campaign", w.cave, { who: "Miri", down: true });
  assert.match(d, /Miri sets the torch down where they stand: it burns on \(1 h left\)/);
  assert.equal(w.cave.lights.length, 1);
  const L = w.cave.lights[0];
  assert.deepEqual([L.x, L.y, L.config.dim, L.hidden], [1150, 1050, 20, false]);
  assert.equal(w.cave.tokens.get("tM").light.dim, 0, "Miri's token no longer carries it");
  w.cave.tokens.get("tM").x = 5000;                                      // Miri walks away
  game.time.worldTime = T0 + 30 * M;
  await w.M.settle("campaign");
  assert.match(w.M.statusLine(w.cave), /torch set down by Miri 30 min/);
  assert.match(await w.M.light("campaign", w.cave, { who: "Miri", pick: true }), /is \d+ yards from Miri: within 2 yards/);
  const p = await w.M.light("campaign", w.cave, { who: "Lambert", pick: true });
  assert.equal(p, "Lambert picks up the torch Miri set down: 30 min left, still lit.");
  assert.equal(L.hidden, true);
  assert.equal(L.flags.world.malusLight.gone, true, "kept hidden, to be used again");
  assert.equal(w.cave.tokens.get("tL").light.dim, 20);
  assert.equal(w.road.tokens.get("tL2").light.dim, 20, "the torch is Lambert's now, on every map of his");
  // the next light set down on that map uses the same Foundry light
  await w.M.light("campaign", w.cave, { who: "Lambert", down: true });
  assert.equal(w.cave.lights.length, 1);
  assert.equal(L.hidden, false);
});

test("Foundry: the party's new map: a carrier's new token wears the light it carries", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" });
  const fresh = w.road.addToken({ id: "tL3", name: "Lambert", actorId: "aL", actorLink: true });
  await HOOKS.createToken(fresh);
  assert.equal(fresh.light.dim, 20);
});

test("Foundry: list and the names lit through a long pass", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" });
  await w.M.light("campaign", w.cave, { who: "Watchman", source: "torch" });
  assert.equal(w.M.litThrough("campaign"), "Lambert's lantern, Watchman's torch");
  const list = await w.M.light("campaign", w.cave, { op: "list" });
  assert.match(list, /^Lights on "Drip Cave":\n- Lambert: lantern lit, 4 h left\.\n- Watchman: torch lit, 1 h left\.$/);
  assert.deepEqual(w.M.onScene(w.cave).map((e) => [e.who, e.source]), [["Lambert", "lantern"], ["Watchman", "torch"]]);
});

test("Foundry: a sandbox light burns on the sandbox's clock, whatever flags its carrier's sheet has", async () => {
  const w = await world({ sandboxActive: true });
  const hire = actor({ id: "aH", name: "Sandbox Hireling", type: "npc", flags: { world: { tutorialNPC: true } } });
  game.actors.push(hire);
  w.sand.addToken({ id: "tH", name: "Sandbox Hireling", actorId: "aH", actorLink: true });
  assert.match(await w.M.light("sandbox", w.sand, { who: "Sandbox Hireling", source: "torch" }), /given in the story/);
  const lines = await w.M.settle("sandbox", T0 + 2 * H);
  assert.equal(lines.length, 1);
  assert.match(lines[0].line, /^Sandbox Hireling's torch burnt out at 17:00/);
  assert.equal(w.sand.tokens.get("tH").light.dim, 0);
});

test("Foundry: a lamp set down is not on the carrier's sheet to fill and light again", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" });
  await w.M.light("campaign", w.cave, { who: "Lambert", down: true });
  for (const a of [{ refill: true, source: "lantern" }, { source: "lantern" }]) {
    const r = await w.M.light("campaign", w.cave, { who: "Lambert", ...a });
    assert.match(r, /^Refused: Lambert's lantern lies set down on "Drip Cave"/, JSON.stringify(a));
  }
  assert.equal(qty(w.lambert, "Lamp Oil"), 2, "no oil taken");
  assert.match(await w.M.light("campaign", w.cave, { who: "Lambert", pick: true }), /^Lambert picks up the lantern/);
  w.lambert.items.push(item("Lantern", 1));                              // a second lantern on the sheet lights
  await w.M.light("campaign", w.cave, { who: "Lambert", down: true });
  assert.match(await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" }), /fills and lights a lantern/);
});

test("Foundry: a token placed while the dates swap wears the light as last said, not one worked out mid-swap", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "lantern" });
  globalThis.MalusSpace = { jumping: true };
  game.time.worldTime = T0 + 50 * H;                                      // the other space's date, coming in
  const fresh = w.road.addToken({ id: "tL4", name: "Lambert", actorId: "aL", actorLink: true });
  await HOOKS.createToken(fresh);
  delete globalThis.MalusSpace;
  assert.equal(fresh.light.dim, 20);
});

test("Foundry: a settle leaves alone a light another GM window changed while it worked", async () => {
  const w = await world();
  await w.M.light("campaign", w.cave, { who: "Lambert", source: "candle" });
  const old = clone(w.lambert.getFlag("world", "malusLight"));
  game.time.worldTime = T0 + 3 * H;
  w.lambert.items.push(item("Candle", 1));
  assert.match(await w.M.light("campaign", w.cave, { who: "Lambert", source: "candle" }), /lights a candle: 2 h/);   // the other window: out, then a fresh one
  const now = clone(w.lambert.getFlag("world", "malusLight"));
  assert.equal(now.lit.at, T0 + 3 * H);
  w.lambert.flags.world.malusLight = clone(now);
  let first = true;
  const get = w.lambert.getFlag.bind(w.lambert);
  w.lambert.getFlag = (s, k) => { if (first && k === "malusLight") { first = false; return clone(old); } return get(s, k); };
  assert.deepEqual(await w.M.settle("campaign"), [], "the stale read says nothing");
  assert.deepEqual(w.lambert.flags.world.malusLight, now, "and writes nothing over the other window's light");
});
