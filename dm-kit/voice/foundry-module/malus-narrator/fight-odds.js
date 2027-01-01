// Fights by code (fight.js), a part: What a roll counts before it is made: shots at the Engaged and into a melee, the off-hand, Ranged groups, a vehicle's Size, outnumbering (afterSetup).
// fight.js holds the map of the parts and passes on what other files import.
import { outnumberText } from "./npc-rules.js";   // outnumbering by code (#85 Build 2)
import { vehicleShot } from "./sky-engine.js";                  // a shot at a vehicle counts its Size by the books (#118)
import { weaponFacts, offhandFix, heldModifier } from "./two-weapon-engine.js";   // two-weapon fighting (#122)
import { aimAtAll, isSpewed, spreadWords } from "./fight-area.js";   // a Breath, a Spread weapon (#178)
import { DUAL_FLAG, thisTurn, dualName } from "./fight-chain.js";
import { firstName, attackTarget } from "./fight-lines.js";
import { bandAt } from "./ranges-engine.js";
import { HELD_ADVANTAGE, LOW_LINE } from "./limits-engine.js";   // taken back, it is no penalty for the -30 limit (#156)
import { attackWeapon, groupBonus, MELEE_SHOT } from "./fight-rules.js";
import { blowOdds, shotOdds } from "./fight-vehicle.js";
import { isRanged, hasPistol, engagedOn, engagedTokens, tokenOf, isPCActor, playersScene, isDown, MACHINE, localized, MOD, advOf, config, G, tokenDoc,
  engineRunning, isVehicle, isOut } from "./fight-table.js";
import { oopsOdds } from "./fight-oops.js";
import { shotRefusal, refusedLine, outNoPart } from "./fight-words.js";

// May this fighter not shoot this weapon now? -> the names it is Engaged with (an empty list when only the status
// says so), or null when it may. A weapon with Pistol always may. Also when the status alone is on the actor
// (a pass not run yet): the system's own dialog would abort that roll, and an aborted setup must never be reached.
export function shotBlocked(td, item, actor = td?.actor) {
  if (!isRanged(item) || hasPistol(item)) return null;
  const has = !!(actor?.statuses?.has?.("engaged") || actor?.hasCondition?.("engaged"));
  const names = engagedOn() && td ? engagedTokens(td).map((o) => o.name) : [];
  return names.length || has ? names : null;
}
// May this foe not strike that one from where it stands (#197)? -> null when it may, else {yards, why, left} (npc.js
// reachGap, moveLeft). over: the DM's word that the blow goes over or through what stands between them
export function outOfReach(at, tt, item, { over = false } = {}) {
  if (isRanged(item)) return null;
  try {
    const N = globalThis.MalusNPC, gap = N?.reachGap?.(at, tt) ?? null;
    return !gap || (over && gap.why !== "far") ? null : { ...gap, left: N.moveLeft(at) };
  } catch (e) { console.warn("Malus fight | reach", e); return null; }
}
// the same for a PC's actor on the players' map (panel.js: no gold button, no roll)
export const shotBlockedFor = (actor, item) => shotBlocked(tokenOf(actor), item, actor);
// A shot at a foe the shooter is Engaged with (a Pistol's, Core p. 161): the target may oppose it with a Melee skill
export function closeShot(item, shooterTokenId, td) {
  if (!isRanged(item) || !shooterTokenId || !td || !engagedOn()) return false;
  return engagedTokens(td).some((o) => o.id === shooterTokenId);
}
// Was it shot at Point Blank (Range / 10, Core p. 297)? The system's dialog says which band a weapon's shot at its target
// was in. Where it found none (a Ranged trait, whose yards are in its name; a shot rolled from the sheet at nobody), the
// yards between the two are read (#155).
export function pointBlank(test, shooterTokenId, td) {
  const item = test?.item, band = test?.preData?.options?.rangeBand;
  if (!isRanged(item)) return false;
  if (band) return band === "pb";
  const by = td?.parent?.tokens?.get?.(shooterTokenId);
  if (!by) return false;
  try {
    const yards = globalThis.MalusNPC?.apart?.(by, td)?.yards;
    if (item.type === "trait") return yards <= Number(String(item.name ?? "").match(/^ranged\b.*\((\d+)\)/i)?.[1]) / 10;
    return bandAt(item.system?.range?.bands, yards) === "pb";
  } catch (e) { console.warn("Malus fight | Point Blank", e); return false; }
}
// how an attack came at this token, for what may oppose it (fight-rules.js defencesAgainst)
export const howAt = (test, attackerTokenId, td) => ({ ranged: isRanged(test?.item), close: closeShot(test?.item, attackerTokenId, td), pointBlank: pointBlank(test, attackerTokenId, td) });
// "> Test for <PC>: Attack on <token>" for a PC who may not shoot: the line to the DM, or null. Nothing is offered in
// the player's window (panel.js reads shotBlockedFor there).
export function testShotRefusal(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*Test\s+for\s+([^:]+?)\s*:\s*(.+)$/i);
  if (!m) return null;
  const [head] = m[2].split(/\s*[,;]\s*(?![^()]*\))/);
  const { name, on } = attackTarget(head);
  if (!on) return null;
  const scene = (() => { try { return playersScene(); } catch { return null; } })();
  if (!scene) return null;
  const toks = scene.tokens?.contents ?? [...(scene.tokens ?? [])];
  const out = [];
  for (const n of String(m[1]).split(/\s*(?:,|&|\band\b)\s*/i).map((x) => x.trim()).filter(Boolean)) {
    const td = toks.find((t) => isPCActor(t.actor) && firstName(t.name) === firstName(n));
    if (isOut(td)) return refusedLine(String(line).trim().replace(/\*+/g, ""), outNoPart(td.name));   // (#138; their button says the same)
    const item = td ? attackWeapon(td.actor, name) : null;
    const names = td && item ? shotBlocked(td, item) : null;
    if (names) out.push(`${shotRefusal(td.name, names)} (${item.name} has no Pistol.)`);
  }
  return out.length ? refusedLine(String(line).trim().replace(/\*+/g, ""), `${out.join(" ")} Nothing was offered to the player.`) : null;
}
// those Engaged with the target (npc.js's record: a melee attack this Round or last, still in reach), the shooter left out
export function meleeOthers(td, shooterTokenId = null) {
  let all = [];
  try { all = globalThis.MalusNPC?.engagedWith?.(td) ?? []; } catch (e) { console.warn("Malus fight | Engaged", e); }
  return all.filter((o) => o?.id && o.id !== shooterTokenId && o.id !== td?.id && !isDown(o)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
}
// one of them at random, rolled in the open (no 3D dice: a covered Gamemaster window never draws them, #52)
export async function pickOne(list, why) {
  if (list.length <= 1) return { pick: list[0] ?? null, die: null };
  const r = await new globalThis.Roll(`1d${list.length}`).evaluate({ allowInteractive: false });
  const k = Math.min(list.length, Math.max(1, Number(r.total) || 1));
  try { await globalThis.ChatMessage.create({ content: `<p><b>${why}</b>: 1d${list.length} = ${k}, ${list[k - 1].name}.</p>`, flags: MACHINE }); } catch {}
  return { pick: list[k - 1], die: `1d${list.length}: ${k}` };
}
// Shooting into a Group for a "group" line: the target and those Engaged with it are the group; the one it is shot at is
// rolled now, before the roll (the book: "any successful hits are randomised between all likely targets").
// -> {token, info: {bonus, n, of, pick, die}}
export async function groupShot(tt, shooterTokenId) {
  const all = [tt, ...meleeOthers(tt, shooterTokenId)];
  const { pick, die } = await pickOne(all, `Shooting into a Group: which of ${all.map((t) => t.name).join(", ")} the shot is at`);
  return { token: pick ?? tt, info: { bonus: groupBonus(all.length), n: all.length, of: all.map((t) => t.name).join(", "), pick: (pick ?? tt).name, die } };
}
// The system's -20 taken back out of a test: its line on the card's list of modifiers goes too ("Target engaged in
// melee (-20 Modifier)"), and the card's Modifier figure, so the card does not name a -20 the roll never had
// (PC step 2026-12-14: the target was right, the list still showed the line).
export function unsayEngaged(test, m) {
  const key = "EFFECT.ShootingAtEngagedTarget", loc = globalThis.game?.i18n?.localize?.(key);
  unsayLine(test, loc && loc !== key ? loc : "Target engaged in melee", m);
}
// A stray shot's target number is the first shot's without the -20: its card lists that shot's modifiers, not what the system
// worked out for the one it hits (#129)
export function strayCard(test, first, engaged) {
  const b = test?.context?.breakdown, was = first?.context?.breakdown;
  if (!b || !was) return;
  for (const k of ["modifier", "modifiersBreakdown", "difficulty", "characteristic"]) if (k in was) b[k] = was[k];
  unsayEngaged(test, engaged);
  const held = first?.preData?.options?.malusLimits;   // the -30 limit's own line is for the shot with the -20 in it (#156)
  if (!held?.low || held.low === held.lowAstray) return;
  unsayLine(test, LOW_LINE, held.lowAstray);
  if (held.lowAstray) sayModifier(test, held.lowAstray, LOW_LINE);
}
// A line of the system's taken off the card's list of modifiers ("<label> (N Modifier)"), its N off the card's figure
export function unsayLine(test, label, m) {
  try {
    const b = test?.context?.breakdown;
    if (!b) return;
    if (typeof b.modifier === "number") b.modifier -= Number(m) || 0;
    if (!label || typeof b.modifiersBreakdown !== "string" || !b.modifiersBreakdown.includes(label)) return;
    const esc = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    b.modifiersBreakdown = b.modifiersBreakdown
      .replace(new RegExp(`(?:&#8226;|&bull;|\u2022)?\\s*${esc}\\s*\\([^)]*\\)\\s*(?:<br\\s*/?>|\\n)?`), "")
      .replace(/<(p|li|div)>\s*<\/\1>/g, "");
  } catch (e) { console.warn("Malus fight | the card's list of modifiers", e); }
}
// A modifier code adds after the system set the test up, named on the card's list like the system's own lines
export function sayModifier(test, n, label) {
  try {
    const b = test?.context?.breakdown;
    if (!b) return;
    if (typeof b.modifier === "number") b.modifier += Number(n) || 0;
    if (typeof b.modifiersBreakdown !== "string") return;
    const had = b.modifiersBreakdown, bullet = /&#8226;|&bull;|\u2022/.exec(had)?.[0] ?? "", br = !had || /<br/i.test(had) ? "<br>" : "\n";
    b.modifiersBreakdown = `${had}${had && !/(?:<br\s*\/?>|\n)\s*$/.test(had) ? br : ""}${bullet ? `${bullet} ` : ""}${label} (${n >= 0 ? "+" : ""}${n} Modifier)${br}`;
  } catch (e) { console.warn("Malus fight | the card's list of modifiers", e); }
}
// Two-weapon fighting (#122, two-weapon-engine.js): an attack with a Defensive Parry weapon in the secondary hand takes
// the -20 (less Ambidextrous) the book gives every off-hand attack (Core pp. 162, 296); WFRP4e 10.1.2 leaves it off.
// A parry with it is the system's own, as the book has it. Once a test (the mark malusOffhand stays in its options).
// Every weapon test set up passes here (afterSetup, from panel.js's wrapper of setupWeapon): a sheet roll, a gold
// button, an NPC's line, the engine's defences. -> what it added (0 or less)
export function offhandOdds(test) {
  try {
    const o = test?.preData?.options;
    if (!o || o.malusOffhand != null || test.item?.type !== "weapon") return 0;
    const defending = !!(test.context?.defending || test.actor?.isOpposing);
    const n = offhandFix({ ...weaponFacts(test.item, test.actor), defending, second: !!o.dualWieldOffhand });   // one runed weapon's second strike too (#179)
    o.malusOffhand = n;
    if (!n) return 0;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) + n;
    sayModifier(test, n, `${localized("SHEET.Offhand", "Offhand")} (Core p. 162)`);
    return n;
  } catch (e) { console.warn("Malus fight | off-hand", e); return 0; }
}
// Dual Wielder's second strike (Core p. 136, #122): "no Advantage ... unless both attacks hit", so its roll leaves out
// the Advantage the first strike gave (the flag dualStrike put on the attacker's actor), in every window. Once a test.
export function heldOdds(test) {
  try {
    const o = test?.preData?.options;
    if (!o?.dualWieldOffhand || o.malusHeld != null) return 0;
    const first = test.actor?.flags?.[MOD]?.[DUAL_FLAG];
    const n = thisTurn(first) ? heldModifier({ gained: first.gained, now: advOf(test.actor) }) : 0;
    o.malusHeld = n;
    if (!n) return 0;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) + n;
    sayModifier(test, n, `${dualName()}: ${HELD_ADVANTAGE}`);
    return n;
  } catch (e) { console.warn("Malus fight | Dual Wielder's held Advantage", e); return 0; }
}
const CHARS = { ws: "Weapon Skill", bs: "Ballistic Skill", s: "Strength", t: "Toughness", i: "Initiative", ag: "Agility",
  dex: "Dexterity", int: "Intelligence", wp: "Willpower", fel: "Fellowship" };
const charName = (k) => localized(config().characteristics?.[k], CHARS[k] ?? k);
// A ranged weapon shot with no skill for it (Core p. 297, #118; ranged-skill.js): WFRP4e 10.1.2 rolls it on Ballistic Skill,
// but its dialog's default leaves "ws" on the test, so the card says "25 (Weapon Skill)" beside a target worked out from
// Ballistic Skill 45. The words are put right in every window; the target needs nothing. -> true when it was
export function rangedLabel(test) {
  try {
    const pd = test?.preData;
    if (pd?.characteristic !== "ws" || test.item?.type !== "weapon" || !isRanged(test.item) || test.item.system?.getSkillToUse?.(test.actor)) return false;
    pd.characteristic = "bs";
    const b = test.context?.breakdown;
    if (b?.characteristic) b.characteristic = `${Number(test.actor?.system?.characteristics?.bs?.value ?? 0)} (${charName("bs")})`;
    return true;
  } catch (e) { console.warn("Malus fight | a shot's characteristic on its card", e); return false; }
}
// the words WFRP4e 10.1.2 gives a target's Size on the card, whichever of the two it used: a shot's own line, or "larger"
// for a shooter smaller than an Average target
function sizeWords(actor) {
  const i = G()?.i18n, k = "CHAT.TestModifiers.", size = config().actorSizes?.[actor?.system?.details?.size?.value];
  return [size ? i?.format?.(`${k}ShootingSizeModifier`, { size }) : null, i?.localize?.(`${k}AttackingLarger`)].filter((t) => t && !t.startsWith(k));
}
// A shot at a vehicle (#118): WFRP4e 10.1.2 works a vehicle's Size out from its sheet's Length on a scale of its own (up to
// 10 Tiny, as a Gyrocopter's 5 yards; 21 to 35, the default, Average). The books give it a Size: a Dwarfs craft
// by its length (Core p. 162's heights; the Dwarfs book's table), any other vehicle Large (Enemy in Shadows Companion),
// sky-engine.js vehicleShot. The system's own figure (options.sizeModifier; none when it gave 0) is taken back, its line
// leaves the card's list and the book's goes on. The book's figure takes its place in the options: a hit only Size made is
// at +0 SL (Core p. 162), which the system reads from there. Every window, once a test (the mark malusSize). -> what it added
export function vehicleOdds(test) {
  try {
    const o = test?.preData?.options;
    if (!o || o.malusSize != null || !isRanged(test.item)) return 0;   // Size counts for shooting (Core p. 162)
    const td = tokenDoc(test.context?.targets?.[0]);
    if (!isVehicle(td?.actor)) return 0;
    const shot = vehicleShot({ name: vehicleNames(td) });
    o.malusSize = resize(test, td.actor, shot.mod, shot.label);
    return o.malusSize;
  } catch (e) { console.warn("Malus fight | a vehicle's Size", e); return 0; }
}
// the names a vehicle's sheet goes by (sky.js), for the Size and the rules the books give it
export function vehicleNames(td) {
  let names = null;
  try { names = globalThis.MalusSky?.vehicleNames?.(td) ?? null; } catch {}
  return names ?? [td?.actor?.name, td?.name].filter(Boolean).join(" / ");
}
// the system's Size figure taken out of a test (its line off the card) and the book's put in, unless they are the same
// (a card already right is left as it is) -> what changed
export function resize(test, actor, mod, label) {
  const o = test.preData.options, had = Number(o.sizeModifier) || 0, n = mod - had;
  if (!n) return 0;
  o.sizeModifier = mod;
  test.preData.testModifier = (Number(test.preData.testModifier) || 0) + n;
  if (mod) sayModifier(test, mod, label);
  if (had) unsayLine(test, sizeWords(actor).find((t) => test.context?.breakdown?.modifiersBreakdown?.includes?.(t)) ?? null, had);
  return n;
}
// Flight (Core, the Flight trait; mounts and skycraft #111 Build 3, sky.js): a shot at a flier counts one range band
// further, and a flier's own shot is -20. Once a test (the mark malusFlight stays in its options). One band past
// Extreme cannot reach: the shooter is told, the roll is the player's.
function flightOdds(test) {
  const o = test.preData.options;
  if (o.malusFlight) return;
  o.malusFlight = true;
  let r = null;
  try { r = globalThis.MalusSky?.shotMods?.(test); } catch (e) { console.warn("Malus fight | Flight", e); }
  if (!r) return;
  for (const m of r.mods) {
    if (!m.n) continue;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) + m.n;
    sayModifier(test, m.n, m.label);
  }
  if (r.past) { try { globalThis.ui?.notifications?.warn?.(globalThis.MalusSky.lines.past); } catch {} }
}
// Outnumbering (Core p. 162; #85 Build 2, Dustin's decisions 4 and 6): every melee attack at a target in a fight gets
// +20 for 2 to 1 and +40 for 3 to 1, counted from the Engaged record (engaged.js outnumberFor; the attacker counts
// itself when it is just joining). said: the DM's word on the line ({bonus, ratio}), which replaces the count.
// Once a test: the mark malusOutnumber stays in its options. A broken or missing record means no bonus.
function meleeOdds(test, said = null) {
  const o = test.preData.options;
  if (o.malusOutnumber) return null;
  if (test.context?.defending || test.actor?.isOpposing) return null;   // a defence rolled with a weapon is no attack
  const td = tokenDoc(test.context?.targets?.[0]);
  if (!td) return null;
  let out = null;
  if (said) out = { bonus: Number(said.bonus) || 0, ratio: Number(said.ratio) || 0, said: true };
  else {
    const me = td.parent?.tokens?.get?.(test.context?.speaker?.token) ?? null;
    let r = null;
    try { r = globalThis.MalusNPC?.outnumberFor?.(td, me) ?? null; } catch (e) { console.warn("Malus fight | outnumbering", e); }
    if (!r?.bonus) return null;
    out = { bonus: r.bonus, ratio: r.ratio };
  }
  if (out.bonus) {
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) + out.bonus;
    sayModifier(test, out.bonus, out.ratio ? `Outnumbering ${outnumberText(out)}` : "Outnumbering");
  }
  o.malusOutnumber = out;
  return { outnumber: out };
}
export const straying = new Set();   // weapon uuids whose stray shot is being set up (afterSetup leaves those be)
// Every ranged test the engine resolves, after the system set it up and before it is rolled (npcAttack, and panel.js for a
// PC's gold button or sheet roll): the -20 for a target Engaged with someone else, unless the system already gave it
// (its own "engaged" status), or the shooter took Shooting into a Group (group: the info groupShot gave).
// vehicle: the DM's words on a vehicle attacked, {moving, called, part} (fight-lines.js).
export function afterSetup(test, { group = null, outnumber = null, vehicle = {} } = {}) {
  offhandOdds(test);   // the off-hand -20 the system leaves off an attack (#122): in every window, the engine on or not
  oopsOdds(test);      // the -10 of an Oops! last Round (#199)
  heldOdds(test);      // a second strike's roll without the first strike's Advantage (#122)
  rangedLabel(test);   // a shot with no skill for it says Ballistic Skill on its card, as it is rolled (#118)
  aimAtAll(test);      // an attack at several was set up at one of them: the others come in (#178)
  spreadWords(test);   // a Spread weapon's Damage by range (#178)
  vehicleOdds(test);   // a shot at a vehicle counts its Size by the books, not the system's (#118)
  blowOdds(test, vehicle);   // a blow at one: how the books resolve it, kept on the test (#129)
  try {
    const o = test?.preData?.options;
    if (!o || !engineRunning() || straying.has(test.item?.uuid)) return null;
    if (!isRanged(test.item)) return isSpewed(test) ? null : meleeOdds(test, outnumber);   // a Breath is no blow in melee (#178)
    flightOdds(test);
    shotOdds(test, vehicle);   // a shot at a part of a cart, or at someone aboard one (#131)
    if (group) {   // Shooting into a Group: no -20, the system's own (its "engaged" status) taken back too
      // (the line's own malusGroup is already in the options when the system made the test, so it is not what says
      // the -20 was taken back: engagedModifier at 0 is. PC step 2026-12-14: the system's -20 stayed on a group shot.)
      if (o.engagedModifier) { test.preData.testModifier = (Number(test.preData.testModifier) || 0) - Number(o.engagedModifier); unsayEngaged(test, o.engagedModifier); o.engagedModifier = 0; }
      o.malusGroup = group;
      return { group };
    }
    if (o.malusGroup) return null;
    const td = tokenDoc(test.context?.targets?.[0]);
    const others = td ? meleeOthers(td, test.context?.speaker?.token ?? null) : [];
    if (o.engagedModifier) {
      // the system's own -20 (the target carries the Engaged status, #85) stands when someone else is in that melee.
      // When the target is Engaged with nobody but the shooter there is no one else to hit (a Pistol at its own
      // opponent, Core p. 161): the -20 is taken back out, and no stray shot can follow.
      if (td && !others.length && !o.malusMelee) {
        test.preData.testModifier = (Number(test.preData.testModifier) || 0) - Number(o.engagedModifier);
        unsayEngaged(test, o.engagedModifier);
        o.engagedModifier = 0;
        return { lone: true };
      }
      return null;
    }
    if (!others.length) return null;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) + MELEE_SHOT;
    o.engagedModifier = MELEE_SHOT;
    o.malusMelee = true;   // code's own -20, not the system's
    return { others: others.map((t) => t.name) };
  } catch (e) { console.warn("Malus fight | into melee", e); return null; }
}
