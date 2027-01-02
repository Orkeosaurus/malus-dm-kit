// Fights by code (fight.js), a part: An attack begins: the DM's line, a PC's button, a roll from the sheet, a stray shot, a touch; and the defence rolled for it.
// fight.js holds the map of the parts and passes on what other files import.
import { attackSkill, sheetCase, sheetFoe, sheetFact, skillAlone } from "./blows-engine.js";   // routine blows told by code (#88), the sheet-rolled attack kept (#88 Build 2)
import { rangedSkill, untrainedRefusal } from "./ranged-skill.js";   // which skill shoots a ranged weapon (#118)
import { weaponFacts, offhandBook, secondRefusal } from "./two-weapon-engine.js";   // two-weapon fighting (#122)
import { areaOf, breathItem, costOf, defencesTo, firstChoice, goesOut, howl, isSpewed, joinArea, markArea, planBreath, planSpew, planSpread, setAside, setupSpew, spreadWords, tooShort, traitAsked } from "./fight-area.js";   // Breath, Vomit, Howl and Spread (#178 Build 2)
import { askedKind, traitKind, tongueRange } from "./fight-area-engine.js";
import { duals, dualLive, dualWields, offhandOf } from "./fight-chain.js";
import { furiousWhy, furiousRefusal, payOf } from "./furious-engine.js";   // one more attack after a melee hit (#179)
import { furiousContext, furiousOf, hasFurious, paidFor, purse } from "./fight-furious.js";
import { blowAtFallen } from "./fight-finish.js";
import { anotherAttack, handBack, waitsForFoe } from "./fight-handback.js";
import { reload } from "./fight-harm.js";
import { lc, tokenNamed, normName, strip } from "./fight-lines.js";
import { goesAside } from "./fight-aside.js";     // a roll that is no defence (#209)
import { groupShot, straying, strayCard, meleeOthers, pickOne, howAt, shotBlocked, outOfReach, afterSetup } from "./fight-odds.js";
import { turnBack, waitSay } from "./fight-luck.js";
import { attackBonus, defenceChoice } from "./fight-rules.js";
import { npcWhirlwind } from "./fight-whirl.js";
import { dropBlow, unopposedWhy } from "./fight-settle.js";
import { isAttack, openHandler, engineRunning, G, isRanged, playersScene, targetFor, nameOf, sceneOf, want, until, catchUp, isPCActor, modeOf, ensureOppose, rec,
  takeWanted, forced, fightOn, tokenDoc, rollerToken, sleep, engagedTokens, localized, tellDM, setFlag, gained, roundAndNext, takeTurn, noteActed, noteOwn, config, isOut, isVehicle, setupAttack } from "./fight-table.js";
import { lateTurn, rerolled, turnOf } from "./late-spend.js";   // an attack whose turn has passed (#169)
import { driveDefence, meetBlow, runDown } from "./fight-vehicle.js";
import { runDownLine, outRefusal, outNoPart, outUnhurt, strayText, shotRefusal, reachRefusal, refusedLine, unloaded, reloadLine } from "./fight-words.js";

// the defences an actor has: Dodge, each melee weapon in hand, its first melee trait (as the system's own card offers), and
// Drive for the driver of a moving cart, wagon or coach (#131)
export function defenceOptions(actor) {
  if (isVehicle(actor)) return [];   // it has none of its own: its driver may (fight-vehicle.js, #129)
  const ch = actor?.system?.characteristics ?? {};
  const skills = actor?.itemTypes?.skill ?? [];
  const dodge = skills.find((s) => lc(s.name) === "dodge");
  const opts = [{ id: "dodge", kind: "dodge", name: "Dodge", skill: "Dodge", target: dodge?.system?.total?.value ?? ch.ag?.value ?? 0, item: dodge ?? null }];
  for (const w of actor?.itemTypes?.weapon ?? []) {
    if (!w.system?.isMelee || !w.system?.isEquipped) continue;
    const sk = w.system.skillToUse;
    // in the secondary hand: the -20 the system gives the defence too (none for a Defensive Parry weapon used with
    // Melee (Parry), Core p. 296), so the best defence is picked by the target it really rolls at (#122)
    const off = offhandBook({ ...weaponFacts(w, actor), defending: true });
    opts.push({ id: w.id, kind: "weapon", name: w.name, skill: sk?.name ?? "Weapon Skill", target: Number(sk?.system?.total?.value ?? ch.ws?.value ?? 0) + off,
      shield: Number(w.system.properties?.qualities?.shield?.value ?? 0) || 0, item: w });
  }
  const tr = (actor?.itemTypes?.trait ?? []).find((t) => t.system?.isMelee);
  if (tr) opts.push({ id: tr.id, kind: "trait", name: tr.name, skill: tr.name, target: ch.ws?.value ?? 0, item: tr });
  const drive = driveDefence(actor);
  return drive ? [...opts, drive] : opts;
}
// a flag left by a finished, missing or non-attack test: clear it, or the system treats the next roll as a defence
export async function clearStaleOppose(actor) {
  const id = actor?.flags?.oppose?.opposeMessageId;
  if (!actor?.flags?.oppose) return false;
  const m = openHandler(id);
  if (m && isAttack(m.system?.opposedHandler?.attackerTest)) return false;
  try { await actor.clearOpposed?.(); return true; } catch { return false; }
}
// Is it a Fortune reroll (or +1 SL) of a roll that is one side of an attack with a result already? The new result is the
// engine's to tell. (practice night, 2027-01-01: the card of the new roll woke the DM, who had nothing to tell yet)
function rerolledSide(test) {
  if (!rerolled(test)) return false;
  const c = test.context ?? {}, ids = new Set([c.previousMessage, c.messageId].filter(Boolean));
  const list = G().messages?.contents ?? [...(G().messages ?? [])];
  for (let i = list.length - 1; ids.size && i >= Math.max(0, list.length - 150); i--) {
    if (list[i]?.type === "opposed" && sideOf(list[i].system, ids)) return true;
  }
  return false;
}
// Is one of these rolls a side of this result of an attack? Its data says so; the system's own reading of an old result may
// throw once a fighter of it is gone, and the player's roll was lost with it (practice night, 2027-01-01 22:15:04, #201)
function sideOf(s, ids) {
  try {
    const d = s?.opposedTestData, of = (side) => (d ? d[`${side}TestData`] : s?.opposedTest?.[`${side}Test`])?.context?.messageId;
    return (ids.has(of("defender")) || ids.has(of("attacker"))) && isAttack(s.opposedTest?.attackerTest);
  } catch { return false; }
}
// Is this roll the defence against, or the start of, an attack the engine resolves? (panel.js: then the engine
// reports it, so the roll itself does not go to the DM as well)
export function engineTakes(test) {
  if (!engineRunning() || !test?.actor) return false;
  if (isAttack(test) && (test.context?.targets?.length ?? 0) > 0) return true;
  if (rerolledSide(test)) return true;        // Fortune on a roll of a blow already opposed: the engine tells how it ended (#202)
  if (goesAside(test)) return false;          // a Charm, an owed Endurance Test: the DM hears it, and the blow waits on (#209)
  const id = test.actor.flags?.oppose?.opposeMessageId;
  const m = test.actor.isOpposing || test.context?.defending ? openHandler(id) : null;
  return !!m && isAttack(m.system?.opposedHandler?.attackerTest);
}

// A PC's attack (panel.js: the gold "Attack on <token>" button, or a roll of that offer from the sheet), on the
// player's own client before the system sets the test up: the token it is on (the player's own target from the
// sheet, else the one the DM's line names), stale flags cleared, and what the rules give the attack that the
// system does not: +1 Advantage for a charge, a free attack, a Surprised target or a Stunned one in melee (Core
// pp. 164, 165, 169), +20 for a free attack (Core p. 165). { why } when there is no such token.
export async function preparePCAttack(actor, item, on, { free = false, charge = false, button = false, group = false } = {}) {
  if (!engineRunning()) return { targets: null, modifier: 0 };
  const scene = globalThis.canvas?.scene ?? playersScene(), toks = scene ? scene.tokens.contents ?? [...scene.tokens] : [];
  if (isOut(toks.find((t) => t.actorId === actor.id))) return { why: outNoPart(nameOf(actor)) };
  let tt = null, theirs = false;
  const held = [...(G().user?.targets ?? [])];
  if (!button && held.length) { tt = held[0].document ?? held[0]; theirs = true; }   // the system reads them itself
  if (!tt && on) tt = tokenNamed(toks, on);
  if (!tt?.actor) return { why: `No single token called "${on}" on this scene. Target it (hover over it and press T), then roll from your sheet.` };
  await clearStaleOppose(actor);
  // "group" (the player said their PC does not care whom it hits): Shooting into a Group, the one it is at rolled now
  let grp = null;
  if (group && isRanged(item)) {
    const me = (tt.parent?.tokens?.contents ?? [...(tt.parent?.tokens ?? [])]).find((t) => t.actorId === actor.id) ?? null;
    grp = await groupShot(tt, me?.id ?? null);
    if (grp.token.id !== tt.id) theirs = false;   // the dice chose another: the roll goes at that one
    tt = grp.token;
  }
  const b = attackBonus({ charge, free, ranged: isRanged(item), surprised: !!tt.actor.hasCondition?.("surprised"), stunned: !!tt.actor.hasCondition?.("stunned") });
  let ups = 0;   // the Advantage given here: panel.js takes it back if the roll's dialog is cancelled
  if (b.ups) { try { await actor.modifyAdvantage(b.ups); ups = b.ups; } catch (e) { console.warn("Malus fight | Advantage", e); } }
  return { targets: theirs ? null : [targetFor(tt)], modifier: b.modifier + (grp?.info.bonus ?? 0), token: tt, ups, group: grp?.info ?? null };
}
// panel.js: a roll the engine is setting up as a stray shot passes its wrapper untouched (no offer, no target swap)
export const isStraying = (item) => !!item?.uuid && straying.has(item.uuid);
// The stray shot is the same missile: the system may set the weapon up again as it was before the shot (loaded, one
// shot of ammunition), and gives back the change after. The test is marked edited, so the system spends nothing on it.
async function borrowShot(item) {
  const undo = [], s = item?.system ?? {};
  try {
    if (s.loading && !s.loaded?.value) {
      undo.push([item, { "system.loaded.value": false, "system.loaded.amt": Number(s.loaded?.amt ?? 0) }]);
      await item.update({ "system.loaded.value": true, "system.loaded.amt": Math.max(1, Number(s.loaded?.amt ?? 0)) });
    }
    if (s.consumesAmmo?.value) {
      const own = !s.ammunitionGroup?.value || s.ammunitionGroup.value === "none";
      const ammo = own ? item : item.actor?.items?.get(s.currentAmmo?.value);
      if (ammo && Number(ammo.system?.quantity?.value ?? 0) <= 0) {
        undo.push([ammo, { "system.quantity.value": Number(ammo.system?.quantity?.value ?? 0) }]);
        await ammo.update({ "system.quantity.value": 1 });
      }
    }
  } catch (e) { console.warn("Malus fight | stray set-up", e); }
  return async () => { for (const [doc, ch] of undo.reverse()) { try { await doc.update(ch); } catch (e) { console.warn("Malus fight | stray undo", e); } } };
}
// A failed shot the -20 alone made fail hits one of the target's Engaged opponents: a second attack card from the same
// shooter, at the same roll against the target without the -20, on that one, unopposed. -> true when it was rolled.
// aimedNote: what the shot did to the one it was aimed at (their Surprise ended, #123; their nerve, #154), said in the stray hit's line
export async function strayHit(A, td, f, aimedNote = "") {
  const o = A.preData?.options ?? {};
  const s = { at: td.name, roll: A.result?.roll, target: A.result?.target, unmod: Number(A.result?.target) - Number(o.engagedModifier || 0), aimedNote };
  const others = meleeOthers(td, A.context?.speaker?.token ?? null);
  if (!others.length) { f.notes.push(`${strayText(s).replace(/, so it hit .*$/, "")}, and nobody else is Engaged with ${td.name} now: it flies wide.`); return false; }
  const actor = A.actor, item = A.item;
  if (!actor || !item) return false;
  let pick = null, back = async () => {};
  straying.add(item.uuid);
  try {
    const p = await pickOne(others, `Shooting into Melee: which of those Engaged with ${td.name} the stray shot hits`);
    pick = p.pick;
    s.die = p.die;
    const at = sceneOf(A.context?.speaker)?.tokens?.get(A.context?.speaker?.token);
    want(at?.name ?? nameOf(actor), pick.name, { stray: s });
    back = await borrowShot(item);
    const ctx = { skipDialog: true, targets: [targetFor(pick)], fields: { rollMode: "publicroll" } };
    const test = item.type === "trait" ? await actor.setupTrait(item, ctx) : await actor.setupWeapon(item, ctx);
    if (!test?.preData) throw new Error("the system did not set the shot up");
    test.preData.roll = Number(A.result?.roll);
    test.preData.target = s.unmod;
    spreadWords(test);   // a Spread weapon's stray shot: its Damage by range, and nobody more taken in (#178)
    strayCard(test, A, o.engagedModifier);
    // the Size in that target is the aimed-at one's, not the one's it hits: a hit only Size made is at +0 SL (Core p. 162)
    if (test.preData.options) test.preData.options.sizeModifier = Number(o.sizeModifier) || 0;
    if (A.result?.hitloc?.roll != null) test.preData.hitloc = Number(A.result.hitloc.roll);
    test.context.edited = true;   // no second arrow, no second reload (the system's handleAmmo)
    await test.roll();
    return true;
  } catch (e) {
    console.warn("Malus fight | stray shot", e);
    f.notes.push(`${strayText(s)} It should hit ${pick?.name ?? "one of them"}, but code could not roll that hit (${e?.message ?? e}): name its harm with a "> Damage:" line, by the book.`);
    return false;
  } finally { straying.delete(item.uuid); await back(); }
}

// -------- a new attack (handler message): roll the NPC's defence, or wait for the PC's player
export async function onHandler(msg) {
  const id = msg.id;
  await until(() => G().messages.get(id)?.system?.opposedData?.messageId, 4000);   // the system saves its own id first
  const m = G().messages.get(id);
  const h = m?.system?.opposedHandler;
  const A = h?.attackerTest;
  if (!h || !isAttack(A) || h.data.resultMessageId || h.data.defenderMessageId) return;
  const target = h.target;
  if (!target?.actor) return;
  const r = rec(id);
  r.mode = modeOf(target.parent);
  r.attackerTokenId = A.context?.speaker?.token;
  const w = takeWanted(A.actor, sceneOf(A.context?.speaker)?.tokens?.get(r.attackerTokenId), target, A.item);
  r.free = !!w?.free;
  r.stray = w?.stray ?? null;   // Shooting into Melee: a shot that went astray onto this one (strayHit)
  r.touch = w?.touch ?? null;   // a touch spell's Opposed Melee (Brawling) Test (magic.js, #93): no damage, the spell decides
  const actor = target.actor;
  const by = tokenDoc(A.context?.speaker);
  const late = lateTurn(A);
  if (late) {   // Fortune on a failed shot of a turn long past, and it hit this time: the first shot stands (#169)
    if (actor.flags?.oppose?.opposeMessageId === id) await actor.clearOpposed?.();
    r.dropped = r.applied = true;   // (not dropBlow: a run that plays now waits for a line of its own, never for this)
    await setFlag(G().messages.get(id), { state: "dropped", at: Date.now() });
    return turnBack(A, late, r.mode);
  }
  r.turn = turnOf(A, fightOn(rollerToken(A)?.parent));
  if (isOut(by) || isOut(target)) {   // rolled from the sheet by, or at, one who is out of the encounter (#138): it is played on nobody
    if (actor.flags?.oppose?.opposeMessageId === id) await actor.clearOpposed?.();
    await dropBlow(r);
    return tellDM(r.mode, refusedLine(`${by?.name ?? nameOf(A.actor)}'s attack on ${target.name}`, isOut(by) ? outNoPart(by.name) : outUnhurt(target.name)));
  }
  if (!r.free && !r.stray && !r.touch && isPCActor(A.actor)) noteOwn(target.parent, rollerToken(A)?.id);   // before its result: no second one meanwhile (#200)
  goesOut(A, target.parent);               // an attack at more than one: the pictures' hook, once a blow (#178)
  joinArea(r, A, target.parent, target.id);
  const ranged = isRanged(A.item);
  if (isVehicle(actor) && !ranged) return meetBlow(id, r, A, target);   // a blow at a vehicle (#129)
  const cannot = r.free || !!r.stray || actor.hasCondition?.("unconscious") || actor.hasCondition?.("surprised");
  const how = howAt(A, r.attackerTokenId, target);   // Point Blank, or a Pistol at the foe it is Engaged with: more may oppose the shot
  r.near = how.close || how.pointBlank;
  if (cannot || !defencesTo(A, defenceOptions(actor), how).length) {
    r.unopposed = unopposedWhy(actor, A.item, r);
    await until(() => actor.flags?.oppose, 3000);
    await ensureOppose(actor, id);
    await G().messages.get(id).system.opposedHandler.resolveUnopposed();
    return;
  }
  if (isPCActor(actor)) { r.waitingFor = actor.uuid; waitSay(r, by?.name ?? nameOf(A.actor), actor, target.name); return; }   // Rule Zero: their player defends (Defend button or sheet)
  const choice = isSpewed(A) ? defencesTo(A, defenceOptions(actor))[0] : defenceChoice(defenceOptions(actor), { ...how, override: w?.defend });
  if (!choice) return;
  await until(() => actor.flags?.oppose, 3000);
  await rollDefence(actor, choice, id, { open: true });
}

export async function rollDefence(actor, opt, handlerId, { open = false } = {}) {
  await ensureOppose(actor, handlerId);
  const ctx = { skipDialog: true, skipTargets: true, malusAside: "defence", ...(open ? { fields: { rollMode: "publicroll" } } : {}) };
  let test;
  if (opt.kind === "drive") test = await actor.setupSkill(opt.item, ctx);   // the driver of a vehicle struck at (#129)
  else if (opt.kind === "dodge") test = await actor.setupSkill(opt.item ?? "Dodge", ctx);
  else if (opt.kind === "trait") test = await actor.setupTrait(opt.item, ctx);
  else test = await actor.setupWeapon(opt.item ?? actor.items.get(opt.id), ctx);
  forced(test);
  await test?.roll();
  return test;
}

// -------- the sheet-rolled attack is kept (#88 Build 2, decision 5: never a reroll)
// A PC's weapon or trait attack rolled from the sheet on their own turn at no target opens no attack: the system made no
// handler. When only one foe could be meant (the one their player targets, else the only foe Engaged with the PC), that
// same test is turned into the attack on it by the system's own route, the chat card's "Start Opposed" (the test's
// targets, then createOpposedMessage; read from wfrp4e.js 10.1.2 on the PC, 2026-12-15): one card, the die as it fell,
// the player's weapon and modifiers kept, its handler taken by onHandler like any attack. Otherwise the roll goes to the
// DM as before, with one fact added: who could be meant; and it waits for its foe while the turn lasts (fight-handback.js,
// #170). Runs on the roller's own client (panel.js's rollTest hook).
const SHEET_WAIT_MS = 4000;   // the roll's card: the system posts it just after the rollTest hook
const SHEET_SETTLE_MS = 250;  // and runs its own handleOpposed right after that (nothing, at no target)
const foeOf = (a, b) => { try { return !!globalThis.MalusNPC?.foes?.(a, b); } catch { return false; } };
// -> {td: the PC's token or null, why: null when it is the case, else why not (blows-engine.js sheetCase)}
export function sheetCaseOf(test) {
  try {
    const actor = test?.actor, ctx = test?.context ?? {};
    const td = rollerToken(test);
    const c = td ? fightOn(td.parent) : null;
    // Fortune on a roll at nobody yet: the new roll is as open as the first was (#170)
    const again = !!(ctx.reroll || ctx.fortuneUsedReroll || ctx.fortuneUsedAddSL) && !waitsForFoe(G().messages?.get?.(ctx.previousMessage));
    const why = sheetCase({ engine: engineRunning(), pc: isPCActor(actor), attack: isAttack(test), targets: ctx.targets?.length ?? 0,
      defending: !!(actor?.isOpposing || ctx.defending), reroll: again,
      fight: !!c, ownTurn: !!c && !!td && c.combatant?.tokenId === td.id });
    return { td: why ? null : td, why };
  } catch (e) { console.warn("Malus fight | sheet roll", e); return { td: null, why: `failed: ${e?.message ?? e}` }; }
}
// the foes standing on the PC's map, the nearest first: [{id, name, foe, td, reach, yards}]
function foesAbout(td) {
  const N = globalThis.MalusNPC;
  try {
    return [...(td.parent?.tokens ?? [])].filter((o) => o.id !== td.id && o.actor && !o.hidden && foeOf(td, o) && !N.isGone(o) && !N.isDown(o))
      .map((o) => ({ id: o.id, name: o.name, foe: true, td: o, ...N.apart(td, o) })).sort((a, b) => a.yards - b.yards);
  } catch (e) { console.warn("Malus fight | the foes about", e); return []; }
}
// -> {carried: the foe's name, by} when the test became the attack, else {fact}: the words to add to the roll's line
// ("" when the system took the roll after all, or its card never came: the roll goes as it is)
// targeted: the PC step's stand-in for the player's targets (token documents); in play, this login's own targets
export async function keepSheetAttack(test, td, { targeted = null } = {}) {
  const who = String(test?.actor?.name ?? td?.name ?? "").split(" ")[0] || "The PC";
  if (!(await until(() => { const i = test?.context?.messageId; return !!i && !!G().messages.get(i); }, SHEET_WAIT_MS))) return { fact: "" };
  await sleep(SHEET_SETTLE_MS);
  const msg = G().messages.get(test.context.messageId), t = msg?.system?.test;
  if (!t || t.context?.defending || (t.context?.opposedMessageIds?.length ?? 0) > 0) return { fact: "" };
  const side = (o) => ({ id: o.id, name: o.name, foe: foeOf(td, o), td: o });
  const held = (targeted ?? [...(G().user?.targets ?? [])]).map((x) => x?.document ?? x).filter((o) => o?.id && o.id !== td.id && o.parent?.id === td.parent?.id);
  const about = foesAbout(td), melee = !isRanged(t.item);
  const f = sheetFoe({ targeted: held.map(side), engaged: engagedTokens(td).map(side), beside: melee ? about.filter((x) => x.reach) : [] });
  if (!f.pick) {
    await handBack(msg, td);
    return { untold: f.why !== "targets", fact: sheetFact({ pc: who, why: f.why, could: f.could, near: about.slice(0, 3).map((x) => `${x.name} ${Math.round(x.yards)} yd`) }) };
  }
  const foe = f.pick.td, at = foe.name;
  const shut = shotBlocked(td, t.item, t.actor);
  if (shut) {
    await handBack(msg, td);
    return { refusal: shotRefusal(who, shut), fact: sheetFact({ pc: who, why: "refused", at, by: f.by, refusal: shotRefusal(who, shut) }) };
  }
  try {
    t.context.targets = [...(t.context.targets ?? []), foe.actor.speakerData(foe)];
    await t.createOpposedMessage(foe);
    if (!(t.context.opposedMessageIds?.length > 0)) throw new Error("the system opened no attack");
    return { carried: at, by: f.by };
  } catch (e) {
    console.warn("Malus fight | sheet roll kept", e);
    return { fact: sheetFact({ pc: who, why: "failed", at, by: f.by, error: e?.message ?? String(e) }) };
  }
}
// panel.js: the case, and what came of it. -> null when it is not the case (the roll goes as ever), else a promise of
// keepSheetAttack's answer
export function sheetRoll(test) {
  const { td } = sheetCaseOf(test);
  anotherAttack(test);   // an earlier roll at nobody waits no more
  return td ? keepSheetAttack(test, td) : null;
}

// ... and a Melee or Ranged Skill of a PC's in a fight that is nobody's defence and answers no line of the DM's: no attack (#222).
// skill: what was rolled, by its name. -> {fact, player} (blows-engine.js skillAlone) | null
export function aloneSkill(test, skill) {
  const name = attackSkill(skill), td = name && engineRunning() && isPCActor(test?.actor) && !isAttack(test) ? rollerToken(test) : null;
  return td && fightOn(td.parent)?.combatants?.find?.((cb) => cb.tokenId === td.id) ? skillAlone({ pc: String(test.actor.name ?? td.name).split(" ")[0], skill: name }) : null;
}

// -------- the DM's lines
// a.from, a.to: the tokens themselves, when code strikes for a spell's creatures (summon-fight.js, #176)
export async function npcAttack(a, mode) {
  const scene = playersScene();
  const asked = askedKind(a.weapon);
  const what = `> Attack: ${a.attacker}${a.target ? ` on ${a.target}` : ""}${a.second ? ", second strike" : asked ? `, ${a.weapon}` : ""}${a.furious ? `, furious assault${a.byMove ? ", by move" : ""}` : ""}`;
  if (!scene) return tellDM(mode, refusedLine(what, "there is no active scene."));
  const toks = scene.tokens.contents ?? [...scene.tokens];
  const at = a.from ?? tokenNamed(toks, a.attacker);
  let tt = a.to ?? tokenNamed(toks, a.target);
  if (!a.from) {   // "the Skeletons of <caster>": all of them in one go; a player's own: refused
    const called = await globalThis.MalusSummon?.fight?.dmAttack?.({ a, at, tt, scene, mode });
    if (called) return called.refuse ? tellDM(mode, refusedLine(what, called.refuse)) : called;
  }
  if (!at?.actor) return tellDM(mode, refusedLine(what, `no single token "${a.attacker}" on ${scene.name}.`));
  if (a.furious && (asked === "howl" || asked === "whirlwind")) return tellDM(mode, refusedLine(what, furiousRefusal("ranged", at.name, { weapon: a.weapon })));   // each takes the whole Action
  if (asked === "howl" && traitAsked(a, at.actor)) return isPCActor(at.actor) ? tellDM(mode, refusedLine(what, `${at.name} is a PC: what they do is their player's.`)) : howl({ at, item: traitAsked(a, at.actor), scene, mode, what });
  if (!tt?.actor) return tellDM(mode, refusedLine(what, `no single token "${a.target}" on ${scene.name}.`));
  if (isOut(tt)) return tellDM(mode, outRefusal(what, tt.name));
  if (a.ram) {   // the vehicle's own business, its Round and all (#131)
    const r = await runDown(at, tt);
    return tellDM(mode, r.error ? refusedLine(what, r.error) : runDownLine(r.text, roundAndNext(scene, at.id)));
  }
  const actor = at.actor;
  if (isPCActor(actor)) return tellDM(mode, refusedLine(what, `${at.name} is a PC: their player rolls the attack ("> Test for <PC>: Attack on <token>").`));
  if (asked === "whirlwind" && !a.second) return npcWhirlwind({ a, at, tt, scene, mode, what });
  await catchUp(scene);   // the range is measured between the tokens as this window draws them
  // Dual Wielder's second strike (Core p. 136, #122): only right after this NPC's hit that opened it, this Turn, once
  let second = null;
  if (a.second) {
    const d = duals.get(at.id), hand = offhandOf(actor), named = a.weapon ? offhandOf(actor, a.weapon) : hand;
    const why = !dualWields(actor) ? "talent" : !hand ? "offhand" : !dualLive(d) ? "first" : !named ? "named" : null;
    if (why) return tellDM(mode, refusedLine(what, secondRefusal(why, at.name, { weapon: a.weapon ?? "", hand: hand?.name ?? "" })));
    second = { first: d, item: named };
  }
  if (a.second && a.furious) return tellDM(mode, refusedLine(what, furiousRefusal("two", at.name)));
  const { charge, free } = second || a.furious ? { charge: false, free: false } : a;   // a charge or a free attack was the first strike's
  const items = [...(actor.itemTypes?.weapon ?? []), ...(actor.itemTypes?.trait ?? []).filter((t) => t.system?.rollable?.damage)];
  let item = second ? second.item
    : a.weapon ? (items.find((i) => normName(i.name) === normName(a.weapon)) ?? items.find((i) => normName(i.name).startsWith(normName(a.weapon))) ?? traitAsked(a, actor)) : null;
  if (a.weapon && !item) return tellDM(mode, refusedLine(what, `${at.name} has no weapon or attack trait "${a.weapon}" (has: ${items.map((i) => i.name).join(", ") || "none"}).`));
  item ??= firstChoice(items);
  if (!item) return tellDM(mode, refusedLine(what, `${at.name} has no weapon or attack trait.`));
  // Ranged Weapon Groups (Core p. 297, #118): no Ranged Test without the weapon's own Specialisation. The system would
  // roll it on Ballistic Skill all the same: the DM is told, with what this NPC can attack with.
  const trained = (i) => i.type !== "weapon" || !isRanged(i) || rangedSkill(i.system?.weaponGroup?.value, actor.itemTypes?.skill).ok;
  if (!trained(item)) {
    const need = rangedSkill(item.system?.weaponGroup?.value, actor.itemTypes?.skill).need;
    return tellDM(mode, refusedLine(what, untrainedRefusal(at.name, item.name, need, items.filter((i) => i !== item && trained(i)).map((i) => i.name))));
  }
  // Engaged: no ranged attack without a Pistol (Core p. 161, #85). Before any setup: the system's own refusal aborts it.
  const blocked = shotBlocked(at, item);
  if (blocked) return tellDM(mode, refusedLine(what, shotRefusal(at.name, blocked)));
  // In melee: only at one in reach (#197). A free attack is at one who may be gone from its reach already (Core p. 165)
  // A Breath and a Vomit go as far as their own rule says (planSpew), and a Tongue as far as the yards behind its name
  const spews = !a.second && ["breath", "vomit"].includes(traitKind(item)), gap = a.free || spews ? null : outOfReach(at, tt, item, a);
  const off = gap?.why === "far" && isTongue(item) ? null : gap;
  if (off) return tellDM(mode, refusedLine(what, reachRefusal(at.name, tt.name, off)));
  // Furious Assault (Core p. 138, #179): only after this NPC's melee hit this Turn, once a Round, and paid for
  let pay = null;
  if (a.furious) {
    const d = furiousOf(at), f = { talent: hasFurious(actor), used: !!d?.used, struck: !!d, melee: !isRanged(item) && !spews, pays: purse(at), byMove: a.byMove }, why = furiousWhy(f);
    if (why) return tellDM(mode, refusedLine(what, furiousRefusal(why, at.name, { weapon: item.name, pays: f.pays })));
    pay = payOf(f);
  }
  if (second && unloaded(item)) return tellDM(mode, refusedLine(what, secondRefusal("loaded", at.name, { weapon: item.name })));
  // Breath and Vomit, and a Bite, Tail or Tongue beside the Action, are paid for in Advantage (Core pp. 338, 342, 343; #178)
  const paid = second || pay ? null : costOf({ at, item, scene, free: a.free, extra: a.extra });
  const short = tooShort(at, paid) ?? (!a.free && isTongue(item) ? tooFar(at, tt, item) : null);
  if (short) return tellDM(mode, refusedLine(what, short));
  const said = [a.weapon, ...a.notes].filter(Boolean).join(" "), line = `> Attack: ${at.name} on ${tt.name}, Breath`;
  const spew = spews && !pay ? planSpew({ item, at, tt, scene, said, line, spent: paid?.spend ?? 0 }) : null;
  if (spew?.why) return tellDM(mode, refusedLine(what, spew.why));
  const own = !free && !pay && !a.keeps;   // its own Action; pay: a Furious Assault (#179); keeps: one a spell gave it free, beside its own (summon-fight.js, #176)
  if (own && !second) await takeTurn(scene, at.id);
  if (unloaded(item)) {   // no shot: its Action reloads it (never setupWeapon, which throws on an unloaded weapon)
    if (own) noteActed(scene, at.id);
    const r = await reload(actor, item);
    await tellDM(mode, reloadLine({ who: at.name, weapon: item.name, ...r, ...roundAndNext(scene, at.id) }));
    return { reload: r };
  }
  // a player character who lies Unconscious: the MAGI vote decides first (#113). Not a shot into a group: nobody chose them
  if (!(a.group && isRanged(item)) && await blowAtFallen({ what, at, tt, scene, mode, item, ranged: isRanged(item) })) return;
  await clearStaleOppose(actor);
  // "group": the shooter does not care whom it hits (Shooting into a Group, Core p. 162): the one it is at is rolled now
  const grp = a.group && isRanged(item) ? await groupShot(tt, at.id) : null;
  if (grp) tt = grp.token;
  const b = spew ? { modifier: 0, ups: 0 } : attackBonus({ charge, free, ranged: isRanged(item), surprised: !!tt.actor.hasCondition?.("surprised"), stunned: !!tt.actor.hasCondition?.("stunned") });
  const late = tooShort(at, paid);   // (a Round that ended as the turn was taken cost a point)
  if (late) return tellDM(mode, refusedLine(what, late));
  if (paid) await actor.modifyAdvantage(-paid.spend);
  if (b.ups) { await actor.modifyAdvantage(b.ups); gained.add(actor.uuid); }
  want(at.name, tt.name, { free: free && !spew });
  const wide = spew ?? planSpread(item, at, tt);   // who else it takes in: a Breath's fire, a Spread weapon's shot (#178)
  if (spew) setAside(at.id, spew.aside);
  const words = { outnumber: a.outnumber ?? null, vehicle: { moving: a.moving, called: a.called, part: a.part } };   // the DM's, for the odds
  const beside = !!(paid || pay || a.keeps);   // not its own Action: an Oops! that touches that one leaves this alone (fight-oops.js)
  const ctx = { skipDialog: true, targets: [targetFor(tt)], ...(wide ? { malusArea: wide.mark } : {}), fields: { modifier: a.modifier + b.modifier + (grp?.info.bonus ?? 0), rollMode: "publicroll" },
    ...(a.minus ? { malusMinus: a.minus } : {}),   // the line's penalties in that number (limits.js)
    ...(grp ? { malusGroup: grp.info } : {}),   // panel.js's wrapper of setupWeapon reads it: no -20 for this shot
    ...(item.type === "weapon" ? { malusWords: words } : {}),   // and these: it works the odds out before the line below can
    ...(pay ? furiousContext(pay) : {}), ...(beside ? { malusBeside: true } : {}),
    ...(second ? { appendTitle: ` (${localized("SHEET.Offhand", "Offhand")})`, dualWieldOffhand: true, ...(second.first.roll != null ? { offhandReverse: second.first.roll } : {}) } : {}) };
  // the system's own refusals (an arm that cannot be used, no ammunition, a status's dialog script) end the setup with
  // no test and only an error on that window's screen: the DM is told what it said, never left with silence
  const notes = [], N = globalThis.ui?.notifications, was = N?.error;
  if (was) N.error = function (m, ...rest) { try { notes.push(strip(String(m?.message ?? m))); } catch {} return was.call(this, m, ...rest); };
  let test;
  const setup = () => (spew ? setupSpew(actor, item, ctx) : setupAttack(actor, item, ctx));
  try { test = pay ? await paidFor(at, pay, setup) : await setup(); }
  finally { if (was) N.error = was; }
  if (!test) {
    if (paid) await actor.modifyAdvantage(paid.spend);   // never made: what it paid goes back
    return tellDM(mode, refusedLine(what, `the system made no roll for ${at.name}'s ${item.name}${notes.length ? ` ("${notes.join('"; "')}")` : ""}.`));
  }
  if (second) {   // spent once the system made its roll; as the card's Dual Wield button, the "dualwielder" effect (-10 to
    second.first.used = true;   // its defences until its next Turn)
    try { if (!actor.hasSystemEffect?.("dualwielder")) await actor.addSystemEffect?.("dualwielder"); } catch (e) { console.warn("Malus fight | Dual Wielder effect", e); }
  } else if (own && !paid) noteActed(scene, at.id);   // (one it paid for takes no Action)
  markArea(test, wide?.mark);
  if (beside && test.preData) (test.preData.options ??= {}).malusBeside = true;   // (where the system did not keep it)
  forced(test);
  afterSetup(test, { group: grp?.info ?? null, ...words });   // Shooting into Melee's -20 or the group's marks; a blow's outnumbering, or how it meets a vehicle
  await test?.roll();
  return test;
}
// A spell that is a Breath attack, cast by an NPC (magic.js, #178): rolled like its own, with no Advantage paid. b:
// breathOfSpell's (fight-area-engine.js). -> {test} | {error}
export async function breathe(at, tt, b) {
  const actor = at?.actor, plan = actor && tt?.actor ? planBreath(at, tt, b) : { why: "no caster or target token." };
  if (plan.why) return { error: plan.why };
  await clearStaleOppose(actor);
  setAside(at.id, plan.aside);
  want(at.name, tt.name, {});
  const test = await setupSpew(actor, breathItem(actor, b), { skipDialog: true, targets: [targetFor(tt)], malusArea: plan.mark, fields: { rollMode: "publicroll" } });
  if (!test) return { error: `the system made no roll for ${at.name}'s ${b.name}.` };
  markArea(test, plan.mark);
  forced(test);
  afterSetup(test, {});
  await test.roll();
  return { test };
}
// a player's: the table says who is in it (their window must not know who is hidden there) -> {why} | {mark}
export function breathPlan(at, tt, b) {
  const plan = at?.actor && tt?.actor ? planBreath(at, tt, b) : { why: "Its caster or its target is not on that map any more." };
  if (plan.why || b.look) return { why: plan.why ?? null };   // look: only whether it could be made
  setAside(at.id, plan.aside);
  want(at.name, tt.name, {});
  return { mark: plan.mark };
}
// their window: the roll's own dialog, at everyone the table said -> the test, not rolled yet, or null
export async function breathRoll(actor, b, mark, scene) {
  const first = scene?.tokens?.get?.(mark.first);
  if (!first) return null;
  const test = await setupSpew(actor, breathItem(actor, b), { targets: [targetFor(first)], malusArea: mark });
  markArea(test, mark);
  if (test) afterSetup(test, {});
  return test ?? null;
}
// a Tongue's reach is in its name's brackets (Core p. 343)
const isTongue = (item) => /^tongue\b/i.test(item?.name ?? "") && tongueRange(item.name) !== null;
function tooFar(at, tt, item) {
  const reach = tongueRange(item.name), yards = globalThis.MalusNPC?.apart ? globalThis.MalusNPC.apart(at, tt).yards : null;
  return yards !== null && yards > reach + 0.5 ? `${tt.name} is ${Math.round(yards)} yards away, and its tongue reaches ${reach}.` : null;
}

// A touch spell on an unwilling target in a fight (Core p. 236): the caster's Opposed Melee (Brawling) Test, rolled by the
// engine like any NPC attack (a PC target defends by their own choice); settle() hands its result to magic.js by
// touchId and applies no damage. The caster's own unarmed attack if it has one, else the system's Unarmed item.
// -> the test, or {error}
export async function touchAttack(casterTok, targetTok, touchId) {
  const actor = casterTok?.actor;
  if (!actor || !targetTok?.actor) return { error: "no caster or target token" };
  const isUnarmed = (i) => i.type === "weapon" && (lc(i.system?.weaponGroup?.value) === "brawling" || /^unarmed$/i.test(i.name));
  let item = [...(actor.itemTypes?.weapon ?? [])].find(isUnarmed) ?? null;
  if (!item) {
    const src = config().systemItems?.unarmed;
    if (!src) return { error: "the system has no Unarmed item to roll the touch with" };
    item = new globalThis.Item.implementation(globalThis.foundry.utils.deepClone(src), { parent: actor });
  }
  await clearStaleOppose(actor);
  want(casterTok.name, targetTok.name, { touch: touchId });
  const ctx = { skipDialog: true, targets: [targetFor(targetTok)], fields: { rollMode: "publicroll" } };
  const test = await actor.setupWeapon(item, ctx);
  if (!test) return { error: `the system made no Brawling roll for ${casterTok.name}` };
  forced(test);
  await test.roll();
  return test;
}
