// A small Foundry for the module's own tests (skycraft: sky-foundry.test.mjs; land vehicles: vehicle-foundry.test.mjs):
// actors with items, scenes with tokens whose moves and updates fire the hooks Foundry's do, a fight, users with windows
// of their own, the module's socket, and stand-ins for the test engine and the DM's digest. Not a test file itself.
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { asText } from "./chat-dice.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const MODULE = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
export const load = (file) => import(pathToFileURL(path.join(MODULE, file)).href);

export class Coll extends Array {
  get contents() { return [...this]; }
  get(id) { return this.find((d) => d.id === id); }
}
export function apply(obj, patch) {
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
export const id = (p) => `${p}${nextId++}`;
// what the code said and did: the DM's digest, chat messages, tests given, dice rolled for NPCs, socket messages, tokens made
export const said = [], whispers = [], given = [], rolled = [], emitted = [], created = [];
export const dice = [];           // results for the next NPC tests: {ok, sl}
export const handlers = {};       // the test engine's result handlers, by asker
export const hooks = {};
export const sockets = [];
export const fire = async (h, ...args) => { let v; for (const f of hooks[h] ?? []) { const x = await f(...args); if (x === false) v = false; } return v; };
export const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
export const reset = () => { for (const l of [said, whispers, given, rolled, emitted, dice]) l.length = 0; };

function item(a, data) {
  const i = { id: id("i"), type: "trapping", system: {}, flags: {}, ...structuredClone(data),
    async update(p) { apply(this, p); },
    async delete() { const at = a.items.indexOf(this); if (at >= 0) a.items.splice(at, 1); },
    toObject() { const { name, type, system, flags, img } = this; return structuredClone({ _id: this.id, name, type, system, flags, img }); } };
  a.items.push(i);
  return i;
}
export function actor(name, { type = "npc", owners = [], flags = {}, skills = {}, traits = [], species = "Human", proto = { width: 1, height: 1 }, vehicle = null, size = "avg", move = null, items = [], status = {} } = {}) {
  const a = {
    id: id("a"), uuid: `Actor.${name}`, name, type, documentName: "Actor", flags: { world: { ...flags } }, ownership: {}, isToken: false,
    system: { details: { size: { value: size }, move: { value: move ?? vehicle?.move ?? 4 }, species: { value: species } },
      status: { mount: { id: "", mounted: false, isToken: false, tokenData: {} }, wounds: { value: 12, max: 12 }, ...status },
      ...(vehicle ? { vehicleType: vehicle.type ?? "air", passengers: { list: [] } } : {}) },
    prototypeToken: { ...proto, actorLink: true, toObject() { return { ...proto }; } },
    get itemTypes() {
      return { skill: [...Object.entries(skills).map(([n, adv]) => ({ name: n, system: { advances: { value: adv } } })), ...this.items.filter((i) => i.type === "skill")],
        trait: traits.map((t, i) => ({ id: `tr${i}`, name: t, type: "trait", system: {} })) };
    },
    items: new Coll(), statuses: new Set(),
    getFlag(s, k) { return this.flags[s]?.[k]; },
    // WFRP4e writes the sheet's size back to the actor's tokens at every update of it, a vehicle's aside (read on the PC, #131)
    async update(p) {
      apply(this, p);
      if (type !== "vehicle") for (const s of globalThis.game.scenes) for (const t of s.tokens) if (t.actor === this && (t._source.width !== proto.width || t._source.height !== proto.height)) await t.update({ width: proto.width, height: proto.height });
    },
    testUserPermission(u) { return owners.includes(u.id) || Number(this.ownership?.[u.id]) >= 3; },
    get hasPlayerOwner() { return owners.length > 0; },
    // Conditions as WFRP4e has them: one effect each, with a value, told to the world as it is made, as it goes up and as it
    // goes down; the last of it is written as 0 first, and only then taken off (the wagon that bolted again, #131 B2 PC step)
    conditions: {},
    fx(k) { const a = this; return { parent: a, uuid: `${a.uuid ?? `Actor.${a.id}`}.ActiveEffect.${k}`, statuses: new Set([k]), conditionValue: a.conditions[k] ?? 1 }; },
    hasCondition(k) { return this.statuses.has(k) ? { conditionValue: this.conditions[k] ?? 1 } : null; },
    async addCondition(k, n = 1) { const had = this.statuses.has(k); this.statuses.add(k); this.conditions[k] = (had ? this.conditions[k] ?? 1 : 0) + n; await fire(had ? "updateActiveEffect" : "createActiveEffect", this.fx(k)); },
    async removeCondition(k, n = 1) {
      if (!this.statuses.has(k)) return;
      this.conditions[k] = Math.max(0, (this.conditions[k] ?? 1) - n);
      const e = this.fx(k);
      await fire("updateActiveEffect", e);
      if (!this.conditions[k]) { this.statuses.delete(k); delete this.conditions[k]; await fire("deleteActiveEffect", e); }
    },
    async createEmbeddedDocuments(kind, list) { return list.map((d) => item(this, d)); },
    async deleteEmbeddedDocuments(kind, ids) { for (const i of ids) await this.items.get(i)?.delete(); },
    async getTokenDocument(d) { return { toObject: () => ({ ...proto, ...this.prototypeToken, ...d, actorId: this.id }) }; },
  };
  for (const d of items) item(a, d);
  globalThis.game.actors.push(a);
  return a;
}
export function scene(name, flags = {}) {
  const s = { id: id("s"), name, flags: { world: { sceneMaker: { place: name, ...flags } } }, grid: { size: 100, type: 1, distance: 2 }, tokens: new Coll(), walls: new Coll(),
    dimensions: { sceneRect: { x: 0, y: 0, width: 4000, height: 4000 } }, getFlag(sc, k) { return this.flags[sc]?.[k]; },
    async createEmbeddedDocuments(kind, list) {
      return list.map((d) => { const a = globalThis.game.actors.get(d.actorId), t = token(this, a, d.x, d.y, { width: d.width, height: d.height }); if (d.flags) t.flags = structuredClone(d.flags); if (d.actorLink === false) t.actorLink = false; created.push(t); return t; });
    } };
  globalThis.game.scenes.push(s);
  return s;
}
const inFight = (t) => [...globalThis.game.combats].some((c) => c.started && c.scene === t.parent && c.combatants.some((x) => x.tokenId === t.id));
// covered: this window draws no frame (the table's, behind another): a token's own x, y and squares stay one move behind
// their stored ones, as seen on the PC (psychology #91, vehicles #131)
export const screen = { covered: false };
const PLACE = ["x", "y", "elevation", "width", "height"];
// a token: its update and move fire Foundry's hooks with the changes and the options, as the real ones do. The window that
// moves it judges the move (preMoveToken); the changes are seen by the Gamemaster's
export function token(sc, a, x, y, { name = a.name, elevation = 0, disposition = 0, width = null, height = null } = {}) {
  const w = width ?? a.prototypeToken.width ?? 1, h = height ?? a.prototypeToken.height ?? 1;
  const t = { id: id("t"), name, actorId: a.id, actorLink: true, x, y, elevation, _source: { x, y, elevation, width: w, height: h, _movementHistory: [] }, width: w, height: h, hidden: false, disposition,
    flags: {}, parent: sc, actor: a, movement: null, texture: {}, rotation: 0,
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async setFlag(s, k, v) { apply(this, { [`flags.${s}`]: {} }); this.flags[s] ??= {}; this.flags[s][k] = v; await fire("updateToken", this, { flags: { [s]: { [k]: v } } }, {}, globalThis.game.user.id); },
    async unsetFlag(s, k) { delete this.flags[s]?.[k]; },
    get movementHistory() { return this._source._movementHistory; },
    async clearMovementHistory() { this._source._movementHistory = []; },
    async update(p, o = {}, inMove = false) {
      const ch = { ...p }, was = { ...this._source }, now = this._source, from = { x: was.x, y: was.y };
      // Foundry 14.370 makes a movement of every change of place or size (read on the PC, #131): preMoveToken judges it, and
      // refused, those fields fall out of the change
      if (!inMove && PLACE.some((k) => k in ch && ch[k] !== was[k])) {
        Object.defineProperty(o, this.id, { value: true });   // it writes the move on the options, once: options used again throw (read on the PC, #131 B3)
        const origin = Object.fromEntries(PLACE.map((k) => [k, was[k]])), destination = { ...origin, ...Object.fromEntries(PLACE.filter((k) => k in ch).map((k) => [k, ch[k]])) };
        const movement = { origin, destination, passed: { waypoints: [{ ...destination }], distance: 0 }, pending: { waypoints: [], distance: 0 }, method: o.method ?? "api" };
        if ((await fire("preMoveToken", this, movement, o)) === false) for (const k of PLACE) delete ch[k];
      }
      apply(this, ch);
      for (const k of PLACE) if (k in ch) { now[k] = ch[k]; if (screen.covered) this[k] = was[k]; }
      if ((now.x !== was.x || now.y !== was.y) && inFight(this)) now._movementHistory.push(...(now._movementHistory.length ? [] : [{ ...from, action: "walk" }]), { x: now.x, y: now.y, action: "walk" });
      await fire("updateToken", this, ch, o, globalThis.game.user.id);
    },
    async move(wps, o = {}) {
      const { game } = globalThis, who = game.user, list = [wps].flat(), e = list.at(-1), origin = { x: this._source.x, y: this._source.y, elevation: this._source.elevation };
      const yards = [origin, ...list].slice(1).reduce((n, p, i) => { const q = [origin, ...list][i]; return n + Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) / 50; }, 0);
      const movement = { origin, destination: { ...e }, passed: { waypoints: list.map((p) => ({ ...p })), distance: yards }, pending: { waypoints: [], distance: 0 }, method: o.method ?? "dragging" };
      if ((await fire("preMoveToken", this, movement, o)) === false) return false;
      this.movement = movement;
      await fire("moveToken", this, movement, o);   // once: one module here, though Foundry tells every window
      const gm = game.users.find((u) => u.isGM);
      as(gm);
      await this.update({ x: e.x, y: e.y, ...(e.elevation != null ? { elevation: e.elevation } : {}), ...(e.width ? { width: e.width } : {}), ...(e.height ? { height: e.height } : {}) }, o, true);
      if (who !== gm) { await wait(); as(who); }
      return true;
    },
    async delete() { sc.tokens.splice(sc.tokens.indexOf(this), 1); await fire("deleteToken", this, {}, globalThis.game.user.id); } };
  sc.tokens.push(t);
  return t;
}
// a fight on a map with these tokens on its tracker
export function combat(sc, tokens) {
  const c = { id: id("c"), started: true, scene: sc, round: 1, turn: 0, flags: {}, combatants: tokens.map((t) => ({ id: id("cb"), tokenId: t.id, token: t, actorId: t.actorId, actor: t.actor })), getFlag(s, k) { return this.flags[s]?.[k]; },
    async setFlag(s, k, v) { apply(this, { [`flags.${s}.${k}`]: v }); },
    async deleteEmbeddedDocuments(kind, ids) { this.combatants = this.combatants.filter((x) => !ids.includes(x.id)); if (this.turn >= this.combatants.length) this.turn = 0; },
    get combatant() { return this.combatants[this.turn] ?? null; },
    async createEmbeddedDocuments(kind, list) { const made = list.map((d) => ({ id: id("cb"), ...d, token: sc.tokens.get(d.tokenId), actor: sc.tokens.get(d.tokenId)?.actor })); this.combatants.push(...made); return made; },
    async rollInitiative() {} };
  globalThis.game.combats.push(c);
  return c;
}
export const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true, targets: new Set() };
export const dustin = { id: "u1", name: "Dustin", isGM: false, active: true, isSelf: false, targets: new Set() };
export const riki = { id: "u2", name: "Riki", isGM: false, active: true, isSelf: false, targets: new Set() };
export const as = (u) => { globalThis.game.user = u; for (const x of globalThis.game.users) x.isSelf = x === u; };
globalThis.game = {
  user: gm, users: Object.assign(Coll.from([gm, dustin, riki]), { activeGM: gm }), actors: new Coll(), scenes: Object.assign(new Coll(), { active: null }),
  folders: new Coll(), combats: new Coll(), journal: new Coll(), packs: new Map(), time: { worldTime: 0 },
  settings: { get: (m, k) => (k === "rangeAutoCalculation" ? true : "") , register() {} },
  socket: { on(ch, fn) { sockets.push(fn); }, emit(ch, m) { emitted.push(m); } }, i18n: { localize: (s) => s },
};
globalThis.Hooks = { on(h, f) { (hooks[h] ??= []).push(f); }, once() {}, callAll() {} };
globalThis.canvas = { scene: null };
globalThis.ui = { notifications: { info() {}, warn(m) { said.push(`warn: ${m}`); } } };
globalThis.ChatMessage = { create: async (m) => { whispers.push(asText(m)); return m; } };
globalThis.foundry = { utils: { setProperty(o, k, v) { apply(o, { [k]: v }); } } };
globalThis.fromUuidSync = (u) => globalThis.game.actors.findLast((a) => a.uuid === u) ?? null;   // by name here: the newest
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } };
globalThis.Folder = { create: async (d) => { const f = { id: id("f"), ...d }; globalThis.game.folders.push(f); return f; } };
globalThis.Actor = { create: async (d) => {
  const a = actor(d.name, { type: d.type, flags: d.flags?.world ?? {}, owners: Object.keys(d.ownership ?? {}).filter((k) => k !== "default"), vehicle: { move: 20 }, move: d.system?.details?.move?.value, items: d.items ?? [], status: d.system?.status ?? {}, size: d.system?.details?.size?.value });
  a.prototypeToken = { ...d.prototypeToken, toObject() { return { ...this }; } };
  return a;
} };
globalThis.DMHelperWatch = { say: (line) => said.push(line) };
const rolledResult = () => (dice.length ? dice.shift() : { ok: true, sl: 1 });
globalThis.MalusTests = {
  onResult(asker, fn) { handlers[asker] = fn; },
  rollNPC: async (a, spec) => { rolled.push(`${a.name}: ${spec.skill} ${spec.difficulty}`); return { state: "rolled", result: rolledResult() }; },
  giveTest: async (a, spec) => { given.push({ who: a.name, ...spec }); return a.type === "character" ? { state: "owed", id: "o1" } : { state: "rolled", result: rolledResult() }; },
};
globalThis.document = undefined;

const MM = await load("mount.js");
MM.initMount();
export const mount = MM;
// a player's click: their window asks, the table GM's window answers
export async function click(user, pc, op, target, more = {}) {
  as(user);
  const line = await MM.press(pc, op, { animal: target.id, value: "", ...more });
  as(gm);
  for (const m of emitted.splice(0)) for (const f of sockets) f(m);
  await wait();
  return line;
}
// a player's (or the Gamemaster's) own drag of a token through these corners
export async function drag(user, t, ...points) {
  as(user);
  const went = await t.move(points, { method: "dragging" });
  await wait(90);
  as(gm);
  await wait(20);
  return went;
}
export const ops = (pc, sc) => (MM.rowFor(pc, sc)?.buttons ?? []).map((b) => b.op);
