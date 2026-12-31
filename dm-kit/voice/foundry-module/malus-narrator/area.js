// Malus Narrator: areas, a cast that lands on everyone inside (issue #178 Build 1, brief project-files/briefs/area-of-effect.md).
// magic.js (a DM's caster) and magic-pc.js (a player's) hand a spell or prayer with an area over here once it is cast:
// - How big it is, how far it reaches and what it asks for: planOf(), from the item, the cast's own result and the row in
//   area-rules.js. No plan (no yards on this map, a row says none): magic.js does it as it always did.
// - Where: the DM's line names somebody or a place (aim()); a player clicks the map (click(), map-point.js), or presses
//   the button of a spell centred on them, which names who they can see inside.
// - Who and what: land() finds them (area-engine.js), and each one takes the spell's own damage and effects through
//   magic.js land(), then the row's ops (area-ops.js). A friend inside is hit as the book says; the hidden and the walled
//   off are named to the DM and left to them.
// - What lasts is a ring on the map (area-lasting.js). Chain Attack goes from one to the next; a damaging Heavens spell
//   arcs to those within 2 yards (Core p. 248), a single target's too.
// Rule Zero: a PC's spot, its choice of effect and who the chain goes to next are the player's; their Tests are owed.
// Campaign-neutral: no scene, actor or PC named here. On a mock: tools/test/area-foundry.test.mjs. PC step:
// dm-kit/build-test/magic/test-areas.mjs.
import * as E from "./area-engine.js";
import * as R from "./area-rules.js";
import * as O from "./area-ops.js";
import * as S from "./area-lasting.js";
import { isSelf, isTouch, targetText } from "./magic-engine.js";
import { tokenNamed } from "./fight.js";
import { pick } from "./map-point.js";
import { onStart } from "./table.js";   // when this window becomes the table (#135)

export const BUILD = "areas 2026-12-31 #178 B2 r2 (creatures and guns) after B3 r3 (the pictures)";   // change it with every push: the PC test reloads a login that runs another
const { G, F, lc, sideOf, perYard, centreOf, byId, heightOf } = O;
const TOUCH_YARDS = 2;        // a circle inscribed at arm's length
const ARC_YARDS = 2;          // Lore of Heavens (Core p. 248)
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

// ---------------------------------------------------------------- what the item says
const durationOf = (item) => item?.system?.Duration ?? item?.system?.duration?.value ?? "";
const effectsOf = (item) => O.api.effectsOf(item);
const damageEffectsOf = (item) => { try { return [...(item?.damageEffects ?? [])]; } catch { return []; } };
const loreOf = (e) => { const l = e?.flags?.wfrp4e?.lore; return l ? lc(l === true ? String(e.name ?? "").replace(/^lore of (?:the )?/i, "") : l) : ""; };
// an aura follows its bearer by the system itself: a spell of it whose range is You goes on the caster, nobody is asked for
export const auraOnSelf = (item) => isSelf(O.api.rangeOf(item)) && effectsOf(item).some((e) => e?.system?.transferData?.type === "aura") && !O.api.areaOf(item).length;

// test: the cast's own, once rolled (what an overcast bought is in it); without one, the item's numbers
// -> null: no area code can measure, else {row, key, kind, shape: "circle" | "line" | "wall" | "vortex" | "chain" | "self",
//    r, range, need: "none" (centred on the caster) | "spot" | "somebody" | "way" | "target" (a chain), lasts, delay, choices, c, ...}
export function planOf({ item, test = null, ct = null, scene = null } = {}) {
  if (!item || !ct || !O.measured(scene)) return null;
  const row = R.rowOf(item.name) ?? {}, target = O.api.targetOf(item), areas = O.api.areaOf(item);
  if (row.none || (auraOnSelf(item) && !R.rowOf(item.name))) return null;
  const usage = test?.result?.overcast?.usage ?? {}, kind = item.type === "prayer" ? "prayer" : "spell";
  const c = O.castFacts({ test, item, actor: ct.actor });
  const base = { row, key: R.keyOf(item.name) in R.ROWS ? R.keyOf(item.name) : R.keyOf(item.name).replace(/^the /, ""), kind, c, choices: row.choices ?? [], scripted: !!(row.cast || row.enter || row.round || row.choices || row.hold || row.gate) };
  if (row.self) return { ...base, shape: "self", need: "none", r: 0, range: null, lasts: false };
  if (!(E.isArea(target, item.system?.target?.aoe) || areas.length || row.shape || row.radius !== undefined)) return null;
  const rangeText = O.api.rangeOf(item), vortex = !!item.system?.range?.vortex || row.shape === "vortex";
  const range = num(usage.range?.current) || E.yardsIn(rangeText) || (isTouch(rangeText) ? TOUCH_YARDS : null);
  const shape = vortex ? "vortex" : row.shape ?? "circle";
  const r = row.radius !== undefined ? R.amountOf(row.radius, c)
    : E.radiusOf({ kind, yards: (usage.target?.AoE && num(usage.target.current)) || E.yardsIn(target) || E.yardsIn(areas[0]?.system?.transferData?.area?.radius) || 0 });
  if ((shape === "circle" || shape === "vortex") && !(r > 0)) return null;
  c.r = r;
  // the item says whether its area stays: one marked "instantaneous" is put on those in it now, and stays on them
  const stays = areas.some((e) => (e?.system?.transferData?.area?.duration ?? "sustained") !== "instantaneous");
  const lasts = vortex || (row.lasts ?? (stays && !E.isInstant(durationOf(item))));
  const need = shape === "chain" ? "target" : vortex || shape === "line" ? "way" : row.on === "target" ? "somebody" : isSelf(rangeText) ? "none" : "spot";
  return { ...base, shape, r, range, need, lasts, vortex, delay: !!row.delay, half: row.half ?? num(scene.grid.distance, 2) / 2, length: shape === "wall" ? R.amountOf(row.length, c) : null,
    time: lasts ? E.timeOf(durationOf(item), usage.duration?.current) : null };
}
// its shape on the map. at: the spot (px), or the way it goes; z: how high the one it is centred on is
export function shapeOf(plan, { ct, scene, at, turn = 0, z = null }) {
  const per = perYard(scene), from = centreOf(ct), high = z ?? heightOf(ct);
  if (plan.shape === "line") return { ...E.lineThrough(from, at, plan.range || 60, per, plan.half), z: heightOf(ct), z2: high };
  if (plan.shape === "wall") return { ...E.wallAcross(from, at, plan.length, per, turn, 1), z: high, z2: high };
  if (plan.shape === "vortex") return E.circle(E.shifted(from, { x: at.x - from.x, y: at.y - from.y }, plan.r + 1, per), plan.r, heightOf(ct));   // beside its caster
  return E.circle(plan.need === "none" ? from : at, plan.r, high);
}
const choiceOf = (plan, key) => plan.choices.find((x) => x.key === key) ?? null;
// who the shape takes in -> {tokens, sheltered: [names], hidden: [names], spared: [names]}
export function caughtIn(plan, shape, { ct, scene, choice = null }) {
  const from = { id: ct.id, side: sideOf(ct) }, got = O.inShape(scene, shape), out = { tokens: [], sheltered: [], hidden: [], spared: [] };
  const rule = { who: choice?.who ?? plan.row.who ?? null, species: R.speciesFor(plan.row, plan.c) };
  for (const h of got.hit) {
    const t = byId(scene, h.id);
    if (!t?.actor || (plan.shape === "line" && t.id === ct.id)) continue;   // a line starts at its caster
    if (!O.takesIn(t, from, rule)) { if (!t.hidden && t.id !== ct.id) out.spared.push(t.name); continue; }
    if (t.hidden && t.id !== ct.id) out.hidden.push(t.name); else out.tokens.push(t);
  }
  for (const h of got.sheltered) (h.hidden ? out.hidden : out.sheltered).push(h.name);
  return out;
}

// ---------------------------------------------------------------- where: the DM's line
// what an area keeps of where it goes: point (px), z: how high; tokenId, where: who or what it is on; turn: a wall's;
// choice: which of its effects; leaps: who a chain goes to next; place: the words were a place's
const spotOf = (o = {}) => ({ point: null, z: null, tokenId: null, turn: 0, choice: null, where: null, leaps: [], ...o });
const tooFar = (plan, off) => plan.range && off > plan.range + E.SLACK;
const WAYS = Object.fromEntries(Object.values(E.COMPASS).flatMap((w) => [[w.words, w], [w.words.replace("-", ""), w]]));
// a place of this map in the Scene Maker's own words -> {x, y, name} (px) | {error}
export async function placeAt(scene, words) {
  const m = G().macros?.getName?.("Scene Maker");
  if (!m) return { error: "there is no Scene Maker macro to find a place with" };
  const a = { action: "point", at: String(words).trim(), sceneId: scene.id };
  try {
    const r = JSON.parse(String((await m.execute({ args: a, ...a })) ?? "{}"));
    return Number.isFinite(num(r.x, NaN)) && Number.isFinite(num(r.y, NaN)) ? { x: r.x, y: r.y, name: r.name ?? words } : { error: r.error ?? `no place "${words}" on this map` };
  } catch (e) { return { error: `no place "${words}" on this map (${String(e?.message ?? e).slice(0, 80)})` }; }
}
export const bare = (s) => String(s ?? "").trim().replace(/^(?:at|on|to|towards?|by|over)\s+/i, "").trim();
// targets: the tokens the line named; places: its words that name none; said: its other notes; far: it buys more range
// -> {error} (what to write) | {area: plain data for land(), tokens: who is in it now, notes}
export async function aim(plan, { ct, scene, item, targets = [], places = [], said = [], far = false }) {
  const from = centreOf(ct), per = perYard(scene), spell = item.name, word = plan.kind === "prayer" ? "Pray" : "Cast", eg = `> ${word}: ${ct.name}, ${spell}`;
  const area = spotOf(), notes = [];
  if (plan.choices.length) {
    const pickd = plan.choices.find((c) => [...said, ...places].some((w) => lc(w).includes(c.key) || lc(w).includes(lc(c.label))));
    const friend = targets[0] ? sideOf(targets[0]) === sideOf(ct) : null;
    area.choice = (pickd ?? (friend === null ? null : plan.choices.find((c) => ["allies", "light"].includes(c.key) === friend)) ?? plan.choices[0]).key;
    places = places.filter((w) => !plan.choices.some((c) => lc(w).includes(c.key)));
    notes.push(`of its effects: ${choiceOf(plan, area.choice).label}; the other is ${plan.choices.filter((c) => c.key !== area.choice).map((c) => `", ${c.label}"`).join(" or ")} on the line`);
  }
  if (plan.need === "target") {
    if (!targets.length) return { error: `${spell} goes at one creature first: write "${eg} on <target>"; name more, in order, for where it leaps.` };
    return { area: { ...area, tokenId: targets[0].id, leaps: targets.slice(1).map((t) => t.id) }, tokens: [targets[0]], notes };
  }
  if (plan.need !== "none") {
    const way = plan.need === "way" ? WAYS[lc(bare(places[0])).replace(/^the /, "")] ?? null : null;
    if (targets.length) {
      const one = targets[0], at = plan.need === "somebody" || targets.length === 1 ? centreOf(one) : E.spotFor(targets.map(centreOf), plan.r, per);
      const middle = targets.length > 1 && (at.x !== centreOf(one).x || at.y !== centreOf(one).y);
      Object.assign(area, { point: at, z: heightOf(one), tokenId: middle ? null : one.id, where: middle ? `the middle of ${E.listNames(targets.map((t) => t.name))}` : one.name });
      if (targets.length > 1 && !middle && plan.need !== "way") notes.push(`${E.listNames(targets.map((t) => t.name))} do not all fit in it: it is centred on ${one.name}`);
    } else if (way) Object.assign(area, { point: E.shifted(from, way, 10, per), where: way.words });
    else if (places.length) {
      const p = await placeAt(scene, bare(places[0]));
      if (p.error) return { error: `${p.error}: name a token, or a place of the map the Scene Maker knows ("${eg} at <place>").` };
      if (plan.need === "somebody") return { error: `${spell} is centred on a creature, not on a bare spot: write "${eg} on <target>".` };
      Object.assign(area, { point: { x: p.x, y: p.y }, z: 0, where: p.name, place: true });
    } else return { error: plan.need === "way" ? `${spell} needs a way to go: write "${eg} on <target>" (towards them), "${eg} at <place>" or ", north".` : `${spell} needs a spot: write "${eg} on <target>"${plan.need === "somebody" ? "" : ` or "${eg} at <place>"`}.` };
    const off = E.yardsApart(from, area.point, per);
    if (["spot", "somebody"].includes(plan.need) && tooFar(plan, off) && !far) return { error: `${spell} reaches ${plan.range} yards, and ${area.where} is ${Math.round(off)} yards away. Nothing was rolled: move closer, name another spot, or add "overcast range".` };
  }
  const shape = plan.shape === "self" ? null : shapeOf(plan, { ct, scene, at: area.point, z: area.z });
  return { area, notes, tokens: shape ? caughtIn(plan, shape, { ct, scene, choice: choiceOf(plan, area.choice) }).tokens : [ct] };
}

// ---------------------------------------------------------------- where: a player's
// kept on their card (magic-pc.js): what it waits for from them, or null for no area
export function forCard({ item, test, ct, scene }) {
  const plan = planOf({ item, test, ct, scene });
  if (!plan) return null;   // "target": a chain's first one is targeted as any spell's
  return { need: plan.shape === "self" ? "self" : plan.need, wall: plan.shape === "wall", choices: plan.choices.map(({ key, label }) => ({ key, label })) };
}
// the table GM's window: what they sent, judged again -> {error} | {area, tokens}
export function resolve({ item, test, ct, scene, point = null, tokenId = null, turn = 0, choice = null }) {
  const plan = planOf({ item, test, ct, scene });
  if (!plan) return { error: "That spell's area cannot be measured on this map." };
  if (plan.choices.length && !choiceOf(plan, choice)) return { error: `It has more than one effect: pick one (${plan.choices.map((c) => c.label).join(", or ")}).` };
  const area = spotOf({ turn: num(turn), choice });
  if (plan.shape === "self") return { area, tokens: [ct] };
  if (plan.need !== "none") {
    const tok = tokenId ? byId(scene, tokenId) : null;
    if (plan.need === "somebody" && !tok?.actor) return { error: "It is centred on a creature: click one." };
    const at = tok && plan.need === "somebody" ? centreOf(tok) : { x: num(point?.x, NaN), y: num(point?.y, NaN) };
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) return { error: "That is no spot on the map." };
    if (plan.need !== "way" && tooFar(plan, E.yardsApart(centreOf(ct), at, perYard(scene)))) return { error: `Out of range: it reaches ${plan.range} yards.` };
    Object.assign(area, { point: at, z: tok ? heightOf(tok) : 0, tokenId: tok?.id ?? null, where: tok?.name ?? null });
  }
  const shape = shapeOf(plan, { ct, scene, at: area.point, turn: area.turn, z: area.z });
  return { area, tokens: caughtIn(plan, shape, { ct, scene, choice: choiceOf(plan, area.choice) }).tokens };
}
// the player's window: only who this player can see is ever named or counted
const seen = (t) => !t.hidden && (t.object ? t.object.visible !== false && t.object.isVisible !== false : true);
const under = (scene, p) => [...(scene?.tokens ?? [])].filter((t) => t.actor && seen(t)).find((t) => {
  const s = O.gridSize(scene), w = num(t.width, 1) * s, h = num(t.height, 1) * s; return p.x >= t.x && p.y >= t.y && p.x <= t.x + w && p.y <= t.y + h; }) ?? null;
export const seesToken = (scene, id) => { const t = byId(scene, id); return !!t && seen(t); };   // who a Chain Attack may be sent on to
// Who stands in it, in their eyes. A rule about whose side one is on may leave names out; one about what somebody is
// (Undead, tainted) may not: that would tell the player.
function namesIn(plan, shape, { ct, scene, choice }) {
  const rule = { who: E.openWho(choice?.who ?? plan.row.who), species: R.speciesFor(plan.row, plan.c) };
  return O.inShape(scene, shape).hit.map((h) => byId(scene, h.id)).filter((t) => t?.actor && seen(t) && !(plan.shape === "line" && t.id === ct.id) && O.takesIn(t, { id: ct.id, side: sideOf(ct) }, rule)).map((t) => t.name);
}
export function namesFor({ item, test, ct, scene, choice = null }) {   // a spell centred on them: who their button names
  const plan = planOf({ item, test, ct, scene });
  return plan && plan.need === "none" && plan.shape !== "self" ? namesIn(plan, shapeOf(plan, { ct, scene, at: null }), { ct, scene, choice: choiceOf(plan, choice) }) : [];
}
// The circle under their mouse, till they click. -> what resolve() takes, or null (they went back)
export async function click({ item, test, ct, scene, choice = null }) {
  const plan = planOf({ item, test, ct, scene });
  if (!plan) return null;
  const per = perYard(scene), from = centreOf(ct), one = choiceOf(plan, choice);
  const lookAt = (point, turn) => {
    const tok = plan.need === "somebody" ? under(scene, point) : null, at = tok ? centreOf(tok) : point;
    const shape = shapeOf(plan, { ct, scene, at, turn, z: tok ? heightOf(tok) : 0 }), yards = plan.need === "way" ? null : E.yardsApart(from, at, per);
    const far = yards !== null && plan.range && yards > plan.range + 0.05;
    const names = far ? [] : namesIn(plan, shape, { ct, scene, choice: one });
    const words = E.underMouse({ names, yards, range: plan.range }) + (plan.shape === "wall" ? "\n(the mouse wheel turns it)" : "");
    if (plan.need === "somebody" && !tok) return { shape, ok: false, words: "Click a creature: it is centred on one" };
    return { shape, ok: !far && !(plan.need === "way" && point.x === from.x && point.y === from.y), words, at, tokenId: tok?.id ?? null };
  };
  const got = await pick({ look: lookAt, colour: parseInt(S.colourOf(item, O.api.spellLoresOf?.(ct.actor, item) ?? []).slice(1), 16), turns: plan.shape === "wall" });
  return got ? { point: { x: got.x, y: got.y }, turn: got.turn, tokenId: got.tokenId ?? null, choice } : null;
}

// ---------------------------------------------------------------- it lands
// What effects.js shows of it (#178 Build 3), said before the harm, so that the burst is seen first. Two are said after, when it is
// known where they end: a line that stops at whoever it does not wound, a vortex on its first way. what: "area" | "leap" | "arcs" |
// "pass" (area-looks.js planLanding); open: it comes from a ring everyone sees, so it shows whether its caster is seen or not.
// Nothing waits for it, and nothing here hangs on it.
function show(what, x, scene, more = {}) {
  try { globalThis.Hooks?.callAll?.("malusAreaLands", { what, sceneId: scene?.id ?? null, cardId: x.cardId ?? null, caster: x.from.id ?? null, item: x.item ?? null, actor: x.wizard ?? null, ...more }); }
  catch (e) { O.wait(e, "an area's picture"); }
}
const idsOf = (tokens) => tokens.map((t) => t.id);
// whether code lands this test's cast itself, so its card leaves the picture to the landing (effects.js): a line of the DM's, or a player's
export function lands(test, ct) {
  const item = test?.item ?? test?.spell ?? test?.prayer;
  if (!item || !ct || !(test.preData?.options?.malusLine || globalThis.MalusMagic?.takes?.(test))) return false;
  const plan = planOf({ item, test, ct, scene: ct.parent });
  return !!plan && plan.shape !== "self";
}
// the Lore's own touch ("you may"): code puts it on whoever is not of the caster's side (Life's healing: on those who are,
// and on the Undead), never on a wizard of that Lore
function loreFor(tok, lore, from) {
  const f = O.factsOf(tok, from);
  if (!E.counts(`not:${lore}`, f) || (lore === "death" && (f.undead || f.construct))) return false;
  return lore === "life" ? f.side || f.undead : !f.side;
}
// an effect's data with some of its scripts taken out (what an op of the row does instead)
const without = (d, triggers) => (triggers && d.system?.scriptData ? { ...d, system: { ...d.system, scriptData: d.system.scriptData.filter((s) => !triggers.includes(s.trigger)) } } : d);
const isDown = (d) => num(d?.before) > 0 && num(d?.after, 1) <= 0;
function soakOf(a, loc, past = []) {   // Toughness Bonus and armour there, less the kinds it goes past
  const layers = (a?.status?.armour ?? a?.system?.status?.armour ?? {})[loc]?.layers ?? [];
  return num(a?.system?.characteristics?.t?.bonus) + layers.reduce((n, y) => n + (past.some((k) => lc(y.armourType).includes(k)) ? 0 : num(y.value)), 0);
}
// What the spell does to each of these, in order: its own damage and effects, then its row's. ring: the area left standing.
async function strike(tokens, x, { plan, choice = null, somebody = null, ring = null }) {
  const { row } = plan, { test } = x, item = x.item, out = [], hurt = [], wears = O.quiet(item, [], row.past);
  if (arcsOut(x)) for (const t of tokens) x.near.set(t.id, O.inShape(t.parent ?? plan.scene, E.circle(centreOf(t), ARC_YARDS, heightOf(t))).hit.map((h) => h.id));   // before anybody is thrown about
  const own = effectsOf(item).filter((e) => !loreOf(e)), all = [...own, ...O.api.areaOf(item)], lores = effectsOf(item).filter(loreOf);
  const mine = row.effect === false ? [] : choice ? choice.effects.map((i) => all[i]).filter(Boolean) : ring ? own : all;
  const data = mine.map((e) => without(O.api.dataOf(e, test), row.strip)), wounded = row.effect === false ? [] : damageEffectsOf(item).map((e) => without(O.api.dataOf(e, test), row.strip));
  const inRing = choice && ring ? [] : data;          // the ring puts its own on (area-lasting.js)
  const full = row.land === false ? 0 : num(test?.result?.damage);
  const [path, ops] = choice?.cast ? [`choices.${plan.choices.indexOf(choice)}.cast`, choice.cast] : ["cast", row.cast];
  for (const [i, tok] of tokens.entries()) {
    const amount = full > 0 ? Math.max(0, full - i * num(row.less)) : 0;
    if (row.less && i > 0) {   // only the first is sure to lose a Wound to it (Core p. 246)
      if (amount <= soakOf(tok.actor, O.locOn(tok.actor, x.loc), row.past)) { out.push({ name: tok.name, effects: [], more: [`${amount} damage does not get through: it stops here`] }); break; }
    }
    const lore = lores.filter((e) => loreFor(tok, loreOf(e), x.from)).map((e) => O.api.dataOf(e, test));
    const t = await O.api.land(tok, { test, item: wears, mode: x.mode, msg: x.msg, boon: x.boon, spell: x.c.spell, amount, effects: [...inRing, ...lore], wounded, x });
    const first = somebody === tok.id && row.first;
    t.more = ops || first ? await O.runOps(first ? row.first : ops, first ? "first" : path, tok, x, t.damage ?? null) : [];
    if (ring) { const e = await S.enter(ring.region, ring.rec, tok, { cast: true, x }); t.effects.push(...e.effects); t.more.push(...e.words); }
    out.push(t);
    if (num(t.damage?.lost) > 0 || x.harmed.has(tok.id)) hurt.push(tok);
    if (row.less && !(num(t.damage?.lost) > 0)) { t.more.push("it loses no Wound, so it stops here"); break; }
  }
  return { targets: out, hurt };
}
const isHeavens = (item, actor) => (O.api.loresOf?.(null, item) ?? []).some((l) => lc(l) === "heavens") || (O.api.spellLoresOf?.(actor, item) ?? []).every((l) => lc(l) === "heavens") && (O.api.spellLoresOf?.(actor, item) ?? []).length > 0;
// a damaging Heavens spell arcs to all others within 2 yards of whoever it hurt, but not to a wizard of Heavens.
// x.near: who stood that near before it landed (strike). -> f's targets and, for the DM alone, the hidden ones
const arcsOut = (x) => x.item?.type === "spell" && x.c.wpb > 0 && isHeavens(x.item, x.wizard);
async function arcsInto(f, scene, hurt, x) {
  if (!hurt.length || !arcsOut(x)) return;
  const done = new Set(hurt.map((t) => t.id)), hidden = [], went = [];
  for (const from of hurt) {
    for (const id of x.near.get(from.id) ?? O.inShape(scene, E.circle(centreOf(from), ARC_YARDS, heightOf(from))).hit.map((h) => h.id)) {
      const t = byId(scene, id);
      if (!t?.actor || done.has(t.id) || !O.takesIn(t, x.from, { who: "not:heavens" })) continue;
      done.add(t.id);
      if (t.hidden) { hidden.push(t.name); continue; }
      went.push({ from, t });
    }
  }
  if (went.length) show("arcs", x, scene, { pairs: went.map((a) => idsOf([a.from, a.t])) });
  for (const { from, t } of went)
    f.targets.push({ name: `${t.name} (the lightning arcs from ${from.name})`, effects: [], damage: await F().harm(t, x.c.wpb, { test: x.test, item: O.quiet(x.item, ["applyDamage"]), loc: O.locOn(t.actor, x.loc), scene }) });
  if (hidden.length) f.notes.push(`(Hidden within its arc, no player was told, left to you: ${E.listNames(hidden)}.)`);
}
// a damaging spell at named targets, no area (magic.js, magic-pc.js): what its Lore adds. harmed: the tokens that lost Wounds
export async function arcsFrom({ scene, ct, item, test, harmed, f }) {
  await arcsInto(f, scene, harmed, contextOf({ plan: { c: O.castFacts({ test, item, actor: ct?.actor }) }, ct, item, test, mode: null }));
}
function contextOf({ plan, ct, item, test, mode, boon = null, msg = null, cardId = null }) {
  return { row: plan.row ?? {}, key: plan.key, c: { ...plan.c, caster: ct?.name ?? plan.c.caster }, from: { id: ct?.id, side: sideOf(ct) }, at: null, caster: ct?.name ?? "", actorId: ct?.actor?.id ?? null, test, item,
    loc: test?.result?.hitloc?.result ?? "body", wizard: ct?.actor ?? null, near: new Map(), cardId: cardId ?? test?.message?.id ?? test?.context?.messageId ?? null, msgId: msg?.id ?? null, itemUuid: item?.uuid ?? null, mode, boon, msg, harmed: new Set() };
}
const say = (f, got, { where, ct, shape, scene, unscripted }) => {
  const names = got.tokens.map((t) => t.name), friends = got.tokens.filter((t) => t.id !== ct.id && sideOf(t) === sideOf(ct)).map((t) => t.name);
  const size = E.shapeWords(shape, perYard(scene));
  f.area = [E.foundText({ where: `${size}${where ? `, ${where}` : ""}`, names, friends: f.kindly ? [] : friends, friendWord: f.pc ? "Their own side" : "The caster's own side", spared: got.spared, sheltered: got.sheltered, hidden: got.hidden }),
    unscripted && names.length ? `In it: ${E.listNames(names)}.` : ""].filter(Boolean).join(" ");
};
// cardId: the roll's own card. f: the DM's answer as magic-engine.js answerLine takes it: filled with who it caught and what came of it.
// -> {leap} when a player's Chain Attack has somewhere to go next, else {}
export async function land({ mode, scene, ct, actor, item, test, f, boon = null, msg = null, area, cardId = null }) {
  const plan = planOf({ item, test, ct, scene });
  if (!plan || !area) { f.notes.push("(Its area could not be measured any more: apply it by the spell's text.)"); return {}; }
  const x = contextOf({ plan, ct, item, test, mode, boon, msg, cardId }), { row } = plan, choice = choiceOf(plan, area.choice);
  if (row.note) { const n = row.note(plan.c); if (n) f.notes.push(n); }
  if (plan.shape === "chain") return chain({ plan, x, scene, ct, f, at: byId(scene, area.tokenId), leaps: area.leaps ?? [], left: plan.c.other || plan.c.wpb, done: [] });
  if (plan.shape === "self") {
    f.targets.push(await O.api.land(ct, { test, item, mode, msg, boon, spell: item.name, effects: [...effectsOf(item), ...O.api.areaOf(item)].map((e) => O.api.dataOf(e, test)), x }));
    return {};
  }
  const off = area.point ? E.yardsApart(centreOf(ct), area.point, perYard(scene)) : 0;
  if (["spot", "somebody"].includes(plan.need) && tooFar(plan, off)) {
    f.area = `Its spot is ${Math.round(off)} yards away and it reaches ${plan.range}: it falls short, and nothing lands.`;
    return {};
  }
  const shape = shapeOf(plan, { ct, scene, at: area.point, turn: area.turn, z: area.z });
  x.at = shape.kind === "circle" ? shape.at : null;
  const lores = O.api.spellLoresOf?.(actor, item) ?? [], colour = S.colourOf(item, lores);
  x.lore = item?.type === "prayer" ? "prayer" : lc(lores[0]);   // kept with a ring: the loop inside it goes by it, in windows that cannot see the caster
  const where = plan.need === "none" ? `centred on ${ct.name}` : plan.need === "way" ? `towards ${area.where?.replace(/^(?:near|beside) /, "") ?? "where they clicked"}` : !area.where ? "where they clicked" : !area.place ? `on ${area.where}` : /^(?:near|beside) /.test(area.where) ? area.where : `at ${area.where}`;
  if (plan.vortex) return vortex({ plan, x, scene, ct, actor, f, shape, area, colour, where });
  if (plan.delay) return comet({ plan, x, scene, f, shape, area, colour, where });
  const got = caughtIn(plan, shape, { ct, scene, choice });
  f.kindly = (choice?.who ?? row.who) === "allies" || [row.who].flat().includes("allies");
  const shown = (tokens, to = null) => show("area", x, scene, { shape: to ? { ...shape, to } : shape, wall: plan.shape === "wall", targets: idsOf(tokens) });
  if (!row.less) shown(got.tokens);
  let ring = null;
  if (plan.lasts) ring = await ringFor({ plan, x, scene, shape, choice, got, colour, f });
  const hit = await strike(got.tokens, x, { plan, choice, somebody: area.tokenId, ring });
  if (row.less) {   // one that stops at whoever it does not wound: only now is it known how far it flew
    const struck = got.tokens.slice(0, hit.targets.length), stopped = struck.length && !(num(hit.targets.at(-1).damage?.lost) > 0);
    shown(struck, stopped ? centreOf(struck.at(-1)) : null);
  }
  f.targets.push(...(f.scripted || f.damaging || plan.scripted ? hit.targets : []));
  say(f, got, { where, ct, shape, scene, unscripted: !(f.scripted || f.damaging || plan.scripted) });
  if (plan.scripted) f.scripted = true;
  await arcsInto(f, scene, hit.hurt, x);
  if (ring) {
    await S.keep(ring.region, ring.rec);
    f.notes.push(`It stands on the map as a ring everyone sees (${E.timeWords(plan.time)}): code does what it does to whoever comes in, leaves${row.round ? " or is in it at the end of a Round" : ""}, and ends it.${row.shift ? (f.pc ? " Their player moves it from their gold button." : ` "> Do: area move ${ct.name}, ${item.name} to <place>" moves it${row.shift.skill ? " (its Action and a Test)" : ""}.`) : ""}`);
    const n = await S.needRounds(scene, ring.region, ring.rec);
    if (n) f.notes.push(n);
  }
  return {};
}
async function ringFor({ plan, x, scene, shape, choice, got, colour, f }) {
  const { row } = plan, { item, test } = x, areas = O.api.areaOf(item);
  const from = choice ? choice.effects.map((i) => [...effectsOf(item).filter((e) => !loreOf(e)), ...areas][i]).filter(Boolean) : areas;
  const effects = row.effect === false ? [] : from.map((e) => S.answered(without(O.api.dataOf(e, test), row.strip), row.answer));
  const last = row.linger !== undefined ? [...(item.effects?.contents ?? item.effects ?? [])].filter((e) => !loreOf(e))[row.linger] : null;
  try {
    const ring = await S.make(scene, shape, x, { colour, time: plan.time, who: choice?.who ?? row.who ?? null, species: R.speciesFor(row, plan.c), effects, linger: last ? O.api.dataOf(last, test) : null, range: plan.range, inside: got.tokens.map((t) => t.id) });
    if (ring) x.areaId = ring.region.id;
    if (ring) x.mark = (id) => S.mark(ring.region.id, id);
    return ring;
  } catch (e) { O.wait(e, "an area on the map"); f.notes.push(`(Its ring could not be drawn (${String(e?.message ?? e).slice(0, 80)}): who comes in later is yours to say.)`); return null; }
}

async function vortex({ plan, x, scene, ct, actor, f, shape, area, colour, where }) {
  const ring = await S.make(scene, shape, x, { colour, time: plan.time, who: plan.row.who ?? null, effects: O.api.areaOf(x.item).map((e) => O.api.dataOf(e, x.test)), vortex: true, first: true, way: area.point, range: plan.range });
  if (!ring) { f.notes.push("(Its ring could not be drawn: run it by the random vortex rules.)"); return {}; }
  const { region, rec } = ring;
  f.area = `A random vortex, ${E.shapeWords(shape)}, beside ${ct.name}, sent ${where}.`;
  f.scripted = true;
  const n = await S.needRounds(scene, region, rec);
  const spec = { characteristic: "wp", difficulty: "average" };
  const r = await globalThis.MalusTests?.giveTest?.(actor, { ...spec, why: `to send ${x.c.spell} the way they want`, asker: O.ASKER, turn: true, data: { kind: "vortex", areaId: region.id, sceneId: scene.id } });
  if (r?.state === "rolled") {
    rec.first = false;
    f.area += ` ${O.testLabel(spec)}: ${O.rolledWords(r.result)}, ${await S.vortexFirst(region, rec, r.result.ok)}.`;
  } else f.area += r?.state === "owed" ? ` The ${O.testLabel(spec)} for its first way is owed in their player's window: it goes when they roll.` : ` The ${O.testLabel(spec)} for its first way could not be rolled (${r?.state === "away" ? "their player is away" : r?.why ?? "no test engine"}): it waits where it is; "> Do: area end ${ct.name}, ${x.c.spell}" takes it off.`;
  show("area", x, scene, { shape: rec.shape, open: true });   // the storm where its ring now stands
  f.notes.push(`Code moves it at the end of ${ct.name}'s turn by the vortex table and does what it does to all it passes (${E.timeWords(plan.time)}).`, ...(n ? [n] : []));
  return {};
}
async function comet({ plan, x, scene, f, shape, area, colour, where }) {
  const ring = await S.make(scene, shape, x, { colour, time: { n: 2, unit: "round" }, who: plan.row.who ?? null, waits: "comet", aim: area.tokenId ?? null, range: plan.range });
  if (!ring) { f.notes.push("(Its ring could not be drawn: land it by the spell's text at the end of the next Round.)"); return {}; }
  f.area = `Its mark is on the map, ${E.shapeWords(shape)} ${where}, seen by everyone. Nothing lands yet: at the end of the next Round code calls its caster's Perception Test and it comes down on whoever is there then.`;
  f.scripted = true;
  const n = await S.needRounds(scene, ring.region, ring.rec);
  if (n) f.notes.push(n);
  return {};
}
// a cast looked up again for its next hits: its caster, on the map or not, and what strike() keeps
function again(scene, x, rec) {
  const ct = byId(scene, rec.from.id) ?? { id: rec.from.id, name: rec.caster, disposition: rec.from.side, actor: G().actors?.get?.(rec.actorId) ?? null };
  Object.assign(x, { harmed: new Set(), near: new Map(), wizard: ct.actor, msg: x.msgId ? G().messages?.get?.(x.msgId) ?? null : null });
  return { ct, plan: { row: R.ROWS[rec.key] ?? {}, choices: [], c: rec.c } };
}
// area-lasting.js: what a vortex passes over takes the spell's hit, its Lore's touch and arc -> a text each
async function hitAll(scene, tokens, x, rec) {
  const { plan } = again(scene, x, rec), f = { targets: [], notes: [] };
  if (!x.item) return tokens.length ? [`its card is gone, so ${E.listNames(tokens.map((t) => t.name))} take it by the spell's text`] : [];
  if (tokens.length) show("pass", x, scene, { targets: idsOf(tokens), open: true });
  const hit = await strike(tokens, x, { plan });
  f.targets.push(...hit.targets);
  await arcsInto(f, scene, hit.hurt, x);
  return [...f.targets.map(targetText), ...f.notes];
}
// area-lasting.js: the comet is down -> the words for the DM
async function landComet(scene, shape, x, rec) {
  const { ct, plan } = again(scene, x, rec), got = caughtIn(plan, shape, { ct, scene });
  x.at = shape.at;
  if (!x.item) return `Its card is gone: ${got.tokens.length ? `in it ${got.tokens.length === 1 ? "is" : "are"} ${E.listNames(got.tokens.map((t) => t.name))}` : "nobody is in it"}; land it by the spell's text.`;
  show("area", x, scene, { shape, targets: idsOf(got.tokens), open: true });
  const hit = await strike(got.tokens, x, { plan }), f = { targets: hit.targets, notes: [] };
  await arcsInto(f, scene, hit.hurt, x);
  say(f, got, { where: null, ct, shape, scene });
  return [f.area, ...f.targets.map(targetText), ...f.notes].join(" ");
}

// ---------------------------------------------------------------- Chain Attack
// Core p. 243: a target brought to 0 Wounds passes it on, within Willpower Bonus yards of it and the spell's range.
// leaps: the ids the line named, in order. An NPC's goes to the nearest foe when none is named; a player picks.
async function chain({ plan, x, scene, ct, f, at, leaps = [], left, done = [] }) {
  while (at?.actor) {
    show("leap", x, scene, { from: done.at(-1) ?? null, targets: [at.id] });
    const hit = await strike([at], x, { plan }), t = hit.targets[0];
    f.targets.push(t);
    await arcsInto(f, scene, hit.hurt, x);
    done.push(at.id);
    if (!isDown(t.damage)) { if (left > 0) f.notes.push(`${at.name} still stands, so it leaps no further.`); return {}; }
    if (!(left > 0)) return {};
    const per = perYard(scene), near = O.inShape(scene, E.circle(centreOf(at), plan.c.wpb, heightOf(at))).hit.filter((h) => !done.includes(h.id)).map((h) => byId(scene, h.id))
      .filter((n) => n?.actor && !n.hidden && n.id !== ct.id && !tooFar(plan, E.yardsApart(centreOf(ct), centreOf(n), per)));
    if (!near.length) { f.notes.push(`Nobody else is within ${plan.c.wpb} yards of ${at.name}: it leaps no further.`); return {}; }
    if (f.pc) {
      f.notes.push(`${at.name} is at 0 Wounds: it leaps on, and who to is their player's pick (gold buttons).`);
      return { leap: { left, done, can: near.map((n) => ({ id: n.id, name: n.name })) } };   // their window offers those they see
    }
    const named = leaps.map((id) => near.find((n) => n.id === id)).find(Boolean), next = named ?? near.find((n) => sideOf(n) !== sideOf(ct) && sideOf(n) !== 0);
    if (!next) { f.notes.push(`${at.name} is at 0 Wounds, and no foe is within ${plan.c.wpb} yards of it: it leaps no further.`); return {}; }
    left -= 1;
    at = next;
  }
  return {};
}
// a player's next pick (magic-pc.js). leap: what land() gave back
export async function leapOn({ mode, scene, ct, item, test, f, boon, msg, leap, to }) {
  const plan = planOf({ item, test, ct, scene }), at = byId(scene, to);
  if (!plan || !at?.actor || !leap.can.some((c) => c.id === to)) return { error: "They are not in its reach any more." };
  const x = contextOf({ plan, ct, item, test, mode, boon, msg });
  return chain({ plan, x, scene, ct, f, at, left: leap.left - 1, done: leap.done });
}

// ---------------------------------------------------------------- the DM's lines (do.js), the player's buttons
// "> Do: area end <caster>[, <spell>][, dispelled]" | "> Do: area move <caster>, <spell> to <place or token>"
export async function doArea(a = {}, { scene = G().scenes?.active } = {}) {
  if (!scene) return "failed: no map is up for the players";
  if (a.op === "end") return S.endLine({ who: a.who, spell: a.spell ?? null, dispelled: !!a.dispelled }, scene);
  if (a.op !== "move") return `failed: no such area line "${a.op}"`;
  const tok = tokenNamed(scene.tokens.contents ?? [...scene.tokens], a.to), p = tok ? centreOf(tok) : await placeAt(scene, bare(a.to));
  if (p.error) return `failed: ${p.error}`;
  return S.moveLine({ who: a.who, spell: a.spell ?? null, to: { x: p.x, y: p.y } }, scene);
}
async function clickFor({ region, rec, kind, from, reach }) {
  const scene = region.parent, per = perYard(scene);
  const got = await pick({ colour: parseInt(String(region.color?.css ?? region.color ?? "#e8b830").replace("#", ""), 16) || undefined, look: (point) => {
    const yards = E.yardsApart(from, point, per), shape = { ...rec.shape, at: point }, names = S.standing(scene, { ...rec, shape }).filter(seen).map((t) => t.name);
    return { shape, ok: !reach || yards <= reach + 0.05, words: E.underMouse({ names, yards, range: reach }) };
  } });
  if (!got) return;
  const r = await O.api.toTable({ op: "area", kind, sceneId: scene.id, areaId: region.id, point: { x: got.x, y: got.y } });
  if (r?.text) O.api.warn(r.text);
}
export function offers() {
  if (!G()?.messages || G().user?.isGM) return [];
  return S.clicks().map((o) => (o.kind === "comet"
    ? { label: `${o.rec.spell}: click where it comes down (up to ${o.reach} yards)`, title: "Your Perception Test lets you move its point of impact. Click the map; right click goes back.", run: () => clickFor(o) }
    : { label: `${o.rec.spell}: move it${R.ROWS[o.rec.key]?.shift?.skill ? " (your Action)" : ""}`, title: `${R.ROWS[o.rec.key]?.shift?.skill ? `Your Action and an Average (+20) ${R.ROWS[o.rec.key].shift.skill} Test. ` : ""}Click where it goes on the map, inside the spell's range; right click goes back.`, run: () => clickFor(o) }));
}
export const statusParts = (scene) => S.statusParts(scene);
// a caster's own spell still standing here: it must end before it is cast again
export const standingFrom = (actor, item, scene) => S.areasOn(scene).filter(({ rec }) => rec.actorId === actor?.id && lc(rec.spell) === lc(item?.name)).length > 0;

// ---------------------------------------------------------------- start
export function initAreas(helpers = {}) {
  O.setApi(helpers);
  S.initLasting({ landComet, hitAll });
  onStart(() => S.primed());
  try {
    globalThis.MalusTests?.onResult?.(O.ASKER, ({ entry, result }) => (entry?.data?.kind ? S.onCasterTest(entry.data, result) : O.onAreaTest({ entry, result }, { marks: S.mark })));
  } catch (e) { O.wait(e, "the Tests' handler"); }
}
export const handle = { BUILD, lands, ward: S.ward, state: () => ({ build: BUILD, lines: S.L.lines, areas: [...(G().scenes ?? [])].flatMap((sc) => S.areasOn(sc).map(({ region, rec }) => ({ scene: sc.name, id: region.id, ...rec }))) }) };
export { onClick } from "./area-lasting.js";
