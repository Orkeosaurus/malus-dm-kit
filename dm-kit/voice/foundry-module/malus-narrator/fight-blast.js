// Fights by code (fight.js), a part: A misfire on the shooter, a missed throw's scatter and a Blast, on the map and the sheets.
// fight.js holds the map of the parts and passes on what other files import.
import { scatterLanding, backOff, keepInside, caught, isIncendiary, hasDamage, ablazeOf, blastRating, unusedBlast } from "./blast-engine.js";   // scatter #120, Blast #121
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tellPlayer } from "./options.js";                    // the spend reminders (#99): a PC's death to its player's window
import { spellHarm } from "./fight-harm.js";
import { locationName, LOC_NAMES } from "./fight-lines.js";
import { holdEnd } from "./fight-luck.js";
import { fortuneOf, nameOf, isOut, isPCActor, playerName, MACHINE, G, blasted, fightOn, harmStarts } from "./fight-table.js";
import { misfireHoldFor, misfireHoldLine, scatterHoldLine, fmtYd } from "./fight-words.js";
import { inGame, isPC } from "./party.js";

// -------- a misfire (the rule and the pure parts: fight-rules.js): the hit on the shooter, the weapon off the sheet, a PC's wait
// A: the attack's test; who: the name the line uses; m: misfireOf(A); item: the weapon, read before anything takes it off
// (A.item looks it up on the sheet again); scene: the fight's (spellHarm's own default when none). -> misfireText's record;
// never throws
export async function applyMisfire(A, who, m, { item = A?.item, scene = null } = {}) {
  const actor = A?.actor;
  const loc = actor?.mainArmLoc ?? "rArm";   // WFRP4e 10.1.2: the sheet's main hand (details.mainHand), right by default
  const out = { who, weapon: item?.name ?? "weapon", damage: m?.damage ?? null, units: Number(String(m?.roll ?? "").slice(-1)) || 0, loc: locationName(loc, actor) };
  if (out.damage == null) out.error = "the card gives no misfire damage";
  else {   // the same steps as any hit (spellHarm): its card for the table, Critical Wounds, Advantage lost, 0 Wounds, a PC's death
    const h = await spellHarm({ actor, name: who }, out.damage, scene ? { loc, scene } : { loc });
    if (h.error) out.error = h.error;
    else Object.assign(out, { lost: h.lost, before: h.before, after: h.after, ward: !!h.ward, crits: h.crits, notes: h.notes });
  }
  try {   // one weapon is destroyed: a stack of them (five Pistols, a brace of Bombs) loses one
    const own = item?.id ? actor?.items?.get?.(item.id) : null;
    const n = Number(own?.system?.quantity?.value ?? 1);
    // a weapon that is its own ammunition (a Bomb, a thrown one: no ammunition group, WFRP4e 10.1.2's dialog makes the
    // weapon its own ammo, preData.ammoId) was spent by the throw (handleAmmo): that one is what blew up (PC step 12-20)
    if (own && own.system?.consumesAmmo?.value && (A?.preData?.ammoId === own.id || own.system?.currentAmmo?.value === own.id)) out.spent = true;
    else if (own && n > 1) { await own.update({ "system.quantity.value": n - 1 }); out.left = n - 1; }
    else if (own) await own.delete();
    out.destroyed = true;   // also when it was off the sheet already
  } catch (e) { console.warn("Malus fight | misfire: the weapon", e); out.destroyed = false; out.kept = String(e?.message ?? e); }
  return out;
}
export const misfireHolds = new Map();   // a PC's misfire (or missed Blast throw) waiting on their Fortune: the attack message's id -> the function that ends the wait
// m: misfireOf(A), or for kind "scatter" (a PC's missed throw of a Blast weapon, #120) {rating}. -> "now" (nothing to
// wait for), "rerolled" (a reroll of the shot came in time: it stands in this one's place), "landed", or "dropped" (a
// test ended it before it deleted tokens: nothing lands, nothing is told)
export async function misfireWait(aid, A, m, { ms = null, mode = "campaign", kind = "misfire" } = {}) {
  const actor = A?.actor;
  const due = misfireHoldFor({ pc: isPCActor(actor), fortune: fortuneOf(actor), rerolled: !!A?.context?.fortuneUsedReroll });
  if (!due || !aid) return "now";
  const waitMs = ms ?? due, until = Date.now() + waitMs, weapon = A.item?.name ?? "weapon";
  const scatter = kind === "scatter";
  const r = { id: `${scatter ? "scatter" : "misfire"}:${aid}`, until, mode, held: true };   // holdEnd's record, as a held hit's
  const who = { pc: nameOf(actor), player: playerName(actor), weapon, seconds: waitMs / 1000 };
  try { globalThis.DMHelperWatch?.hold?.({ id: r.id, line: scatter ? scatterHoldLine(who) : misfireHoldLine(who), until, mode }); }
  catch (e) { console.warn("Malus fight | misfire hold", e); }
  try {   // their player's private note: what lands and when, and the reroll (options.js)
    tellPlayer(scatter ? { actorUuid: actor.uuid, kind: "scatter", messageId: aid, until, weapon, rating: m?.rating ?? null }
      : { actorUuid: actor.uuid, kind: "misfire", messageId: aid, until, weapon, damage: m?.damage ?? null, loc: locationName(actor.mainArmLoc ?? "rArm", actor) });
  } catch (e) { console.warn("Malus fight | misfire note", e); }
  let timer = null;
  const how = await new Promise((resolve) => {
    const end = (v) => { clearTimeout(timer); misfireHolds.delete(aid); resolve(v); };
    timer = setTimeout(() => end("landed"), waitMs);
    misfireHolds.set(aid, end);
  });
  holdEnd(r);
  return how;
}
// every new chat message (table GM): a reroll (Fortune or a Dark Deal) of a shot whose misfire waits ends the wait
export function misfireRerolled(m) {
  if (!misfireHolds.size || m?.type !== "test") return false;
  let prev = null;
  try { prev = m.system?.test?.context?.previousMessage ?? null; } catch { return false; }
  const end = prev ? misfireHolds.get(prev) : null;
  if (!end) return false;
  end("rerolled");
  return true;
}

// -------- a missed throw's scatter and a Blast (#120, #121; the rules in fight-words.js above scatterText, the geometry blast-engine.js)
export const gridSize = (scene) => Number(scene?.grid?.size) || 100;   // px a square
export const perYard = (scene) => gridSize(scene) / (Number(scene?.grid?.distance) || 2);   // px a yard
// where a token stands, by its stored place: in the table's covered window td.x stays one move behind (#131), and a Blast
// centred there caught nobody round the one it struck (#196)
export const standsAt = (td) => { const at = (k) => Number(td?._source?.[k] ?? td?.[k]) || 0;
  return { x: at("x"), y: at("y"), w: at("width") || 1, h: at("height") || 1 }; };
export const centreOf = (td) => { const s = gridSize(td?.parent), p = standsAt(td); return { x: p.x + (p.w * s) / 2, y: p.y + (p.h * s) / 2 }; };
// a wall that stops movement between two points, when this window has that scene drawn (as npc.js reads it): mode "any"
// -> true or null, "closest" -> the point it meets, or null
export function wallAt(scene, a, b, mode = "any") {
  try {
    const backend = globalThis.CONFIG?.Canvas?.polygonBackends?.move;
    if (!backend?.testCollision || globalThis.canvas?.scene?.id !== scene?.id) return null;
    return backend.testCollision(a, b, { type: "move", mode }) || null;
  } catch { return null; }
}
const isGoneTok = (t) => { try { return !!globalThis.MalusNPC?.isGone?.(t); } catch { return false; } };
// the tokens a scatter or a Blast can reach: an actor's, not dead, not put away by "> Move: ... out", not out by Die Another Day (#138)
export function reachable(scene) {
  const size = gridSize(scene);
  return [...(scene?.tokens ?? [])].filter((t) => t?.actor && !t.actor.hasCondition?.("dead") && !isGoneTok(t) && !isOut(t))
    .map((t) => ({ id: t.id, name: t.name, ...standsAt(t), size,
      elevation: Number(t._source?.elevation ?? t.elevation) || 0, hidden: !!t.hidden }));
}
export const damageOf = (item) => Number(item?.system?.Damage ?? item?.Damage) || 0;
// the scatter's dice: the PC step's scripted fight sets them on the test (forced: {scatter: [d10, 2d10]}), else rolled
// now, the Roll kept for the card (Dice So Nice shows it)
async function scatterDice(A) {
  const set = A?.preData?.options?.malusScatter;
  if (Array.isArray(set) && set.length >= 2) return { d10: Number(set[0]), rolled: Number(set[1]), roll: null };
  const r = await new globalThis.Roll("1d10 + 2d10").evaluate({ allowInteractive: false });
  return { d10: Number(r.dice?.[0]?.total), rolled: Number(r.dice?.[1]?.total), roll: r };
}
// Where a missed throw lands (Core p. 163): its dice rolled in the open, on a card with the system's own diagram.
// A: the attack's test; td: its target's token; aTok: the thrower's token id. -> scatterText's record with at: {x, y}
// (px, where the dice put it: never snapped to a square, so the cap holds); never throws
// bounce: a weapon that bounds on from there after it went off (a Grudgebuster, fight-after.js), no missed throw
export async function scatterShot(A, td, aTok, { scene, bounce = false }) {
  const who = A?.context?.speaker?.alias ?? nameOf(A?.actor);
  const out = { weapon: A?.item?.name ?? "weapon", target: td?.name ?? "the target", near: [] };
  try {
    const { d10, rolled, roll } = await scatterDice(A);
    const thrower = aTok ? scene?.tokens?.get?.(aTok) ?? null : null;
    const size = gridSize(scene), per = perYard(scene), to = centreOf(td);
    const s = scatterLanding({ d10, rolled, from: thrower ? centreOf(thrower) : null, to, pxPerYard: per });
    let at = s.at;
    if (s.yards > 0) {   // a wall in the way stops it on the near side
      const w = wallAt(scene, to, at, "closest");
      if (w && Number.isFinite(Number(w.x))) { at = backOff(to, { x: Number(w.x), y: Number(w.y) }, size / 4); out.wall = true; }
    }
    const d = scene?.dimensions ?? {};
    at = keepInside(at, d.sceneRect ?? { x: d.sceneX, y: d.sceneY, width: d.sceneWidth, height: d.sceneHeight }, size / 2);
    Object.assign(out, s, { at });
    const by = caught({ point: at, rating: 1.5 * (Number(scene?.grid?.distance) || 2), tokens: reachable(scene), pxPerYard: per });
    out.near = by.hit.filter((x) => x.id !== td?.id && x.id !== aTok && !x.hidden).map((x) => x.name);
    let diagram = "";
    try { diagram = G().wfrp4e?.tables?.scatterResult?.({ roll: s.d10, dist: s.feet ? null : fmtYd(s.yards) }) ?? ""; } catch {}
    const dice = s.feet ? `1d10 = ${s.d10}: ${s.words}` : `1d10 = ${s.d10}: ${s.words}; 2d10 = ${s.rolled} yards${s.capped ? `, no more than half the distance to the target: ${fmtYd(s.yards)}` : ""}`;
    try {
      await globalThis.ChatMessage.create({ content: `<p><b>Scatter</b> (Core p. 163): ${who}'s ${out.weapon} ${bounce ? `bounds on from ${out.target}` : `missed ${out.target}`}. ${dice}${out.wall ? "; a wall stopped it short" : ""}.</p>${diagram}`,
        speaker: { alias: who }, flags: MACHINE, ...(roll ? { rolls: [roll] } : {}) });
    } catch (e) { console.warn("Malus fight | scatter card", e); }
  } catch (e) { console.warn("Malus fight | scatter", e); out.error = String(e?.message ?? e); }
  return out;
}
// A hit location for one the Blast caught, rolled in the open on that one's own table (the PC step may set the die).
// A roll that fails is the system's own hidden roll (applyDamage's "roll"), never a guessed body.
async function blastLoc(td, test) {
  const set = test?.preData?.options?.malusBlastLoc;
  try {
    const roll = Number.isFinite(Number(set)) && set !== null ? null : await new globalThis.Roll("1d100").evaluate({ allowInteractive: false });
    const n = roll ? Number(roll.total) : Number(set);
    const key = td.actor?.system?.details?.hitLocationTable?.value || "hitloc";
    const r = await G().wfrp4e?.tables?.rollTable?.(key, { lookup: n, hideDSN: true });
    if (!LOC_NAMES[r?.result]) throw new Error(`no hit location for ${n} on ${key}`);
    try {
      await globalThis.ChatMessage.create({ content: `<p><b>Blast</b>: hit location for ${td.name}, 1d100 = ${n}: ${r.description ?? locationName(r.result, td.actor)}.</p>`,
        flags: MACHINE, ...(roll ? { rolls: [roll] } : {}) });
    } catch {}
    return r.result;
  } catch (e) { console.warn("Malus fight | blast location", e); return "roll"; }
}
// A Blast that struck the deck of an airship (fight-vehicle.js spared keeps the part): air-fight.js gives each one aboard
// their Dodge -> null: the Blast as ever | {dodge: "spared" | "failed" | "owed", how}
async function deckDodge(td, test, rating, amount) {
  const s = test?.preData?.options?.malusShot;
  if (!s?.air || s.part !== "deck" || !s.craft) return null;
  try { return (await globalThis.MalusSky?.journey?.fight?.deckDodge?.({ td, craft: s.craft, rating, amount })) ?? null; }
  catch (e) { console.warn("Malus fight | a Blast on an airship's deck", e); return null; }
}
// -> the Ablaze given, 0 when the system refused it (it answers some refusals with a string, as do.js reads it)
async function giveAblaze(actor, n) {
  const landed = harmStarts(actor);
  try { const r = await actor.addCondition("ablaze", n); if (typeof r === "string") throw new Error(r); return n; }
  catch (e) { console.warn("Malus fight | Ablaze", e); return 0; }
  finally { landed(); }
}
const ablazeFact = (n, want) => (n ? { ablaze: n } : { ablaze: 0, ablazeFailed: want });
// A PC whose player is not in the game takes no part (procedures/whos-at-the-table.md), so no Blast finds them (#203), nor a Breath, a Vomit or a shot that spreads aimed at another, unless the DM
// put them on the tracker by name
export function absent(td, scene = td?.parent) {
  try { return isPC(td.actor) && !inGame(td.actor) && !(fightOn(scene)?.combatants ?? []).some((cb) => cb.tokenId === td.id); } catch { return false; }
}
// A Blast at a point (Core p. 297). test: the attack's (its SL and damage, the weapon); rating: its yards (0: none, e.g.
// unused, the Blast an untrained thrower's weapon lost, Core p. 294); struck: {id, defended} the one the attack was at,
// on a hit or a defended throw (none after a scatter); noSL: a hit only the bonus for a group made (+0 SL, Core p. 162);
// reached: the ids of the tokens it has reached, filled as it goes (strikeBlast); where: the line's words for the point.
// -> blastText's record; never throws
export async function blastAt(scene, point, { test = null, item = test?.item ?? null, rating = 0, unused = 0, scattered = false, struck = null, noSL = false, reached = new Set(), elevation = 0, where = "where it landed" } = {}) {
  const cardSL = Math.trunc(Number(test?.result?.SL ?? 0)) || 0, sl = scattered || noSL ? 0 : cardSL;
  const out = { weapon: item?.name ?? "weapon", rating, unused, where, scattered, sl, incendiary: isIncendiary(item), damage: hasDamage(item), amount: 0, ablaze: 0, hit: [], sheltered: [], hidden: [], away: [] };
  try {
    out.ablaze = out.incendiary ? ablazeOf({ sl, scattered }) : 0;
    // the attack's own damage as the system worked it out for its roll (Damage + SL, Impact's units die); after a scatter
    // the weapon's Damage alone (Dustin's answer 4)
    const own = Number(test?.result?.damage) - (noSL ? Math.max(0, cardSL) : 0);
    if (out.damage) out.amount = Math.max(0, scattered ? damageOf(item) : Number.isFinite(own) ? own : damageOf(item) + sl);
    // the one it struck took the attack's own hit, and no second one; a defence that beat it spares them; an Incendiary's
    // Ablaze reaches them too ("every affected target", p. 295), with a Blast or without one
    const st = struck?.id ? scene?.tokens?.get?.(struck.id) : null;
    if (st?.actor && struck.defended) out.hit.push({ name: st.name, struck: true, defended: true });
    else if (st?.actor && out.ablaze) {
      const had = reached.has(st.id);
      reached.add(st.id);
      out.hit.push({ name: st.name, struck: true, ablazeOnly: !out.damage, ...(had ? { had } : ablazeFact(await giveAblaze(st.actor, out.ablaze), out.ablaze)) });
    }
    if (!(Number(rating) > 0)) return out;
    try { globalThis.Hooks?.callAll?.("malusBlast", { sceneId: scene?.id ?? null, x: point?.x, y: point?.y, rating: Number(rating) }); } catch { /* what it leaves on the map (marks.js, #189) */ }
    const toks = reachable(scene);
    const c = caught({ point, rating, tokens: toks, pxPerYard: perYard(scene), elevation, blocked: (a, b) => !!wallAt(scene, a, b) });
    out.sheltered = c.sheltered.filter((x) => !x.hidden).map((x) => x.name);
    for (const x of c.hit) {
      const td = x.id === struck?.id || reached.has(x.id) ? null : scene.tokens.get(x.id);
      if (!td?.actor) continue;
      if (td.hidden) { out.hidden.push(td.name); continue; }
      if (absent(td, scene)) { out.away.push(td.name); continue; }
      reached.add(x.id);
      const v = { name: td.name, yards: x.yards, pc: isPCActor(td.actor) };
      const deck = await deckDodge(td, test, rating, out.amount);   // on an airship's deck each may dodge it first (#148 Build 2)
      if (deck) Object.assign(v, deck, { amount: out.amount });
      if (deck && deck.dodge !== "failed") { out.hit.push(v); continue; }   // spared; or a PC's Dodge is owed, and its harm waits for that roll
      if (out.amount > 0) {
        const loc = await blastLoc(td, test);
        const h = await spellHarm(td, out.amount, { test, item, loc, scene });
        Object.assign(v, { amount: out.amount, loc: h.loc, lost: h.lost, before: h.before, after: h.after, ward: !!h.ward, crits: h.crits ?? [], notes: h.notes ?? [] });
        if (h.error) v.error = h.error;
      }
      if (out.ablaze) Object.assign(v, ablazeFact(await giveAblaze(td.actor, out.ablaze), out.ablaze));
      out.hit.push(v);
    }
  } catch (e) { console.error("Malus fight | Blast", e); out.error = String(e?.message ?? e); }
  return out;
}

// The Blast of a throw or shot settled on one it was at (#121). When its roll struck, it goes off at that one and catches
// everyone else within its yards, the thrower too (fight-words.js, above scatterText); a defence that beat it spares only the one who
// made it. Once a throw: a later result of the same throw (a second target, a +1 SL that beats the defence after all)
// leaves only an Incendiary's Ablaze on the one struck now, no second time if the Blast gave it. That Ablaze is no
// Quality: an untrained thrower's (no Blast, Core p. 294) gives it to the one struck too. -> blastText's record or null
export async function strikeBlast({ A, hid = null, scene, struck, won, noSL = false }) {
  const rating = blastRating(A.item), unused = rating ? 0 : unusedBlast(A.item);
  if (!struck || A.result?.outcome !== "success" || !(rating || unused || isIncendiary(A.item))) return null;
  const key = A.context?.messageId ?? A.message?.id ?? hid, first = !blasted.has(key);
  if (first) blasted.set(key, new Set());
  else if (!won || !isIncendiary(A.item)) return null;
  return blastAt(scene, centreOf(struck), { test: A, item: A.item, ...(first ? { rating, unused } : {}), struck: { id: struck.id, defended: !won }, noSL,
    reached: blasted.get(key), elevation: Number(struck._source?.elevation ?? struck.elevation) || 0, where: struck.name });
}
