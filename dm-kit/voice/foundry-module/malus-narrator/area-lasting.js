// Malus Narrator: areas that stand on the map (issue #178 Build 1, brief project-files/briefs/area-of-effect.md).
// A spell's area that lasts is a Region everyone sees, in its Lore's colour, with our record on it (a flag, as text). The
// table GM's window does the rest: whoever comes in gets what its row and its own scripted effect say, whoever leaves loses
// it, what falls due at the end of a Round falls then (the hook malusRoundEnd, called in every window), and it ends with its Rounds on the tracker
// or on the game clock. The system would put an effect on and off by a flag of its own (effectData); it is not written, so
// nothing is put on twice and a row can say who counts.
// - A random vortex (Winds of Magic) goes where its table sends it at the end of its caster's turn, over whatever stands
//   there. - A comet waits to the end of the next Round. - Flock of Doom and Mistral move by their caster's will.
// - Dome and Arrow Shield: the system's copy asks a box in whatever window takes the damage; ours asks ward() here.
// Rule Zero: a PC's Test is owed in their player's window, and where their spell goes is their click.
// area.js starts it (initLasting). On a mock: tools/test/area-lasting.test.mjs. PC step: dm-kit/build-test/magic/test-areas.mjs.
import * as E from "./area-engine.js";
import * as R from "./area-rules.js";
import { outline } from "./map-point.js";
import { effectText } from "./magic-engine.js";
import { noteActed, noteOwn } from "./fight.js";
import * as O from "./area-ops.js";
import { MOD, G, F, lc, isTable, perYard, centreOf, byId, takenIn } from "./area-ops.js";   // by name, never unpacked at the top: the fights import this file in a ring (fight-smoke.js)
import { counterOf } from "./rounds-engine.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

const FLAG = "area";                  // on the Region (our record, as text) and on every effect it put on (its Region's id)
const BRIDGE = "http://127.0.0.1:30777";
const MOVE_MS = 120;                  // moves that come together are looked at once
const LORE = { fire: "#e2582a", heavens: "#3f7fd6", life: "#3fa34d", light: "#fff0a0", metal: "#d4af37", death: "#7b3fa0", beasts: "#a0682c", shadow: "#6b6b7d",
  "little-waaagh": "#6fbf3a", "big-waaagh": "#3a8f2a", tzeentch: "#3a6fe0", nurgle: "#7d8c2a", slaanesh: "#d65fa8", greatmaw: "#b5532e", witchcraft: "#9a5fb0", hedgecraft: "#5f9a7a", prayer: "#efe6c8" };
export const colourOf = (item, lores = []) => (item?.type === "prayer" ? LORE.prayer : LORE[lores.map(lc).find((l) => LORE[l])] ?? "#b56cd6");

export const L = { live: new Map(), chain: Promise.resolve(), was: new Map(), stamps: new Map(), ending: new Set(), lines: [] };   // live: Region id -> its record
let landComet = async () => "";       // area.js: the comet landed on whoever is there
let hitAll = async () => [];          // area.js: a cast's own hit on each of these (what a vortex passes over) -> a text each

// ---------------------------------------------------------------- the record
const read = (region) => { try { const s = region?.flags?.[MOD]?.[FLAG]; return s ? JSON.parse(s) : null; } catch { return null; } };
export function recOf(region) {
  if (!region) return null;
  if (!isTable()) return read(region);
  if (!L.live.has(region.id)) { const r = read(region); if (!r) return null; L.live.set(region.id, r); }
  return L.live.get(region.id);
}
export const areasOn = (scene) => [...(scene?.regions?.contents ?? scene?.regions ?? [])].map((region) => ({ region, rec: recOf(region) })).filter((x) => x.rec);
async function save(region, rec, more = {}) {
  L.live.set(region.id, rec);
  try { await region.update({ ...more, flags: { [MOD]: { [FLAG]: JSON.stringify(rec) } } }); } catch (e) { O.wait(e, "an area's record"); }
}
export const keep = save;
const rowOf = (rec) => R.rowAt(rec.key);
const inTurn = (fn) => (L.chain = L.chain.then(fn).catch((e) => console.error("Malus areas | a standing area", e)));
const combatOn = (scene) => O.api.fightOf?.(scene) ?? null;
const roundNow = (scene) => Number(combatOn(scene)?.round) || null;
const nowOn = (scene) => ({ combat: combatOn(scene), worldTime: Number(G().time?.worldTime ?? 0) || 0 });
const leftOf = (rec, scene) => E.leftWords(rec.ends, nowOn(scene));

// ---------------------------------------------------------------- telling the DM
// quiet: on their next prompt; now: a turn of its own (somebody was hurt, or a Test is owed)
async function tell(mode, text, now = false) {
  const line = `${E.TAG} ${text}`.replace(/\s+/g, " ").trim();
  L.lines = [...L.lines, { at: Date.now(), mode, now, text: line }].slice(-40);
  if (F().quiet) return;                // the PC step's scripted runs
  try { await fetch(`${BRIDGE}/round-end`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line, mode, now }) }); }
  catch (e) { O.wait(e, "couldn't reach the DM"); }
}

// ---------------------------------------------------------------- made
const shapesOf = (scene, shape) => { const o = outline(shape, perYard(scene)); return [o.points ? { type: "polygon", points: o.points } : { type: "circle", x: o.x, y: o.y, radius: o.r, gridBased: false }]; };
// x: the cast (area-ops.js), with spell, colour, duration, choice's who. -> {region, rec} | null (it could not be drawn)
export async function make(scene, shape, x, { colour, time = null, who = null, species = null, effects = [], linger = null, range = null, inside = null, ...more } = {}) {
  const now = nowOn(scene), ends = E.endsFor(time, now);
  if (ends?.combat) ends.seen = Number(now.combat?.round) || 1;
  const rec = { key: x.key, c: x.c, from: x.from, caster: x.caster ?? x.c.caster, actorId: x.actorId ?? null, spell: x.c.spell, cardId: x.cardId ?? null, msgId: x.msgId ?? null, itemUuid: x.itemUuid ?? null, boon: x.boon ?? null, loc: x.loc ?? null, lore: x.lore ?? null,
    mode: x.mode, shape, who, species, effects, linger, range, ends, made: roundNow(scene), inside: [...(inside ?? [])], people: {}, held: [], marked: [], chased: [], ...more };
  const data = { name: `${rec.spell} (${rec.caster})`, color: colour ?? "#b56cd6", visibility: globalThis.CONST?.REGION_VISIBILITY?.ALWAYS ?? 3, shapes: shapesOf(scene, shape), flags: { [MOD]: { [FLAG]: JSON.stringify(rec) } } };
  const [region] = await scene.createEmbeddedDocuments("Region", [data]);
  if (!region) return null;
  L.live.set(region.id, rec);
  for (const t of scene.tokens ?? []) whereWas(t);                    // from here on a move is a walk from where they stand now
  return { region, rec };
}
async function redraw(region, rec, shape) { rec.shape = shape; await save(region, rec, { shapes: shapesOf(region.parent, shape) }); }

// what the ops need, looked up again from the record
async function ctxOf(region, rec) {
  const x = await O.revive({ key: rec.key, c: rec.c, from: rec.from, loc: rec.loc, cardId: rec.cardId, msgId: rec.msgId, itemUuid: rec.itemUuid, mode: rec.mode, boon: rec.boon });
  return Object.assign(x, { areaId: region.id, at: rec.shape.kind === "circle" ? rec.shape.at : null, caster: rec.caster, actorId: rec.actorId, mark: (id) => mark(region.id, id) });
}
export function mark(areaId, tokenId) {
  for (const sc of G().scenes ?? []) {
    const region = sc.regions?.get?.(areaId), rec = recOf(region);
    if (!rec) continue;
    if (!rec.marked.includes(tokenId)) { rec.marked.push(tokenId); return save(region, rec); }
    return null;
  }
  return null;
}

// ---------------------------------------------------------------- who is in it
const isWaiting = (rec) => !!rec.waits;                               // the comet: only where it will come down
export const standing = (scene, rec) => takenIn(scene, rec.shape, rec.from, rec).tokens;
const unseen = (names) => (names.length ? [`hidden there and left to you, no player was told: ${E.listNames(names)}`] : []);
// who one it took in is, their token on the map or not (they left it, or it was taken off)
const actorIn = (scene, rec, id) => { try { return byId(scene, id)?.actor ?? (rec.people?.[id] ? globalThis.fromUuidSync?.(rec.people[id]) : null) ?? null; } catch { return null; } };
const mineOn = (actor, areaId, linger = null) => [...(actor?.effects ?? [])].filter((e) => { const f = e.flags?.[MOD]; return f?.[FLAG] === areaId && (linger === null || !!f.linger === linger); });
async function takeOff(actor, areaId, linger = null) {
  const ids = mineOn(actor, areaId, linger).map((e) => e.id);
  if (ids.length) { try { await actor.deleteEmbeddedDocuments("ActiveEffect", ids); } catch (e) { O.wait(e, "an effect taken off"); } }
  return ids.length;
}
const flagged = (d, areaId, linger = false) => ({ ...d, flags: { ...(d.flags ?? {}), [MOD]: { ...(d.flags?.[MOD] ?? {}), [FLAG]: areaId, ...(linger ? { linger: true } : {}) } } });
const heldBy = (rec, id) => rec.held.filter((h) => h.startsWith(`${id}|`)).map((h) => h.split("|")[1]);
async function letGo(rec, id, actor) {
  for (const k of heldBy(rec, id)) { try { if (O.hasCond(actor, k)) await actor.removeCondition(k); } catch (e) { O.wait(e, "a Condition taken off"); } }
  rec.held = rec.held.filter((h) => !h.startsWith(`${id}|`));
}
// their token left the map: what it put on them goes, at once (a body of its own went with its token)
async function offMap(region, rec, tok) {
  if (tok.actor && tok.actorLink !== false) { await takeOff(tok.actor, region.id); await letGo(rec, tok.id, tok.actor); }
  rec.inside = rec.inside.filter((id) => id !== tok.id);
  await save(region, rec);
}
// One comes in (cast: it was cast over them). -> {effects: targetText's, words, hurt: something the DM should have at once}
export async function enter(region, rec, tok, { cast = false, x = null } = {}) {
  const row = rowOf(rec), out = { effects: [], words: [] };
  x ??= await ctxOf(region, rec);
  if (!rec.inside.includes(tok.id)) rec.inside.push(tok.id);
  if (tok.actor?.uuid) (rec.people ??= {})[tok.id] = tok.actor.uuid;
  if (cast && row.follows) rec.chased.push(tok.id);
  await takeOff(tok.actor, region.id);                                // back in: the lesser effect of one who left goes
  if (!rec.vortex) for (const d of rec.effects) out.effects.push(await O.api.putData(flagged(d, region.id), tok, x));
  for (const k of row.hold ?? []) {
    if (heldBy(rec, tok.id).includes(k)) continue;
    try { await tok.actor.addCondition(k); rec.held.push(`${tok.id}|${k}`); out.words.push(`${O.condName(k)} while ${row.holds === "spell" ? "the spell lasts" : "they stand in it"}`); } catch (e) { O.wait(e, "a Condition"); }
  }
  if (!cast && rec.vortex) out.words.push(...(await hitAll(region.parent, [tok], x, rec)).map((t) => t.replace(`${tok.name}: `, "").replace(/\.$/, "")));   // walked into it
  out.hurt = out.words.length > 0 && !!rec.vortex;
  const ops = [...(row.enter ? [["enter", row.enter]] : []), ...(!cast && row.gate ? [["gate", row.gate]] : [])];
  for (const [path, list] of ops) { const w = await O.runOps(list, path, tok, x); out.words.push(...w); if (w.length) out.hurt = true; }
  return out;
}
async function leave(region, rec, tok, x) {
  const row = rowOf(rec), had = await takeOff(tok.actor, region.id);
  rec.inside = rec.inside.filter((id) => id !== tok.id);
  if (row.holds !== "spell") await letGo(rec, tok.id, tok.actor);
  if (rec.linger) await O.api.putData(flagged(rec.linger, region.id, true), tok, x);
  return had;
}

// ---------------------------------------------------------------- somebody moved, or an area did
const stampOf = (scene) => { const c = combatOn(scene); return c ? `${c.id}:${c.round}:${c.turn}` : `t${Math.floor(Date.now() / 6000)}`; };
// once a turn for each one in each area: a walk is several moves
function due(region, tok, what, scene) {
  const k = `${region.id}|${tok.id}|${what}`, s = stampOf(scene);
  if (L.stamps.get(k) === s) return false;
  L.stamps.set(k, s);
  return true;
}
// moved: Map token id -> {from, to, ours} (px, their middles); null: only who stands where
export async function look(scene, moved = null) {
  if (!isTable() || !scene) return;
  for (const { region, rec } of areasOn(scene)) {
    if (isWaiting(rec) || L.ending.has(region.id)) continue;
    const row = rowOf(rec), here = standing(scene, rec), ids = here.map((t) => t.id), before = [...rec.inside], said = [];
    let x = null, now = false, touched = false;
    const ctx = async () => (x ??= await ctxOf(region, rec));
    for (const id of before) {
      if (ids.includes(id)) continue;
      const t = byId(scene, id);
      touched = true;
      if (!t?.actor) { rec.inside = rec.inside.filter((i) => i !== id); continue; }
      const had = await leave(region, rec, t, await ctx());
      if (had || row.hold) said.push(`${t.name} is out of it now${had && !rec.linger ? ", its effect off" : ""}`);
    }
    for (const t of here) {
      if (before.includes(t.id)) continue;
      touched = true;
      const e = await enter(region, rec, t, { x: await ctx() }), w = [...e.effects.map(effectText), ...e.words];
      due(region, t, "in", scene);
      if (w.length) { said.push(`${t.name} came into it: ${w.join(", ")}`); now ||= !!e.hurt; }
    }
    for (const [id, m] of moved ?? []) {
      const t = byId(scene, id);
      if (!t?.actor || (t.hidden && id !== rec.from.id) || !O.takesIn(t, rec.from, rec)) continue;
      const over = E.crosses(m.from, m.to, rec.shape, perYard(scene)), inIt = before.includes(id) || ids.includes(id);
      if (row.crossed && over && !inIt && due(region, t, "in", scene)) {
        const w = await O.runOps(row.enter, "enter", t, await ctx());
        said.push(`${t.name} went through it: ${w.join(", ")}`); now = true;
      }
      if (row.move && !m.ours && (over || inIt) && due(region, t, "move", scene)) {
        const w = await O.runOps(row.move, "move", t, await ctx());
        if (w.length) { said.push(`${t.name} moved in it: ${w.join(", ")}`); now = true; }
      }
    }
    if (touched) await save(region, rec);
    if (said.length) await tell(rec.mode, `${rec.spell} (${rec.caster}): ${said.join("; ")}.`, now);
  }
}
const pending = new Map();   // scene id -> Map token id -> {from, to, ours}
let timer = null;
function soon(scene, tok = null, m = null) {
  const p = pending.get(scene.id) ?? new Map();
  if (tok && m) { const old = p.get(tok.id); p.set(tok.id, { from: old?.from ?? m.from, to: m.to, ours: (old?.ours ?? true) && m.ours }); }
  pending.set(scene.id, p);
  timer ??= setTimeout(() => {
    timer = null;
    const all = [...pending]; pending.clear();
    for (const [id, moved] of all) inTurn(() => look(G().scenes?.get?.(id), moved));
  }, L.moveMs ?? MOVE_MS);
}
const whereWas = (tok) => { const k = `${tok.parent?.id}|${tok.id}`, was = L.was.get(k), now = centreOf(tok); L.was.set(k, now); return { was, now }; };
function onToken(tok, changes, options = {}) {
  if (!isTable() || !tok?.parent) return;
  const { was, now } = whereWas(tok);
  if (!["x", "y", "hidden", "elevation", "width", "height", "disposition"].some((k) => changes?.[k] !== undefined) || !areasOn(tok.parent).length) return;
  soon(tok.parent, tok, was && (was.x !== now.x || was.y !== now.y) ? { from: was, to: now, ours: !!options?.malusArea } : null);
}
const primeWas = () => { for (const sc of G().scenes ?? []) if (areasOn(sc).length) for (const t of sc.tokens ?? []) whereWas(t); };

// ---------------------------------------------------------------- it ends
export async function finish(region, rec, { dispelled = false, why = "it has run its time", quiet = false, gone = false } = {}) {
  if (L.ending.has(region.id)) return "";
  L.ending.add(region.id);
  const scene = region.parent, row = rowOf(rec), said = [];
  let stuck = null;
  try {
    const x = await ctxOf(region, rec), inIt = standing(scene, rec).map((t) => t.id);
    const held = [...new Set([...inIt, ...rec.held.map((h) => h.split("|")[0])])];   // a dispel reaches those it still holds, too
    if (!isWaiting(rec)) {
      const hit = row.marked ? rec.marked : inIt, ops = [...(row.end && (!row.marked || hit.length) ? [["end", row.end]] : []), ...(dispelled && row.dispelled ? [["dispelled", row.dispelled]] : [])];
      for (const [path, list] of ops) for (const id of path === "end" ? hit : held) {
        const t = byId(scene, id);
        if (!t?.actor) continue;
        const w = await O.runOps(list, path, t, x);
        if (w.length) said.push(`${t.name}: ${w.join(", ")}`);
      }
    }
    const on = new Map([...(scene.tokens ?? []), ...Object.keys(rec.people ?? {}).map((id) => ({ id, actor: actorIn(scene, rec, id) }))].filter((t) => t.actor).map((t) => [t.id, t.actor]));
    for (const [id, actor] of on) { await takeOff(actor, region.id); await letGo(rec, id, actor); }
    if (!gone) await region.delete();
    L.live.delete(region.id);
  } catch (e) { O.wait(e, "an area's end"); stuck = String(e?.message ?? e).slice(0, 100); }
  if (stuck && !gone && scene.regions?.get?.(region.id)) {               // still there: it can be ended again
    L.ending.delete(region.id);
    const text = `failed: ${rec.spell} (${rec.caster}) could not be taken off the map (${stuck}): end it again, or delete its Region by hand.`;
    if (!quiet) await tell(rec.mode, text, true);
    return text;
  }
  const text = `${rec.spell} (${rec.caster}) is over: ${why}.${said.length ? ` ${said.join("; ")}.` : ""}`;
  if (!quiet) await tell(rec.mode, text, said.length > 0);
  if (rec.counter) await counterOff(scene, region.id);
  return text;
}
// the area that kept the round counter open is gone: another that needs its Rounds keeps it, else it closes
async function counterOff(scene, goneId) {
  const next = areasOn(scene).find(({ region, rec }) => region.id !== goneId && !L.ending.has(region.id) && byRounds(rec));
  if (next) { next.rec.counter = true; return save(next.region, next.rec); }
  try { await globalThis.MalusRounds?.line?.({ op: "end", sceneId: scene.id }); } catch { /* something else ticks on it */ }
  return null;
}
// the ends looked at again: a fight began or stopped, the clock moved. done: the Round just settled there
async function sweep(scene, done = null) {
  for (const { region, rec } of areasOn(scene)) {
    if (L.ending.has(region.id)) continue;
    const now = nowOn(scene), was = JSON.stringify(rec.ends);
    // between Rounds the tracker is one Round ahead of what is settled: only an area whose Round-end never came ends here
    const e = E.endsNow(rec.ends, { ...now, done: done ?? (now.combat ? Number(now.combat.round) - 2 : null) });
    if (e.over && isWaiting(rec)) { if (rec.waits === "comet") await fall(region, rec); continue; }
    if (e.over) { await finish(region, rec); continue; }
    rec.ends = e.ends;
    if (rec.ends?.combat && now.combat?.id === rec.ends.combat) rec.ends.seen = Number(now.combat.round) || 1;
    if (JSON.stringify(rec.ends) !== was) await save(region, rec);
  }
}

// ---------------------------------------------------------------- the end of a Round (round-end.js's hook)
export async function roundEnd({ combatId, round }) {
  if (!isTable()) return;
  const combat = [...(G().combats ?? [])].find((c) => c.id === combatId), scene = combat?.scene ?? [...(G().scenes ?? [])].find((s) => combatOn(s)?.id === combatId) ?? null;
  if (!scene) return;
  for (const { region, rec } of areasOn(scene)) {
    if (isWaiting(rec) || L.ending.has(region.id)) continue;
    const row = rowOf(rec), said = [];
    if (rec.vortex && !rec.first && rec.moved !== round && !turnMoves(combat, rec)) { await vortexMove(region, rec, round); if (L.ending.has(region.id)) continue; }
    let hurt = false;
    if (row.round && !(row.later && rec.made === Number(round))) {
      const x = await ctxOf(region, rec), here = takenIn(scene, rec.shape, rec.from, rec), alive = new Set(O.reachable(scene).map((r) => r.id));
      const all = row.follows ? rec.chased.filter((id) => alive.has(id)).map((id) => byId(scene, id)) : here.tokens;
      for (const t of all) { const w = await O.runOps(row.round, "round", t, x); if (w.length) { said.push(`${t.name}: ${w.join(", ")}`); hurt = true; } }
      if (!row.follows) said.push(...unseen(here.hidden));
    }
    for (const h of rec.held) {                                          // a Condition the area holds does not wear off in it
      const [id, k] = h.split("|"), t = byId(scene, id);
      if (t?.actor && !O.hasCond(t.actor, k)) { try { await t.actor.addCondition(k); } catch (e) { O.wait(e, "a Condition held"); } }
    }
    if (said.length) await tell(rec.mode, `End of Round ${round}, ${rec.spell} (${rec.caster}): ${said.join("; ")}.`, hurt);
  }
  await sweep(scene, Number(round));
}

// ---------------------------------------------------------------- a random vortex
const turnMoves = (combat, rec) => { if (counterOf(combat)) return false; const cb = [...(combat?.combatants ?? [])].find((c) => c.tokenId === rec.from.id); return !!cb && !cb.defeated && !cb.isDefeated; };
// what it does to everything on its way: from where it stands to `to`
async function passTo(region, rec, to, words) {
  const scene = region.parent, from = rec.shape.at, r = rec.shape.r, x = await ctxOf(region, rec);
  const way = E.yardsApart(from, to, perYard(scene)) > 0 ? E.strip(from, to, r, rec.shape.z) : rec.shape;
  const hit = takenIn(scene, way, rec.from, rec);
  await redraw(region, rec, { ...rec.shape, at: to });
  const said = [...await hitAll(scene, hit.tokens, { ...x, at: to }, rec), ...unseen(hit.hidden).map((t) => `${t.charAt(0).toUpperCase()}${t.slice(1)}.`)].map((t) => t.replace(/\.$/, ""));
  rec.inside = standing(scene, rec).map((t) => t.id);
  await save(region, rec);
  const off = !E.onMap(to, O.mapRect(scene));
  if (off) await finish(region, rec, { why: "it went off the map", quiet: true });
  return `${words}${said.length ? `. On its way: ${said.join("; ")}` : ", over nobody"}${off ? ". It is off the map now, and gone" : ""}`;
}
export async function vortexFirst(region, rec, ok) {
  const d = ok ? { x: rec.way.x - rec.shape.at.x, y: rec.way.y - rec.shape.at.y, words: "the way the caster sent it" } : E.COMPASS[await O.dice("1d8", `${rec.spell}: which way it goes (1 is north, clockwise)`, rec.spell)] ?? E.COMPASS[1];
  const yards = await O.dice("2d10", `${rec.spell}: yards`, rec.spell);
  rec.moved = Number(combatOn(region.parent)?.round) || null;             // it goes once in the Round it is made
  return passTo(region, rec, E.shifted(rec.shape.at, d, yards, perYard(region.parent)), `${ok ? "it goes" : "out of the caster's hand, it goes"} ${yards} yards ${d.words}`);
}
async function vortexMove(region, rec, round = null) {
  rec.moved = round;
  const d10 = await O.dice("1d10", `${rec.spell}: the vortex`, rec.spell), v = E.VORTEX[d10] ?? E.VORTEX[5];
  if (v.ends) return finish(region, rec, { why: `its vortex roll was ${d10}, and it blows itself out` });
  const yards = v.stays ? 0 : await O.dice("2d10", `${rec.spell}: yards`, rec.spell);
  const step = E.vortexStep({ d10, yards, at: rec.shape.at, pxPerYard: perYard(region.parent) });
  await tell(rec.mode, `${rec.spell} (${rec.caster}): its vortex roll was ${d10}: ${await passTo(region, rec, step.at, step.words)}.`, true);
  return null;
}
// combatTurnChange: at the end of its caster's turn
async function onTurn(combat, prior) {
  if (!isTable() || !combat?.scene) return;
  const cb = combat.combatants?.get?.(prior?.combatantId) ?? null, id = cb?.tokenId ?? prior?.tokenId ?? null;
  if (!id) return;
  for (const { region, rec } of areasOn(combat.scene)) {
    if (!rec.vortex || rec.first || rec.from.id !== id || rec.moved === prior.round || L.ending.has(region.id)) continue;
    await vortexMove(region, rec, prior.round);
  }
}

// ---------------------------------------------------------------- the comet
// its time has come: the caster's Perception Test says how far from its spot it comes down
async function fall(region, rec) {
  const { skill, difficulty, yards } = rowOf(rec).delay, actor = byId(region.parent, rec.from.id)?.actor ?? G().actors?.get?.(rec.actorId) ?? null;
  rec.waits = "test"; rec.step = R.amountOf(yards, rec.c);
  await save(region, rec);
  const r = actor ? await globalThis.MalusTests?.giveTest?.(actor, { skill, difficulty, why: `where ${rec.spell} comes down`, asker: O.ASKER, turn: true, data: { kind: "comet", areaId: region.id, sceneId: region.parent.id } }) : null;
  if (r?.state === "owed") return tell(rec.mode, `${rec.spell} (${rec.caster}) comes down now: a ${O.testLabel({ skill, difficulty })} is owed in their player's window, then it lands.`, true);
  if (r?.state === "rolled") return tell(rec.mode, await cometRolled(region, rec, r.result), true);
  rec.waits = "dm";                                                     // no roll to be had: where it lands is the DM's line
  await save(region, rec);
  return tell(rec.mode, `${rec.spell} (${rec.caster}) comes down now, but its ${skill} Test could not be rolled (${r?.state === "away" ? "their player is away" : r?.why ?? "the caster is gone"}): land it with "> Do: area move ${rec.caster}, ${rec.spell} to <place>".`, true);
}
async function cometRolled(region, rec, res) {
  const per = perYard(region.parent), n = Math.abs(Number(res.sl) || 0) * (rec.step || 0), head = `${rec.spell} (${rec.caster}): Perception ${O.rolledWords(res)}`;
  if (res.ok && n > 0 && O.isPCActor(G().actors?.get?.(rec.actorId))) {   // up to that far, where its caster wants it: their click
    rec.waits = "click"; rec.reach = n;
    await save(region, rec);
    redrawOffers();
    return `${head}. Its caster may move it up to ${n} yards: their click on the map, then it lands.`;
  }
  let at = rec.shape.at, words = "it comes down where it was called";
  if (res.ok && n > 0) {
    const aim = byId(region.parent, rec.aim);
    if (aim?.actor) { at = E.towards(at, centreOf(aim), n, per); words = `moved up to ${n} yards after ${aim.name}`; }
  } else if (!res.ok && n > 0) {
    const d = E.COMPASS[await O.dice("1d8", `${rec.spell}: which way it strays (1 is north, clockwise)`, rec.spell)] ?? E.COMPASS[1];
    at = E.shifted(at, d, n, per); words = `it strays ${n} yards ${d.words}`;
  }
  return `${head}: ${words}. ${await comeDown(region, rec, at)}`;
}
async function comeDown(region, rec, at) {
  const scene = region.parent, shape = { ...rec.shape, at }, x = await ctxOf(region, rec);
  rec.waits = "landing";
  const text = await landComet(scene, shape, x, rec);
  await finish(region, rec, { quiet: true });
  return text;
}

// ---------------------------------------------------------------- moved by its caster
async function moveTo(region, rec, to) {
  const scene = region.parent;
  await redraw(region, rec, { ...rec.shape, at: to });
  await look(scene);
  const inIt = standing(scene, rec).map((t) => t.name);
  return `${rec.spell} is moved. ${inIt.length ? `In it now: ${E.listNames(inIt)}.` : "Nobody stands in it now."}`;
}
const farFrom = (scene, rec, to) => { const ct = byId(scene, rec.from.id); return ct && rec.range ? E.yardsApart(centreOf(ct), to, perYard(scene)) - rec.range : 0; };
// -> {text} for the answer, ok: it is done or its Test is rolled/owed
async function shift(region, rec, to) {
  const s = rowOf(rec).shift, scene = region.parent;
  if (!scene.regions?.get?.(region.id)) return { text: `${rec.spell} is over` };   // it came down or ended while this waited its turn
  if (rec.waits) return { ok: true, text: `${rec.spell} (${rec.caster}) comes down. ${await comeDown(region, rec, to)}` };
  if (!s) return { text: `${rec.spell} does not move by its caster's will` };
  const over = farFrom(scene, rec, to);
  if (over > E.SLACK) return { text: `that is ${Math.ceil(over)} yards out of its range (${rec.range} yards from ${rec.caster})` };
  // a fight on the tracker: once a Round, moved or tried (it takes their Action)
  const fight = combatOn(scene), turn = fight && !counterOf(fight) ? `${fight.id}:${fight.round}` : null;
  if (turn && rec.shifted === turn) return { text: `${rec.caster} has moved ${rec.spell}, or tried to, this Round already: again next Round` };
  const spend = async () => { rec.shifted = turn; await save(region, rec); };
  if (!s.skill) { await spend(); return { ok: true, text: await moveTo(region, rec, to) }; }
  const actor = byId(scene, rec.from.id)?.actor;
  if (!actor) return { text: `${rec.caster} is not on this map` };
  const r = await globalThis.MalusTests?.giveTest?.(actor, { skill: s.skill, difficulty: s.difficulty, why: `to move ${rec.spell} (their Action)`, asker: O.ASKER, turn: true, data: { kind: "shift", areaId: region.id, sceneId: scene.id, to } });
  if (["owed", "rolled"].includes(r?.state)) { await spend(); (O.isPCActor(actor) ? noteOwn : noteActed)(scene, rec.from.id); }   // their Action this Round
  if (r?.state === "owed") return { ok: true, owed: true, text: `their ${O.testLabel(s)} is owed: it moves when they pass it` };
  if (r?.state !== "rolled") return { text: `the ${O.testLabel(s)} could not be rolled (${r?.why ?? r?.state ?? "the test engine is not loaded"})` };
  return { ok: true, text: `${O.testLabel(s)}: ${O.rolledWords(r.result)}. ${r.result.ok ? await moveTo(region, rec, to) : `It stays where it is.`} It took their Action.` };
}
// a Test of the area's caster, rolled in their player's window (area.js's handler)
export async function onCasterTest(d, result) {
  const region = G().scenes?.get?.(d.sceneId)?.regions?.get?.(d.areaId), rec = recOf(region);
  if (!rec) return "The area is gone: nothing comes of it.";
  let text = "";
  await inTurn(async () => {
    if (d.kind === "comet") text = await cometRolled(region, rec, result);
    else if (d.kind === "vortex") { rec.first = false; text = `${rec.spell}: ${await vortexFirst(region, rec, result.ok)}.`; }
    else if (d.kind === "shift") text = result.ok ? await moveTo(region, rec, d.to) : `${rec.spell} stays where it is.`;
  });
  return text;
}

// ---------------------------------------------------------------- the DM's lines and the player's buttons
// is one of their players in the game, so that a click of theirs can come?
const playerIn = (actor) => [...(G().users ?? [])].some((u) => u.active && !u.isGM && actor?.testUserPermission?.(u, "OWNER"));
// the areas of a caster on this map: by their name, and the spell's when it is given
export function find(scene, who, spell = null) {
  const w = lc(who), s = lc(spell), all = areasOn(scene).filter(({ rec }) => (lc(rec.caster) === w || lc(byId(scene, rec.from.id)?.name) === w) && (!s || lc(rec.spell).includes(s)));
  return all;
}
export async function endLine({ who, spell = null, dispelled = false } = {}, scene = G().scenes?.active) {
  const all = find(scene, who, spell);
  if (!all.length) return `failed: ${who} has no ${spell ? `area of ${spell}` : "area"} on this map${areasOn(scene).length ? ` (there: ${E.listNames(areasOn(scene).map((x) => `${x.rec.caster}'s ${x.rec.spell}`))})` : ""}`;
  if (all.length > 1 && !spell) return `refused: ${who} has ${all.length} there: name one (${all.map((x) => x.rec.spell).join(", ")})`;
  let text = "";
  await inTurn(async () => { text = await finish(all[0].region, all[0].rec, { dispelled, why: dispelled ? "it was dispelled" : "ended by the DM", quiet: true }); });
  return !text ? `failed: ${all[0].rec.spell} could not be ended (the Gamemaster window's log says why)` : /^failed/.test(text) ? text : `ok: ${text}`;
}
export async function moveLine({ who, spell = null, to } = {}, scene = G().scenes?.active) {
  const all = find(scene, who, spell);
  if (!all.length) return `failed: ${who} has no ${spell ? `area of ${spell}` : "area"} on this map`;
  if (all.length > 1) return `refused: ${who} has ${all.length} there: name one (${all.map((x) => x.rec.spell).join(", ")})`;
  const { region, rec } = all[0], actor = G().actors?.get?.(rec.actorId);
  if (O.isPCActor(actor) && rec.waits !== "dm" && !(rec.waits && !playerIn(actor))) return `refused: ${rec.caster} is a PC: ${rec.waits === "test" ? "their player rolls its Test first" : "their player moves it from their gold button"} (Rule Zero)`;
  if (rec.waits === "comet") return `refused: ${rec.spell} is still on its way: it comes down at the end of the next Round`;
  let r = null;
  await inTurn(async () => { r = await shift(region, rec, to); });
  return `${r?.ok ? "ok" : "refused"}: ${r?.text ?? "it could not be moved"}`;
}
const redrawOffers = () => { try { globalThis.Hooks?.callAll?.("malusMagicOffers"); } catch { /* no panel here */ } };
// their turn, or no fight at all: when a player may spend the Action
const mayAct = (scene, rec) => { const c = combatOn(scene); return !c || (rec.shifted !== `${c.id}:${c.round}` && (c.combatant?.tokenId === rec.from.id || !turnMoves(c, rec))); };
// the player's window: {rec, region, kind: "comet" | "shift"} for what waits on their click
export function clicks() {
  const scene = globalThis.canvas?.scene ?? G().scenes?.active, out = [];
  for (const { region, rec } of areasOn(scene)) {
    if (!G().actors?.get?.(rec.actorId)?.isOwner || !O.isPCActor(G().actors.get(rec.actorId))) continue;
    if (rec.waits === "click") out.push({ region, rec, kind: "comet", from: rec.shape.at, reach: rec.reach });
    else if (rowOf(rec).shift && !rec.waits && mayAct(scene, rec)) { const ct = byId(scene, rec.from.id); if (ct) out.push({ region, rec, kind: "shift", from: centreOf(ct), reach: rec.range }); }
  }
  return out;
}
// the table GM's window: that click
export async function onClick(q, user) {
  const region = G().scenes?.get?.(q.sceneId)?.regions?.get?.(q.areaId), rec = recOf(region), actor = G().actors?.get?.(rec?.actorId);
  if (!rec) return { text: "That area is gone." };
  if (user && !user.isGM && !actor?.testUserPermission?.(user, "OWNER")) return { text: "That is not your spell." };
  const to = { x: Number(q.point?.x), y: Number(q.point?.y) };
  if (!Number.isFinite(to.x) || !Number.isFinite(to.y)) return { text: "That is no spot on the map." };
  if (rec.waits === "click" && E.yardsApart(rec.shape.at, to, perYard(region.parent)) > rec.reach + E.SLACK) return { text: `Out of reach: up to ${rec.reach} yards from where it was called.` };
  if (rec.waits && rec.waits !== "click") return { text: `${rec.spell} is on its way already.` };
  let r = null;
  await inTurn(async () => { r = await shift(region, rec, to); });
  redrawOffers();
  if (r?.ok && !r.owed) await tell(rec.mode, `${rec.caster}'s player: ${r.text}`, true);
  return r?.ok ? {} : { text: r?.text ? `${r.text}.` : "It could not be moved." };
}

// ---------------------------------------------------------------- Dome and Arrow Shield
const WARD = { dome: "dome", arrows: "arrows" };
// The copy put on by code asks here instead of opening a box: the effect's damage script, one line.
export function answered(data, answer) {
  if (!WARD[answer] || !data?.system?.scriptData) return data;
  const mine = data.system.scriptData.map((s) => (s.trigger === "preTakeDamage" ? { ...s, script: "globalThis.MalusMagic?.areas?.ward?.(this.effect, args);" } : s));
  return { ...data, system: { ...data.system, scriptData: mine } };
}
export function ward(effect, args) {
  try {
    const id = effect?.flags?.[MOD]?.[FLAG], scene = [...(G().scenes ?? [])].find((s) => s.regions?.get?.(id)), rec = recOf(scene?.regions?.get?.(id));
    if (!rec) return;
    const answer = rowOf(rec).answer, item = args.sourceItem ?? args.opposedTest?.attackerTest?.item ?? null, A = args.opposedTest?.attackerTest ?? args.sourceTest ?? null;
    const tid = A?.context?.speaker?.token, at = (tid && byId(scene, tid)) || [...scene.tokens].find((t) => t.actor && (t.actor === args.attacker || t.actor.uuid === args.attacker?.uuid));
    const within = at ? O.inShape(scene, rec.shape).hit.some((h) => h.id === at.id) || E.inside({ shape: rec.shape, tokens: [{ id: at.id, name: at.name, x: at.x, y: at.y, w: at.width, h: at.height, size: O.gridSize(scene), elevation: O.heightOf(at) }], pxPerYard: perYard(scene) }).hit.length > 0 : false;
    const ranged = !!item && (item.system?.isRanged || item.isRanged || item.system?.attackType === "ranged" || item.attackType === "ranged" || lc(item.system?.modeOverride?.value) === "ranged");
    const magical = ["spell", "prayer"].includes(item?.type) || !!item?.system?.isMagical || !!item?.system?.properties?.qualities?.magical;
    if (answer === "dome") {
      if (within || !(ranged || magical)) return;
      args.ward = Number(args.ward) > 0 ? Math.min(Number(args.ward), 6) : 6;
      return;
    }
    if (!ranged || !["weapon", "trait"].includes(item?.type)) return;
    const ammo = `${A?.item?.ammo?.name ?? item.ammo?.name ?? item.system?.ammo?.name ?? ""} ${item.system?.ammunitionGroup?.value ?? ""} ${item.system?.weaponGroup?.value ?? ""} ${item.name}`;
    if (/\b(?:arrows?|bolts?|bow|crossbow|javelin|spear)\b/i.test(ammo) && !/\b(?:bullet|shot|pistol|blackpowder|engineering|sling|stone)\b/i.test(ammo)) {
      args.abort = `<b>${rec.spell}</b>: the missile is destroyed as it comes into the area, and does no harm.`;
      return;
    }
    tell(rec.mode, `${rec.spell} (${rec.caster}): ${item?.name ?? "a missile"} came through it. Only missiles with something organic in them (a wooden shaft) are destroyed: code let this one hit. If it should have been stopped, give the Wounds back.`, false);
  } catch (e) { O.wait(e, "a ward"); }
}

// ---------------------------------------------------------------- the table state
export function statusParts(scene = G().scenes?.active) {
  return areasOn(scene).map(({ rec }) => {
    const inIt = isWaiting(rec) ? [] : standing(scene, rec).map((t) => t.name);
    return `Area: ${rec.caster}'s ${rec.spell}, ${E.shapeWords(rec.shape, perYard(scene))}, ${rec.waits === "comet" ? `comes down in ${leftOf(rec, scene).replace(" left", "")}` : rec.waits ? "comes down now (waits on its caster)" : `${leftOf(rec, scene)}${inIt.length ? `, in it ${E.listNames(inIt)}` : ", nobody in it"}`}`;
  });
}
// A Round counter for an area with something due each Round where no fight runs. One code opened for a Condition closes
// when that is gone, so it is taken over; the DM's own is left as it is.
const byRounds = (rec) => !!rowOf(rec).round || !!rec.vortex || !!rec.waits;
export async function needRounds(scene, region, rec) {
  if (!byRounds(rec)) return "";
  const on = combatOn(scene);
  if (on && counterOf(on)?.by !== "code") return "";
  try {
    const r = await globalThis.MalusRounds?.line?.({ op: "start", why: rec.spell, sceneId: scene.id });
    if (/^ok/.test(String(r ?? ""))) { rec.counter = true; rec.made ??= roundNow(scene); await save(region, rec); await sweep(scene); return on ? "" : "No fight runs here, so code opened the round counter: \"> Do: round next\" moves it on."; }
  } catch (e) { O.wait(e, "the round counter"); }
  return "No fight runs here and no round counter opened: open one with \"> Do: round start\" for what falls due each Round.";
}

// ---------------------------------------------------------------- start
export function initLasting(helpers = {}) {
  landComet = helpers.landComet ?? landComet;
  hitAll = helpers.hitAll ?? hitAll;
  Object.assign(L, { live: new Map(), chain: Promise.resolve(), was: new Map(), stamps: new Map(), ending: new Set(), lines: [] });
  pending.clear();
  const H = globalThis.Hooks;
  if (!H?.on) return;
  H.on("updateToken", (t, ch, o) => { try { onToken(t, ch, o); } catch (e) { O.wait(e, "a move"); } });
  for (const h of ["createToken", "deleteToken"]) H.on(h, (t) => { try { if (isTable() && t.parent && areasOn(t.parent).length) { if (h === "createToken") whereWas(t); else for (const { region, rec } of areasOn(t.parent)) if (rec.inside.includes(t.id) || heldBy(rec, t.id).length || mineOn(t.actor, region.id).length) inTurn(() => offMap(region, rec, t)); soon(t.parent); } } catch (e) { O.wait(e, "a token"); } });
  H.on("deleteRegion", (region, o) => {     // taken off the map by hand: that ends it (a sandbox reset: without a word)
    const rec = isTable() && !L.ending.has(region.id) ? recOf(region) : null;
    if (rec) inTurn(() => finish(region, rec, { gone: true, quiet: !!o?.malusReset, why: "it was taken off the map" }));
    redrawOffers();
  });
  H.on("createRegion", () => redrawOffers());
  H.on("updateRegion", (region, ch, o, by) => {   // written by the window that was the table before this one: its record is the newer
    if (L.live.has(region.id) && by && by !== G().user?.id && ch?.flags?.[MOD]?.[FLAG] !== undefined) L.live.delete(region.id);
    redrawOffers();
  });
  H.on("malusRoundEnd", (x) => { if (isTable()) inTurn(() => roundEnd(x)); });
  H.on("combatTurnChange", (c, prior) => { if (isTable()) inTurn(() => onTurn(c, prior)); });
  for (const h of ["updateCombat", "deleteCombat", "updateWorldTime"]) H.on(h, () => { if (isTable()) inTurn(async () => { for (const sc of G().scenes ?? []) if (areasOn(sc).length) await sweep(sc); }); });
}
export const primed = () => { if (isTable()) primeWas(); };
