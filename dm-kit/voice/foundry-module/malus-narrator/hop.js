// Malus Narrator: spells that move somebody in one jump ("hops"), the hands (issue #214 Build 2, brief
// project-files/briefs/flying-and-hops.md "Hops"). A cast of one of hop-engine.js's rows ends here, after any dispel:
// magic.js (an NPC's line, which names the place) and magic-pc.js (a player's gold button and their click on the map)
// call land(). Code then moves the token in one jump: no wall where the spell passes them, no yards of the Round, no free
// attack for leaving a fight; out of the saddle and off a craft; down on the ground; Engaged worked out anew.
// - Rule Zero: code moves a PC only on a click of their own player. The caster's own click is the cast's; another PC in
//   a friend's spell has "Go along", one an enemy's spell has hold of has "You are carried off" (after their own Dodge
//   Test where the spell gives one). Those waits, and who arrives late, are records on the scene (our flag "hops"),
//   written by the table's Gamemaster window alone and read by every window.
// - Late arrivals (a fight on): Earthpool's caster is hidden and marked until the Round ends; Bridge of Shadows lands
//   its people then. With no fight on both arrive at once.
// - A map with no yards: the answer gives the distance, and where they come out is the DM's to tell.
// Campaign-neutral: no scene, actor or player named here. On a mock: tools/test/hop-foundry.test.mjs. PC step:
// dm-kit/build-test/hops/test-hops.mjs.
import * as E from "./hop-engine.js";
import * as A from "./area-engine.js";
import * as O from "./area-ops.js";
import { bare, placeAt } from "./area.js";
import { pick } from "./map-point.js";
import { tokenNamed } from "./fight.js";
import { sceneSpace } from "./space.js";
import { playersOf } from "./party.js";
import { arrivalOf } from "./spell-looks.js";

export const BUILD = E.BUILD;
const { MOD, G, F, isTable, byId, centreOf, perYard, gridSize } = O;
const BRIDGE = "http://127.0.0.1:30777", COLOUR = 0x5b6ee1;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const rid = () => Math.random().toString(36).slice(2, 10);
const wait = (e, what) => console.warn(`Malus hops | ${what}`, e);
const NPC = () => globalThis.MalusNPC ?? {};
const redraw = () => { try { globalThis.Hooks?.callAll?.("malusMagicOffers"); } catch { /* no panel here */ } };

export const S = { build: BUILD, lines: [], chain: Promise.resolve() };
// one thing at a time in the table's window: a cast, a Round's end, a click
export const inTurn = (fn) => { const p = S.chain.then(fn); S.chain = p.catch((e) => wait(e, "a step")); return p; };

// ---------------------------------------------------------------- the records
export const records = (scene) => { const l = scene?.flags?.[MOD]?.[E.FLAG]; return Array.isArray(l) ? l : []; };
async function save(scene, list) {
  try { await scene.setFlag(MOD, E.FLAG, list.filter((r) => r.entries.length)); } catch (e) { wait(e, "the records"); }
  redraw();
}
const keep = async (scene, rec) => save(scene, [...records(scene).filter((r) => r.id !== rec.id), rec]);
const waiting = (rec) => rec.entries.filter((e) => !e.ok);
const fightOf = (scene) => NPC().fightOn?.(scene) ?? O.api.fightOf?.(scene) ?? null;

// ---------------------------------------------------------------- telling the DM
export async function tell(mode, text, now = false) {
  const line = E.laterLine(text);
  S.lines = [...S.lines, { at: Date.now(), mode, now, text: line }].slice(-40);
  if (F().quiet) return;                // the PC step's scripted runs
  try { await fetch(`${BRIDGE}/round-end`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line, mode, now }) }); }
  catch (e) { wait(e, "couldn't reach the DM"); }
}
// the look where they appear (spell-looks.js ARRIVALS, one of the named effects); no hidden one gives itself away
function look(tok, spell) {
  if (!tok || tok.hidden || F().quiet) return;
  try { Promise.resolve(globalThis.MalusEffects?.named?.({ name: arrivalOf(spell), at: tok.id })).catch(() => {}); } catch { /* no effects here */ }
}

// ---------------------------------------------------------------- the map
const underground = (scene) => !!scene?.flags?.world?.sceneMaker?.underground;
const factsOf = (x) => O.castFacts(x);
const usageOf = (test) => test?.result?.overcast?.usage ?? {};
const under = (t) => t?.flags?.[MOD]?.[E.UNDER] ?? null;
const standing = (scene, ignore = []) => [...(scene?.tokens ?? [])].filter((t) => t.actor && !ignore.includes(t.id) && !NPC().isGone?.(t) && !under(t));
const covers = (t, size, p) => p.x >= t.x && p.x < t.x + num(t.width, 1) * size && p.y >= t.y && p.y < t.y + num(t.height, 1) * size;
// may they appear at `at`, going `yards` from `from`: hop-engine.js judge with what this map shows -> {ok, why, off}
export function weigh(scene, row, { from, at, yards, ignore = [] }) {
  const off = A.yardsApart(from, at, perYard(scene)), size = gridSize(scene);
  return { off, ...E.judge({ row, yards, off, wall: row.walls !== "past" && !!O.wallAt(scene, from, at), underground: underground(scene), onMap: A.onMap(at, O.mapRect(scene)),
    taken: standing(scene, ignore).some((t) => !t.hidden && covers(t, size, at)) }) };
}
// the nearest free squares to a spot (the Scene Maker's own finder), as token middles
async function freeSpots(scene, at, n, size, ignore) {
  const m = G().macros?.getName?.("Scene Maker"), a = { action: "summon", op: "spots", space: sceneSpace(scene), sceneId: scene.id, at: { x: at.x, y: at.y }, n, size, ignore };
  try { const r = m ? JSON.parse(String((await m.execute({ args: a, ...a })) ?? "{}")) : null; if (r?.points?.length) return r.points; }
  catch (e) { wait(e, "the free squares"); }
  const g = gridSize(scene), c = (v) => Math.floor(v / g) * g + g / 2;   // no Scene Maker here: the square that was asked for
  return n === 1 ? [{ x: c(at.x), y: c(at.y) }] : [];
}
// where their spell is measured from
const originOf = (row, { ct, mover, area }) => (row.from === "caster" ? centreOf(ct) : row.from === "area" ? area : centreOf(mover));
const inArea = (scene, row, c, area, ct) => {
  const r = Math.max(1, E.acrossOf(row, c) / 2), per = perYard(scene);
  return standing(scene).filter((t) => (t.id === ct?.id || !t.hidden) && A.yardsApart(area, centreOf(t), per) <= r + E.SLACK);
};
const together = (scene, row, c, toks) => { const most = E.togetherOf(row, c), per = perYard(scene);
  return !most || toks.every((t) => toks.every((o) => A.yardsApart(centreOf(t), centreOf(o), per) <= most + E.SLACK)); };

// ---------------------------------------------------------------- where: the DM's line, before anything is rolled
// rest: what stands after the spell's name on the line ("on Otto to the well"); toks: the map's tokens
// -> {error} | {hop: plain data for land(), targets: who it is on besides the caster (they may dispel it)}
export async function aim({ item, ct, scene, rest = "", toks = [...(scene?.tokens ?? [])], far = false }) {
  const row = E.rowOf(item.name), spell = item.name, eg = `> Cast: ${ct.name}, ${spell}`, c = factsOf({ item, actor: ct.actor }), per = perYard(scene);
  if (!O.measured(scene)) return { hop: { noMap: true }, targets: [] };
  if (row.walls === "stone" && underground(scene)) return { error: `${spell} sinks into earth and water, and this map is underground, all stone. Nothing was rolled.` };
  const w = E.parseWhere(rest), named = [];
  for (const n of w.on) {
    const t = tokenNamed(toks, n);
    if (!t?.actor) return { error: `no single token "${n}" on ${scene.name}.` };
    if (!named.includes(t)) named.push(t);
  }
  if (row.who === "self" && named.some((t) => t.id !== ct.id)) return { error: `${spell} moves only its caster: write "${eg} to <place>".` };
  if (row.who === "one" && named.length > 1) return { error: `${spell} takes one: write "${eg} on <one of them> to <place>".` };
  if (row.who === "many" && !named.length) return { error: `${spell} takes those you name: write "${eg} on <them> to <place>".` };
  const on = row.who === "many" ? " on <them>" : row.who === "one" ? " on <somebody>" : row.who === "area" ? " at <where its area is>" : "";
  if (!w.to) return { error: `${spell} moves them in one jump, and code does it: say where, "${eg}${on} to <a token or a place of the map>". Nothing was rolled.` };
  const spot = async (words) => {
    const t = tokenNamed(toks, bare(words));
    if (t?.actor) return { ...centreOf(t), name: t.name };
    return placeAt(scene, bare(words));
  };
  const to = await spot(w.to);
  if (to.error) return { error: `${to.error}: name a token, or a place of the map the Scene Maker knows. Nothing was rolled.` };
  let area = null;
  if (row.who === "area") {
    area = w.at ? await spot(w.at) : { ...centreOf(ct), name: ct.name };
    if (area.error) return { error: `${area.error}: its area goes "at <a token or a place>", or leave that out for around ${ct.name}. Nothing was rolled.` };
  }
  const movers = row.who === "self" ? [ct] : row.who === "one" ? [named[0] ?? ct] : row.who === "many" ? named : inArea(scene, row, c, area, ct);
  const reach = E.withinOf(row, c), what = row.who === "area" ? { at: area, name: "its area" } : row.who === "one" && movers[0].id !== ct.id ? { at: centreOf(movers[0]), name: movers[0].name } : null;
  const farOff = what && !far ? E.tooFar(row, reach, A.yardsApart(centreOf(ct), what.at, per), what.name) : null;
  if (farOff) return { error: `${spell}: ${farOff}. Nothing was rolled.` };
  if (row.who === "many" && !together(scene, row, c, movers)) return { error: `${spell} takes those within ${E.togetherOf(row, c)} yards of one another: name fewer of them. Nothing was rolled.` };
  const from = originOf(row, { ct, mover: movers[0] ?? ct, area });
  if (row.walls !== "past" && O.wallAt(scene, from, to)) return { error: `${spell}: ${E.judge({ row, wall: true, yards: 1, off: 0 }).why}. Nothing was rolled: name a place with no wall between.` };
  return { hop: { point: { x: to.x, y: to.y }, where: `to ${to.name}`, area: area ? { x: area.x, y: area.y } : null, movers: movers.map((t) => t.id) },
    targets: movers.filter((t) => t.id !== ct.id) };
}

// ---------------------------------------------------------------- where: a player's gold button
// kept on their card (magic-pc.js p.hop): what it waits for from them, or null: no hop
export function forCard({ item, scene }) {
  const row = E.rowOf(item?.name);
  if (!row || !scene) return null;
  return { need: O.measured(scene) ? "point" : "none", who: row.who };
}
export const waitsOn = (h) => !!h && h.need === "point";
const BUY = "Overcast on the chat card first if you want to (its own buttons).";
// their window: the one button -> [{label, title}]; targets: [{id, name}] they target now
export function buttons({ item, test, actor, targets = [] }) {
  const row = E.rowOf(item?.name);
  if (!row) return [];
  const c = factsOf({ test, item, actor }), u = usageOf(test), other = row.who === "one" ? targets[0]?.name ?? null : null;
  return [{ label: E.buttonLabel({ spell: item.name, row, name: other }), title: E.buttonTitle({ row, yards: E.reachOf(row, c, u), within: E.withinOf(row, c, u), buy: BUY }) }];
}
// who a player's cast moves, from who they target: {movers} | {error}
function moversFor({ row, ct, scene, c, usage, targets = [], area = null }) {
  const per = perYard(scene), toks = targets.map((t) => byId(scene, t.id ?? t)).filter((t) => t?.actor);
  if (row.who === "self") return { movers: [ct] };
  if (row.who === "one") {
    const m = toks.find((t) => t.id !== ct.id) ?? ct, far = m.id === ct.id ? null : E.tooFar(row, E.withinOf(row, c, usage), A.yardsApart(centreOf(ct), centreOf(m), per), m.name);
    return far ? { error: far } : { movers: [m] };
  }
  if (row.who === "many") {
    if (!toks.length) return { error: "target who it takes first (hover over each token and press T)" };
    return together(scene, row, c, toks) ? { movers: toks } : { error: `it takes those within ${E.togetherOf(row, c)} yards of one another` };
  }
  return { movers: area ? inArea(scene, row, c, area, ct) : [] };
}
// their window: the click on the map -> {point, area} | null (they went back); a warning shown when it cannot start
export async function click({ item, test, ct, scene, targets = [], warn = () => {} }) {
  const row = E.rowOf(item.name), c = factsOf({ test, item, actor: ct.actor }), u = usageOf(test), yards = E.reachOf(row, c, u), per = perYard(scene);
  let area = null;
  if (row.who === "area") {
    const within = E.withinOf(row, c, u), r = Math.max(1, E.acrossOf(row, c) / 2);
    area = await pick({ colour: COLOUR, look: (at) => { const off = A.yardsApart(centreOf(ct), at, per), far = E.tooFar(row, within, off, "that");
      return { shape: A.circle(at, r, 0), ok: !far, words: far ? `Out of range: ${Math.round(off)} of ${Math.round(within)} yards` : E.mouseWords({ ok: true, off, yards: within, area: true }) }; } });
    if (!area) return null;
    area = { x: area.x, y: area.y };
  }
  const got = moversFor({ row, ct, scene, c, usage: u, targets, area });
  if (got.error) { warn(`${item.name}: ${got.error}.`); return null; }
  const ignore = got.movers.map((t) => t.id), from = originOf(row, { ct, mover: got.movers[0] ?? ct, area });
  const name = row.who === "self" ? null : row.who === "one" ? (got.movers[0].id === ct.id ? null : got.movers[0].name) : "They";
  const to = await pick({ colour: COLOUR, look: (at) => { const j = weigh(scene, row, { from, at, yards, ignore });
    return { shape: A.circle(at, 1, 0), ok: j.ok, words: E.mouseWords({ ok: j.ok, why: j.why, off: j.off, yards, name }) }; } });
  return to ? { point: { x: to.x, y: to.y }, area } : null;
}
// the table's window: what they sent, judged again -> {error} | {hop, targets}
export function resolve({ item, test, ct, scene, hop, point = null, area = null, targets = [] }) {
  const row = E.rowOf(item?.name), c = factsOf({ test, item, actor: ct?.actor }), u = usageOf(test);
  if (!waitsOn(hop)) return { hop: { noMap: true }, targets: [] };
  const at = { x: num(point?.x, NaN), y: num(point?.y, NaN) }, mid = row.who === "area" ? { x: num(area?.x, NaN), y: num(area?.y, NaN) } : null;
  if (!Number.isFinite(at.x) || !Number.isFinite(at.y) || (mid && !(Number.isFinite(mid.x) && Number.isFinite(mid.y)))) return { error: "that is no spot on the map" };
  if (mid) { const far = E.tooFar(row, E.withinOf(row, c, u), A.yardsApart(centreOf(ct), mid, perYard(scene)), "its area"); if (far) return { error: far }; }
  const got = moversFor({ row, ct, scene, c, usage: u, targets, area: mid });
  if (got.error) return { error: got.error };
  const j = weigh(scene, row, { from: originOf(row, { ct, mover: got.movers[0] ?? ct, area: mid }), at, yards: E.reachOf(row, c, u), ignore: got.movers.map((t) => t.id) });
  if (!j.ok) return { error: j.why };
  return { hop: { point: at, where: "where they clicked", area: mid, movers: got.movers.map((t) => t.id) }, targets: got.movers.filter((t) => t.id !== ct.id) };
}

// ---------------------------------------------------------------- the jump itself
// out of the saddle, off the craft: the spell takes only them
async function letGo(td) {
  const out = {};
  try {
    const p = globalThis.MalusMount?.pairOf?.(td.actor) ?? null;
    if (p) { await globalThis.MalusMount.off?.(p.rider, p.mount); out.unsaddled = p.as === "rider" ? p.mount.name : p.rider.name; }
  } catch (e) { wait(e, "out of the saddle"); }
  try { const v = globalThis.MalusAboard?.on?.(td) ?? null; if (v) { await globalThis.MalusAboard.leave(td, v); out.left = v.name; } } catch (e) { wait(e, "off the craft"); }
  return out;
}
// a token to the square whose middle is c, on the ground: one jump, past any wall, as a shove by an effect ("displace":
// no yards of the Round, move-limit-engine.js); malusHop: npc.js counts no walk and no leaving of a fight for it
const MARK = { malusHop: true };
async function put(td, c) {
  const scene = td.parent, size = gridSize(scene), now = () => byId(scene, td.id) ?? td;
  // on its own squares: a spot asked for a wider one beside it is the middle of that one's squares
  const snap = (v) => (scene?.grid?.type === 0 ? Math.round(v) : Math.round(v / size) * size);
  const x = snap(c.x - (num(td.width, 1) * size) / 2), y = snap(c.y - (num(td.height, 1) * size) / 2);
  const there = () => { const n = now(); return Math.abs(n.x - x) < 0.5 && Math.abs(n.y - y) < 0.5 && !O.heightOf(n); };
  try { globalThis.MalusHands?.allow?.(td.id, 8000); } catch { /* no guard here */ }
  if (typeof now().move === "function") {
    try { await now().move([{ x, y, elevation: 0, action: "displace" }], { method: "api", autoRotate: false, showRuler: false, animate: false, ...MARK, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); }
    catch (e) { wait(e, "move()"); }
  }
  if (!there()) await now().update({ x, y, elevation: 0 }, { animate: false, teleport: true, ...MARK });
}
// a landing that threw: nobody stays hidden under the ground, and the DM is told -> the facts, or what to say instead
async function safely(rec, scene, toks) {
  try { return await bringOut(rec, scene, toks); }
  catch (e) {
    wait(e, "a landing");
    for (const t of toks) { const td = byId(scene, t.id), u = under(td); if (u) { try { await td.update({ hidden: !!u.was, flags: { [MOD]: { [`-=${E.UNDER}`]: null } } }, { animate: false, ...MARK }); } catch (x) { wait(x, "up again"); } } }
    return { failed: `Code could not move ${E.listNames(toks.map((t) => t.name))} (${String(e?.message ?? e).slice(0, 120)}): they are where they stood, on the map; move them yourself with "> Move:" if the spell stands.` };
  }
}
const foesOf = (a, b) => (NPC().foes ? NPC().foes(a, b) : O.sideOf(a) * O.sideOf(b) < 0);
const inReach = (a, b) => (NPC().inReach ? NPC().inReach(a, b) : A.yardsApart(centreOf(a), centreOf(b), perYard(a.parent)) <= 3);
const enemiesBy = (scene, t) => standing(scene, [t.id]).filter((o) => !o.hidden && foesOf(t, o) && inReach(t, o));
// They land now, on the nearest free squares to the record's spot. -> the facts for the words (hop-engine.js landedText)
async function bringOut(rec, scene, toks) {
  const row = E.ROWS[rec.key], out = { moved: [], stays: [], surprised: [], advantage: [], aside: false }, hit = new Map();
  if (!toks.length) return out;
  const ids = toks.map((t) => t.id), size = gridSize(scene);
  if (row.surprise?.includes("leave")) for (const t of toks) for (const o of enemiesBy(scene, t)) hit.set(o.id, o);
  const spots = await freeSpots(scene, rec.point, toks.length, Math.max(...toks.map((t) => num(t.width, 1))), ids);
  // somebody hidden stood on the square that was picked: only the DM is told
  out.aside = toks.length === 1 && !!spots[0] && Math.hypot(spots[0].x - rec.point.x, spots[0].y - rec.point.y) > size * 0.75
    && standing(scene, ids).some((t) => t.hidden && covers(t, size, rec.point));
  for (const [i, td] of toks.entries()) {
    if (!spots[i]) { out.stays.push({ name: td.name, why: "no free square there" }); continue; }
    const start = centreOf(td), was = await letGo(td), u = under(td);
    if (u) await td.update({ hidden: !!u.was, flags: { [MOD]: { [`-=${E.UNDER}`]: null } } }, { animate: false, ...MARK });
    await put(td, spots[i]);
    const now = byId(scene, td.id) ?? td;
    look(now, rec.spell);
    out.moved.push({ id: td.id, name: td.name, yards: A.yardsApart(start, centreOf(now), perYard(scene)), ...was });
  }
  const landed = out.moved.map((m) => byId(scene, m.id)).filter(Boolean);
  if (row.surprise?.includes("arrive")) for (const t of landed) for (const o of enemiesBy(scene, t)) hit.set(o.id, o);
  for (const o of hit.values()) {
    try { if (!o.actor.hasCondition?.("surprised")) await o.actor.addCondition("surprised"); out.surprised.push(o.name); } catch (e) { wait(e, "Surprised"); }
  }
  if (row.advantage && fightOf(scene)) for (const t of landed) {
    if (!enemiesBy(scene, t).length) continue;
    try { await t.actor.modifyAdvantage(1); out.advantage.push(t.name); } catch (e) { wait(e, "Advantage"); }
  }
  try { await globalThis.MalusEngaged?.syncNow?.(); } catch (e) { wait(e, "Engaged"); }
  return out;
}
// into the ground until the Round ends: off the map for everyone, and marked so nothing takes them for standing there
async function goUnder(rec, td) {
  const was = await letGo(td);
  await td.update({ hidden: true, flags: { [MOD]: { [E.UNDER]: { id: rec.id, was: !!td.hidden } } } }, { animate: false, ...MARK });
  try { await globalThis.MalusEngaged?.syncNow?.(); } catch (e) { wait(e, "Engaged"); }
  return was;
}

// ---------------------------------------------------------------- it lands
// f: the DM's answer (magic-engine.js answerLine): f.hop says what came of it. willing: the DM's word on an NPC's line
export async function land({ mode, scene, ct, actor, item, test, f, hop = null, willing = null }) {
  f.scripted = true;
  f.hop = await inTurn(async () => {
    try { return await start({ mode, scene, ct, actor, item, test, hop: hop ?? {}, willing }); }
    catch (e) { console.error("Malus hops | a cast", e); return `Code could not move them (${String(e?.message ?? e).slice(0, 120)}): tell where they come out by the spell's text.`; }
  });
}
const DIFF = { easy: "an Easy (+40)" };
const passed = (r) => r?.ok ?? num(r?.sl) >= 0;
async function start({ mode, scene, ct, actor, item, test, hop, willing }) {
  const row = E.rowOf(item.name), spell = item.name, c = factsOf({ test, item, actor }), u = usageOf(test), yards = E.reachOf(row, c, u), per = perYard(scene);
  if (hop.noMap || !O.measured(scene) || !hop.point) return E.landedText({ spell, yards, noMap: true });
  if (!ct?.actor) return `${actor.name} has no token on this map: tell where they come out, up to ${Math.round(yards)} yards.`;
  let toks = row.who === "area" ? inArea(scene, row, c, hop.area, ct) : (hop.movers ?? []).map((id) => byId(scene, id)).filter((t) => t?.actor);
  if (row.who === "self" || (row.who === "one" && !toks.length)) toks = [ct];
  const said = [];
  if (row.count && toks.length) {
    const roll = await new globalThis.Roll(row.count).roll();
    try { await roll.toMessage?.({ flavor: `${spell}: how many it scoops up` }); } catch { /* no chat here */ }
    if (toks.length > roll.total) said.push(`Its ${row.count} came to ${roll.total}: it left ${E.listNames(toks.slice(roll.total).map((t) => t.name))} where they stood.`);
    toks = toks.slice(0, roll.total);
  }
  if (row.who === "one" && toks[0].id !== ct.id) {
    const far = E.tooFar(row, E.withinOf(row, c, u), A.yardsApart(centreOf(ct), centreOf(toks[0]), per), toks[0].name);
    if (far) return `${spell}: ${far}. Nobody was moved.`;
  }
  if (!toks.length) return E.landedText({ spell, none: true });
  const from = originOf(row, { ct, mover: toks[0], area: hop.area }), to = E.clamp(from, hop.point, yards, per), fight = fightOf(scene), late = !!row.late && !!fight;
  const rec = { id: rid(), spell, key: E.keyOf(spell), caster: ct.name, casterId: ct.id, mode, sceneId: scene.id, combatId: fight?.id ?? null, round: num(fight?.round), yards,
    point: { x: to.x, y: to.y }, late, under: late && !!row.under, entries: [] };
  const r = { spell, yards, moved: [], waits: [], stays: [], short: to.short, late: null, who: [] }, go = [];
  for (const t of toks) {
    const pc = O.isPCActor(t.actor), users = pc ? playersOf(t.actor).map((x) => x.id) : [];
    let how = E.consentOf({ row, mover: { same: t.id === ct.id, pc, side: O.sideOf(t) }, caster: { side: O.sideOf(ct) }, willing });
    if (how === "dodge") {
      const words = `${DIFF[row.avoid.difficulty] ?? row.avoid.difficulty} ${row.avoid.skill} Test`;
      const g = await globalThis.MalusTests?.giveTest?.(t.actor, { skill: row.avoid.skill, difficulty: row.avoid.difficulty, why: `to avoid ${ct.name}'s ${spell}`, asker: E.ASKER, data: { id: rec.id, sceneId: scene.id, tok: t.id } });
      if (g?.state === "rolled") {
        how = E.afterDodge({ pc, avoided: passed(g.result) });
        if (how === "stays") { r.stays.push({ name: t.name, why: `it avoided it: ${row.avoid.skill} ${g.result.roll} against ${g.result.target}` }); continue; }
      } else if (pc && g?.state === "owed") { rec.entries.push({ id: t.id, name: t.name, how: "dodge", users }); r.waits.push({ name: t.name, how: "dodge", test: words }); continue; }
      else { r.stays.push({ name: t.name, why: pc ? `no player of theirs is here to roll ${words}: it waits for them, cast it again then` : `its ${words} could not be rolled: roll it, and move it yourself if it fails` }); continue; }
    }
    if (pc && how !== "go" && how !== "stays" && !users.length) { r.stays.push({ name: t.name, why: "a player character with no player: nobody can press their button" }); continue; }
    if (how === "stays") { r.stays.push({ name: t.name, why: "it takes only the willing" }); continue; }
    if (how === "go") { go.push(t); continue; }
    rec.entries.push({ id: t.id, name: t.name, how, users });
    r.waits.push({ name: t.name, how });
  }
  if (late) {
    for (const t of go) { if (rec.under) await goUnder(rec, t); rec.entries.push({ id: t.id, name: t.name, how: "go", ok: true, users: [] }); }
    if (go.length) Object.assign(r, { late: rec.under ? "under" : "round", who: go.map((t) => t.name) });
  } else Object.assign(r, await bringOut(rec, scene, go), { short: to.short });
  if (rec.entries.length) await keep(scene, rec);
  return [E.landedText(r), ...said].filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- later: a Test, a click, the Round's end
const sceneOf = (id) => G().scenes?.get?.(id) ?? null;
const find = (sceneId, id) => { const scene = sceneOf(sceneId), rec = records(scene).find((x) => x.id === id) ?? null; return { scene, rec: rec ? { ...rec, entries: rec.entries.map((e) => ({ ...e })) } : null }; };
// a player's Dodge Test against being carried off, rolled in their window: the words for the DM's line
export async function onTest({ entry, result }) {
  const d = entry?.data ?? {};
  return inTurn(async () => {
    const { scene, rec } = find(d.sceneId, d.id), e = rec?.entries.find((x) => x.id === d.tok && x.how === "dodge");
    if (!e) return "The spell is over: nothing comes of it.";
    if (passed(result)) {
      rec.entries = rec.entries.filter((x) => x !== e);
      await keep(scene, rec);
      return `${e.name} avoided ${rec.caster}'s ${rec.spell} and stays where they are.`;
    }
    e.how = "carried";
    await keep(scene, rec);
    return `${e.name} did not avoid ${rec.caster}'s ${rec.spell}: their player has the button "You are carried off", and code moves them on that click. Tell nothing of where they are until they are there.`;
  });
}
let toTable = null;                       // magic-pc.js: a click to the table's window, its answer back
export async function ask(q) {
  const r = await toTable?.({ op: "hop", ...q });
  if (r?.text) { try { globalThis.ui?.notifications?.warn?.(r.text); } catch { /* no notices here */ } }
  redraw();
  return r;
}
// the player's window: "Go along" and "You are carried off", for their own character alone
export function offers() {
  if (G().user?.isGM) return [];
  const scene = globalThis.canvas?.scene ?? G().scenes?.active, out = [];
  for (const rec of records(scene)) for (const e of rec.entries) {
    if (e.ok || !["ask", "carried"].includes(e.how) || !e.users?.includes(G().user.id)) continue;
    out.push({ label: E.offerLabel({ spell: rec.spell, how: e.how, caster: rec.caster }), title: E.offerTitle({ spell: rec.spell, how: e.how, caster: rec.caster, late: rec.late }),
      run: () => ask({ do: "go", sceneId: scene.id, rec: rec.id, tok: e.id }) });
  }
  return out;
}
// the table's window: that click. Only their own player's click moves a PC
export async function onClick(q, user) {
  return inTurn(async () => {
    const { scene, rec } = find(q.sceneId, q.rec), e = rec?.entries.find((x) => x.id === q.tok && !x.ok && ["ask", "carried"].includes(x.how)), td = byId(scene, q.tok);
    if (!e || !td) return { text: "That spell is over." };
    if (!user || !e.users.includes(user.id)) return { text: "That is not your character." };
    if (rec.late) { e.ok = true; await keep(scene, rec); return { text: `${td.name} goes along when the Round ends.` }; }
    rec.entries = rec.entries.filter((x) => x !== e);
    await keep(scene, rec);
    const r = await safely(rec, scene, [td]);
    if (r.failed) { await tell(rec.mode, `${rec.caster}'s ${rec.spell}: ${r.failed}`); return { text: "Something went wrong: your DM will place you." }; }
    await tell(rec.mode, `${e.how === "ask" ? `${td.name}'s player pressed "Go along" for ${rec.caster}'s ${rec.spell}.` : `${td.name}'s player pressed "You are carried off" (${rec.caster}'s ${rec.spell}).`} ${E.landedText({ spell: rec.spell, yards: rec.yards, ...r })}`);
    return {};
  });
}
// A Round ended (or its fight did, or time went on with no fight): the late ones arrive, and a "Go along" nobody pressed lapses
export async function roundEnd({ combatId = null, round = 0, over = false, time = false } = {}) {
  for (const scene of G().scenes ?? []) {
    for (const old of records(scene)) {
      const { rec } = find(scene.id, old.id), mine = rec.combatId && rec.combatId === combatId, gone = rec.combatId && !G().combats?.get?.(rec.combatId);
      if (rec.combatId ? !(mine || gone) : combatId !== null) continue;
      if (rec.late) {
        const toks = rec.entries.filter((e) => e.ok).map((e) => byId(scene, e.id)).filter(Boolean);
        rec.entries = rec.entries.filter((e) => e.how === "carried");
        rec.late = false;
        await keep(scene, rec);
        const r = await safely(rec, scene, toks);
        if (r.failed) { await tell(rec.mode, `${rec.caster}'s ${rec.spell}: ${r.failed}`); continue; }
        if (toks.length) await tell(rec.mode, `${rec.caster}'s ${rec.spell}: ${rec.under ? "up out of the ground" : "the Round ended and they land"}. ${E.landedText({ spell: rec.spell, yards: rec.yards, ...r })}`);
        continue;
      }
      const left = rec.entries.filter((e) => !(time ? e.how === "ask" : over || gone || E.lapsed(e, rec, { combatId, round })));
      if (left.length !== rec.entries.length) { rec.entries = left; await keep(scene, rec); }
    }
  }
}

// ---------------------------------------------------------------- the table state
export function statusParts(scene = G().scenes?.active) {
  return records(scene).map((rec) => E.statusText(rec, { waits: waiting(rec).map((e) => e.name), late: rec.late ? rec.entries.filter((e) => e.ok).map((e) => e.name) : [] })).filter(Boolean);
}

// ---------------------------------------------------------------- start
export function initHops(helpers = {}) {
  toTable = helpers.toTable ?? toTable;
  Object.assign(S, { chain: Promise.resolve(), lines: [] });
  try { globalThis.MalusTests?.onResult?.(E.ASKER, onTest); } catch (e) { wait(e, "the test handler"); }
  globalThis.MalusHop = Object.assign(S, { engine: E, records, aim, forCard, waitsOn, buttons, click, resolve, land, offers, onClick, roundEnd, statusParts, weigh });
  const H = globalThis.Hooks;
  if (!H?.on) return;
  H.on("malusRoundEnd", (x) => { if (isTable()) inTurn(() => roundEnd(x)); });
  H.on("deleteCombat", (c) => { if (isTable()) inTurn(() => roundEnd({ combatId: c?.id ?? null, over: true })); });
  H.on("updateWorldTime", () => { if (isTable() && [...(G().scenes ?? [])].some((s) => records(s).some((r) => !r.combatId))) inTurn(() => roundEnd({ time: true })); });
}
