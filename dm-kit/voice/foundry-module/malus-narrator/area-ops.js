// Malus Narrator: areas, what an area does to one creature (issue #178 Build 1, brief project-files/briefs/area-of-effect.md).
// The table GM's window. Who stands in a shape on this map, what a rule needs to know about them, and the ops of a row in
// area-rules.js put on them: a hit through the fight engine's own steps (fight-harm.js spellHarm), Conditions, a Test by
// the test engine (a PC's owed in their player's window and gone on with when it is rolled), a push, a spell's own effect.
// area.js lands a cast with these, area-lasting.js what stands on the map. magic.js hands its helpers over (setApi).
// Campaign-neutral: no scene, actor or PC named here. On a mock: tools/test/area-foundry.test.mjs.
import * as E from "./area-engine.js";
import * as R from "./area-rules.js";
import { harmWords } from "./magic-engine.js";
import { gridSize, perYard, centreOf, wallAt, reachable } from "./fight-blast.js";
import { backOff, keepInside } from "./blast-engine.js";

export const MOD = "malus-narrator";
export const ASKER = "area-test";                    // the test engine's handler name for a PC's owed Test in an area
export const OURS = { malusArea: true };             // on a token update code made itself: no walk through an area
export const G = () => globalThis.game;
export const F = () => globalThis.MalusFight ?? {};
export const lc = (s) => String(s ?? "").trim().toLowerCase();
export const rid = () => Math.random().toString(36).slice(2, 10);
export const isTable = () => !!F().tableGM?.();
export let api = {};                                 // magic.js's own helpers
export const setApi = (x) => { api = x ?? {}; };
export const sideOf = (t) => Number(t?.disposition ?? 0);
export const isPCActor = (a) => !!a && a.type === "character" && !a.getFlag?.("world", "fallen");
export const wait = (e, what) => console.warn(`Malus areas | ${what}`, e);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const Cap = (s) => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);

// ---------------------------------------------------------------- the map
export { gridSize, perYard, centreOf, wallAt, reachable };
export const byId = (scene, id) => scene?.tokens?.get?.(id) ?? null;
export const heightOf = (t) => num(t?._source?.elevation ?? t?.elevation);
// areas are measured in yards: a map with another scale (a town, a road) has none
export const measured = (scene) => /^\s*(?:yd|yds|yard|yards)\b/i.test(String(scene?.grid?.units ?? "")) && num(scene?.grid?.distance) > 0;
export const mapRect = (scene) => { const d = scene?.dimensions ?? {}; return d.sceneRect ?? { x: num(d.sceneX), y: num(d.sceneY), width: num(d.sceneWidth), height: num(d.sceneHeight) }; };
export const inShape = (scene, shape) => E.inside({ shape, tokens: reachable(scene), pxPerYard: perYard(scene), blocked: (a, b) => !!wallAt(scene, a, b) });

// ---------------------------------------------------------------- who somebody is
const names = (a, type) => [...(a?.itemTypes?.[type] ?? [])].filter((i) => !i.system?.disabled).map((i) => lc(i.name));
export const speciesOf = (a) => lc(a?.system?.details?.species?.value);
export function kindOf(a) {
  const traits = names(a, "trait"), has = (re) => traits.some((t) => re.test(t)), talents = names(a, "talent"), sp = speciesOf(a);
  const taint = a?.system?.status?.corruption ?? {};
  return { talents, undead: has(/^undead\b/), daemonic: has(/^daemonic\b/), construct: has(/^construct\b/) || a?.type === "vehicle",
    mutated: (a?.itemTypes?.mutation ?? []).length > 0 || has(/^mutation\b/), tainted: num(taint.max) > 0 && num(taint.value) > num(taint.max),
    darkSight: talents.some((t) => /^night vision\b/.test(t)) || has(/^(?:dark|night) vision\b/),
    greenskin: /\b(?:orc|goblin|hobgoblin|snotling|greenskin)/.test(sp) || (!sp && /\b(?:orc|goblin|hobgoblin|snotling)\b/.test(lc(a?.name))) };
}
// from: {id, side} of the caster (kept with an area, so it is known when they are gone)
export const factsOf = (tok, from) => ({ ...kindOf(tok?.actor), same: tok?.id === from?.id, side: tok?.id === from?.id || sideOf(tok) === num(from?.side), disposition: sideOf(tok) });
export function takesIn(tok, from, { who = null, species = null } = {}) {
  if (species?.length) { const sp = speciesOf(tok?.actor) || lc(tok?.actor?.name); if (!species.some((s) => new RegExp(`\\b${s}`).test(sp))) return false; }
  return E.counts(who, factsOf(tok, from));
}
const charOf = (a, k) => a?.system?.characteristics?.[k] ?? {};
const targetFacts = (tok) => ({ ...kindOf(tok.actor), sb: num(charOf(tok.actor, "s").bonus), tb: num(charOf(tok.actor, "t").bonus) });
// what the ops' sums read about a cast: numbers and names only, so an owed Test and an area on the map can keep them
export function castFacts({ test, item, actor, r = 0 }) {
  const res = test?.result ?? {}, usage = res.overcast?.usage ?? {}, c = (k) => charOf(actor, k);
  return { spell: item?.name ?? "the spell", caster: actor?.name ?? "", r,
    damage: num(res.damage) || num(item?.system?.Damage), dice: num(res.additionalDamage) || num(res.diceDamage?.value), sl: num(String(res.SL ?? 0).replace(/^\+/, "")),
    wp: num(c("wp").value), wpb: num(c("wp").bonus), sb: num(c("s").bonus), ib: num(c("i").bonus), fb: num(c("fel").bonus),
    other: num(usage.other?.current), bought: Object.entries(usage).reduce((n, [k, u]) => n + (k === "other" ? num(u?.count) : 0), 0) };
}

// ---------------------------------------------------------------- a die in the open
export async function dice(formula, flavor, alias) {
  const roll = await new globalThis.Roll(formula).roll({ allowInteractive: false });
  try { await roll.toMessage({ speaker: { alias }, flavor }, { rollMode: "publicroll" }); } catch (e) { wait(e, "a roll's card"); }
  return num(roll.total);
}
async function someLoc(a) {
  try { return (await G().wfrp4e.tables.rollTable(a?.system?.details?.hitLocationTable?.value || "hitloc", { hideDSN: true }))?.result || "body"; } catch { return "body"; }
}
// the item with some of its scripts left out of this one hit (they are another target's, or open a dialog)
export function quiet(item, skip) {
  if (!item || !skip?.length) return item;
  return Object.create(item, { runScripts: { value: (trigger, args) => (skip.includes(trigger) ? [] : item.runScripts?.(trigger, args) ?? []) } });
}
const condName = (k) => { const n = G()?.wfrp4e?.config?.conditions?.[k]; return typeof n === "string" ? G().i18n?.localize?.(n) ?? n : Cap(k); };
const hasCond = (a, k) => { try { return !!a?.hasCondition?.(k); } catch { return false; } };
export { condName, hasCond };

// ---------------------------------------------------------------- one creature pushed
async function push(tok, yards, x, way) {
  const scene = tok.parent, per = perYard(scene), from = centreOf(tok);
  const d = way === "random" ? E.COMPASS[await dice("1d8", `${x.c.spell}: which way ${tok.name} is thrown (1 is north, clockwise)`, tok.name)] ?? E.COMPASS[1]
    : { x: from.x - (x.at?.x ?? from.x), y: from.y - (x.at?.y ?? from.y) };
  if (!yards || (!d.x && !d.y)) return [];
  const size = gridSize(scene), want = E.shifted(from, d, yards, per), w = wallAt(scene, from, want, "closest");
  let at = want, hitWall = false;
  if (w && Number.isFinite(num(w.x, NaN))) { at = backOff(from, { x: num(w.x), y: num(w.y) }, size / 2); hitWall = true; }
  at = keepInside(at, mapRect(scene), size / 2);
  const went = E.yardsApart(from, at, per);
  await tok.update({ x: Math.round(num(tok.x) + at.x - from.x), y: Math.round(num(tok.y) + at.y - from.y) }, { ...OURS, animate: true });
  const out = [`pushed ${Math.round(went)} yards${d.words ? ` ${d.words}` : ""}`];
  if (hitWall && Math.round(went) > 0) {   // into a wall: Damage by the yards travelled (Core p. 244)
    out.push("into a wall", ...harmWords(tok.name, await F().harm(tok, Math.round(went), { loc: "body" })));
  }
  return out;
}

// ---------------------------------------------------------------- the ops
// x: {row, key, c, from: {id, side}, at: the area's middle (px), test, item, loc: the cast's one location, effects: [data]
//     (the spell's own, for {effect}), cardId, itemUuid, areaId, mode, msg, mark(id)}
// -> the words of what came of it. path: where these ops stand in the row (opsAt): an owed Test goes on from there.
export async function runOps(ops, path, tok, x) {
  const out = [], a = tok?.actor;
  let last = null;                                     // the hit before: "only when it took a Wound", a roll at 0 Wounds
  if (!a) return out;
  const t = targetFacts(tok);
  for (const [i, op] of (ops ?? []).entries()) {
    if (op.if && !E.counts(op.if, factsOf(tok, x.from))) continue;
    if (op.wounded && !(num(last?.lost) > 0)) continue;
    try {
      if (op.hit !== undefined || op.die) {
        const add = R.amountOf(op.hit ?? op.add ?? 0, x.c, t);
        const amount = Math.max(0, op.die ? (await dice(op.die, `${x.c.spell}: Damage`, tok.name)) + add : add);
        const loc = op.loc === "roll" ? await someLoc(a) : op.loc === "headbody" ? (Math.random() < 0.5 ? "head" : "body") : a.convertHitLoc?.(x.loc ?? "body") ?? x.loc ?? "body";
        last = await F().harm(tok, amount, { test: x.test ?? null, item: quiet(x.item, op.skip), loc, ignore: op.ignore ?? null, scene: tok.parent });
        if (num(last?.lost) > 0) x.harmed?.add(tok.id);
        out.push(...harmWords(tok.name, last));
      } else if (op.cond) {
        const n = Math.max(1, Math.round(R.amountOf(op.n ?? 1, x.c, t)));
        await a.addCondition(op.cond, n);
        out.push(`${condName(op.cond)}${n > 1 ? ` x${n}` : ""}`);
      } else if (op.off) {
        if (hasCond(a, op.off)) { await a.removeCondition(op.off); out.push(`no longer ${condName(op.off)}`); }
      } else if (op.heal !== undefined) {
        const w = a.system?.status?.wounds ?? {}, was = num(w.value), now = Math.min(num(w.max, was), was + Math.round(R.amountOf(op.heal, x.c, t)));
        if (now > was) { await a.update({ "system.status.wounds.value": now }); out.push(`heals ${now - was} (Wounds ${was} -> ${now})`); }
      } else if (op.corruption) {
        if (!isPCActor(a)) continue;
        const was = num(a.system?.status?.corruption?.value), now = was + op.corruption;
        await a.update({ "system.status.corruption.value": now }, { skipCorruption: true, malusCorruption: true });
        out.push(`+${op.corruption} Corruption (${was} -> ${now})`);
        const said = await globalThis.MalusCorruption?.afterSheet?.(a, was, now);
        const over = String(said ?? "").match(/over the limit.*$/);
        if (over) out.push(over[0]);
      } else if (op.sys) {
        await a.addSystemEffect?.(op.sys);
        out.push(op.sys === "cold1" ? "the first stage of Cold Exposure" : op.sys);
      } else if (op.push !== undefined) {
        out.push(...await push(tok, Math.round(R.amountOf(op.push, x.c, t)), x, op.way ?? null));
      } else if (op.effect) {
        for (const d of x.effects ?? []) out.push(effectWords(await api.putData(d, tok, x)));
      } else if (op.mark) { await x.mark?.(tok.id); }
      else if (op.say) out.push(typeof op.say === "function" ? op.say(x.c, t) : op.say);
      else if (op.zero) {
        if (!(num(last?.before) > 0 && num(last?.after, 1) <= 0)) continue;
        const d = await dice("1d10", `${x.c.spell}: at 0 Wounds`, tok.name);
        out.push(`at 0 Wounds: rolled ${d}${d === op.zero.on ? `, so ${op.zero.say}` : ", nothing more"}`);
      } else if (op.test) out.push(...await giveOp(op, `${path}.${i}`, tok, x));
    } catch (e) { wait(e, `${x.c.spell} on ${tok.name}`); out.push(`one part could not be applied (${String(e?.message ?? e).slice(0, 80)}): apply it by the spell's text`); }
  }
  return out;
}
const effectWords = (e) => (e.state === "on" ? `${e.name} is on them` : e.state === "owed" ? `${e.name} waits on their ${e.test}, owed` : e.state === "resisted" ? `resisted ${e.name}`
  : e.state === "failed" ? `did not resist ${e.name}: it is on them` : `${e.name}: ${e.why ?? e.state}`);
export const testLabel = (s) => `${Cap(s.difficulty ?? "challenging")} ${s.skill ?? charWord(s.characteristic)} Test`;
const charWord = (k) => ({ ws: "Weapon Skill", bs: "Ballistic Skill", s: "Strength", t: "Toughness", i: "Initiative", ag: "Agility", dex: "Dexterity", int: "Intelligence", wp: "Willpower", fel: "Fellowship" }[k] ?? Cap(k));
export const rolledWords = (r) => `${r.roll} against ${r.target}, ${num(r.sl) >= 0 ? "+" : ""}${num(r.sl)} SL`;
// what an owed Test keeps: nothing but plain data, and where to look the rest up again
const keep = (x) => ({ key: x.key, c: x.c, from: x.from, at: x.at ?? null, loc: x.loc ?? null, cardId: x.cardId ?? null, msgId: x.msgId ?? null, itemUuid: x.itemUuid ?? null, areaId: x.areaId ?? null, mode: x.mode, effects: x.effects ?? [] });
async function giveOp(op, path, tok, x) {
  const T = globalThis.MalusTests, label = testLabel(op.test);
  if (!T?.giveTest) return [`${label} not given (the test engine is not loaded): ask for it yourself`];
  const r = await T.giveTest(tok.actor, { ...op.test, why: `against ${x.c.spell}`, asker: ASKER, turn: true, data: { ...keep(x), path, tokenUuid: tok.uuid ?? null } });
  if (r.state === "owed") return [`a ${label} is owed in their player's window: what it does comes when they roll`];
  if (r.state === "away") return [`a ${label} is theirs, but their player is away: rule it when they are back`];
  if (r.state !== "rolled") return [`${label} not rolled (${r.why ?? r.state}): ask for it yourself`];
  const more = await runOps(r.result.ok ? op.pass : op.fail, `${path}.${r.result.ok ? "pass" : "fail"}`, tok, x);
  return [`${label}: ${rolledWords(r.result)}, ${r.result.ok ? "passed" : "failed"}${more.length ? `: ${more.join(", ")}` : ""}`];
}
export const cardTest = (id) => { try { return id ? G().messages?.get?.(id)?.system?.test ?? null : null; } catch { return null; } };
// a cast looked up again from what was kept of it
export async function revive(k) {
  const test = cardTest(k.cardId);
  let item = test?.item ?? null;
  if (!item && k.itemUuid) { try { item = await globalThis.fromUuid(k.itemUuid); } catch { item = null; } }
  return { ...k, row: R.ROWS[k.key] ?? {}, test, item };
}
// a PC's owed Test in an area, rolled in their window (tests.js onResult) -> the words the DM's line ends with
export async function onAreaTest({ entry, result }, { marks = null } = {}) {
  const d = entry?.data ?? {};
  let tok = null;
  try { tok = d.tokenUuid ? await globalThis.fromUuid(d.tokenUuid) : null; } catch { tok = null; }
  if (!tok?.actor) return "They are not on that map any more: nothing is applied.";
  const x = await revive(d), path = `${d.path}.${result.ok ? "pass" : "fail"}`;
  x.mark = marks ? (id) => marks(d.areaId, id) : null;
  const out = await runOps(R.opsAt(x.row, path), path, tok, x);
  return out.length ? `${tok.name}: ${out.join(", ")}.` : "Nothing more comes of it.";
}
