// A small table for magic's tests on a mocked Foundry (issue #93 Build 2): a scene with a PC caster, an NPC one and a
// goblin, the system's casting set-ups, the test engine and the fight engine as far as magic.js and its parts touch them.
// world() starts it afresh; the lists (SAID, TABLES, ...) are what came of a test. No test in this file.
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
export const PC = await import(MOD("magic-pc.js"));   // the one magic.js loads (a single instance: initPCMagic starts it afresh)

export class Coll extends Array { get(id) { return this.find((x) => x.id === id); } get contents() { return [...this]; } }
let n = 0;
export let SAID, APPLIED, HARM, GIVEN, SETUPS, TABLES, MODS, USED, POSTS, HOLDS, WARNS, HOOKS, WANTS, NEXT, TABLE, OWED, HANDLERS, RENDERS;

export const flagged = (o) => Object.assign(o, {
  getFlag(s, k) { return this.flags?.[s]?.[k]; },
  async setFlag(s, k, v) { ((this.flags ??= {})[s] ??= {})[k] = JSON.parse(JSON.stringify(v)); },
  async unsetFlag(s, k) { delete this.flags?.[s]?.[k]; },
});
export function spell(name, o = {}) {
  return { id: `sp${++n}`, type: "spell", name, uuid: `Item.sp${n}`,
    system: { lore: { value: [o.lore ?? "fire"] }, cn: { value: o.cn ?? 4, SL: o.held ?? 0 }, memorized: { value: o.memorised ?? true },
      range: { value: o.range ?? "Willpower yards" }, target: { value: o.target ?? "1" }, damage: { value: o.damage ?? "" }, magicMissile: { value: !!o.missile } },
    _source: { system: { cn: { value: o.cn ?? 4 } } }, targetEffects: o.effects ?? [], areaEffects: [], effects: { size: (o.effects ?? []).length } };
}
export function prayer(name, o = {}) {
  return { id: `pr${++n}`, type: "prayer", name, uuid: `Item.pr${n}`,
    system: { type: { value: o.kind ?? "blessing" }, range: { value: o.range ?? "6 yards" }, target: { value: o.target ?? "1" }, damage: { value: "" } },
    _source: { system: {} }, targetEffects: o.effects ?? [], areaEffects: [], effects: { size: (o.effects ?? []).length } };
}
// a caster's Language (Magick): only a test about dispelling gives it to anyone
export function magick(a, total = 45, advances = 5) {
  const s = { id: `sk${++n}`, type: "skill", name: "Language (Magick)", system: { advances: { value: advances }, total: { value: total } } };
  a.items.push(s); a.itemTypes.skill.push(s);
  return s;
}
export class ActorDoc {}
export function makeTest(a, item, ctx, rollClass) {
  const r = { ...(NEXT.shift() ?? { roll: 20, target: 50, SL: "+3", castOutcome: "success", outcome: "success" }) };
  // the system works a cast's and a prayer's target number out as the dialog closes, the modifiers in it (10.1.2, their
  // constructors); any other test adds its testModifier when it is rolled
  const target = /cast|pray/i.test(rollClass) ? 55 + Number(ctx?.fields?.modifier ?? 0) : undefined;
  return { actor: a, item, spell: item, preData: { rollClass, target, testModifier: Number(ctx?.fields?.modifier ?? 0), slBonus: Number(ctx?.fields?.slBonus ?? 0),
    difficulty: "challenging", malignantInfluence: !!ctx?.fields?.malignantInfluence, channelUntilSuccess: !!ctx?.fields?.channelUntilSuccess, options: { ...(rollClass === "SkillTest" ? ctx : {}) } },
  get options() { return this.preData.options; },
  context: { targets: ctx?.targets, breakdown: { modifier: 0, modifiersBreakdown: "" }, ...(ctx?.dispel ? { dispel: ctx.dispel } : {}) }, result: r,
  async renderRollCard() { RENDERS.push(this.item?.name); },
  // its card in the chat, as the system posts it at the end of a roll; a forced die (preData.roll) is what fell
  async roll() {
    this.rolled = true;
    if (this.preData.roll != null) this.result.roll = this.preData.roll;
    this.message = card(this, { rolledCard: true });
    game.messages.push(this.message);
    for (const f of HOOKS.createChatMessage ?? []) f(this.message);
    return this;
  } };
}
export function actor(o) {
  const a = Object.assign(Object.create(ActorDoc.prototype), { type: "character", flags: {}, ...o });
  a.system = { status: { fortune: { value: o.fortune ?? 0 }, wounds: { value: o.wounds ?? 12 }, sin: { value: o.sin ?? 0 }, advantage: { value: 0 } },
    characteristics: { wp: { value: o.wp ?? 30 } } };
  a.uuid = `Actor.${a.id}`;
  a.items = new Coll(...(o.items ?? []));
  a.itemTypes = { spell: a.items.filter((i) => i.type === "spell"), prayer: a.items.filter((i) => i.type === "prayer"), talent: [], weapon: [], skill: [] };
  a.statuses = new Set();
  a.setFlag = async (s, k, v) => { ((a.flags ??= {})[s] ??= {})[k] = v; };
  a.unsetFlag = async (s, k) => { delete a.flags?.[s]?.[k]; };
  a.modifyAdvantage = async (d) => { a.system.status.advantage.value += d; };
  a.status = { armour: o.armour ?? {} };
  a.effects = new Coll();
  a.isOwner = true;
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.testUserPermission = (u) => !!u && u.id === o.owner;
  a.createEmbeddedDocuments = async (type, list) => { for (const d of list) a.effects.push(flagged({ id: `e${++n}`, parent: a, ...JSON.parse(JSON.stringify(d)) })); };
  a.deleteEmbeddedDocuments = async (type, ids) => { for (const id of ids) { const i = a.effects.findIndex((e) => e.id === id); if (i >= 0) a.effects.splice(i, 1); } };
  a.updateEmbeddedDocuments = async (type, ups) => { for (const u of ups) a.items.get(u._id).system.cn.SL = u["system.cn.SL"]; };
  a.update = async (d) => { for (const [k, v] of Object.entries(d)) { const path = k.split("."), at = path.pop(); path.reduce((x, s) => x[s], a)[at] = v; } };
  a.applyEffect = async (x) => { APPLIED.push({ on: a.name, what: x.effectData?.map((e) => e.name).join(", ") }); };
  return a;
}
export const token = (o) => { const t = { disposition: -1, x: 0, y: 0, width: 1, height: 1, hidden: false, ...o, uuid: `Scene.s1.Token.${o.id}` }; t.actorId = t.actor.id; t.actor.token = t; return t; };
export function card(test, o = {}) {
  return flagged({ id: o.id ?? `m${++n}`, type: "test", flags: {}, system: { test }, async update() {} });
}
export async function world() {
  SAID = []; APPLIED = []; HARM = []; GIVEN = []; SETUPS = []; TABLES = []; MODS = []; USED = []; POSTS = []; HOLDS = []; WARNS = []; HOOKS = {}; WANTS = []; NEXT = []; TABLE = true; OWED = []; HANDLERS = {}; RENDERS = [];
  for (const k of Object.keys(ActorDoc.prototype)) delete ActorDoc.prototype[k];
  ActorDoc.prototype.setupCast = async function (item, ctx) { SETUPS.push({ who: this.name, item: item.name, ctx }); if (NEXT[0] === "closed") { NEXT.shift(); return null; } return makeTest(this, item, ctx, "WomCastTest"); };
  ActorDoc.prototype.setupChannell = async function (item, ctx) { SETUPS.push({ who: this.name, item: item.name, ctx, kind: "channel" }); return makeTest(this, item, ctx, "ChannelTest"); };
  ActorDoc.prototype.setupPrayer = async function (item, ctx) { SETUPS.push({ who: this.name, item: item.name, ctx, kind: "pray" }); return makeTest(this, item, ctx, "PrayerTest"); };
  ActorDoc.prototype.setupSkill = async function (skill, ctx) {
    SETUPS.push({ who: this.name, item: skill?.name ?? skill, ctx, kind: "skill" });
    if (NEXT[0] === "closed") { NEXT.shift(); return null; }   // the dialog closed unrolled
    return makeTest(this, typeof skill === "string" ? { name: skill } : skill, ctx, "SkillTest");
  };
  const users = new Coll({ id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uR", name: "Riki", isGM: false, active: true },
    { id: "uS", name: "Sable", isGM: false, active: true });
  const glow = { name: "Glow", system: { transferData: { avoidTest: { value: "none" } } }, convertToApplied() { return { name: "Glow", duration: { rounds: 3 } }; } };
  const lambert = actor({ id: "aL", name: "Lambert Georgroch", owner: "uR", fortune: 2,
    items: [spell("Dart", { cn: 0, damage: "0", missile: true }), spell("Bolt", { cn: 4, damage: "4", missile: true }), spell("Aura", { cn: 3, target: "You", effects: [glow] }),
      spell("Ward", { cn: 2, effects: [glow] }), spell("Old Words", { cn: 3, memorised: false }), spell("Hot Hand", { cn: 2, range: "Touch", damage: "2" })],
    armour: { body: { layers: [{ value: 2, armourType: "softLeather", source: { type: "armour" } }] } } });
  const magus = actor({ id: "aC", name: "Cult Magus", type: "npc", items: [spell("Dart", { cn: 0, damage: "0", missile: true })] });
  const anna = actor({ id: "aA", name: "Sister Anna", owner: "uS", sin: 2, items: [prayer("Blessing of Battle", { effects: [glow] }), prayer("Shield of Faith", { kind: "miracle", target: "You", effects: [glow] })] });
  const goblin = actor({ id: "aG", name: "Goblin", type: "npc", wounds: 8 });
  const scene = flagged({ id: "s1", name: "Yard", flags: {}, grid: { size: 100, distance: 2, units: "yd" }, walls: [] });
  scene.tokens = new Coll(token({ id: "tL", name: "Lambert", actor: lambert, disposition: 1, parent: scene }), token({ id: "tC", name: "Cult Magus", actor: magus, parent: scene }),
    token({ id: "tG", name: "Goblin", actor: goblin, parent: scene }), token({ id: "tA", name: "Sister Anna", actor: anna, disposition: 1, parent: scene }));
  const combat = flagged({ id: "c1", started: true, round: 2, turn: 0, scene, combatants: new Coll({ tokenId: "tL", actorId: "aL" }, { tokenId: "tG", actorId: "aG" }) });
  const tables = { findTable: (k) => ({ formula: "1d100", name: k }), rollTable: async (k, o) => { TABLES.push(k); MODS.push(Number(o?.modifier ?? 0)); return { name: `${k} result`, result: `<p>What ${k} does.</p>` }; } };
  const messages = new Coll();
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); }, callAll: (h, ...a) => { for (const f of HOOKS[h] ?? []) f(...a); } };
  globalThis.ui = { notifications: { warn: (t) => WARNS.push(t) } };
  globalThis.game = { user: users.get("uG"), users, actors: new Coll(lambert, magus, goblin, anna), messages, combats: new Coll(combat), time: { worldTime: 1000 },
    scenes: Object.assign(new Coll(scene), { active: scene }), settings: { get: () => "" }, socket: { emit: () => {}, on: () => {} },
    wfrp4e: { tables, config: { magicWind: { fire: "Aqshy", life: "Ghyran" }, difficultyModifiers: { challenging: 0, hard: -20, veryHard: -30 } } } };
  globalThis.foundry = { utils: { deepClone: (o) => JSON.parse(JSON.stringify(o)) } };
  globalThis.Roll = class { constructor() {} async roll() { this.total = 37; this.dice = [{ total: 37 }]; return this; } async toMessage() {} };
  globalThis.ChatMessage = { create: async (d) => { POSTS.push(d.content); } };
  globalThis.CONFIG = { Actor: { documentClass: ActorDoc }, ChatMessage: { dataModels: { magic: { create: async ({ test }) => { USED.push(test.item.name); return { id: "mm" }; } } } } };
  globalThis.fromUuid = async (u) => game.actors.find((a) => a.uuid === u) ?? null;
  globalThis.DMHelperWatch = { hold: (h) => HOLDS.push(h), clearSight: () => true };
  globalThis.MalusTests = { onResult: (k, fn) => { HANDLERS[k] = fn; }, owed: () => OWED,
    windowOf: (a) => (a?.type === "character" ? [...users].find((u) => u.active && a.testUserPermission(u)) ?? null : null),
    giveTest: async (a, spec) => { GIVEN.push({ who: a.name, ...spec }); return a.type === "character" ? { state: "owed", id: "o1" } : { state: "rolled", result: NEXT.cool ?? { roll: 80, target: 40, sl: -4, ok: false } }; } };
  globalThis.MalusFight = { tableGM: () => TABLE, running: () => true, say: async (mode, text) => { SAID.push(text); },
    harm: async (tok, amount) => { HARM.push({ on: tok.name, amount }); return { amount, loc: "body", before: 8, after: 8 - amount, crits: [], notes: [] }; },
    wantTouch: (a, t, id) => WANTS.push([a, t, id]), roundAndNext: () => ({ round: 2, next: "Goblin" }) };
  const M = await import(`${MOD("magic.js")}?pc=${++n}`);
  M.initMagic();
  return { M, scene, lambert, magus, goblin, anna, users, combat };
}
export const last = () => SAID.at(-1);
export const flagOn = (m) => m.flags?.["malus-narrator"]?.pcMagic;
// the player's own window
export const asPlayer = (id = "uR") => { game.user = game.users.get(id); };
export const asTable = () => { game.user = game.users.get("uG"); };
export function castCard(a, item, r, o = {}) {
  const test = { actor: a, item, preData: { rollClass: o.rollClass ?? "WomCastTest", options: o.fill ? { malusFill: o.fill } : {} },
    context: { speaker: { scene: "s1", token: o.token ?? "tL" }, targets: [], _targets: (o.targets ?? []).map((t) => ({ token: t, scene: "s1" })), previousMessage: o.prev ?? null },
    result: { roll: 22, target: 55, SL: "+3", castOutcome: "success", outcome: "success", ...r }, async renderRollCard() { RENDERS.push(item.name); } };
  const m = card(test, o);
  game.messages.push(m);
  return m;
}
export const setOwed = (list) => { OWED = list; };
export const setTable = (on) => { TABLE = on; };
