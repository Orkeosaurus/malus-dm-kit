// Fights by code (fight.js), a part: Harm put on a sheet: Critical Wounds, Oops!, 0 Wounds, Advantage moved and taken back, "> Damage:", a spell's harm, a reload.
// fight.js holds the map of the parts and passes on what other files import.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tellPlayer } from "./options.js";                    // the spend reminders (#99): a PC's death to its player's window
import { wordsFor } from "./oops-engine.js";               // the Oops! table by the book (#198)
import { playersOf } from "./party.js";
import { blowAt } from "./injury-side.js";                  // which eye, ear or hand, where nobody is asked (#207)
import { take as takeWindow } from "./taken.js";            // one mark per test window, shared with round-end.js (#75)
import { lc, strip, locationName, fallCount, fallProne, parseDamageLine, tokenNamed } from "./fight-lines.js";
import { advantageAfterLoss, parseApplied, locOfTable, heldHit } from "./fight-rules.js";
import { damageOf } from "./fight-blast.js";
import { keepOops, noteOops, oopsTold } from "./fight-oops.js";
import { fightSettled, settledInfo } from "./fight-settle.js";
import { critAtZero, vehicleCritical, vehicleAtZero, airAtZero } from "./fight-vehicle.js";
import { advOf, fateLeft, gained, G, CHANNEL, sleep, isPCActor, rollerOf, nameOf, config, until, MACHINE, wounds, fightOn, tellDM, tbOf, afterCrits, playersScene, recs,
  roundAndNext, tokenFacts, isVehicle, isOut, harmStarts } from "./fight-table.js";
import { TAG, deathLine, unloaded, failLine, heldRefusal, damageLine, refusedLine, outRefusal, outUnhurt } from "./fight-words.js";

const CRIT_WAIT_MS = 4000;         // a Critical Wound's item is waited for this long (its own test may be open)
const CRIT_TAKE_MS = 1500;         // a player's window says it took a PC's Critical Wound within this
export async function moveAdvantage(r, moves, atk, def) {
  for (const m of moves) {
    const a = m.who === "attacker" ? atk : def;
    if (!a) continue;
    const before = advOf(a);
    if (m.op === "add") { await a.modifyAdvantage(m.n); gained.add(a.uuid); }
    else if (before !== 0) await a.setAdvantage(advantageAfterLoss(a));
    r.adv.push({ uuid: a.uuid, before, after: advOf(a) });
  }
}
export async function undoAdvantage(r) {
  for (const x of r.adv.reverse()) {
    const a = globalThis.fromUuidSync?.(x.uuid);
    if (a && advOf(a) === x.after && x.before !== x.after) await a.setAdvantage(x.before);
  }
  r.adv = [];
}

// A table rolled in the open (a Critical Wound, Oops!) that never waits for the 3D dice. The system's showRoll waits
// for Dice So Nice to land in this window, and a window that is minimized or behind another never draws them (PC
// step 2026-11-23: two Critical Wounds hung for good). So the roll is posted here, the dice show wherever they can,
// and the table is read at that number with no dice of its own. Answers the system's rollTable result, with roll as
// the die rolled (the modifier is said apart), or null when there is no such table.
export async function openTable(T, key, modifier = 0, { Roll = globalThis.Roll } = {}) {
  const table = T?.findTable?.(String(key).toLowerCase());
  if (!table?.formula) return null;
  const roll = await new Roll(`${table.formula} + @modifier`, { modifier }).roll({ allowInteractive: false });
  try { await roll.toMessage({ speaker: { alias: table.name } }, { rollMode: "publicroll" }); } catch (e) { console.warn("Malus fight | table roll card", e); }
  const r = await T.rollTable(key, { modifier, lookup: roll.total, hideDSN: true });
  return r ? { ...r, roll: roll.dice?.[0]?.total ?? roll.total - modifier } : null;
}

// A Critical Wound's item can roll a test as it lands ("Make a Challenging (+0) Endurance Test, or ..."): the system
// opens its dialog in the window that puts the item on and waits there, and the crit's Wounds and Conditions land
// only after it (PC step 2026-11-23: Broken Nose on a PC hung the engine, and the GM window held the PC's test).
// So a PC's goes to the window of a player of theirs who is in, who rolls it (Rule Zero); with none in, the window
// that plays them (this one). An NPC's test is rolled by code as its dialog stands. The engine waits a moment, never
// more: { landed } when the item is on, else { waits: where its test is open }; autoRolled when code rolled it.
const critAsks = new Map();
export function critReply(m) { if (m?.to === G()?.user?.id) critAsks.get(m.id)?.(m); }
export async function critAsk(q) {   // a player's window: put on its own PC's Critical Wound, and say so
  const g = G();
  if (q?.to !== g.user.id) return;
  const a = globalThis.fromUuidSync?.(q.actorUuid);
  if (!a?.isOwner) return;            // no word: the engine puts it on itself
  const say = (x) => { try { g.socket.emit(CHANNEL, { fightCritReply: { id: q.id, to: q.from, ...x } }); } catch {} };
  say({ taken: true });
  try { await a.createEmbeddedDocuments("Item", [q.data]); } catch (e) { console.warn("Malus fight | crit item", e); }
  say({ done: true });
}
export async function putCrit(actor, data, { wait = CRIT_WAIT_MS, take = CRIT_TAKE_MS } = {}) {
  const g = G();
  const pc = isPCActor(actor);
  const player = pc ? playersOf(actor).find((u) => u.active && u.id !== g.user.id) : null;
  if (player) {
    const id = Math.random().toString(36).slice(2);
    const got = await new Promise((resolve) => {
      let taken = false;
      const end = (v) => { critAsks.delete(id); clearTimeout(t1); clearTimeout(t2); resolve(v); };
      const t1 = setTimeout(() => { if (!taken) end("none"); }, take);
      const t2 = setTimeout(() => end("waiting"), wait);
      critAsks.set(id, (m) => { if (m.taken) taken = true; if (m.done) end("landed"); });
      try { g.socket.emit(CHANNEL, { fightCrit: { id, to: player.id, from: g.user.id, actorUuid: actor.uuid, data } }); } catch { end("none"); }
    });
    if (got === "landed") return { landed: true };
    if (got === "waiting") return { landed: false, waits: `${player.name}'s window`, rolls: player.name };
    // "none": their window has no engine of this build (not reloaded since the push): put it on here
  }
  let autoRolled = false, off = null;
  if (!pc) {   // an NPC's own test: rolled as its dialog stands (Challenging, as the item says)
    const H = globalThis.Hooks;
    const seen = (app) => {
      if (!(app?.actor?.uuid === actor.uuid || app?.actor?.id === actor.id) || typeof app?.bypass !== "function") return;
      if (!takeWindow(app)) { autoRolled = true; return; }   // round-end.js has it: in a GM window it rolls an NPC's as it stands too
      setTimeout(() => { try { (app.form ?? app.element)?.requestSubmit?.(); autoRolled = true; } catch (e) { console.warn("Malus fight | crit test", e); } }, 0);
    };
    H?.on?.("renderApplicationV2", seen);
    off = () => { off = null; H?.off?.("renderApplicationV2", seen); };
  }
  blowAt(actor, data?.system?.location?.key);
  const made = Promise.resolve().then(() => actor.createEmbeddedDocuments("Item", [data])).then(() => true, (e) => { console.warn("Malus fight | crit item", e); return true; });
  if (off) { made.finally(() => off?.()); setTimeout(() => off?.(), 60000)?.unref?.(); }   // (unref: Node's tests only)
  const landed = await Promise.race([made, sleep(wait).then(() => false)]);
  if (!landed) return pc ? { landed: false, waits: "the Gamemaster window", rolls: rollerOf(actor) } : { landed: false, waits: "the Gamemaster window" };
  return autoRolled ? { landed: true, autoRolled: true } : { landed: true };
}

// A Condition without a number, put on once. A Critical Wound brings its own a moment after it lands (Death its dead, Unconscious a
// Prone): a second one put on beside it stayed when the first was taken off (#211)
const critAt = new WeakMap(), BRINGS_MS = 800;   // actor -> when a Critical Wound last landed on them
async function putOnce(actor, id) {
  const has = () => !!actor.hasCondition?.(id);
  if (has() || (Date.now() - (critAt.get(actor) ?? 0) < 5000 && await until(has, BRINGS_MS, 40))) return;
  try { await actor.addCondition(id); } catch {}
}

// The Critical Wounds among these that are Death -> the line's word on each; a player character's own window shows what
// could save them (#99)
export function deaths(crits) {
  const dead = (crits ?? []).filter((c) => c.death);
  for (const c of dead) if (c.pc && c.uuid) tellPlayer({ actorUuid: c.uuid, kind: "death", why: `a Critical Wound (${c.name}) is Death` });
  return dead.map((c) => (c.pc ? deathLine(c.on, c.fate) : `${c.on}'s Critical Wound is Death: marked dead.`));
}
// a Critical Wound: roll its table in the open, show the card, put it on the actor (its Wounds and effects apply)
export async function critical(actor, loc, modifier = 0) {
  if (isVehicle(actor)) return vehicleCritical(actor);   // no Critical Wound on a vehicle (#129)
  const t = G().wfrp4e?.tables;
  const out = { on: nameOf(actor), loc: locationName(loc, actor), modifier };
  try {
    const key = t.generalizeTable(`crit${loc}`);
    const r = await openTable(t, key, modifier);
    if (!r) return { ...out, error: `there is no ${key} table` };
    Object.assign(out, { roll: r.roll, name: r.name ?? r.text ?? "?", text: "" });
    const uuid = r.object?.documentUuid;
    const item = uuid ? await globalThis.fromUuid(uuid) : null;
    if (item?.documentName !== "Item") { out.text = strip(r.result); return out; }
    const data = item.toObject();
    delete data._id;
    if (data.type === "critical") data.system.location = { ...(data.system.location ?? {}), key: loc, value: config().locations?.[loc] ?? loc };
    try { await new globalThis.Item.implementation(data).postItem?.(undefined, {}); } catch (e) { console.warn("Malus fight | crit card", e); }
    const put = await putCrit(actor, data);
    if (put.waits) out.waits = put.waits;
    if (put.rolls) out.rolls = put.rolls;
    if (put.autoRolled) out.autoRolled = true;
    out.name = data.name;
    out.text = strip(data.system?.description?.value).slice(0, 600);
    out.wounds = data.system?.wounds?.value ?? "";
    out.death = lc(out.wounds) === "death";
    out.pc = isPCActor(actor);
    out.uuid = actor.uuid;
    if (out.death && out.pc) out.fate = fateLeft(actor);
    critAt.set(actor, Date.now());
    if (out.death && !out.pc) await putOnce(actor, "dead");   // the bloodsplat (CLAUDE.md "Dead NPCs")
    return out;
  } catch (e) {
    console.error("Malus fight | critical", e);
    return { ...out, error: `rolling it failed (${e?.message ?? e})` };
  }
}
// An NPC's Action on an unloaded weapon: the system's own reload test (made when missing, as its sheet does), rolled
// here in the open with no dialog; the system loads the weapon when the SL reach the rating (handleExtendedTest).
// Answers {loaded, have, need, skill} or {error, need}; never throws.
export async function reload(actor, item) {
  let need = Number(item?.system?.properties?.flaws?.reload?.value) || 1;
  try {
    const ext = () => actor.items.get(item.getFlag?.("wfrp4e", "reloading"));
    if (!ext()) await actor.checkReloadExtendedTest(item, actor);
    const x = ext();
    if (!x) return { error: "the system made no reload test", need };
    need = Number(x.system?.SL?.target) || need;
    const skill = x.system?.test?.value ?? "", before = Number(x.system?.SL?.current ?? 0);
    const title = ` - ${G()?.i18n?.localize?.("ITEM.Reloading") ?? "Reloading"}`;
    await actor.setupExtendedTest(x, { reload: true, weapon: item, appendTitle: title, skipDialog: true, fields: { rollMode: "publicroll" } });
    await until(() => !unloaded(item) || Number(ext()?.system?.SL?.current ?? before) !== before, 3000);
    const loaded = !unloaded(item);
    return { loaded, have: loaded ? need : Number(ext()?.system?.SL?.current ?? before), need, skill };
  } catch (e) {
    console.error("Malus fight | reload", e);
    return { error: String(e?.message ?? e), need };
  }
}

// An Oops! (Core p. 160): rolled in the open, its result by the number (oops-engine.js, #198). What it costs in a Round to
// come is kept on the tracker (fight-oops.js, #199). td: the fumbler's token; acted: the fumbled roll was their Action
export async function oops(actor, { td = null, acted = false } = {}) {
  try {
    const r = await openTable(G().wfrp4e.tables, "oops"), w = wordsFor(r?.roll, r?.result ?? r?.text ?? "");
    const kept = w.id && td ? await keepOops(td, w.id, { acted }) : null;
    if (w.text) await globalThis.ChatMessage.create({ content: `<p><b>Oops!</b> ${w.text}</p>${kept ? `<p><em>${kept.words}.</em></p>` : ""}`, speaker: { alias: nameOf(actor) }, flags: MACHINE });
    return { who: nameOf(actor), roll: r?.roll ?? "?", id: w.id, text: strip(w.text), ...(kept ? { kept: kept.words, undo: kept.undo } : {}) };
  } catch (e) { return { who: nameOf(actor), roll: "?", text: `not rolled (${e?.message ?? e}): roll it from the card` }; }
}

// ... once for a Fumble, however often the blow it belongs to is settled (#235) -> [its record], or [] when it was told before
export async function oopsOnce(test, actor, how) {
  if (oopsTold(test)) return [];
  const o = { ...await oops(actor, how), sl: Number(String(test?.result?.roll ?? "").slice(-1)) || 0, damage: damageOf(test?.item) };
  noteOops(test, o);
  return [o];
}

// (said because the DM made up that a character at 0 Wounds can do nothing, #235; what healing them in time means, the Round's end says)
export const STILL_ACTS = " They can still act on their Turn, defend and crawl, unless a Condition stops them, and stand up only once healed.";
const LAID_OUT = ["dead", "unconscious", "stunned"];
// 0 Wounds: Prone (Core p. 172) and, for an NPC, down on the tracker (the guide's bloodsplat follows defeated)
export async function atZero(actor, before, notes, scene, moving = null) {   // moving: a vehicle's, as the blow at it went (#129)
  if (!(before > 0 && wounds(actor) === 0)) return;
  if (isVehicle(actor)) { await vehicleAtZero(actor, notes, moving); return; }
  await putOnce(actor, "prone");
  const pc = isPCActor(actor);
  notes.push(`${nameOf(actor)} is at 0 Wounds: Prone${pc ? "" : ", and marked defeated on the tracker"} (Core p. 172).${pc && !LAID_OUT.some((id) => actor.hasCondition?.(id)) ? STILL_ACTS : ""}`);
  if (pc) return;
  const c = fightOn(scene);
  const cb = c?.combatants?.find((x) => x.actorId === actor.id && (!actor.isToken || x.tokenId === actor.token?.id));
  if (cb && !cb.defeated) { try { await cb.update({ defeated: true }); } catch {} }
}

// code could not finish an attack: the DM works it out by the book and names its harm with "> Damage:" (still one
// hand on the numbers; the card's Apply Damage stays refused)
export async function failed(mode, e, applied = false, card = null, blastSaid = "") {
  await tellDM(mode ?? "campaign", failLine({ error: e?.message ?? e, applied, card, blastSaid }));
}

export async function namedDamage(d, mode, { began = null, line = null } = {}) {
  const scene = playersScene();
  const what = `> Damage: ${d.who}, ${d.amount}`;
  if (!scene) return tellDM(mode, refusedLine(what, "there is no active scene."));
  const tok = tokenNamed(scene.tokens.contents ?? [...scene.tokens], d.who);
  if (!tok?.actor) return tellDM(mode, refusedLine(what, `no single token "${d.who}" on ${scene.name}.`));
  if (isOut(tok)) return tellDM(mode, outRefusal(what, tok.name));
  const actor = tok.actor;
  // a hit held for its player is applied once, by code (#103): a plain line on that token while it waits, or written in a
  // reply that began before it landed, would apply it twice. A fall is other harm and always passes.
  if (!d.fall && heldHit([...recs.values()], { tokenId: tok.id, actorUuid: actor.uuid, began })) {
    return tellDM(mode, heldRefusal(String(line ?? what).trim().replace(/\*+/g, ""), tok.name));
  }
  const f = await harmBy(tok, d, scene);
  if (f) await tellDM(mode, damageLine({ ...f, ...roundAndNext(scene, null) }));
}
// Harm by a "> Damage:" line's own rules, applied and not told: what vehicle-wreck.js does to those aboard (#131). tok: a
// token, or {actor, name} of someone on no map; words: the line's after the name ("13, roll", "fall of 2 yards, landed +1 SL")
// -> {who, before, after, ..., text: the line for the DM without its head and its Round} | {error, text}
export async function hurt(tok, words) {
  const d = parseDamageLine(`> Damage: X, ${words}`), name = tok?.name ?? tok?.actor?.name ?? "someone";
  if (!d || !tok?.actor) return { error: "no harm to do", text: `${name}: "${words}" could not be applied: put it on with "> Damage: ${name}, ${words}".` };
  if (isOut(tok)) return { who: name, amount: 0, text: outUnhurt(name) };   // (#138)
  try {
    const f = (await harmBy(tok, d, tok.parent ?? playersScene())) ?? { who: name, amount: 0 };
    return { ...f, text: f.amount || f.fall ? damageLine(f).slice(TAG.length + 1) : "" };
  } catch (e) {
    console.error("Malus fight | harm", e);
    return { error: String(e?.message ?? e), text: `${name}: "${words}" could not be applied (${String(e?.message ?? e).slice(0, 80)}): put it on with "> Damage: ${name}, ${words}".` };
  }
}
// the system's word for harm that goes past armour, Toughness or both
const ignoring = (what) => { const T = config().DAMAGE_TYPE ?? {}; return { armour: T.IGNORE_AP, toughness: T.IGNORE_TB, all: T.IGNORE_ALL }[what] ?? null; };
// d: parseDamageLine's record. -> damageLine's record, without the Round | null: nothing to apply
async function harmBy(tok, d, scene) {
  const landed = harmStarts(tok.actor);
  try { return await harmOf(tok, d, scene); } finally { landed(); }
}
async function harmOf(tok, d, scene) {
  const actor = tok.actor;
  // a fall (Core p. 166): Toughness Bonus counts, armour never; by its yards code rolls the 1d10 in the open, and a fall
  // names no hit location, so the system rolls one (only a Critical Wound uses it)
  const fall = d.fall ? { ...d.fall } : null;
  if (fall) d.ignore = d.ignore === "toughness" || d.ignore === "all" ? "all" : "armour";
  if (fall?.yards != null) {
    Object.assign(fall, fallCount(fall));
    if (!fall.formula) return { who: tok.name, fall, notes: d.notes.map((n) => `(${n})`) };
    const roll = await new globalThis.Roll(fall.formula).roll({ allowInteractive: false });
    try { await roll.toMessage({ speaker: { alias: tok.name }, flavor: `Falling ${fall.counted} yard${fall.counted === 1 ? "" : "s"} (Core p. 166)` }, { rollMode: "publicroll" }); }
    catch (e) { console.warn("Malus fight | fall roll card", e); }
    fall.roll = { formula: fall.formula, die: roll.dice?.[0]?.total ?? roll.total - 3 * fall.counted, add: 3 * fall.counted, total: roll.total };
    d.amount = roll.total;
  }
  if (!d.amount) return null;
  const type = ignoring(d.ignore) ?? (config().DAMAGE_TYPE ?? {}).NORMAL;
  const before = wounds(actor);
  const html = await actor.applyDamage(d.amount, { damageType: type, loc: d.loc ?? (fall ? "roll" : "body") });
  if (html) await globalThis.ChatMessage.create({ content: html, speaker: { alias: tok.name }, flags: MACHINE });
  await until(() => wounds(actor) !== before, 2000);
  const ap = parseApplied(html);
  const f = { who: tok.name, amount: d.amount, loc: d.loc && d.loc !== "roll" ? locationName(d.loc, actor) : "", ignore: d.ignore,
    lost: ap.lost ?? Math.max(0, before - wounds(actor)), before, after: wounds(actor), ward: ap.ward, crits: [], notes: [...d.notes.map((n) => `(${n})`)], fall };
  if (ap.crit && critAtZero(actor, before)) f.crits.push(await critical(actor, locOfTable(ap.crit.table) ?? d.loc ?? "body", ap.crit.modifier));
  else if (airAtZero(actor, before)) f.crits.push(await critical(actor, "body"));   // an airship at 0 Wounds: every hit is a Critical, its part by d100 (#148 Build 2)
  f.after = await afterCrits(actor, f.crits, f.after);
  if (wounds(actor) < before && advOf(actor)) await actor.setAdvantage(advantageAfterLoss(actor));   // losing Wounds loses all Advantage (Core p. 164)
  await atZero(actor, before, f.notes, scene);
  if (fall && fallProne({ lost: f.lost, tb: tbOf(actor), ward: f.ward }) && !actor.hasCondition?.("prone")) {
    try { await actor.addCondition("prone"); } catch {}
    f.notes.push(`More Wounds lost than ${tok.name}'s Toughness Bonus (${tbOf(actor)}): Prone (Core p. 166).`);
  }
  if (tok.id) fightSettled(() => settledInfo({ sceneId: scene?.id ?? null, defender: tokenFacts(scene, tok.id), item: null, winner: "attacker",
    wounds: isVehicle(actor) ? 0 : before - wounds(actor), crits: f.crits.map((c) => ({ ...c, side: "defender" })), down: wounds(actor) <= 0 }));
  return f;
}

// A spell's damage (magic.js, #93): the system's own applyDamage with the test and the spell (its armour and Toughness
// rules: a magic missile ignores neither, other spells as their own text and scripts say), then the same steps as any
// hit: a Critical Wound the system calls for (and the boon's extra one), all Advantage lost on Wounds lost, 0 Wounds.
// -> {amount, loc, before, after, lost, ward, crits, notes}; never throws (error: why it was not applied)
// ignore: "armour" | "toughness" | "all" (null: neither): what an area spell's own text says its damage goes past (area-ops.js)
export async function spellHarm(tok, amount, { test = null, item = null, loc = "body", extraCrit = false, ignore = null, scene = playersScene() } = {}) {
  const actor = tok?.actor, out = { amount, loc: locationName(loc, actor), crits: [], notes: [] };
  if (!actor) return { ...out, error: "no actor on that token" };
  if (isOut(tok)) return { ...out, before: wounds(actor), after: wounds(actor), lost: 0, notes: [outUnhurt(tok.name)] };   // a spell on its way when they left (#138)
  const landed = harmStarts(actor);
  try {
    const before = wounds(actor);
    const type = ignoring(ignore);
    const html = await actor.applyDamage(Number(amount), { sourceTest: test, sourceItem: item ?? test?.item, loc, ...(type ? { damageType: type } : {}) });
    if (html) await globalThis.ChatMessage.create({ content: html, speaker: { alias: tok.name }, flags: MACHINE });
    await until(() => wounds(actor) !== before, 2000);
    const ap = parseApplied(html);
    Object.assign(out, { before, after: wounds(actor), lost: ap.lost ?? Math.max(0, before - wounds(actor)), ward: ap.ward });
    if (extraCrit && before > wounds(actor)) out.crits.push(await critical(actor, loc, Number(test?.result?.critModifier ?? 0)));
    if (ap.crit && critAtZero(actor, before)) out.crits.push(await critical(actor, locOfTable(ap.crit.table) ?? loc, ap.crit.modifier));
    else if (airAtZero(actor, before)) out.crits.push(await critical(actor, loc));   // an airship at 0 Wounds (#148 Build 2)
    out.after = await afterCrits(actor, out.crits, out.after);
    if (wounds(actor) < before && advOf(actor)) await actor.setAdvantage(advantageAfterLoss(actor));   // losing Wounds loses all Advantage (Core p. 164)
    await atZero(actor, before, out.notes, scene);
    out.notes.push(...deaths(out.crits));
    return out;
  } catch (e) {
    console.error("Malus fight | spell harm", e);
    return { ...out, error: String(e?.message ?? e) };
  } finally { landed(); }
}
