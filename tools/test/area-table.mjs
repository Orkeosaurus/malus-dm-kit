// A field to cast areas on, for the areas' tests on a mocked Foundry (issue #178 Build 1): magic-table.mjs's scene with
// everybody in a place of their own, a Region the scene can hold, Conditions, Wounds that fall and dice that are named
// beforehand. field() starts it afresh. No test in this file.
import * as T from "./magic-table.mjs";

export * from "./magic-table.mjs";

export const PX = 50;   // a yard: 2 yards a square of 100 px
export let HITS, ROLLS, TESTS, DICE, WALLS, COUNTER;   // what came of it; TESTS: results a Test takes, in order; DICE: what falls next
const Coll = T.Coll;
let n = 0;
const fire = (h, ...a) => { for (const f of T.HOOKS[h] ?? []) f(...a); };

// an effect as an item carries it
export function effect(name, o = {}) {
  const data = { name, statuses: o.statuses ?? [], flags: o.lore ? { wfrp4e: { lore: o.lore } } : {}, system: { transferData: { type: o.type ?? "target", avoidTest: { value: "none" }, area: { radius: o.radius ?? null, ...(o.stays === undefined ? {} : { duration: o.stays ? "sustained" : "instantaneous" }) } },
    scriptData: o.scripts ?? [], sourceData: {} } };
  return { ...data, convertToApplied(test) { const d = JSON.parse(JSON.stringify(data)); d.system.sourceData.test = test; d.duration = { rounds: 3 }; return d; } };
}
const list = (l) => Object.assign([...l], { size: l.length });
export function spell(name, o = {}) {
  const s = (o.prayer ? T.prayer : T.spell)(name, { target: "AoE (10 yards)", range: "50 yards", ...o });
  s.system.duration = { value: o.duration ?? "Instant" }; s.system.Damage = Number(o.damage) || 0;
  s.targetEffects = o.effects ?? []; s.areaEffects = o.areas ?? []; s.damageEffects = o.wounding ?? [];
  s.effects = list([...s.targetEffects, ...s.areaEffects, ...s.damageEffects, ...(o.others ?? [])]);
  return s;
}
// somebody on the field: where they stand in yards (their token's middle)
export const at = (x, y) => ({ x: x * PX - 50, y: y * PX - 50 });
function body(a, o = {}) {
  a.system.characteristics = Object.fromEntries(["ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel"].map((k) => [k, { value: o[k] ?? 30, bonus: Math.floor((o[k] ?? 30) / 10) }]));
  a.system.status.wounds = { value: o.wounds ?? 12, max: o.wounds ?? 12 };
  a.system.status.corruption = { value: 0, max: 6 };
  a.system.details = { species: { value: o.species ?? "Human" } };
  a.itemTypes.trait = (o.traits ?? []).map((name) => ({ name, type: "trait", system: {} }));
  a.itemTypes.talent = (o.talents ?? []).map((name) => ({ name, type: "talent", system: {} }));
  a.conds = {};
  a.hasCondition = (k) => (a.conds[k] ? { conditionValue: a.conds[k] } : false);
  a.addCondition = async (k, v = 1) => { a.conds[k] = (a.conds[k] ?? 0) + v; };
  a.removeCondition = async (k) => { delete a.conds[k]; };
  a.applyEffect = async ({ effectData = [] }) => { for (const d of effectData) { T.APPLIED.push({ on: a.name, what: d.name }); a.effects.push({ id: `fx${++n}`, parent: a, name: d.name, flags: JSON.parse(JSON.stringify(d.flags ?? {})), system: { scriptData: d.system?.scriptData } }); } };
  return a;
}
export async function field() {
  const w = await T.world(), { scene } = w;
  HITS = []; ROLLS = []; TESTS = []; DICE = []; WALLS = []; COUNTER = [];
  body(w.lambert, { wp: 45 }); body(w.magus, { wp: 40, i: 40 }); body(w.goblin, { species: "Goblin", wounds: 8 }); body(w.anna, { fel: 50 });
  const extra = (id, name, o) => { const a = body(T.actor({ id: `a${id}`, name, type: "npc", ...o }), o); game.actors.push(a); return a; };
  const orc = extra("O", "Orc", { species: "Orc", wounds: 14 }), ghoul = extra("Z", "Skeleton", { traits: ["Undead"], wounds: 9 });
  scene.tokens.push(T.token({ id: "tO", name: "Orc", actor: orc, parent: scene }), T.token({ id: "tZ", name: "Skeleton", actor: ghoul, disposition: -1, parent: scene }));
  // Magus at 10,10; Goblin 20,10; Orc 23,10; Lambert 40,10; Anna 43,10; Skeleton 80,80
  for (const [id, x, y] of [["tC", 10, 10], ["tG", 20, 10], ["tO", 23, 10], ["tL", 40, 10], ["tA", 43, 10], ["tZ", 80, 80]]) Object.assign(scene.tokens.get(id), at(x, y));
  for (const t of scene.tokens) t.update = async (d, options = {}) => { Object.assign(t, d); fire("updateToken", t, d, options, game.user.id); return t; };
  scene.dimensions = { sceneRect: { x: 0, y: 0, width: 10000, height: 10000 } };
  scene.regions = new Coll();
  scene.createEmbeddedDocuments = async (type, docs) => docs.map((d) => {
    const r = { id: `r${++n}`, parent: scene, ...JSON.parse(JSON.stringify(d)) };
    r.update = async (u, options = {}) => { const { flags, ...rest } = u; Object.assign(r, JSON.parse(JSON.stringify(rest))); if (flags) for (const [k, v] of Object.entries(flags)) r.flags[k] = { ...(r.flags[k] ?? {}), ...v }; fire("updateRegion", r, u, options, game.user.id); return r; };
    r.delete = async () => { const i = scene.regions.findIndex((x) => x.id === r.id); if (i >= 0) scene.regions.splice(i, 1); fire("deleteRegion", r, {}, game.user.id); };
    scene.regions.push(r); fire("createRegion", r, {}, game.user.id);
    return r;
  });
  w.combat.combatants = new Coll({ id: "cbL", tokenId: "tL", actorId: "aL" }, { id: "cbC", tokenId: "tC", actorId: "aC" }, { id: "cbG", tokenId: "tG", actorId: "aG" });
  Object.assign(globalThis.MalusFight, { quiet: true, harm: async (tok, amount, o = {}) => {
    const st = tok.actor.system.status.wounds, before = st.value, soak = o.ignore === "all" ? 0 : tok.actor.system.characteristics.t.bonus, lost = Math.min(before, Math.max(1, amount - soak));
    st.value = before - lost;
    HITS.push({ on: tok.name, amount, ignore: o.ignore ?? null, loc: o.loc });
    return { amount, loc: o.loc ?? "body", before, after: st.value, lost, crits: [], notes: [] };
  } });
  globalThis.Roll = class { constructor(f) { this.formula = f; } async roll() { this.total = DICE.shift() ?? 5; ROLLS.push([this.formula, this.total]); return this; } async toMessage() {} };
  const plain = globalThis.MalusTests.giveTest;
  globalThis.MalusTests.giveTest = async (a, spec) => { if (a.type === "character") return plain(a, spec); T.GIVEN.push({ who: a.name, ...spec }); return { state: "rolled", result: TESTS.shift() ?? { roll: 80, target: 40, sl: -4, ok: false } }; };
  globalThis.MalusRounds = { line: async (a) => { COUNTER.push(a.op); return "ok: it runs"; } };
  globalThis.CONFIG.Canvas = { polygonBackends: { move: { testCollision: (a, b, { mode }) => { const x = WALLS.find((wx) => (a.x < wx) !== (b.x < wx)); return x === undefined ? (mode === "closest" ? null : false) : mode === "closest" ? { x, y: a.y } : true; } } } };
  globalThis.canvas = { scene };
  globalThis.fromUuidSync = (u) => game.actors.find((a) => a.uuid === u) ?? null;
  globalThis.fromUuid = async (u) => [...scene.tokens].find((t) => t.uuid === u) ?? game.actors.find((a) => a.uuid === u) ?? null;
  const M = globalThis.MalusMagic;
  const learn = (a, s) => { a.items.push(s); a.itemTypes[s.type].push(s); return s; };
  const tok = (id) => scene.tokens.get(id), rec = (i = 0) => JSON.parse(scene.regions[i]?.flags?.["malus-narrator"]?.area ?? "null");
  return { ...w, M, orc, ghoul, learn, tok, rec, ends: (round) => T.HOOKS.malusRoundEnd.forEach((f) => f({ combatId: "c1", round })) };
}
export const passed = (sl = 2) => ({ roll: 10, target: 40, sl, ok: true });
export const failed = (sl = -2) => ({ roll: 70, target: 40, sl, ok: false });
export const cast = (o = {}) => ({ roll: 20, target: 50, SL: "+3", castOutcome: "success", outcome: "success", ...o });
// everything a move or a Round's end set going, done (area-lasting.js works through it one at a time)
export async function settled(L) { await new Promise((r) => setTimeout(r, 15)); await L.chain; await L.chain; }
