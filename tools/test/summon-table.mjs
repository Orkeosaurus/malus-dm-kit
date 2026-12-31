// A table where creatures are called up, for the summoning tests on a mocked Foundry (issue #176): area-table.mjs's field
// with a Scene Maker that places what it is asked for, world settings that keep, tokens with a sheet of their own, and a
// fight new ones can join. raising() starts it afresh. No test in this file.
import * as A from "./area-table.mjs";
import { apply } from "./small-foundry.mjs";

export * from "./area-table.mjs";
export const { S, records } = await import(A.MOD("summon.js"));
export const OWNED = ["Skeleton", "Zombie", "Wolf", "Bear", "Giant Rat", "Giant Spider", "Snake", "Bloodletter of Khorne", "Chaos Fury", "Riding Horse",
  "Incarnate Elemental of Fire", "Fenbeast", "Construct", "Combat Familiar", "Power Familiar", "Spell Familiar"];
export let MADE, AWAY, JOINED, MOVED;   // what the Scene Maker was asked, who was put away, who joined a fight
let n = 0;
const FLAG = (t) => t?.flags?.["malus-narrator"]?.summon ?? null;
export const flag = FLAG;
const fire = (h, ...a) => { for (const f of A.HOOKS[h] ?? []) f(...a); };
export const calm = async (ms = 5) => { await new Promise((r) => setTimeout(r, ms)); await S.chain; await S.chain; };

function living(t) {
  t.flags ??= {};
  t.update = async (d, options = {}) => { apply(t, structuredClone(d)); fire("updateToken", t, d, options, game.user.id); return t; };
  t.toObject = () => { const { id, name, x, y, width, height, disposition, hidden, actorLink, actorId, flags } = t; return structuredClone({ _id: id, name, x, y, width, height, disposition, hidden, actorLink, actorId, flags }); };
  return t;
}
// one made on the map: a sheet of its own, as an unlinked token has
function made(scene, d, sheet) {
  const { flags = {}, ...rest } = d, wp = { Wolf: 20, "Bloodletter of Khorne": 40 }[sheet] ?? 30, act = A.actor({ id: `b${sheet.replace(/\W/g, "")}`, name: sheet, type: "creature", wounds: 12 });
  act.system.characteristics = Object.fromEntries(["s", "t", "i", "int", "wp", "fel"].map((k) => [k, { value: wp, bonus: Math.floor(wp / 10) }]));
  act.system.status.wounds = { value: 12, max: 12 }; act.system.details = { species: { value: sheet } };
  act.itemTypes.trait = (sheet === "Skeleton" || sheet === "Zombie" ? ["Undead"] : []).map((name) => ({ name, type: "trait", system: {} }));
  act.conds = {}; act.ownership = { default: 0 };
  act.hasCondition = (k) => (act.conds[k] ? { conditionValue: 1 } : false);
  act.addCondition = async (k) => { act.conds[k] = 1; fire("createActiveEffect", { parent: act, statuses: new Set([k]) }); };
  act.removeCondition = async (k) => { delete act.conds[k]; };
  act.update = async (p) => { apply(act, structuredClone(p)); };
  act.testUserPermission = (u) => Number(act.ownership[u?.id]) >= 3;
  const t = living(A.token({ id: `n${++n}`, disposition: -1, ...structuredClone(rest), flags: structuredClone(flags), actorLink: false, actor: act, parent: scene }));
  t.actorId = act.id;
  scene.tokens.push(t);
  fire("createToken", t, {}, game.user.id);
  return t;
}
async function sceneMaker({ args: a }) {
  MADE.push(a);
  if (a.action === "point") return JSON.stringify(/well/.test(a.at) ? { x: 21 * A.PX, y: 500, name: "the well" } : { error: `no place "${a.at}" on this map` });
  if (a.action === "move") { MOVED.push(a); const t = game.scenes.active.tokens.get(a.who[0]), to = game.scenes.active.tokens.get(a.to.near); t.x = to.x + 100; t.y = to.y; return "ok"; }
  if (a.op === "owned") return JSON.stringify({ names: a.names.filter((x) => OWNED.includes(x)) });
  const scene = game.scenes.get(a.sceneId);
  if (a.op === "spots") return JSON.stringify({ points: Array.from({ length: a.n }, (_, i) => ({ x: a.at.x + 100 * (i + 1), y: a.at.y })) });
  if (!OWNED.includes(a.creature)) return JSON.stringify({ error: `"${a.creature}" has no owned sheet` });
  if (a.op === "sheet") return JSON.stringify({ actorId: "aSheet", name: a.sheet?.name ?? a.creature });
  const name = a.sheet?.name ?? a.creature, pts = a.points ?? Array.from({ length: a.n }, (_, i) => ({ x: a.at.x + (i % 5) * 100, y: a.at.y + Math.floor(i / 5) * 100 }));
  const toks = pts.map((p, i) => { const t = made(scene, { name: p.name ?? (pts.length > 1 ? `${name} ${i + 1}` : name), x: p.x - 50, y: p.y - 50, disposition: a.side, flags: a.flags }, a.creature); for (const u of a.lend ?? []) t.actor.ownership[u] = 3; return { id: t.id, name: t.name, x: p.x, y: p.y, key: p.key ?? null }; });
  return JSON.stringify({ name, actorId: `b${a.creature}`, missing: [], short: 0, tokens: toks });
}
// fight: is one running on the tracker?
export async function raising({ fight = false } = {}) {
  MADE = []; AWAY = []; JOINED = []; MOVED = [];
  S.fallMs = 1;                                             // (a fall is looked at after a moment, so what set it off is written)
  const w = await A.field(), store = new Map();
  for (const t of w.scene.tokens) living(t);
  for (const a of game.actors) { a.system.characteristics.int ??= { value: 30, bonus: 3 }; const upd = a.update; a.update = async (d) => { await upd(d); fire("updateActor", a, d); }; }
  w.scene.setFlag = async (s, k, v) => { ((w.scene.flags ??= {})[s] ??= {})[k] = structuredClone(v); };
  game.settings = { get: (_m, k) => store.get(k) ?? "", set: async (_m, k, v) => { store.set(k, v); }, register: () => {} };
  game.time.worldTime = 20 * 3600;                         // eight in the evening
  game.macros = { getName: (x) => (x === "Scene Maker" ? { execute: sceneMaker } : null) };
  w.combat.started = fight; if (!fight) game.combats.length = 0;
  const running = () => [...game.combats].find((c) => c.started) ?? null;
  globalThis.MalusNPC = { fightOn: (sc) => { const c = running(); return c?.scene === sc ? c : null; }, clockNow: () => ({ now: game.time.worldTime, into: game.time.worldTime % 86400, day: 86400 }),
    isGone: (t) => !!t.flags?.world?.malusState?.gone, stateOf: (t) => t.flags?.world?.malusState ?? null, writeState: async (t, s) => { (t.flags.world ??= {}).malusState = s; },
    putAway: async (t, o) => { AWAY.push([t.name, o.way]); t.hidden = true; (t.flags.world ??= {}).malusState = { gone: true }; for (const c of game.combats) { const i = c.combatants.findIndex((x) => x.tokenId === t.id); if (i >= 0) c.combatants.splice(i, 1); } },
    allowanceOf: (a) => ({ action: !a.hasCondition?.("stunned"), walk: 8 }), apart: (a, b) => { const d = Math.hypot(a.x - b.x, a.y - b.y) / A.PX; return { yards: d, reach: d <= 2.9 }; }, noteMelee: async () => {} };
  globalThis.MalusCombat = { join: async (c, sc, toks, o) => { JOINED.push([toks.map((t) => t.name), o.like]); const made = toks.map((t) => ({ id: `c${t.id}`, tokenId: t.id, token: t, actor: t.actor, initiative: 35, defeated: false, update: async function (d) { Object.assign(this, d); } })); c.combatants.push(...made); return { made, psych: "" }; } };
  delete globalThis.MalusMount;
  Object.assign(w.combat, { initiativeAt: null });
  w.combat.turns = w.combat.combatants;
  Object.defineProperty(w.combat, "combatant", { configurable: true, get() { return this.turns[this.turn]; } });
  globalThis.MalusSummon.records().length = 0;
  const learn = (a, name, o = {}) => w.learn(a, A.spell(name, { target: "Special", range: "50 yards", lore: "necromancy", ...o }));
  const up = () => [...w.scene.tokens].filter((t) => FLAG(t) && !globalThis.MalusNPC.isGone(t));
  return { ...w, learn, up, rec: (i = 0) => globalThis.MalusSummon.records()[i] };
}
