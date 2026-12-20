// Malus fights by code (2026-11-21, issue #32, brief project-files/briefs/fights-by-code.md).
// In a fight the DM tells the story and picks what the NPCs do; it never works out or applies a number.
// Every attack is resolved by the WFRP4e system's own opposed test in Foundry and applied once, here, and
// the DM gets one line that says what happened (kind "roll" to the bridge, like combat.js).
//
// What runs where:
//   - The table GM's client (the active GM login that isn't "Claude", as combat.js) is the engine. It reads
//     the DM's replies for "> Attack:" and "> Damage:" lines, rolls NPC attacks and NPC defences, applies
//     each opposed result once (actor.applyDamage, the system's own route), rolls the Critical Wounds and
//     Oops! the system calls for, moves Advantage by the rules, and tells the DM.
//   - Every client: the guard on "wfrp4e:applyDamage" refuses a second application of a result the engine
//     owns (the Apply Damage button on the opposed card and its right-click entries), and a player's panel
//     shows their PC's Defend and Hit choices (fightOffers(), drawn by panel.js).
// How WFRP4e 10.1.2 does it (read from the system's code at the 10.1.2 tag; the PC probe confirms it):
//   an attack rolled with targets makes one "handler" chat message per target and flags the target actor
//   (flags.oppose). Whatever test that actor rolls next is its defence; the system then posts an "opposed"
//   result message (system.opposedTest, system.handlerId). Nothing is applied until someone calls
//   actor.applyDamage(damage, {opposedTest}); the card's button and right-click menu are the only callers.
//   The system changes no Advantage after an opposed test, rolls no Critical Wound (it only shows a link)
//   and sets no Prone at 0 Wounds; it clears Advantage when a combat ends.
// The decisions: Rule Zero (a PC's player picks and rolls their defence; the engine never does), dice open,
// no Condition without a rule, Up in Arms crits/Bleeding/Shields and stat blocks as the system has them.
// Pure parts are exported and tested in tools/test/fight.test.mjs. Campaign-neutral: no campaign, PC or
// player name in this file.
import { setTimeout, setInterval, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { pcOf, playersOf, claimUserOf, isPlayCopy } from "./party.js";
import { sceneSpace, modeOfSpace } from "./space.js";
import { take as takeWindow } from "./taken.js";            // one mark per test window, shared with round-end.js (#75)
import { condsOf, raised, loseAllAdvantage } from "./round-end-engine.js";
import { outnumberWord, outnumberText } from "./npc-rules.js";   // outnumbering by code (#85 Build 2)
import { isFight } from "./rounds-engine.js";                 // the round counter (#75 Build 2) is no fight: the engine stays off
import { tellPlayer } from "./options.js";                    // the spend reminders (#99): a PC's death to its player's window
import { PASSED, lateSpend, lateFact, spendKind, markLanded } from "./late-spend.js";   // a Fortune spend after the hit landed (#105)
import { routineWhy, condKey, blowData, stopNote, waitedLine, wakeLine, withNote, combatRefused, BEAT_MS, RUN_WAIT_MS, sheetCase, sheetFoe, sheetFact } from "./blows-engine.js";   // routine blows told by code (#88), the sheet-rolled attack kept (#88 Build 2)
import { weaponFacts, offhandBook, offhandFix, secondRoll, secondOpen, secondNote, secondAfter, heldModifier, advantageBack, secondRefusal } from "./two-weapon-engine.js";   // two-weapon fighting (#122)
import { isThrown, blastRating, unusedBlast, isIncendiary, hasDamage, ablazeOnly, ablazeOf, fireFacts, fireWords, scatterLanding, backOff, keepInside, caught } from "./blast-engine.js";   // scatter #120, Blast #121
import { vehicleShot, sizeLine } from "./sky-engine.js";        // a shot at a vehicle counts its Size by the books (#118)

const MOD = "malus-narrator";
const MACHINE = { [MOD]: { machine: true } };   // a post no person typed: never forwarded to the DM as table chat
const BRIDGE = "http://127.0.0.1:30777";
export const BUILD = "fights-by-code 2026-12-20 scatter #120 (a missed throw, Bombs too: its dice in the open, half the distance at most, where it landed in the line) and Blast #121 (everyone within its yards hit, the thrower too, an Incendiary's 1+SL Ablaze, its hit no damage of its own), skycraft slips #118 (a shot at a vehicle counts its Size by the books, an NPC's ranged weapon needs its Specialisation, a Crossbow or thrown weapon on Ballistic Skill), two-weapon #122 (an off-hand Defensive Parry weapon's attack takes the -20, defences offered at their off-hand target, Dual Wielder's second strike told and taken by line, rolled without the first strike's Advantage), misfires #119 (the shooter's primary arm hit, one weapon off the sheet, a PC's misfire waits for Fortune), Surprise #123 (the melee +20 the system's alone, none on shots, a missed shot ends it), nemesis Fortune #98 B2 (a lost defence held for the DM), magic #93 B1 (a spell's harm, a touch's Opposed Test, the three magic lines in a run), routine blows #88 (a result goes with its facts, a reply's fight lines play in the order written; B2: an attack rolled from the sheet at no target kept as the attack on the one foe it could be at), Engaged status #85 (Build 2: outnumbering +20 and +40 by code, -1 Advantage for ending a Round outnumbered; no bow from a melee, the opposed Pistol shot, a setup the system refuses is told, a -20 taken back leaves the card's list), falls by code (Core p. 166), Deathblow and Shooting into Melee on, a shot's look for the test, effects hook, away PCs, reloads, Advantage on Conditions, crit test names its roller, spend reminders #99 (Give me a moment), held hit #103, late spend #105";   // the probe prints it: a window not reloaded since the push shows the old one
export const TAG = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.]";
export const REROLL_MS = 15000;    // a PC who holds Fortune may reroll a lost defence before the hit lands
export const DEAR_MS = 30000;      // a Critical Wound or 0 Wounds is coming: a little longer (CLAUDE.md "Fortune, Resolve...")
export const MOMENT_MS = 120000;   // "Give me a moment" on a held hit: 2 minutes from the click, once (#99, Dustin's answer 4)
const WANT_MS = 10 * 60 * 1000;    // a "defend:" or "free" word in the DM's line holds this long
const YOUNG_MS = 60000;            // the guard holds a fresh result this long while the engine works on it
const CRIT_WAIT_MS = 4000;         // a Critical Wound's item is waited for this long (its own test may be open)
const CRIT_TAKE_MS = 1500;         // a player's window says it took a PC's Critical Wound within this

// ====================================================================== pure parts
const lc = (s) => String(s ?? "").trim().toLowerCase();
export const normName = (s) => lc(s).replace(/[*_`"“”]/g, "").replace(/^the\s+/, "").replace(/\s+/g, " ").trim();
export const firstName = (s) => normName(s).replace(/\s*\(tutorial\)$/, "").split(/[\s(]+/)[0] ?? "";
const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n)}`;
export const strip = (html) => String(html ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'")
  .replace(/&quot;/g, '"').replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/\s+/g, " ").trim();

// Hit locations as the DM writes them -> the system's keys.
const LOCS = [["head", "head"], ["left arm", "lArm"], ["right arm", "rArm"], ["body", "body"], ["chest", "body"], ["torso", "body"],
  ["left leg", "lLeg"], ["right leg", "rLeg"], ["roll", "roll"], ["random", "roll"]];
const LOC_NAMES = { head: "head", lArm: "left arm", rArm: "right arm", body: "body", lLeg: "left leg", rLeg: "right leg" };
export function locationKey(word) {
  const w = lc(word).replace(/^(?:to|in|on|at)\s+/, "").replace(/^the\s+/, "").replace(/\s+(?:hit|location)$/, "");
  return LOCS.find(([k]) => w === k)?.[1] ?? null;
}
// a four-legged creature's sheet (the Up in Arms "quadruped" hit table) keeps the two-legged keys: its arms are front legs
const QUAD_NAMES = { lArm: "front left leg", rArm: "front right leg", lLeg: "back left leg", rLeg: "back right leg" };
const fourLegged = (actor) => actor?.system?.details?.hitLocationTable?.value === "quadruped";
export const locationName = (key, actor = null) => (fourLegged(actor) ? QUAD_NAMES[key] : null) ?? LOC_NAMES[key] ?? String(key ?? "").replace(/([A-Z])/g, " $1").toLowerCase().trim();

// "> Attack: <NPC token> on <target token>[, <weapon>][, +/-N reason][, free][, charge][, group][, second strike]"
// "group": the shooter does not care whom the shot hits (Shooting into a Group in place of Shooting into Melee, Core p. 162)
// "second strike": Dual Wielder's strike with the secondary hand's weapon after a hit (Core p. 136, #122)
const GROUP_WORD = /^(?:(?:shoots?\s+)?into\s+(?:the|a)\s+)?(?:group|melee\s+group|crowd)$/i;
const SECOND_WORD = /^(?:(?:a|the|its|his|her|their)\s+)?(?:second\s+strike|dual[\s-]*wield(?:er|ing)?(?:\s+strike)?|off[\s-]*hand\s+strike)$/i;
export function parseAttackLine(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*Attack\s*:\s*(.+?)\s+on\s+(.+)$/i);
  if (!m) return null;
  const [target, ...parts] = m[2].split(/\s*[,;]\s*(?![^()]*\))/);
  const a = { attacker: m[1].trim(), target: target.trim(), weapon: null, modifier: 0, notes: [], free: false, charge: false, group: false, outnumber: null, second: false };
  if (!a.attacker || !a.target) return null;
  for (let p of parts) {
    p = p.replace(/[−–]/g, "-").trim();
    if (!p) continue;
    let mm;
    const odds = outnumberWord(p);   // the DM's word on outnumbering replaces code's count (#85 Build 2)
    if (odds) { a.outnumber = odds; continue; }
    if (/^(?:a\s+)?free(?:\s+attack)?$/i.test(p)) a.free = true;
    else if (GROUP_WORD.test(p)) a.group = true;
    else if (SECOND_WORD.test(p)) a.second = true;
    else if (/^charg(?:e|es|ed|ing)$/i.test(p)) a.charge = true;
    else if ((mm = p.match(/^([+-]\s*\d+)\s*(.*)$/))) { a.modifier += Number(mm[1].replace(/\s/g, "")); if (mm[2]) a.notes.push(mm[2]); }
    else if (!a.weapon) a.weapon = p.replace(/^(?:with|using)\s+/i, "").replace(/^(?:a|an|the|his|her|its|their)\s+/i, "");
    else a.notes.push(p);
  }
  return a;
}

// "> Damage: <token>, N[, location][, ignores armour | ignores toughness | ignores armour and toughness]"
// "> Damage: <token>, fall of N yards[, landed +S SL][, location]": a fall, which code rolls (fallCount below)
export function parseDamageLine(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*Damage\s*:\s*(.+)$/i);
  if (!m) return null;
  const parts = m[1].split(/\s*[,;]\s*/).map((s) => s.trim()).filter(Boolean);
  const who = parts.shift();
  const head = String(parts.shift() ?? "");
  const fell = fallAmount(head), n = fell ? null : head.match(/^(\d{1,3})\b/);
  if (!who || (!n && !fell)) return null;
  const d = { who, amount: n ? Number(n[1]) : 0, loc: null, ignore: null, notes: [] };
  if (fell) d.fall = { ...fell, landed: null };
  for (const p of parts) {
    const k = locationKey(p);
    if (k) { d.loc = k; continue; }
    if (/ignor|no\s+armou?r|through\s+armou?r/i.test(p)) {
      const ap = /armou?r|\bap\b/i.test(p), tb = /toughness|\btb\b/i.test(p), all = /\b(?:all|both|everything)\b/i.test(p);
      d.ignore = all || (ap && tb) ? "all" : tb ? "toughness" : "armour";
      continue;
    }
    if (FALL_WORD.test(p)) { d.fall ??= { yards: null, feet: null, landed: null }; continue; }
    const l = d.fall?.yards != null ? landedPart(p) : null;
    if (l) { d.fall.landed = l; continue; }
    d.notes.push(p);
  }
  return d;
}

// ---------------------------------------------------------------- Leaping, and Falling (Core p. 166)
// "When falling, you suffer 1d10 Damage, plus 3 Damage for every yard you fall. Any suffered Damage is reduced by your
// Toughness Bonus, but not any Armour Points you may be wearing." Someone falling on purpose may first take an Average
// (+20) Athletics Test: on a pass the fall counts as 1 yard less, plus 1 yard less per SL, and at 0 or less there is no
// Damage. Catfall (p. 134) gives the same test on any fall. "If more Wounds are suffered from a fall than your Toughness
// Bonus, you also gain the Prone Condition." The DM writes the yards and the landing's SL; code does the sums.
// "fall of 4 yards", "fell 1 yard", "a 3-yard fall", "2 yards", "fall of 12 feet" -> { yards, feet } (whole yards)
const FALL_HEAD = /^(?:a\s+)?(?:(?:fall|falls|fell|falling|fallen|drop|drops|dropped|jump(?:s|ed)?\s+down)\s+(?:of\s+)?)?(\d{1,3})[\s-]*(yards?|yds?|feet|foot|ft)\b/i;
// the words that make a line with a number a fall (never "falling rocks": harm that falls on you is no fall)
const FALL_WORD = /^(?:(?:from\s+)?(?:a|the)\s+)?(?:fall|falling|fell|fall\s+damage|falling\s+damage)$/i;
export function fallAmount(p) {
  const m = String(p ?? "").trim().match(FALL_HEAD);
  if (!m) return null;
  const n = Number(m[1]);
  return /^f/i.test(m[2]) ? { yards: Math.floor(n / 3), feet: n } : { yards: n, feet: null };
}
// "landed +2 SL", "Athletics -1 SL", "Catfall passed", "landed badly" -> { pass, sl }; null for anything else
export function landedPart(p) {
  const s = String(p ?? "").replace(/[−–]/g, "-").trim();
  if (!/^(?:landed|landing|lands|athletics|catfall)\b/i.test(s)) return null;
  const sl = s.match(/([+-])?\s*(\d+)\s*SL\b/i);
  if (/\bfail|\bbad(?:ly)?\b/i.test(s)) return { pass: false, sl: sl ? -Number(sl[2]) : 0 };
  if (sl) return sl[1] === "-" ? { pass: false, sl: -Number(sl[2]) } : { pass: true, sl: Number(sl[2]) };
  return /\b(?:pass(?:ed|es)?|success(?:ful)?|succeed(?:ed|s)?)\b/i.test(s) ? { pass: true, sl: 0 } : null;
}
// -> { yards, less, counted, formula }: formula null when it counts as 0 yards (no Damage)
export function fallCount({ yards, landed } = {}) {
  const y = Math.max(0, Number(yards) || 0);
  const less = landed?.pass ? 1 + Math.max(0, Number(landed.sl) || 0) : 0;
  const counted = Math.max(0, y - less);
  return { yards: y, less, counted, formula: counted > 0 ? `1d10 + ${3 * counted}` : null };
}
export const fallProne = ({ lost, tb, ward = false } = {}) => !ward && Number(lost) > (Number(tb) || 0);
// "Lambert fell 4 yards (Core p. 166), landed +1 SL: counted as 2 yards. Rolled 1d10 + 6: 7 + 6 = 13."
function fallText(fall) {
  const how = fall.feet != null ? `${fall.feet} feet (${fall.yards} yards)` : `${fall.yards} yard${fall.yards === 1 ? "" : "s"}`;
  const l = fall.landed;
  const land = !l ? "" : l.pass ? `, landed ${signed(l.sl)} SL: counted as ${fall.counted} yard${fall.counted === 1 ? "" : "s"}`
    : `, landed ${l.sl < 0 ? l.sl : "-0"} SL: a failed landing takes nothing off`;
  const head = `fell ${how} (Core p. 166)${land}`;
  if (!fall.counted) return `${head}${l?.pass ? ", so no damage." : ": less than a yard, so no damage."}`;
  const r = fall.roll;
  return `${head}.${r ? ` Rolled ${r.formula}: ${r.die} + ${r.add} = ${r.total}.` : ""}`;
}

// The fight words a "> Test for <PC>: Attack on <token>, ..." line may carry, one part at a time.
export function fightPart(p) {
  const s = String(p ?? "").replace(/\*+/g, "").trim();
  let m;
  if ((m = s.match(/^defend(?:s|ing)?(?:\s+with)?\s*[:=]?\s*["“]?([^"”]+?)["”]?$/i))) return { defend: m[1].trim() };
  if (/^(?:a\s+)?free(?:\s+attack)?$/i.test(s)) return { free: true };
  if (/^charg(?:e|es|ed|ing)$/i.test(s)) return { charge: true };
  if (GROUP_WORD.test(s)) return { group: true };
  const odds = outnumberWord(s);   // "outnumbering 2 to 1", "not outnumbered": the DM's ruling (#85 Build 2)
  if (odds) return { outnumber: odds };
  return null;
}
// "Attack on Bandit 2" -> { name: "Attack", on: "Bandit 2" }; no "on": { name, on: "" }
export function attackTarget(name) {
  const m = String(name ?? "").trim().match(/^(.+?)\s+(?:on|at|against)\s+(.+)$/i);
  return m ? { name: m[1].trim(), on: m[2].trim() } : { name: String(name ?? "").trim(), on: "" };
}

// The one token a name means: an exact name, else the one name that starts with it. Two of them is none.
export function tokenNamed(tokens, name) {
  const n = normName(name);
  if (!n) return null;
  const all = (tokens ?? []).filter((t) => t && normName(t.name));
  const exact = all.filter((t) => normName(t.name) === n);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const starts = all.filter((t) => normName(t.name).startsWith(n + " ") || normName(t.name).startsWith(n));
  return starts.length === 1 ? starts[0] : null;
}

// The defences that count against an attack: any against a blow; against a shot only a shield of 2 or more, unless the
// shooter is Engaged with its target (close, #85): "the target may Oppose your attack with any Melee Skill" (Core
// p. 161), so a melee weapon in hand or a melee trait counts too, never Dodge.
export const defencesAgainst = (opts, { ranged = false, close = false } = {}) => (opts ?? []).filter((o) => !ranged
  || (o.kind === "weapon" && Number(o.shield) >= 2) || (close && o.kind !== "dodge"));
// An Engaged character's shot with no Pistol (Core p. 161: "You cannot make ranged attacks whilst Engaged, unless you are
// armed with a ranged weapon that has the Pistol Quality"): why the line did nothing, and what would work.
export const shotRefusal = (who, names = []) => `${who} is Engaged with ${names.length ? names.join(", ") : "a foe"}: no ranged attack without a Pistol (Core p. 161). Disengage first, attack in melee, or "> Do: not engaged ${who}" if you rule otherwise.`;
// The weapon a PC's "Attack on <token>" rolls, as the panel's button resolves it: the named weapon, else the first one
// equipped, a Hand Weapon, the first weapon.
const ATTACK_WORDS = ["attack", "melee attack", "ranged attack"];
export function attackWeapon(actor, name) {
  const n = lc(name), weapons = [...(actor?.items ?? [])].filter((i) => i.type === "weapon");
  if (ATTACK_WORDS.includes(n)) return weapons.find((w) => w.system?.equipped?.value) ?? weapons.find((w) => w.name === "Hand Weapon") ?? weapons[0] ?? null;
  return weapons.find((i) => lc(i.name) === n) ?? null;
}

// The defence an NPC makes: the best target of Dodge and the melee weapons (or melee trait) in hand, as the
// rules let a defender choose (Core p. 159); a shield of 2 or more is the only defence against a shot
// (Shield quality, Core p. 298). `override` is the DM's "defend:" word. opts: [{id, kind, name, skill, target, shield}]
export function defenceChoice(opts, { ranged = false, close = false, override = "" } = {}) {
  const list = defencesAgainst(opts, { ranged, close });
  if (!list.length) return null;
  if (override) {
    const o = normName(override);
    const hit = list.find((x) => normName(x.name) === o) ?? list.find((x) => normName(x.skill) === o)
      ?? list.find((x) => normName(x.name).startsWith(o)) ?? list.find((x) => normName(x.skill).startsWith(o));
    if (hit) return hit;
  }
  return [...list].sort((a, b) => (Number(b.target) || 0) - (Number(a.target) || 0) || (a.kind === "dodge" ? -1 : b.kind === "dodge" ? 1 : 0))[0];
}

// What actor.applyDamage answered (its chat HTML): Wounds lost, the Critical link the system puts there at
// 0 Wounds (with the Up in Arms modifier it worked out), a Ward that saved it, or a refusal.
export function parseApplied(html) {
  const s = String(html ?? "");
  const lost = s.match(/applied-breakdown['"]\s*>\s*:?\s*(\d+)/i);
  const crit = s.match(/critical-roll["']?\s*(?:data-modifier\s*=\s*["']?(-?\d+)["']?\s*)?data-table\s*=\s*["']([^"']+)["']/i);
  const ward = /line-through/i.test(s);
  return { lost: lost ? Number(lost[1]) : null, crit: crit ? { table: crit[2], modifier: Number(crit[1] ?? 0) } : null, ward,
    refused: !lost && !ward ? strip(s) : null };
}
// "critrArm" -> "rArm"
export const locOfTable = (table) => (String(table ?? "").match(/^crit(.+)$/i)?.[1] ?? null);

// Advantage after an attack (Core pp. 164-165): the winner of an opposed test +1 and the loser loses all;
// wounding without an opposed test +1 and the wounded loses all; a miss without one changes nothing.
export function advantageMoves({ opposed, winner, wounded }) {
  if (opposed) return winner === "attacker"
    ? [{ who: "attacker", op: "add", n: 1 }, { who: "defender", op: "zero" }]
    : [{ who: "defender", op: "add", n: 1 }, { who: "attacker", op: "zero" }];
  return winner === "attacker" && wounded ? [{ who: "attacker", op: "add", n: 1 }, { who: "defender", op: "zero" }] : [];
}

// Round end (Core p. 164): each combatant who holds Advantage and gained none this round loses 1.
// So does each who ends the Round outnumbered, whatever they gained: 1 point, not one for each reason (#85 Build 2).
// list: [{id, adv, defeated, outnumbered?}], gained: Set of ids.
export function decayAtRoundEnd(list, gained) {
  return (list ?? []).filter((c) => !c.defeated && Number(c.adv) > 0 && (c.outnumbered || !gained?.has?.(c.id))).map((c) => c.id);
}
// those of them whose point went while they were outnumbered: the Round-end line names them
export const outnumberedLost = (list, lost) => (list ?? []).filter((c) => c.outnumbered && (lost ?? []).includes(c.id)).map((c) => c.id);

// Who acts next: the combatant after the current one when the attack was the current one's (its turn is not
// over yet), else the current one (the tracker has moved on). turns: [{tokenId, name, defeated}]
export function nextUp(turns, current, attackerTokenId) {
  const k = nextIndex(turns, current, attackerTokenId);
  return k === null ? null : turns[k].name;
}
export function nextIndex(turns, current, attackerTokenId) {
  const n = turns?.length ?? 0;
  if (!n) return null;
  const i = Math.min(Math.max(Number(current) || 0, 0), n - 1);
  if (turns[i].tokenId !== attackerTokenId && !turns[i].defeated) return i;
  for (let s = 1; s <= n; s++) { const k = (i + s) % n; if (!turns[k].defeated) return k; }
  return null;
}

// Should the engine wait before a PC's hit lands? Fortune (a reroll) or a dear cost (CLAUDE.md "Fortune,
// Resolve and Resilience": a Critical Wound or death waits for the player).
// What the rules add to an attack that the system does not (Core pp. 157, 164, 165, 169): +1 Advantage for a
// charge, a free attack, attacking a Surprised foe and a Stunned one in melee; +20 for a free attack. The +20 on a
// Surprised target is in melee only (p. 169), and the system's own Surprised Condition gives it ("Bonus to melee
// attacks"): code adding it too counted it twice, and gave it to shots (#123).
export function attackBonus({ charge = false, free = false, ranged = false, surprised = false, stunned = false } = {}) {
  return { ups: (charge ? 1 : 0) + (free ? 1 : 0) + (surprised ? 1 : 0) + (!ranged && stunned ? 1 : 0),
    modifier: free ? 20 : 0 };
}
// Surprise ends "after the first attempt to attack you" (Core p. 169), hit or miss, melee or shot: taken off a Surprised
// actor, -> the line's note, or "" (not Surprised, or the removal failed: nothing untrue is said)
export async function endSurprise(actor, name) {
  if (!actor?.hasCondition?.("surprised")) return "";
  try { await actor.removeCondition("surprised"); } catch (e) { console.warn("Malus fight | Surprise", e); return ""; }
  return `${name} is no longer Surprised.`;
}

// "Give me a moment" (#99 Build 1): the held hit's record r waits 2 minutes from the click, once; null when it was
// stretched already or has landed
export function longerWait(r, now = Date.now()) {
  if (!r || r.applied || r.extended) return null;
  r.extended = true;
  r.until = now + MOMENT_MS;
  return r.until;
}

// ---------------------------------------------------------------- a held hit (#103, brief held-hit-and-fortune-card.md)
// While a hit waits on its player the DM is told so in its digest (never a turn), and a "> Damage:" line that would
// apply the same hit a second time is refused. The card that said "Apply Damage" stays out of the digest (ownsCard).
export const HOLD_HEAD = "[Fight, from the DM Helper.]";
export function holdLine({ pc, player, seconds, moment = false } = {}) {
  const why = moment ? "they asked for a moment; up to 2 minutes" : `they may spend Fortune; up to ${Math.max(1, Math.round(Number(seconds) || 0))} seconds`;
  return `${HOLD_HEAD} A hit on ${pc} waits on ${player} (${why}). Code lands it and tells you what it did. Until that line comes: apply nothing (no "> Damage:"), do not tell the hit, and do not say what a spend would change (their private note says it).`;
}
// The held hit a "> Damage:" line on this token would apply again, or null. list: the engine's records ({held, endedAt,
// failed, dropped, defTokenId, defActorUuid}); began: when the DM's reply's turn began (ms), null when unknown (then only
// a hit waiting now counts). A record code could not finish never refuses: there the DM's line applies the hit.
export function heldHit(list, { tokenId = null, actorUuid = null, began = null } = {}) {
  for (const r of list ?? []) {
    if (!r?.held || r.failed || r.dropped) continue;
    const same = (tokenId && r.defTokenId === tokenId) || (actorUuid && r.defActorUuid === actorUuid);
    if (!same) continue;
    if (!r.endedAt) return r;                                                  // waiting now
    if (began != null && Number.isFinite(Number(began)) && r.endedAt > Number(began)) return r;   // landed after that reply began
  }
  return null;
}
export const heldRefusal = (what, token) => `${HOLD_HEAD} "${what}" did nothing: the hit on ${token} was held for its player and code applies it once (its own line says what it did). For other harm, write the line again.`;
// What an attack's card said, for the line when code cannot finish it (the card itself stays out of the digest).
// c: {attacker, defender, winner, diff, damage, loc, blast (its yards, when the throw's roll struck), and for an
// Incendiary's hit ablaze, weapon (#121)}
export function cardText(c) {
  if (!c?.attacker || !c?.defender) return "";
  if (c.winner !== "attacker") return `The card said: ${c.defender} won against ${c.attacker}${c.diff ? ` by ${c.diff} SL` : ""}.`;
  const dmg = fireWords(c) ? `: ${fireWords(c)}` : c.damage != null && c.damage !== "" ? `: ${c.damage} damage${c.loc ? ` to the ${c.loc}` : ""}` : (c.loc ? `, ${c.loc}` : "");
  return `The card said: ${c.attacker} hit ${c.defender}${c.diff ? `, won by ${c.diff} SL` : ""}${dmg}.`;
}
// blastSaid: the Blast's own words when it went off before the failure ("" when it did not)
export function failLine({ error, applied = false, card = null, blastSaid = "" } = {}) {
  const said = applied ? "" : cardText(card);
  const fire = !blastSaid && card?.winner === "attacker" && fireWords(card) ? `"> Do: condition ${card.defender}, Ablaze ${card.ablaze}"` : "";   // an Incendiary's hit (#121)
  const missed = !blastSaid && card?.blast ? ` Its Blast ${card.blast} was not worked out: everyone else within ${card.blast} yards is caught too (Core p. 297).` : "";
  const hit = fire ? `The ${card.weapon} does no damage of its own, and its Ablaze was not given: write ${fire}.` : applied && !fireWords(card) ? "Its damage was applied." : "";
  const next = applied || blastSaid
    ? `${[hit, blastSaid && `${blastSaid} All of that was applied.`].filter(Boolean).join(" ")}${missed} Work out the rest by the book (a Critical Wound, Advantage).`
    : `Nothing was applied. Work it out by the book and ${fire ? `give its Ablaze with ${fire}` : "name its harm with a \"> Damage:\" line"}.${missed}`;
  return `${TAG} An attack could not be finished by code (${error}). ${said ? `${said} ` : ""}${next}`;
}

export function holdFor({ pcDefender, fortune, crit, damage, tb, wounds }) {
  if (!pcDefender) return 0;
  const dear = !!crit || (Number(damage) - (Number(tb) || 0)) >= (Number(wounds) || 0);
  if (dear) return DEAR_MS;
  return Number(fortune) > 0 ? REROLL_MS : 0;
}

const testText = (t) => `${t.roll} against ${t.target} (${signed(t.sl)} SL${t.crit ? ", a Critical" : ""}${t.fumble ? ", a Fumble" : ""})`;
function critText(c) {
  if (c.deflected) return `${c.on}'s ${c.deflected} took 1 damage instead of a Critical Wound to the ${c.loc} (Critical Deflection, Core p. 299).`;
  if (c.error) return `A Critical Wound to ${c.on}'s ${c.loc} is due, but ${c.error}: roll it from the card.`;
  const mod = c.modifier ? ` ${signed(c.modifier)}` : "";
  const w = c.wounds && !/^0$/.test(String(c.wounds)) ? ` (${c.wounds} Wounds)` : "";
  // #53 (2026-11-23): "not yours to roll" alone read to the DM as "not the player's"; a PC's test names its roller
  const own = c.waits && c.rolls ? ` Its own test waits for ${c.rolls} in ${c.waits}: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled.`
    : c.waits ? ` Its own test waits in ${c.waits}: its Wounds and Conditions land once it is rolled there (the code could not roll it).`
    : c.autoRolled ? " Its own test was rolled by code in the open, and what it gives is applied." : "";
  return `Critical Wound to ${c.on}'s ${c.loc}, rolled ${c.roll}${mod}: ${c.name}${w}.${c.text ? ` ${c.text}` : ""}${own}`;
}
const advText = (adv) => {
  const e = Object.entries(adv ?? {});
  return e.length ? `Advantage: ${e.map(([who, n], i) => `${who} ${i === 0 ? "has " : ""}${n}`).join(", ")}.` : "";
};
const roundText = (f) => (f.round ? `Round ${f.round}.${f.next ? ` Next: ${f.next}'s turn.` : ""}` : "No fight on the combat tracker.");

// The one line the DM gets for an attack. f: {attacker, defender, weapon, ranged, atk, def, unopposed, failedShot,
// winner, diff, hit: {loc, damage, wounds, before, after, ward, unknown, ablazeOnly (an Incendiary's, #121)}, crits, oops, notes, advantage, round, next}
const oopsText = (o) => `${o.who} fumbled. Oops!, rolled ${o.roll}: ${o.text} (not applied: play it; Wounds it costs are a "> Damage:" line).`;
export function resultLine(f) {
  const out = [TAG];
  out.push(`${f.attacker} ${f.ranged ? "shot at" : "attacked"} ${f.defender}${f.weapon ? ` (${f.weapon})` : ""}: ${testText(f.atk)}.`);
  if (f.def) out.push(`${f.defender} defended with ${f.def.how}: ${testText(f.def)}.`);
  else if (f.unopposed) out.push(`${f.defender} did not defend (${f.unopposed}).`);
  if (f.failedShot) out.push("Miss: the shot failed.", scatterText(f.scatter));   // a missed throw scatters (#120)
  else if (f.winner !== "attacker") out.push(f.def ? `Miss: ${f.defender} won by ${f.diff} SL.` : "Miss: the attack failed.");
  else if (f.hit?.unknown) out.push(`Hit, ${f.hit.loc}: the weapon has no damage number, so nothing was applied. Name it with a "> Damage:" line.`);
  else if (f.hit?.ablazeOnly) out.push(`Hit, ${f.hit.loc}: the ${f.weapon || "weapon"} does no damage of its own (Core p. 295: its Damage is Special, only its Ablaze).`);
  else if (f.hit) {
    out.push(`Hit, ${f.hit.loc}: ${f.hit.damage} damage${f.hit.ward ? ", but a Ward saved it" : `, ${f.hit.wounds} after armour and Toughness`}.`);
  }
  for (const c of f.crits ?? []) out.push(critText(c));
  // after the Critical Wounds, which cost Wounds of their own: the sheet as it ends up
  if (f.winner === "attacker" && !f.failedShot && f.hit && !f.hit.unknown && !(f.hit.ablazeOnly && f.hit.after === f.hit.before)) out.push(`${f.defender} Wounds ${f.hit.before} -> ${f.hit.after}.`);
  if (f.blast) out.push(blastText(f.blast));         // everyone else the Blast caught (#121), where it struck or landed
  if (f.misfire) out.push(misfireText(f.misfire));   // the shooter's own hit and the weapon gone (#119), then the Fumble's Oops!
  for (const o of f.oops ?? []) out.push(oopsText(o));
  out.push(...(f.notes ?? []));
  const a = advText(f.advantage);
  if (a) out.push(a);
  out.push(roundText(f));
  // a held hit that landed: its time for Fortune is over, so the DM never offers it (#105 B4)
  if (f.held && f.winner === "attacker" && !f.failedShot && f.hit && !f.hit.unknown) out.push(PASSED);
  return out.filter(Boolean).join(" ");
}

// The line for a "> Damage:" line. f: {who, amount, loc, ignore, lost, before, after, ward, crits, notes, round, next}
export function damageLine(f) {
  const ign = { armour: ", ignoring armour", toughness: ", ignoring Toughness", all: ", ignoring armour and Toughness" }[f.ignore] ?? "";
  const byYards = f.fall?.yards != null;
  if (byYards && !f.fall.counted) return [TAG, `${f.who} ${fallText(f.fall)}`, ...(f.notes ?? []), f.round ? roundText(f) : ""].filter(Boolean).join(" ");
  const out = [TAG];
  if (byYards) out.push(`${f.who} ${fallText(f.fall)}`);
  out.push(`${f.who} took ${f.amount} damage${f.loc ? ` to the ${f.loc}` : ""}${f.fall && !byYards ? ` from a fall${ign} (Core p. 166)` : ign}:`);
  out.push(f.ward ? "a Ward saved it." : `${f.lost} Wounds lost.`);
  for (const c of f.crits ?? []) out.push(critText(c));
  if (!f.ward) out.push(`${f.who} Wounds ${f.before} -> ${f.after}.`);   // after the Critical Wounds' own
  out.push(...(f.notes ?? []));
  if (f.round) out.push(roundText(f));
  return out.join(" ");
}
export const refusedLine = (what, why) => `${TAG} "${what}" did nothing: ${why}`;

// A weapon with the Reload flaw and nothing in it cannot shoot (Core: Reload, an Extended Test for its rating in SL).
// WFRP4e 10.1.2's setupWeapon then starts its reload test and builds its dialog with no context, which throws
// "reading 'corruption'" (PC step 2026-11-23: wfrp4e.js WeaponDialog.setupData 21404-21408 returns {abort}, and
// warhammer-lib's _setupTest never looks): the engine never sends one there.
export const unloaded = (item) => item?.type === "weapon" && !!item.system?.loading && !item.system?.loaded?.value;
// The line for an NPC whose shot went on reloading. f: {who, weapon, need, have, loaded, skill, error, round, next}
export function reloadLine(f) {
  const head = `${TAG} ${f.who} did not shoot: the ${f.weapon} was not loaded (Reload ${f.need}).`;
  if (f.error) return `${head} Reloading it is its Action, an Extended Test for ${f.need} SL, and reloading it by code failed (${f.error}): play it by the book.${f.round ? ` ${roundText(f)}` : ""}`;
  return `${head} Its Action went on reloading it, an Extended ${f.skill} Test: ${f.have} of ${f.need} SL, ${f.loaded
    ? "loaded: it can shoot on a later turn" : "not loaded yet (each Action it spends goes on with it)"}. ${roundText(f)}`;
}

// ---------------------------------------------------------------- misfires (Core p. 160; #119, found by the #79 fight test)
// "If you are using a Blackpowder, Engineering, or Explosive weapon, and roll a Fumble that is also an even number - 00,
// 88, and so on - your weapon Misfires, exploding in your hand. You take full Damage to your Primary Arm location using
// the units die as an effective SL for the hit, and your weapon is destroyed." WFRP4e 10.1.2 marks it on the attack's
// result and only shows it (computeMisfire, read on the PC 12-20: result.misfire, and result.misfireDamage = the units
// die + the weapon's Damage; an item's own script may take the mark back). Code applies it: that Damage to the shooter's
// primary arm (actor.mainArmLoc, the sheet's main hand) by the system's applyDamage, Toughness Bonus and that arm's armour
// off as for any hit, then the weapon comes off the sheet (one from a stack: the build's recommended answer 1, put to Dustin
// 12-20). The Fumble rolls Oops! too (his 12-19 answer 1). A PC's waits for their Fortune first, as a dear hit on them does
// (recommended answer 2): a reroll of the shot in that time stands in its place. Only a failed shot misfires, and the
// system sends every failed shot to "failed": no handler. A stray shot that finds one of the target's Engaged opponents
// is no Fumble by the table's ruling (his 12-19 answer 6: a Critical on them, no Oops!), so it never misfires.
// -> {damage: the card's number or null, roll} or null
export function misfireOf(test) {
  const r = test?.result;
  if (!r?.misfire) return null;
  const d = r.misfireDamage;
  return { damage: d === null || d === undefined || d === "" || !Number.isFinite(Number(d)) ? null : Number(d), roll: Number(r.roll) };
}
// How long a misfire waits before it lands: a PC's while they hold Fortune and the roll was not rerolled with it already
export const misfireHoldFor = ({ pc = false, fortune = 0, rerolled = false } = {}) => (pc && Number(fortune) > 0 && !rerolled ? DEAR_MS : 0);
// The misfire's part of the line. m: {who, weapon, damage, units, loc, lost, before, after, ward, crits, notes, destroyed,
// left: how many of a stack are left, spent: a thrown one the throw spent, kept: why the weapon is still on the sheet,
// error: why code could not apply the hit}
export function misfireText(m) {
  const head = `${m.who}'s ${m.weapon} misfired (Core p. 160): it exploded in their hand`;
  const gone = !m.destroyed ? `The ${m.weapon} is destroyed, but taking it off ${m.who}'s sheet failed (${m.kept ?? "unknown"}).`
    : m.spent ? `The ${m.weapon} is destroyed: the one thrown, spent by the throw.`
      : m.left ? `The ${m.weapon} is destroyed: one off ${m.who}'s sheet, ${m.left} left.` : `The ${m.weapon} is destroyed: off ${m.who}'s sheet.`;
  if (m.error) {
    const dmg = m.damage != null ? `${m.damage} damage to their ${m.loc}, the units die as its SL` : `the weapon's Damage plus the units die (${m.units}) to their ${m.loc}`;
    return `${head}, and applying it by code failed (${m.error}). By the book it is ${dmg}: name it with a "> Damage:" line. ${gone}`;
  }
  const out = [`${head}.`];
  out.push(m.ward ? `${m.damage} damage to their ${m.loc}, but a Ward saved it.`
    : `${m.damage} damage to their ${m.loc}, the units die as its SL: ${m.lost} after armour and Toughness.`);
  for (const c of m.crits ?? []) out.push(critText(c));
  if (!m.ward) out.push(`${m.who} Wounds ${m.before} -> ${m.after}.`);   // after the Critical Wounds' own
  out.push(...(m.notes ?? []), gone);
  return out.join(" ");
}
// The line for a misfire whose shot's target left the map while it waited (no shot line to ride on).
// f: {who, weapon, atk: {roll, target, sl, fumble}, misfire: misfireText's record, oops: [{who, roll, text}]}
export function misfireAloneLine(f) {
  return [TAG, `${f.who} shot${f.weapon ? ` (${f.weapon})` : ""}: ${testText(f.atk)}. Miss: the shot failed, and its target is no longer on the map.`,
    misfireText(f.misfire), ...(f.oops ?? []).map(oopsText)].join(" ");
}
// The DM's digest while a PC's misfire waits (as holdLine for a held hit)
export function misfireHoldLine({ pc, player, weapon, seconds } = {}) {
  return `${HOLD_HEAD} ${pc}'s ${weapon || "weapon"} misfired, and it waits on ${player} (they may spend Fortune to reroll the shot; up to ${Math.max(1, Math.round(Number(seconds) || 0))} seconds). ` +
    `Code lands it and tells you what it did. Until that line comes: apply nothing (no "> Damage:"), do not tell the misfire, and do not say what a spend would change (their private note says it).`;
}

// ---------------------------------------------------------------- scatter and Blast (Core pp. 163, 297, 295; #120, #121)
// The rules and the geometry: blast-engine.js. A missed throw (weapon group Throwing, or Explosives by Dustin's answer 2)
// scatters: code rolls 1d10 and 2d10 in the open, keeps it to half the distance to the target, and lands it (a wall that
// stops movement stops it short). A weapon with Blast that struck, or a scattered one where it lands, catches everyone
// within its yards with no test (p. 297: "All Characters within"; put to Dustin 12-20): the one struck takes the attack's own hit
// and no second one; every other one, the thrower too, takes the attack's damage (SL + Damage as the system works it
// out; the weapon's Damage alone after a scatter, his answer 4) on a hit location rolled for each in the open, by
// the system's applyDamage (spellHarm: armour, Toughness, Critical Wounds, 0 Wounds, Advantage lost). An Incendiary gives
// each one it reaches 1+SL Ablaze (1 after a scatter), the one struck too. A defence that beat the throw spares only
// the one who made it. A hidden token in reach is named, not hit: it is the DM's to say whether they are there; so is
// one behind a wall that stops movement (the book does not say whether a wall stops a Blast). An untrained thrower's
// weapon has no Qualities (Core p. 294), so no Blast: the line says why, and an Incendiary still burns the one struck.
// A PC caught goes the way a spell's harm on a PC goes (spellHarm: their Critical Wound test in their window, Death's
// Fate note); there is no defence for Fortune to reroll, so no wait.
const fmtYd = (n) => String(Math.round(Number(n) * 10) / 10);
const andList = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : String(xs[0] ?? ""));
// The scatter's part of the line. s: {weapon, target, d10, rolled, yards, apart, half, capped, feet, words, wall, near,
// error}
export function scatterText(s) {
  if (!s) return "";
  if (s.error) return `The ${s.weapon} scatters (Core p. 163), but code could not work out where (${s.error}): roll 1d10 on the diagram and 2d10 yards, no more than half the distance to ${s.target}, and say where it lands.`;
  const dice = s.feet ? `1d10 = ${s.d10}` : `1d10 = ${s.d10}, 2d10 = ${s.rolled} yards${s.capped ? `, no more than half the ${fmtYd(s.apart)} yards to ${s.target}: ${fmtYd(s.yards)}` : ""}`;
  const where = s.feet === "thrower" ? "at the thrower's feet" : s.feet === "target" ? `at ${s.target}'s feet` : `${fmtYd(s.yards)} yards from ${s.target}, ${s.words}`;
  const near = s.near?.length ? ` It came down next to ${andList(s.near)}.` : "";
  return `The ${s.weapon} scattered (Core p. 163; ${dice}): it landed ${where}${s.wall ? ", stopped short by a wall" : ""}.${near}`;
}
// One the Blast caught. v: {name, pc, yards, struck, defended, amount, loc, lost, before, after, ward, crits, notes, ablaze,
// ablazeFailed (the Ablaze the system refused), ablazeOnly (the hit did nothing else), had (burning already from this
// throw's Blast), error}
function caughtText(v) {
  const fire = v.ablaze ? `${v.ablaze} Ablaze`
    : v.ablazeFailed ? `${v.ablazeFailed} Ablaze, but giving it failed ("> Do: condition ${v.name}, Ablaze ${v.ablazeFailed}")` : "";
  if (v.struck && v.defended) return `It went off at ${v.name}'s feet, but their defence beat the throw: they are spared.`;
  if (v.struck && v.had) return `${v.name}, struck too, already has the Ablaze from this throw's Blast: no second.`;
  if (v.struck) return fire ? `${v.name}, the one it struck, ${v.ablazeOnly ? "" : "also "}gets ${fire}.` : "";
  const head = `${v.name}${v.pc ? " (a PC)" : ""}, ${fmtYd(v.yards)} yards off:`;
  if (v.error) return `${head} code could not apply its ${v.amount} damage (${v.error}): name it with a "> Damage:" line.${fire ? ` ${v.ablazeFailed ? fire : `${fire} given`}.` : ""}`;
  const out = [], to = v.loc === "roll" ? "a hit location the system rolled" : `the ${v.loc}`;
  if (v.amount) out.push(v.ward ? `${head} ${v.amount} damage to ${to}, but a Ward saved it${fire ? `; ${fire}` : ""}.`
    : `${head} ${v.amount} damage to ${to}, ${v.lost} after armour and Toughness${fire ? `, and ${fire}` : ""}.`);
  else out.push(`${head} ${fire || "nothing"}.`);
  for (const c of v.crits ?? []) out.push(critText(c));
  if (v.amount && !v.ward) out.push(`${v.name} Wounds ${v.before} -> ${v.after}.`);
  out.push(...(v.notes ?? []));
  return out.join(" ");
}
// How the DM gives by hand what code left of a Blast: the weapon's damage, an Incendiary's Ablaze, or both
const byHand = (b) => [b.damage || !b.incendiary ? `name their harm with "> Damage:" lines` : "",
  b.incendiary ? `give each their Ablaze with "> Do: condition <name>, Ablaze ${b.ablaze || "1+SL"}"` : ""].filter(Boolean).join(" and ");
// The Blast's part of the line. b: {weapon, rating, unused, where, scattered, sl, amount, damage, incendiary, ablaze,
// hit, sheltered, hidden, error}
export function blastText(b) {
  if (!b) return "";
  if (!(Number(b.rating) > 0)) {   // no Blast went off: an untrained thrower's weapon lost it; an Incendiary still burns the one struck
    const out = [b.unused ? `The ${b.weapon}'s Blast ${b.unused} does not work: its thrower is not trained in its skill, and an untrained user's weapon has no Qualities (Core p. 294). Nobody${b.scattered ? "" : " else"} is caught.` : ""];
    for (const v of b.hit ?? []) out.push(caughtText(v));
    if (b.error) out.push(`Code could not finish it (${b.error}): what is left is yours, ${byHand(b)}.`);
    return out.filter(Boolean).join(" ");
  }
  const head = `Blast ${b.rating} (Core p. 297): everyone within ${b.rating} yards of ${b.where} is caught, with no test to avoid it`;
  const rule = b.scattered ? "the weapon's Damage, no SL, after a scatter" : `the weapon's Damage + ${b.sl} SL`;
  if (b.error) {
    const done = (b.hit ?? []).map(caughtText).filter(Boolean).join(" ");
    return `${head}, but code could not work it out (${b.error}): ${byHand(b)}${b.damage ? ` (${rule})` : ""}.${done ? ` Done already, not again: ${done}` : ""}`;
  }
  const how = b.damage ? `${b.amount} damage each (${rule}) on a hit location rolled for each` : `no damage of its own`;
  const fire = b.incendiary ? `, and ${b.ablaze} Ablaze each (Core p. 295, ${b.scattered ? "1 after a scatter" : "1+SL"})` : "";
  const out = [`${head}: ${how}${fire}.`];
  const others = (b.hit ?? []).filter((v) => !v.struck);
  for (const v of b.hit ?? []) { const t = caughtText(v); if (t) out.push(t); }
  if (!others.length) out.push(`Nobody else was within it.`);
  if (b.sheltered?.length) out.push(`Within it but behind a wall, not hit by code: ${andList(b.sheltered)}. The book does not say whether a wall stops a Blast: your call; if it reaches them, ${byHand(b)}.`);
  if (b.hidden?.length) out.push(`Hidden tokens within it, not hit by code: ${andList(b.hidden)}. If they are really there, ${byHand(b)}.`);
  return out.join(" ");
}
// The DM's digest while a PC's missed Blast weapon waits on their Fortune before it scatters (as misfireHoldLine)
export function scatterHoldLine({ pc, player, weapon, seconds } = {}) {
  return `${HOLD_HEAD} ${pc}'s ${weapon || "weapon"} missed and will scatter and go off where it lands, and it waits on ${player} (they may spend Fortune to reroll the throw; up to ${Math.max(1, Math.round(Number(seconds) || 0))} seconds). ` +
    `Code lands it and tells you what it did. Until that line comes: apply nothing (no "> Damage:"), do not tell where it lands, and do not say what a spend would change (their private note says it).`;
}

// ---------------------------------------------------------------- Deathblow (Core p. 160; ON at this table since 2026-11-27, table-rules.md)
// "If you kill a melee opponent in a single blow, you may move into the space the character occupied and attack another
// opponent if there is one available. You may keep doing this a number of times equal to your Weapon Skill Bonus, and may
// not attack the same Character more than once on the same Turn." Read as the table's ruling has it ("kills a creature in
// one hit"): the foe had all its Wounds before this one hit, and the hit leaves it at 0 Wounds (fallen, defeated on the
// tracker) or dead. A Swarm's successful strike (p. 342) and one by a creature larger than its target (Size, p. 341)
// activate it even when the target lives.
export function deathblowWhy({ melee = false, hit = false, before = 0, max = 0, after = 0, dead = false, swarm = false, larger = false } = {}) {
  if (!melee || !hit) return null;
  if (swarm) return "swarm";
  if (larger) return "size";
  if ((Number(after) <= 0 || dead) && Number(max) > 0 && Number(before) >= Number(max)) return "kill";
  return null;
}
// One attacker's melee attacks in one Turn, as a record {struck: [ids], started, left, ended} (null before the first).
// Every melee attack it makes in that Turn is a step. The first that activates the rule starts the Deathblows (left: its
// Weapon Skill Bonus); one made while one is open is a Deathblow attack (left goes down by one); a Deathblow attack that
// does not activate it again ends them for the Turn. why: deathblowWhy of this attack.
// -> {chain, deathblowAttack (this was one), sameFoe (on one it already attacked this Turn), why, offer, left, ended}
export function deathblowStep(chain, { wsb = 0, defender = null, why = null } = {}) {
  const c = { struck: [...(chain?.struck ?? [])], started: !!chain?.started, left: Number(chain?.left) || 0, ended: !!chain?.ended };
  const deathblowAttack = c.started && !c.ended && c.left > 0;
  const sameFoe = deathblowAttack && defender != null && c.struck.includes(defender);
  if (deathblowAttack) c.left -= 1;
  if (defender != null) c.struck.push(defender);
  if (why && !c.started) { c.started = true; c.left = Math.max(0, Number(wsb) || 0); }
  else if (deathblowAttack && !why) { c.ended = true; c.left = 0; }
  return { chain: c, deathblowAttack, sameFoe, why, offer: !!why && !c.ended && c.left > 0, left: c.left, ended: c.ended };
}
// What activated it (deathblowWhy's answer), in the line's words
const DEATHBLOW_WHY = { kill: (d) => `${d} fell to a single blow`, swarm: () => "a Swarm's strike (p. 342)", size: () => "a strike on a smaller foe (Size, p. 341)" };
// The line's words for a step. f: {attacker, defender, pc, wsb, step: deathblowStep's answer}
export function deathblowNote({ attacker, defender, pc = false, wsb = 0, step } = {}) {
  if (!step) return "";
  const out = [];
  if (step.sameFoe) out.push(`${defender} was already attacked by ${attacker} this Turn: a Deathblow never takes the same one twice (Core p. 160).`);
  if (!step.why) return step.deathblowAttack ? [...out, `That Deathblow attack did not kill: ${attacker}'s Deathblows end for this Turn.`].join(" ") : out.join(" ");
  const what = DEATHBLOW_WHY[step.why];
  const head = `Deathblow (Core p. 160, on at this table): ${what(defender)}`;
  if (step.ended) return [...out, `${head}, but ${attacker}'s Deathblows ended this Turn with the one that did not kill.`].join(" ");
  if (!step.offer) return [...out, `${head}, but ${attacker} has no Deathblow left this Turn (Weapon Skill Bonus ${wsb}).`].join(" ");
  const into = step.why === "kill" ? ` may step into ${defender}'s place and` : " may";
  const n = `${step.left} of ${wsb} left this Turn; never the same one twice`;
  const how = pc
    ? `That is the player's choice: say ${attacker} may, and ask; their yes is a "> Test for ${attacker}: Attack on <token>" line this Turn.`
    : `If it does, its next "> Attack:" this Turn${step.why === "kill" ? ` (to step in first: "> Move: ${attacker} to ${defender}, not engaged")` : ""}.`;
  return [...out, `${head}, so ${attacker}${into} attack another foe within reach (${n}). ${how}`].join(" ");
}

// ---------------------------------------------------------------- Shooting into Melee (Core p. 162; ON at this table since 2026-11-27, table-rules.md)
// "Ballistic Skill Tests against Engaged opponents are resolved as normal, but suffer a penalty of -20 ... If this modifier
// causes you to fail when the Test would otherwise have succeeded, you instead hit one of the target's Engaged opponents,
// as determined randomly by the GM. If you do not care whom you hit, you may gain a bonus of +20 to +60 to hit, see
// Shooting into a Group." WFRP4e 10.1.2 has the -20 itself (the weapon dialog's _computeTargets, on a target with its
// "engaged" status, which nothing sets) and keeps it in the test's preData.options.engagedModifier, where its result code
// reads it for the "hit another engaged target" note: the engine uses that same field, so the two never count it twice.
export const MELEE_SHOT = -20;
// Shooting into a Group (Core p. 162): 3-6 targets Average (+20), 7-12 Easy (+40), 13 or more Very Easy (+60)
export const groupBonus = (n) => { n = Number(n) || 0; return n >= 13 ? 60 : n >= 7 ? 40 : n >= 3 ? 20 : 0; };
// A failed shot that would have succeeded without the -20 (as the system's own note reads it). autoFail: the system's
// automatic failure (its setting, 96 by the book): a roll there fails whatever the target.
export function strayShot({ roll, target, engagedModifier, outcome, autoFail = 96 } = {}) {
  const m = Number(engagedModifier) || 0, r = Number(roll);
  if (!m || outcome === "success" || !Number.isFinite(r)) return false;
  return r < Number(autoFail) && r <= Number(target) - m;
}
// A hit that only the group bonus made: it succeeds with +0 SL (Core p. 162), so its damage loses the SL it had.
// autoWin: the system's automatic success (01-05 by the book), a hit with or without the bonus.
// -> null when the roll would have hit without the bonus, else {less, damage}
export function groupHit({ bonus = 0, roll, target, sl = 0, damage = 0, autoWin = 5 } = {}) {
  const b = Number(bonus) || 0;
  if (!b || Number(roll) <= Number(target) - b || Number(roll) <= Number(autoWin)) return null;
  const less = Math.max(0, Number(sl) || 0);
  return { less, damage: Math.max(0, Number(damage) - less) };
}
// what the DM is told of a stray shot: s {at, roll, target, unmod, die}
export const strayText = (s) => `Shooting into Melee (Core p. 162, on at this table): the shot was at ${s.at}, ${s.roll} against ${s.target} with the -20 for a target in a melee, a miss; without it ${s.roll} against ${s.unmod}, so it hit one of those Engaged with ${s.at} instead${s.die ? ` (picked at random, ${s.die})` : ""}.`;
export const groupText = (g) => `Shooting into a Group (Core p. 162): the shooter did not care whom it hit, so no -20; ${g.bonus ? `+${g.bonus} for a group of ${g.n}` : `no bonus for a group of ${g.n}`}, and the shot was at ${g.pick}${g.die ? ` (picked at random from ${g.of}, ${g.die})` : ""}.`;

// ====================================================================== Foundry glue
const G = () => globalThis.game;
// the system's own words for a key, or ours when it has none
const localized = (key, fallback) => { const v = G()?.i18n?.localize?.(key); return v && v !== key ? v : fallback; };
// the table GM's window, else the hidden Claude login when that is the only GM in (as the other parts of the module)
const tableGM = () => G()?.users?.find((u) => u.active && u.isGM && u.name !== "Claude") ?? G()?.users?.activeGM ?? null;
const isTableGM = () => tableGM()?.isSelf ?? false;
export function engineOn() { try { return G().settings.get(MOD, "fightEngine") !== false; } catch { return true; } }
// the engine runs on the table GM's client: is one open?
export const engineRunning = () => engineOn() && !!tableGM();
// Is this chat card one of an attack the engine resolves (its start card, its Opposed Result)? panel.js then keeps it out
// of the DM's digest: the engine's own line carries every fact, and the card's "Apply Damage" is not the DM's to act on
// (#103). Engine off, an Opposed Test that is no attack, or a card that cannot be read (its actor gone): not ours.
export function ownsCard(msg) {
  try {
    if (!msg || !engineRunning()) return false;
    if (msg.type === "opposed") return isAttack(msg.system?.opposedTest?.attackerTest);
    if (msg.type === "handler") return isAttack(msg.system?.opposedHandler?.attackerTest);
  } catch {}
  return false;
}

export function registerFightSettings() {
  G().settings.register(MOD, "fightEngine", {
    name: "Code resolves attacks in a fight",
    hint: "The DM Helper rolls NPC attacks and defences, applies each attack's damage once, and tells the DM what happened. Off: the DM and the chat cards do it, as before.",
    scope: "world", config: true, type: Boolean, default: true,
  });
}

const wounds = (a) => Number(a?.system?.status?.wounds?.value ?? 0);
const advOf = (a) => Number(a?.system?.status?.advantage?.value ?? 0);
const fortuneOf = (a) => Number(a?.system?.status?.fortune?.value ?? 0);
const tbOf = (a) => Number(a?.system?.characteristics?.t?.bonus ?? 0);
const nameOf = (a) => a?.token?.name ?? a?.prototypeToken?.name ?? a?.name ?? "someone";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, step = 100) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (fn()) return true; } catch {} await sleep(step); }
  try { return !!fn(); } catch { return false; }
}
// A Critical Wound's own Wounds land a moment after its item does (the system's _onCreate does not wait for its
// update): wait for them, so 0 Wounds and the line both see the sheet as it ends up. now: the Wounds before them.
export async function afterCrits(actor, crits, now, ms = 2000) {
  const due = (crits ?? []).some((c) => !c?.error && !c?.deflected && !c?.waits && (c?.death || Number(c?.wounds) > 0));
  if (due && now > 0) await until(() => wounds(actor) !== now, ms);
  return wounds(actor);
}
// Rule Zero covers every player character, one whose player has no login yet included: code never rolls its
// defence, attacks with it, or marks it dead. NPCs and hirelings are "npc" or "creature" actors.
const isPCActor = (a) => !!a && a.type === "character" && !a.getFlag?.("world", "fallen");   // a fallen PC's kept sheet is nobody's (#82)
const isAttack = (t) => !!t?.item && (t.item.type === "weapon" || (t.item.type === "trait" && !!t.item.system?.rollable?.damage));
const isRanged = (item) => !!item && (item.system?.isRanged === true || item.isRanged === true || item.system?.attackType === "ranged");
// the Pistol Quality, where the system's own Engaged script reads it (weapon.properties.qualities.pistol), else in the
// item's own list of qualities
export const hasPistol = (item) => {
  if (item?.system?.properties?.qualities?.pistol ?? item?.properties?.qualities?.pistol) return true;
  const raw = item?.system?.qualities?.value;
  return Array.isArray(raw) && raw.some((q) => lc(q?.name ?? q?.key ?? q) === "pistol");
};
const sceneOf = (speaker) => G().scenes.get(speaker?.scene) ?? null;
const modeOf = (scene) => modeOfSpace(sceneSpace(scene ?? G().scenes.active));
const playersScene = () => G().scenes.active ?? globalThis.canvas?.scene ?? null;
const targetFor = (td) => td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name };
const config = () => G().wfrp4e?.config ?? {};
// the system's automatic success and failure (01-05 and 96-00 by the book; its settings may move them)
const autoRoll = () => { const g = (k, d) => { try { const v = Number(G().settings.get("wfrp4e", k)); return Number.isFinite(v) ? v : d; } catch { return d; } };
  return { autoWin: g("automaticSuccess", 5), autoFail: g("automaticFailure", 96) }; };

// the PC step's scripted fight sets the dice of the engine's next rolls (F.forced: [{roll, hitloc, scatter?, blastLoc?}]); empty in play
const FORCED_MS = 2 * 60e3;
function forced(test) {
  if (F.forced?.length && Date.now() > (F.forcedUntil ?? 0)) F.forced = [];   // a test that stopped part way
  const f = F.forced?.length ? F.forced.shift() : null;
  if (!f || !test?.preData) return;
  if (f.roll != null) test.preData.roll = Number(f.roll);
  if (f.hitloc != null) test.preData.hitloc = Number(f.hitloc);
  // a missed throw's scatter dice [1d10, 2d10] and a Blast's hit location die (#120, #121): kept on the test, read there
  if (Array.isArray(f.scatter) || f.blastLoc != null) {
    test.preData.options ??= {};
    if (Array.isArray(f.scatter)) test.preData.options.malusScatter = f.scatter.map(Number);
    if (f.blastLoc != null) test.preData.options.malusBlastLoc = Number(f.blastLoc);
  }
}

// A run (#88): the lines of one DM reply played in the order written, each waiting for the one before (playOrders).
// While it plays, any line that gives the holder a turn (a result that is not routine, a refusal, a failure) stops it
// and carries the lines not played. n counts the lines sent since it began, so an attack's result can be waited for.
const RUN = { on: false, mode: null, orders: [], i: 0, n: 0, stopped: false, told: 0, last: null };

// One line to the bridge. blow: an attack result's facts as data (blows-engine.js blowData); the bridge tells a routine
// one itself where its switch says so and answers {blow: "told"}, else the holder gets its turn as ever ({blow: "dm"}).
async function tellDM(mode, text, blow = null) {
  const run = RUN.on && RUN.mode === mode ? RUN : null;
  if (run && !blow?.routine && !run.stopped) {
    run.stopped = true;
    text = withNote(text, stopNote(run.orders, run.i));
  }
  F.lines = [...F.lines, { at: Date.now(), mode, text, ...(blow ? { blow } : {}) }].slice(-30);
  let ans = null;
  if (!F.quiet) {   // (quiet: the PC step's scripted fight, kept here for its checks, no DM turn)
    try {
      const r = await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, kind: "roll", mode, ...(blow ? { blow } : {}), ...(run && blow?.routine && !run.stopped ? { stop: stopNote(run.orders, run.i) } : {}) }) });
      ans = await r.json().catch(() => null);
    } catch (e) { console.warn("Malus fight | couldn't reach the DM", e); }
  }
  if (run) {   // a routine blow the bridge gave to the holder after all (its switch, a failure) stops the run too: the
    // bridge put the "stop" note on that prompt
    if (ans?.blow === "told") run.told++; else if (blow?.routine) run.stopped = true;
    run.last = { blow, ans }; run.n++;
  }
  return ans;
}

// A blow outside a run that code told (a PC's attack from the gold button, as a rule): code moves the tracker on when it
// was that PC's turn (never after a free attack), and the holder gets its turn only when a foe is to act next.
async function afterBlow(mode, blow, ans, scene) {
  if (ans?.blow !== "told" || RUN.on) return;
  try {
    let c = fightOn(scene);
    if (!c) return;
    let moved = false;
    if (blow.attacker.pc && !blow.free && c.combatant?.tokenId && c.combatant.tokenId === blow.attacker.tokenId) { await c.nextTurn(); moved = true; }
    await wake(mode, scene, moved);
  } catch (e) { console.warn("Malus fight | after a told blow", e); }
}
// the holder's turn when a foe is to act after blows code told (nothing when it is a PC's turn: their player acts)
async function wake(mode, scene, moved = false, lastBlow = null) {
  const c = fightOn(scene), cb = c?.combatant;
  if (!cb || isPCActor(cb.actor)) return false;
  let sheets = [];
  try { sheets = globalThis.MalusNPC?.sheetsFor?.(c, { from: c.turn }) ?? []; } catch (e) { console.warn("Malus fight | turn sheets", e); }
  const acted = !!lastBlow && !!cb.tokenId && lastBlow.attacker?.tokenId === cb.tokenId;   // an "> Attack:" with no "> Combat: next" after it
  await tellDM(mode, withSheets(wakeLine({ moved, round: c.round || 1, turn: cb.name, acted }), { sheets }));
  return true;
}

// the defences an actor has: Dodge, each melee weapon in hand, its first melee trait (as the system's own card offers)
export function defenceOptions(actor) {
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
  return opts;
}

// the actor's oppose flag points at this attack (a stale one from another test would make the wrong roll the defence)
async function ensureOppose(actor, handlerId) {
  if (actor?.flags?.oppose?.opposeMessageId !== handlerId) await actor.update({ "flags.oppose": { opposeMessageId: handlerId } });
}
const openHandler = (id) => {
  const m = id ? G().messages.get(id) : null;
  return m?.type === "handler" && !m.system?.opposedData?.resultMessageId ? m : null;
};
// a flag left by a finished, missing or non-attack test: clear it, or the system treats the next roll as a defence
export async function clearStaleOppose(actor) {
  const id = actor?.flags?.oppose?.opposeMessageId;
  if (!actor?.flags?.oppose) return false;
  const m = openHandler(id);
  if (m && isAttack(m.system?.opposedHandler?.attackerTest)) return false;
  try { await actor.clearOpposed?.(); return true; } catch { return false; }
}
// Is this roll the defence against, or the start of, an attack the engine resolves? (panel.js: then the engine
// reports it, so the roll itself does not go to the DM as well)
export function engineTakes(test) {
  if (!engineRunning() || !test?.actor) return false;
  if (isAttack(test) && (test.context?.targets?.length ?? 0) > 0) return true;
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
  let tt = null, theirs = false;
  const held = [...(G().user?.targets ?? [])];
  if (!button && held.length) { tt = held[0].document ?? held[0]; theirs = true; }   // the system reads them itself
  if (!tt && on) {
    const scene = globalThis.canvas?.scene ?? playersScene();
    tt = scene ? tokenNamed(scene.tokens.contents ?? [...scene.tokens], on) : null;
  }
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

// ---------------------------------------------------------------- the engine's records (table GM)
const recs = new Map();       // handler message id -> what the engine knows of that attack
const wanted = new Map();     // "<attacker>|<target>" -> the DM's words for the next attack between them
const applying = new Set();   // handler ids the engine is applying right now (the guard lets these through)
const gained = new Set();     // actor uuids that gained Advantage this round
const advSeen = new Map();    // actor uuid -> last Advantage value seen
const lastRound = new Map();  // combat id -> round
const told = new Set();       // failed shots already reported (attacker message ids)
const blasted = new Map();    // attacks whose Blast went off, once a throw whatever its targets (#121): attacker message id -> the ids of the tokens it reached
const rec = (id) => { if (!recs.has(id)) recs.set(id, { id, at: Date.now(), adv: [], applied: false }); return recs.get(id); };

function want(attacker, target, w) {
  wanted.set(`${normName(attacker)}|${normName(target)}`, { ...w, at: Date.now() });
}
function takeWanted(attackerActor, attackerToken, targetToken) {
  const t = normName(targetToken?.name);
  for (const k of [`${normName(attackerToken?.name ?? nameOf(attackerActor))}|${t}`, `${firstName(attackerActor?.name)}|${t}`]) {
    const w = wanted.get(k);
    if (w) { wanted.delete(k); if (Date.now() - w.at < WANT_MS) return w; }
  }
  return null;
}

function fightOn(scene) {
  return G().combats?.find((c) => isFight(c) && c.scene?.id === scene?.id) ?? null;
}
function roundAndNext(scene, attackerTokenId) {
  const c = fightOn(scene);
  if (!c) return {};
  const turns = (c.turns ?? []).map((t) => ({ tokenId: t.tokenId, name: t.name, defeated: t.isDefeated ?? t.defeated }));
  const k = nextIndex(turns, c.turn, attackerTokenId);
  // the foes' turn sheets up to the next PC's turn (npc.js, issue #24): last, under a head private.js cuts for every login
  let sheets = [];
  try { if (k !== null) sheets = globalThis.MalusNPC?.sheetsFor?.(c, { from: k }) ?? []; } catch (e) { console.warn("Malus fight | turn sheets", e); }
  return { round: c.round || 1, next: k === null ? null : turns[k].name, nextPC: k === null ? false : isPCActor(c.turns?.[k]?.actor), sheets };
}
const withSheets = (line, f) => (f?.sheets?.length
  ? `${line}\n[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]\n${f.sheets.join("\n")}` : line);

// What a fighter holds after losing all Advantage: 0, but a mounted pair's one pool is halved (Up in Arms, mounts #111
// Build 2: mount-fight.js poolLoss, which answers the same within a moment, so one misfortune by two roads halves once)
export const advantageAfterLoss = (a) => { try { return Math.max(0, Math.floor(Number(globalThis.MalusMount?.poolLoss?.(a) ?? 0)) || 0); } catch { return 0; } };
async function moveAdvantage(r, moves, atk, def) {
  for (const m of moves) {
    const a = m.who === "attacker" ? atk : def;
    if (!a) continue;
    const before = advOf(a);
    if (m.op === "add") { await a.modifyAdvantage(m.n); gained.add(a.uuid); }
    else if (before !== 0) await a.setAdvantage(advantageAfterLoss(a));
    r.adv.push({ uuid: a.uuid, before, after: advOf(a) });
  }
}
async function undoAdvantage(r) {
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
// who rolls a PC's own test held in the Gamemaster window: their player (a PC played from there is still its player's)
function rollerOf(actor) {
  const base = actor?.getFlag?.("world", "tutorialOf") ? G()?.actors?.get?.(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  const u = claimUserOf(actor) ?? [...playersOf(actor), ...playersOf(base)][0];
  return u?.name ?? `${nameOf(actor)}'s player`;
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
  const made = Promise.resolve().then(() => actor.createEmbeddedDocuments("Item", [data])).then(() => true, (e) => { console.warn("Malus fight | crit item", e); return true; });
  if (off) { made.finally(() => off?.()); setTimeout(() => off?.(), 60000)?.unref?.(); }   // (unref: Node's tests only)
  const landed = await Promise.race([made, sleep(wait).then(() => false)]);
  if (!landed) return pc ? { landed: false, waits: "the Gamemaster window", rolls: rollerOf(actor) } : { landed: false, waits: "the Gamemaster window" };
  return autoRolled ? { landed: true, autoRolled: true } : { landed: true };
}

// a Critical Wound: roll its table in the open, show the card, put it on the actor (its Wounds and effects apply)
async function critical(actor, loc, modifier = 0) {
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
    if (out.death && !out.pc) { try { await actor.addCondition("dead"); } catch {} }   // the bloodsplat (CLAUDE.md "Dead NPCs")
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

async function oops(actor) {
  try {
    const r = await openTable(G().wfrp4e.tables, "oops");
    if (r?.result) await globalThis.ChatMessage.create({ content: `<p><b>Oops!</b> ${r.result}</p>`, speaker: { alias: nameOf(actor) }, flags: MACHINE });
    return { who: nameOf(actor), roll: r?.roll ?? "?", text: strip(r?.result ?? r?.text ?? "") };
  } catch (e) { return { who: nameOf(actor), roll: "?", text: `not rolled (${e?.message ?? e}): roll it from the card` }; }
}

// 0 Wounds: Prone (Core p. 172) and, for an NPC, down on the tracker (the guide's bloodsplat follows defeated)
async function atZero(actor, before, notes, scene) {
  if (!(before > 0 && wounds(actor) === 0)) return;
  if (!actor.hasCondition?.("prone")) { try { await actor.addCondition("prone"); } catch {} }
  const pc = isPCActor(actor);
  notes.push(`${nameOf(actor)} is at 0 Wounds: Prone${pc ? "" : ", and marked defeated on the tracker"} (Core p. 172).`);
  if (pc) return;
  const c = fightOn(scene);
  const cb = c?.combatants?.find((x) => x.actorId === actor.id && (!actor.isToken || x.tokenId === actor.token?.id));
  if (cb && !cb.defeated) { try { await cb.update({ defeated: true }); } catch {} }
}

// the facts of an opposed result, before anything is applied
function factsOf(ot) {
  const A = ot.attackerTest, D = ot.defenderTest, r = ot.result ?? {};
  const unopposed = !!D?.context?.unopposed;
  const t = (x) => ({ roll: x?.result?.roll, target: x?.result?.target, sl: Number(x?.result?.SL ?? 0), crit: !!x?.result?.critical, fumble: !!x?.result?.fumble });
  const defName = unopposed ? nameOf(D?.actor) : (D?.context?.speaker?.alias ?? nameOf(D?.actor));
  return {
    attacker: A?.context?.speaker?.alias ?? nameOf(A?.actor), defender: defName, weapon: A?.item?.name ?? "", ranged: isRanged(A?.item),
    atk: t(A), def: unopposed ? null : { ...t(D), how: D?.item?.name ?? D?.context?.title ?? "a test" }, unopposed: null,
    winner: r.winner, diff: Number(r.differenceSL ?? 0), crits: [], oops: [], notes: [], advantage: {},
  };
}
function unopposedWhy(actor, item, free, stray = false) {
  if (stray) return "a stray shot: it was not aimed at them";
  if (free) return "a free attack";
  if (actor?.hasCondition?.("unconscious")) return "Unconscious";
  if (actor?.hasCondition?.("surprised")) return "Surprised";
  if (isRanged(item)) return "no defence against a shot without a shield";
  return "no defence";
}

// -------- Deathblow: each melee attack in a fight is a step of its attacker's Turn (deathblowStep), kept here on the table
// GM by the fight's Round and Turn. -> the line's words, or ""
const chains = new Map();     // "<combat>|<round>|<combatant whose Turn>|<attacker token>" -> deathblowStep's record
const sizeNum = (a) => {
  const n = Number(a?.sizeNum);
  if (Number.isFinite(n)) return n;
  const k = a?.system?.details?.size?.value;
  return Number(config().actorSizeNums?.[k] ?? NaN);
};
const hasTrait = (a, re) => (a?.itemTypes?.trait ?? []).some((t) => !t.system?.disabled && re.test(String(t.name ?? "")));
function deathblow({ scene, atk, def, f, attackerTokenId, defenderTokenId, deadByCrit = false }) {
  const c = fightOn(scene);
  if (!c || !atk || !attackerTokenId) return "";
  const turn = `${c.id}|${c.round}|${c.combatant?.id ?? c.turn}|`;   // by combatant: an add or remove on the tracker shifts the index
  const key = `${turn}${attackerTokenId}`;
  for (const k of chains.keys()) if (!k.startsWith(turn)) chains.delete(k);   // an earlier Turn's
  const hit = f.winner === "attacker" && !!f.hit && !f.hit.unknown;
  const dead = !!def?.hasCondition?.("dead") || deadByCrit;
  const sa = sizeNum(atk), sd = sizeNum(def);
  const why = deathblowWhy({ melee: true, hit, before: f.hit?.before, max: Number(def?.system?.status?.wounds?.max ?? 0), after: wounds(def), dead,
    swarm: hasTrait(atk, /^swarm\b/i), larger: Number.isFinite(sa) && Number.isFinite(sd) && sa > sd });
  const wsb = Number(atk.system?.characteristics?.ws?.bonus ?? 0);
  const step = deathblowStep(chains.get(key) ?? null, { wsb, defender: defenderTokenId ?? null, why });
  chains.set(key, step.chain);
  return deathblowNote({ attacker: f.attacker, defender: f.defender, pc: isPCActor(atk), wsb, step });
}

// -------- Dual Wielder (Core p. 136, #122; pure parts in two-weapon-engine.js): a hit that opens a second strike is kept
// here on the table GM by its attacker's token, for that Turn of the fight (outside a fight, WANT_MS). An NPC's line says
// so, and "> Attack: <NPC> on <token>, second strike" takes it once with the system's own off-hand roll (offhandReverse,
// as its card's Dual Wield button does for a PC's player). Either way the second strike's result settles here too. The
// Advantage the first strike gave goes on the attacker's actor too (flag DUAL_FLAG), so that the second strike's roll
// leaves it out in whichever window it is set up (a PC's is in its player's).
const duals = new Map();      // attacker token id -> {turn, at, roll, crit, gained, used}
const DUAL_FLAG = "dualWielder";
const turnKey = (c) => `${c.id}|${c.round}|${c.combatant?.id ?? c.turn}`;
const turnOf = (scene) => { const c = fightOn(scene); return c ? turnKey(c) : null; };
// a first strike's record (here, or the flag on its actor) stands for the Turn of the fight it was made in (the fight's
// id leads the key, so any window can check it), or outside a fight WANT_MS
function thisTurn(d) {
  if (!d) return false;
  if (!d.turn) return Date.now() - (Number(d.at) || 0) < WANT_MS;
  const c = G().combats?.get?.(String(d.turn).split("|")[0]);
  return !!c && turnKey(c) === d.turn;
}
const dualLive = (d) => thisTurn(d) && !d.used;
const dualName = () => localized("NAME.DualWielder", "Dual Wielder");
// the weapon in the secondary hand: the named one (null when it is not there), else the first, as the system's Dual Wield
// button picks it
export function offhandOf(actor, name = null) {
  const ws = (actor?.itemTypes?.weapon ?? []).filter((w) => w.system?.offhand?.value && w.system?.isEquipped);
  if (!name) return ws[0] ?? null;
  return ws.find((w) => normName(w.name) === normName(name)) ?? ws.find((w) => normName(w.name).startsWith(normName(name))) ?? null;
}
// After an attack's Advantage moved (settle): keep a hit that opens a second strike, and put its words on an NPC's line;
// on a second strike, take back the first strike's Advantage when it missed, and say its -10 to defences.
async function dualStrike(r, { A, atk, f, scene }) {
  const tokenId = A.context?.speaker?.token ?? null;
  if (!tokenId || !atk) return;
  const hit = f.winner === "attacker" && !f.failedShot && !!f.hit;
  if (A.options?.dualWieldOffhand ?? A.preData?.options?.dualWieldOffhand) {
    // the record stays (used) for a Fortune reroll's settle of this same second strike
    const d = duals.get(tokenId), flag = atk.flags?.[MOD]?.[DUAL_FLAG];
    const first = thisTurn(d) ? d : thisTurn(flag) ? flag : null;
    if (d) d.used = true;
    if (flag) try { await atk.unsetFlag(MOD, DUAL_FLAG); } catch (e) { console.warn("Malus fight | Dual Wielder flag", e); }
    const now = advOf(atk), back = advantageBack({ hit, gained: first?.gained ?? 0, now });
    if (back) { await atk.setAdvantage(now - back); r.adv.push({ uuid: atk.uuid, before: now, after: advOf(atk) }); }
    f.notes.push(secondAfter({ attacker: f.attacker, hit, tookBack: back }));
    return;
  }
  duals.delete(tokenId);
  if (!secondOpen({ canDualWield: !!A.result?.canDualWield, hit, free: !!r.free, stray: !!r.stray })) return;
  const weapon2 = offhandOf(atk);
  if (!weapon2) return;
  // a Critical first strike: the Critical table's roll is the second's (settle rolls the attack's own Critical first; one
  // turned by Critical Deflection or not rolled leaves the reversed roll)
  const c0 = A.result?.critical && !f.hit?.unknown ? f.crits[0] : null;
  const critRoll = c0 && !c0.deflected && !c0.error ? (c0.roll ?? null) : null;
  const gained = r.adv.filter((x) => x.uuid === atk.uuid).reduce((n, x) => n + Math.max(0, x.after - x.before), 0);
  const d = { turn: turnOf(scene), at: Date.now(), roll: secondRoll({ roll: A.result?.roll, critRoll }), crit: critRoll != null, gained, used: false };
  duals.set(tokenId, d);
  if (gained) try { await atk.setFlag(MOD, DUAL_FLAG, { turn: d.turn, at: d.at, gained }); } catch (e) { console.warn("Malus fight | Dual Wielder flag", e); }
  if (!isPCActor(atk)) f.notes.push(secondNote({ attacker: f.attacker, weapon: weapon2.name, roll: d.roll, crit: d.crit }));   // a PC's is their player's button
}

// -------- Shooting into Melee and into a Group (pure parts above)
const tokenDoc = (sp) => (sp?.token ? G().scenes.get(sp.scene)?.tokens?.get(sp.token) ?? null : null);
const combatantOf = (td) => fightOn(td?.parent)?.combatants?.find?.((cb) => cb.tokenId === td?.id) ?? null;
// out of the melee: at 0 Wounds, dead, or down on the tracker
const isDown = (td) => { const a = td?.actor; return !a || wounds(a) <= 0 || !!a.hasCondition?.("dead") || !!(combatantOf(td)?.isDefeated); };
// -------- the Engaged status (#85 Build 1, engaged.js): the rules of this build stand back when it is switched off
const engagedOn = () => { try { return !!globalThis.MalusNPC?.engagedStatusOn?.(); } catch { return false; } };
const engagedTokens = (td) => { try { return globalThis.MalusNPC?.engagedWith?.(td) ?? []; } catch { return []; } };
const tokenOf = (actor, scene = playersScene()) => actor?.token ?? [...(scene?.tokens ?? [])].find((t) => t.actorId === actor?.id) ?? null;
// May this fighter not shoot this weapon now? -> the names it is Engaged with (an empty list when only the status
// says so), or null when it may. A weapon with Pistol always may. Also when the status alone is on the actor
// (a pass not run yet): the system's own dialog would abort that roll, and an aborted setup must never be reached.
export function shotBlocked(td, item, actor = td?.actor) {
  if (!isRanged(item) || hasPistol(item)) return null;
  const has = !!(actor?.statuses?.has?.("engaged") || actor?.hasCondition?.("engaged"));
  const names = engagedOn() && td ? engagedTokens(td).map((o) => o.name) : [];
  return names.length || has ? names : null;
}
// the same for a PC's actor on the players' map (panel.js: no gold button, no roll)
export const shotBlockedFor = (actor, item) => shotBlocked(tokenOf(actor), item, actor);
// A shot at a foe the shooter is Engaged with (a Pistol's, Core p. 161): the target may oppose it with a Melee skill
export function closeShot(item, shooterTokenId, td) {
  if (!isRanged(item) || !shooterTokenId || !td || !engagedOn()) return false;
  return engagedTokens(td).some((o) => o.id === shooterTokenId);
}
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
async function pickOne(list, why) {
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
    const n = offhandFix({ ...weaponFacts(test.item, test.actor), defending });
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
    sayModifier(test, n, `${dualName()}: the first strike's Advantage, only if both hit (Core p. 136)`);
    return n;
  } catch (e) { console.warn("Malus fight | Dual Wielder's held Advantage", e); return 0; }
}
// Ranged Weapon Groups (Core p. 297, #118): "You cannot attempt a Ranged Test for a weapon you do not have the correct
// speciality for", save that Ranged (Engineering) covers Blackpowder and Explosives, and a Crossbow or a thrown weapon
// can be shot on Ballistic Skill (it loses its Qualities, keeps its Flaws: the DM's to rule). WFRP4e 10.1.2 rolls a
// ranged weapon its wielder has no skill for on Weapon Skill (PC step 2026-12-19: a goblin's Bow, "25 (Weapon Skill)").
const RANGED_SPEC = { blackpowder: "Blackpowder", bow: "Bow", crossbow: "Crossbow", engineering: "Engineering",
  entangling: "Entangling", explosives: "Explosives", sling: "Sling", throwing: "Throwing" };
// group: the weapon's group ("bow"); skills: [{name, total}] -> {ok, skill, by: own|engineering|bs|system} or {ok: false, need}
export function rangedSkill(group, skills = []) {
  const g = lc(group), spec = RANGED_SPEC[g];
  if (!spec) return { ok: true, skill: null, by: "system" };   // a group the book does not list: the system's own
  const find = (s) => (skills ?? []).find((k) => lc(k?.name) === lc(`Ranged (${s})`)) ?? null;
  const own = find(spec);
  if (own) return { ok: true, skill: own, by: "own" };
  const eng = g === "blackpowder" || g === "explosives" ? find("Engineering") : null;
  if (eng) return { ok: true, skill: eng, by: "engineering" };
  if (g === "crossbow" || g === "throwing") return { ok: true, skill: null, by: "bs" };
  return { ok: false, need: `Ranged (${spec})` };
}
export const untrainedRefusal = (who, weapon, need, alts = []) => `${who} has no ${need}: a Ranged Test needs the weapon's own Specialisation (Core p. 297; only a Crossbow or a thrown weapon can be shot on Ballistic Skill without it, and Ranged (Engineering) covers Blackpowder and Explosives), so ${who} cannot shoot the ${weapon}.${alts.length ? ` ${who} can attack with: ${alts.join(", ")}.` : ""}`;
const CHARS = { ws: "Weapon Skill", bs: "Ballistic Skill", s: "Strength", t: "Toughness", i: "Initiative", ag: "Agility",
  dex: "Dexterity", int: "Intelligence", wp: "Willpower", fel: "Fellowship" };
// the characteristic a test was set up on (its key), or null when it was set up on a skill
export function usedChar(pd, key = null) {
  if (!pd) return null;
  const s = pd.skillSelected;
  if (s != null) {
    const k = lc(typeof s === "string" ? s : s.char ? s.key : null);
    return CHARS[k] ? k : null;
  }
  const k = lc(pd.characteristic ?? key);
  return CHARS[k] ? k : null;
}
const skillsOf = (a) => (a?.itemTypes?.skill ?? []).map((s) => ({ name: s.name, total: Number(s.system?.total?.value ?? 0) }));
const charName = (k) => localized(config().characteristics?.[k], CHARS[k] ?? k);
// A ranged weapon the system set up on a characteristic its wielder should not shoot it with: a Crossbow or a thrown
// weapon with no skill counts Ballistic Skill, a Blackpowder or Explosive weapon Ranged (Engineering). Every window,
// once a test (the mark malusRanged). -> what it added
export function rangedOdds(test) {
  try {
    const o = test?.preData?.options;
    if (!o || o.malusRanged != null || test.item?.type !== "weapon" || !isRanged(test.item)) return 0;
    o.malusRanged = 0;
    const rs = rangedSkill(test.item.system?.weaponGroup?.value, skillsOf(test.actor));
    if (rs.by !== "bs" && rs.by !== "engineering") return 0;   // its own skill, the system's group, or refused on a line
    const used = usedChar(test.preData, test.characteristicKey);
    if (!used) return 0;   // set up on a skill, or it cannot be told: left as the system made it
    const chars = test.actor?.system?.characteristics ?? {};
    const base = Number(chars[used]?.value ?? 0);
    const want = rs.by === "bs" ? Number(chars.bs?.value ?? 0) : Number(rs.skill.total ?? 0);
    const n = want - base;
    if (!n) return 0;
    o.malusRanged = n;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) + n;
    const name = test.item.name ?? "weapon";
    sayModifier(test, n, rs.by === "bs"
      ? `${charName("bs")} ${want}, not ${charName(used)} ${base}: a ${name} with no Ranged (${RANGED_SPEC[lc(test.item.system?.weaponGroup?.value)]}) (Core p. 297)`
      : `${rs.skill.name} ${want}, not ${charName(used)} ${base}: a ${name} by ${rs.skill.name} (Core p. 297)`);
    return n;
  } catch (e) { console.warn("Malus fight | Ranged Weapon Groups", e); return 0; }
}
const VEHICLE_TINY = -30;
// A shot at a vehicle (#118): WFRP4e 10.1.2 counts a vehicle sheet a Tiny target (-30). The books give it a Size: a
// Dwarfs craft by its length (Core p. 162's heights; the Dwarfs book's table), any other vehicle Large (Enemy in
// Shadows Companion), sky-engine.js vehicleShot. The system's own figure is taken back and its line leaves the card's
// list; the book's goes on. Every window, once a test (the mark malusSize). -> what it added
export function vehicleOdds(test) {
  try {
    const o = test?.preData?.options;
    if (!o || o.malusSize != null || !isRanged(test.item)) return 0;   // Size counts for shooting (Core p. 162)
    const td = tokenDoc(test.context?.targets?.[0]);
    if (td?.actor?.type !== "vehicle") return 0;
    let names = null;
    try { names = globalThis.MalusSky?.vehicleNames?.(td) ?? null; } catch {}
    names ??= [td.actor?.name, td.name].filter(Boolean).join(" / ");
    const line = sizeLine(test.context?.breakdown?.modifiersBreakdown);
    const said = o.sizeModifier != null && o.sizeModifier !== "" && Number.isFinite(Number(o.sizeModifier));
    // neither read (the card in another language): the system's Tiny, as WFRP4e 10.1.2 gives every vehicle (PC step
    // 2026-12-19), so the -30 is still taken back; the card then keeps the system's line beside the book's
    if (!said && !line) console.warn("Malus fight | a vehicle's Size: the system's size line was not read, its Tiny (-30) taken back");
    const had = said ? Number(o.sizeModifier) : (line?.mod ?? VEHICLE_TINY);
    const shot = vehicleShot({ name: names, had });
    o.malusSize = shot.n;
    if (!shot.n) return 0;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) + shot.n;
    sayModifier(test, shot.mod, shot.label);
    unsayLine(test, line?.label ?? null, had);
    return shot.n;
  } catch (e) { console.warn("Malus fight | a vehicle's Size", e); return 0; }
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
export const OUTNUMBERED = "malusOutnumbered";   // Combat flag: {round, lost: [{id: token id, ratio}]} of the last Round's end
const straying = new Set();   // weapon uuids whose stray shot is being set up (afterSetup leaves those be)
// Every ranged test the engine resolves, after the system set it up and before it is rolled (npcAttack, and panel.js for a
// PC's gold button or sheet roll): the -20 for a target Engaged with someone else, unless the system already gave it
// (its own "engaged" status), or the shooter took Shooting into a Group (group: the info groupShot gave).
export function afterSetup(test, { group = null, outnumber = null } = {}) {
  offhandOdds(test);   // the off-hand -20 the system leaves off an attack (#122): in every window, the engine on or not
  heldOdds(test);      // a second strike's roll without the first strike's Advantage (#122)
  rangedOdds(test);    // a Crossbow or thrown weapon on Ballistic Skill, a gun by Ranged (Engineering) (#118)
  vehicleOdds(test);   // a shot at a vehicle counts its Size by the books, not the system's Tiny (#118)
  try {
    const o = test?.preData?.options;
    if (!o || !engineRunning() || straying.has(test.item?.uuid)) return null;
    if (!isRanged(test.item)) return meleeOdds(test, outnumber);
    flightOdds(test);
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
// surpriseNote: the aimed-at target's Surprise ended with this shot (#123), said in the stray hit's line
async function strayHit(A, td, f, surpriseNote = "") {
  const o = A.preData?.options ?? {};
  const s = { at: td.name, roll: A.result?.roll, target: A.result?.target, unmod: Number(A.result?.target) - Number(o.engagedModifier || 0), surpriseNote };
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
async function onHandler(msg) {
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
  const w = takeWanted(A.actor, sceneOf(A.context?.speaker)?.tokens?.get(r.attackerTokenId), target);
  r.free = !!w?.free;
  r.stray = w?.stray ?? null;   // Shooting into Melee: a shot that went astray onto this one (strayHit)
  r.touch = w?.touch ?? null;   // a touch spell's Opposed Melee (Brawling) Test (magic.js, #93): no damage, the spell decides
  const actor = target.actor;
  const ranged = isRanged(A.item);
  const cannot = r.free || !!r.stray || actor.hasCondition?.("unconscious") || actor.hasCondition?.("surprised");
  const close = closeShot(A.item, r.attackerTokenId, target);   // a Pistol at the foe it is Engaged with: a Melee skill may oppose it
  if (cannot || !defencesAgainst(defenceOptions(actor), { ranged, close }).length) {
    r.unopposed = unopposedWhy(actor, A.item, r.free, !!r.stray);
    await until(() => actor.flags?.oppose, 3000);
    await ensureOppose(actor, id);
    await G().messages.get(id).system.opposedHandler.resolveUnopposed();
    return;
  }
  if (isPCActor(actor)) { r.waitingFor = actor.uuid; return; }   // Rule Zero: their player defends (Defend button or sheet)
  const choice = defenceChoice(defenceOptions(actor), { ranged, close, override: w?.defend });
  if (!choice) return;
  await until(() => actor.flags?.oppose, 3000);
  await rollDefence(actor, choice, id, { open: true });
}

export async function rollDefence(actor, opt, handlerId, { open = false } = {}) {
  await ensureOppose(actor, handlerId);
  const ctx = { skipDialog: true, skipTargets: true, ...(open ? { fields: { rollMode: "publicroll" } } : {}) };
  let test;
  if (opt.kind === "dodge") test = await actor.setupSkill(opt.item ?? "Dodge", ctx);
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
// DM as before, with one fact added: who could be meant. Runs on the roller's own client (panel.js's rollTest hook).
const SHEET_WAIT_MS = 4000;   // the roll's card: the system posts it just after the rollTest hook
const SHEET_SETTLE_MS = 250;  // and runs its own handleOpposed right after that (nothing, at no target)
const foeOf = (a, b) => { try { return !!globalThis.MalusNPC?.foes?.(a, b); } catch { return false; } };
// -> {td: the PC's token or null, why: null when it is the case, else why not (blows-engine.js sheetCase)}
export function sheetCaseOf(test) {
  try {
    const actor = test?.actor, ctx = test?.context ?? {};
    const td = tokenDoc(ctx.speaker) ?? tokenOf(actor);
    const c = td ? fightOn(td.parent) : null;
    const why = sheetCase({ engine: engineRunning(), pc: isPCActor(actor), attack: isAttack(test), targets: ctx.targets?.length ?? 0,
      defending: !!(actor?.isOpposing || ctx.defending), reroll: !!(ctx.reroll || ctx.fortuneUsedReroll || ctx.fortuneUsedAddSL),
      fight: !!c, ownTurn: !!c && !!td && c.combatant?.tokenId === td.id });
    return { td: why ? null : td, why };
  } catch (e) { console.warn("Malus fight | sheet roll", e); return { td: null, why: `failed: ${e?.message ?? e}` }; }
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
  const f = sheetFoe({ targeted: held.map(side), engaged: engagedTokens(td).map(side) });
  if (!f.pick) return { fact: sheetFact({ pc: who, why: f.why, could: f.could }) };
  const foe = f.pick.td, at = foe.name;
  const shut = shotBlocked(td, t.item, t.actor);
  if (shut) return { fact: sheetFact({ pc: who, why: "refused", at, by: f.by, refusal: shotRefusal(who, shut) }) };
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
  return td ? keepSheetAttack(test, td) : null;
}

// -------- a result (opposed message): hold for a PC's reroll if the rules give one, then settle
async function onResult(msg) {
  const ot = msg.system?.opposedTest;
  const hid = msg.system?.handlerId;
  if (!ot || !hid || !isAttack(ot.attackerTest)) return;
  const r = rec(hid);
  r.mode ??= modeOf(sceneOf(ot.defenderTest?.context?.speaker) ?? sceneOf(ot.attackerTest?.context?.speaker));
  if (r.applied) {   // a reroll after the hit was applied: the first result stands, and the spend is given back (#105 B1)
    await setFlag(msg, { state: "late" });
    try { await msg.system.updateResultMessage?.("Applied once already by the DM Helper: this later result changes nothing."); } catch {}
    await lateBack(r, ot).catch((e) => console.warn("Malus fight | late spend", e));
    return;
  }
  r.result = msg.id;
  clearTimeout(r.timer);
  try {   // for the hold guard and the failure line (#103): whose hit, and what the card says
    r.defTokenId = targetTokenId(hid) ?? ot.defenderTest?.context?.speaker?.token ?? r.defTokenId ?? null;
    r.defActorUuid = ot.defenderTest?.actor?.uuid ?? r.defActorUuid ?? null;
    r.card = cardFacts(ot);
  } catch {}
  await setFlag(G().messages.get(hid), { state: "pending", at: Date.now() });
  const res = ot.result ?? {};
  const D = ot.defenderTest;
  const burns = ablazeOnly(ot.attackerTest?.item);   // an Incendiary's hit: its Ablaze alone (#121)
  if (res.winner === "attacker" && (burns || (Number.isFinite(Number(res.damage?.value)) && res.damage?.value !== null))) {
    const def = D?.actor;
    // a kept greenskin leader who lost a defence and holds Fortune (nemesis traits #98 Build 2): the hit waits for the DM
    if (await luckHold(r, hid, ot)) return;
    const ms = holdFor({ pcDefender: isPCActor(def), fortune: fortuneOf(def), crit: !!ot.attackerTest?.result?.critical,
      damage: burns ? 0 : res.damage.value, tb: tbOf(def), wounds: wounds(def) });
    if (ms && !r.take) {
      // a reroll inside "Give me a moment" keeps the longer wait
      r.until = r.extended && r.until > Date.now() + ms ? r.until : Date.now() + ms;
      const loc = res.hitloc?.value;
      const crit = !!ot.attackerTest?.result?.critical;
      const canDeflect = crit && (def.physicalNonDamagedArmourAtLocation?.(loc)?.length ?? 0) > 0;
      // the facts the player's options note needs (options.js): the defence roll and the attack's SL and target
      const A = ot.attackerTest, dMsg = D && !D.context?.unopposed ? (D.message?.id ?? D.context?.messageId ?? null) : null;
      const used = D?.fortuneUsed ?? {};
      r.hitOffer = { handlerId: hid, actorUuid: def.uuid, loc: locationName(loc, def), damage: res.damage?.value ?? null, ...fireOf(A), crit, canDeflect,
        dear: ms === DEAR_MS, atkSL: Number(A?.result?.SL ?? 0), atkTarget: Number(A?.result?.target ?? 0),
        def: dMsg ? { messageId: dMsg, failed: !!D.failed, sl: Number(D.result?.SL ?? 0), target: Number(D.result?.target ?? 0),
          canReroll: !!D.failed && !used.reroll, canAddSL: !used.SL } : null };
      offer({ hit: { ...r.hitOffer, until: r.until, extended: !!r.extended } });
      if (!r.held) holdSay(r, def);
      // what the PC holds as the hold begins: a hit dropped later is still closed to a spend (#105 B1); landing overwrites it
      try { if (isPCActor(def)) r.pools ??= { [def.uuid]: { ...poolsOf(def), used: { ...(D?.fortuneUsed ?? {}) } } }; } catch {}
      r.timer = setTimeout(() => settle(hid).catch((e) => console.error("Malus fight | settle", e)), r.until - Date.now());
      return;
    }
  }
  await settle(hid);
}

// -------- a nemesis's Fortune (nemesis traits #98 Build 2, brief nemesis-traits.md): a leader with Fortune left who
// lost a defence has the hit held, as a PC's is, and the DM's next prompt says so. "> Do: luck <leader>, reroll | sl"
// spends (nemesis.js runs the system's own reroll, and the new result settles here as any result does); any other
// reply lets the hit land as rolled: the bridge sends one chore when the reply to that prompt has ended, after the
// reply's own Do lines (bridge.py _luck_pass; do.js hands it to luckPass), or LUCK_MS with no reply at all. Nothing
// is held when he has none left, or when there was no defence to roll again.
export const LUCK_MS = 300000;
async function luckHold(r, hid, ot) {
  if (r.luck?.done || r.take) return false;
  if (r.luck) {                                   // another result of the same attack came while it waits (a PC's own spend)
    r.timer = setTimeout(() => luckPass(hid), Math.max(1000, r.luck.until - Date.now()));
    return true;
  }
  const N = globalThis.MalusNemesis;
  const D = ot.defenderTest, A = ot.attackerTest, res = ot.result ?? {};
  if (!N?.fortuneFor || !D || D.context?.unopposed || isPCActor(D.actor)) return false;
  const scene = sceneOf(D.context?.speaker) ?? sceneOf(A?.context?.speaker);
  const td = scene?.tokens?.get?.(targetTokenId(hid) ?? D.context?.speaker?.token) ?? null;
  const who = td ? N.fortuneFor(td) : null;
  if (!who || who.left <= 0) return false;
  r.luck = { at: Date.now(), until: Date.now() + LUCK_MS, tokenId: td.id, done: false };
  r.timer = setTimeout(() => luckPass(hid), LUCK_MS);
  const failedDef = D.failed === true || D.result?.outcome === "failure";
  await tellDM(r.mode, N.engine.holdLine(who.rec, N.sessionId(), { attacker: A?.context?.speaker?.alias ?? nameOf(A?.actor), token: td.name,
    damage: res.damage?.value ?? null, ...fireOf(A), atkTarget: Number(A?.result?.target ?? 0), loc: locationName(res.hitloc?.value ?? "body", D?.actor), crit: !!A?.result?.critical, defRoll: D.result?.roll ?? "?",
    defTarget: D.result?.target ?? "?", defSL: Number(D.result?.SL ?? 0), atkSL: Number(A?.result?.SL ?? 0), defFailed: failedDef }));
  return true;
}
// no spend: the hit lands as rolled (hid: one attack; none: every one waiting in that mode)
function luckPass(hid = null, mode = null) {
  for (const r of hid ? [recs.get(hid)] : [...recs.values()]) {
    if (!r?.luck || r.luck.done || (mode && r.mode !== mode)) continue;
    r.luck.done = true;
    clearTimeout(r.timer);
    settle(r.id).catch((e) => console.error("Malus fight | settle", e));
  }
}
// a luck line took it: the new result settles it; should the system post none, the first lands after all
function luckTaken(hid) {
  const r = recs.get(hid);
  if (!r?.luck || r.luck.done) return false;
  r.luck.done = r.luck.spent = true;
  clearTimeout(r.timer);
  r.timer = setTimeout(() => settle(hid).catch((e) => console.error("Malus fight | settle", e)), 20000);
  return true;
}
// Is this test a side of an attack the engine knows? -> {hid, landed, held} or null (nemesis.js, before a spend)
function luckFor(testMessageId, tokenId = null) {
  const idOf = (T) => T?.message?.id ?? T?.context?.messageId ?? null;
  for (const r of [...recs.values()].reverse()) {
    let ot = null;
    try { ot = G().messages.get(r.result)?.system?.opposedTest ?? null; } catch {}
    const mine = ot && [idOf(ot.attackerTest), idOf(ot.defenderTest)].includes(testMessageId);
    if (mine || (r.luck && !r.luck.done && tokenId && r.luck.tokenId === tokenId)) return { hid: r.id, landed: !!r.applied, held: !!r.luck && !r.luck.done };
  }
  return null;
}
// A spend on a test of an attack whose hit had landed (#105 B1, B3): what the PC paid since the hit landed comes back
// (Fortune +1, or Corruption -1 for a Dark Deal), the player gets one private line, the DM one digest fact, no turn.
const corruptionOf = (a) => Number(a?.system?.status?.corruption?.value ?? 0);
const poolsOf = (a) => ({ fortune: fortuneOf(a), corruption: corruptionOf(a), used: null });
async function lateBack(r, ot) {
  for (const [T, side] of [[ot?.defenderTest, "def"], [ot?.attackerTest, "atk"]]) {
    const a = T?.actor, was = a && isPCActor(a) ? r.pools?.[a.uuid] : null;
    if (!was) continue;
    // the system takes the point in the player's window before it rolls again: give its update a moment to arrive
    await until(() => fortuneOf(a) < was.fortune || corruptionOf(a) > was.corruption, 1500);
    // only this test's own spend: its fortuneUsed changed since the hit landed (a point spent on another roll meanwhile is
    // not given back), or Corruption rose (a Dark Deal); a system that keeps no fortuneUsed is read by the pool alone
    const now = T?.fortuneUsed;
    const ownSpend = !now || (!!now.reroll && !was.used?.reroll) || (!!now.SL && !was.used?.SL);
    const kind = spendKind({ fortuneDrop: ownSpend ? was.fortune - fortuneOf(a) : 0, corruptionRise: corruptionOf(a) - was.corruption });
    const back = lateSpend({ applied: true, kind });
    if (!back) continue;
    const used = T?.fortuneUsed ?? {};
    const what = used.SL && !was.used?.SL ? "+1 SL" : "reroll";
    if (back.fortune) await a.update({ "system.status.fortune.value": Math.min(was.fortune, fortuneOf(a) + back.fortune) });
    if (back.corruption) await a.update({ "system.status.corruption.value": Math.max(was.corruption, corruptionOf(a) + back.corruption) });
    was.used = { ...used };
    await whisperPlayer(a, back.words);
    try { globalThis.DMHelperWatch?.say?.(lateFact({ pc: nameOf(a), what, kind }), r.mode); } catch (e) { console.warn("Malus fight | late fact", e); }
    const m = T?.message ?? (T?.context?.messageId ? G().messages.get(T.context.messageId) : null);
    if (side === "def" && m) await markLanded(m, { actor: a.uuid, skill: lateSkill(T), hid: r.id });
  }
}
const lateSkill = (T) => { try { return String(T?.skill?.name ?? T?.item?.name ?? ""); } catch { return ""; } };
// one private line to the PC's own player(s); a card code makes, never a turn (made-by.js marks it "code")
async function whisperPlayer(actor, words) {
  try {
    const users = G().users?.contents ?? [...(G().users ?? [])];
    let to = users.filter((u) => !u.isGM && actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
    // a PC played from the Gamemaster window: the GM windows get it; never an empty list (that would post it to everyone)
    if (!to.length) to = users.filter((u) => u.isGM && u.name !== "Claude").map((u) => u.id);
    if (!to.length) to = users.filter((u) => u.isGM).map((u) => u.id);
    if (!to.length) return;
    await globalThis.ChatMessage.create({ content: `<p><b>Fortune:</b> ${words}</p>`, speaker: { alias: "DM Helper" }, whisper: to });
  } catch (e) { console.warn("Malus fight | late whisper", e); }
}

// code could not finish an attack: the DM works it out by the book and names its harm with "> Damage:" (still one
// hand on the numbers; the card's Apply Damage stays refused)
async function failed(mode, e, applied = false, card = null, blastSaid = "") {
  await tellDM(mode ?? "campaign", failLine({ error: e?.message ?? e, applied, card, blastSaid }));
}
// A shot into a group whose hit only the group bonus made (groupHit: +0 SL), else null; and an Incendiary's facts with it
const groupMade = (A, damage = 0) => {
  const g = A?.preData?.options?.malusGroup;
  return g ? groupHit({ bonus: g.bonus, roll: A.result?.roll, target: A.result?.target, sl: A.result?.SL, damage, autoWin: autoRoll().autoWin }) : null;
};
const fireOf = (A) => fireFacts(A, { noSL: !!groupMade(A) });
// the card's facts, read while they can be (a card whose actor is gone may throw)
function cardFacts(ot) {
  try {
    const A = ot?.attackerTest, D = ot?.defenderTest, res = ot?.result ?? {};
    const dmg = res.damage?.value;
    return { attacker: A?.context?.speaker?.alias ?? nameOf(A?.actor), defender: D?.context?.speaker?.alias ?? nameOf(D?.actor),
      winner: res.winner, diff: Number(res.differenceSL ?? 0) || 0, damage: Number.isFinite(Number(dmg)) && dmg !== null ? Number(dmg) : null, ...fireOf(A),
      blast: A?.result?.outcome === "success" ? blastRating(A.item) : 0,
      loc: res.hitloc?.value ? locationName(res.hitloc.value, D?.actor) : "" };
  } catch { return null; }
}
// the DM's digest hears of a held hit, and of its end (watch.js "hold" events; watch.py prints only one still waiting)
const playerName = (a) => String(rollerOf(a)).replace(/\s*\(player\)\s*$/i, "");
function holdSay(r, def, moment = false) {
  r.held = true;
  const line = holdLine({ pc: nameOf(def), player: playerName(def), seconds: (r.until - Date.now()) / 1000, moment });
  try { globalThis.DMHelperWatch?.hold?.({ id: r.id, line, until: r.until, mode: r.mode }); } catch (e) { console.warn("Malus fight | hold", e); }
}
function holdEnd(r) {
  if (!r.held || r.endedAt) return;
  r.endedAt = Date.now();
  try { globalThis.DMHelperWatch?.hold?.({ id: r.id, done: true, mode: r.mode }); } catch (e) { console.warn("Malus fight | hold", e); }
}
async function setFlag(m, v) { try { if (m) await m.setFlag(MOD, "fight", v); } catch (e) { console.warn("Malus fight | flag", e); } }

async function settle(hid) {
  const r = rec(hid);
  if (r.settling || r.applied) return;
  r.settling = true;
  r.blastSaid = "";
  clearTimeout(r.timer);
  offer({ done: hid });
  holdEnd(r);
  try {
    const msg = G().messages.get(r.result);
    const ot = msg?.system?.opposedTest;
    if (!ot) return;
    await undoAdvantage(r);                       // an earlier result of this attack (a reroll since) no longer stands
    const A = ot.attackerTest, D = ot.defenderTest, res = ot.result ?? {};
    const atk = A.actor, def = D.actor;
    const conds0 = condKey(condsNow(atk)) + "|" + condKey(condsNow(def));   // a Condition that comes or goes makes it no routine blow (#88)
    if (r.held && defenderGone(def, r.defTokenId ?? targetTokenId(hid), sceneOf(D.context?.speaker) ?? sceneOf(A.context?.speaker))) {
      r.dropped = r.applied = true;               // a held hit with nobody left to take it (a test's clean-up): dropped, no line (#103 A5)
      await setFlag(G().messages.get(hid), { state: "dropped", at: Date.now() });
      return;
    }
    const scene = sceneOf(D.context?.speaker) ?? sceneOf(A.context?.speaker) ?? playersScene();
    const f = factsOf(ot);
    if (!f.def) f.unopposed = r.unopposed ?? unopposedWhy(def, A.item, r.free, !!r.stray);
    if (r.stray) f.notes.push(strayText(r.stray));
    if (r.stray?.surpriseNote) f.notes.push(r.stray.surpriseNote);
    const grp = f.ranged ? A.preData?.options?.malusGroup ?? null : null;   // Shooting into a Group (afterSetup)
    if (grp) f.notes.push(groupText(grp));
    // an unopposed attack hits only on a success (Core p. 159); the system lets a failed roll at 0 SL through
    if (!f.def && f.winner === "attacker" && A.result?.outcome !== "success" && !def?.hasCondition?.("unconscious")) f.winner = "defender";
    // a hit only the group bonus made succeeds with +0 SL (Core p. 162): its damage without the SL, and against a
    // defence (a shield) the opposed test is won again at +0 SL, or lost (higher SL wins; a tie, the higher target)
    const burns = ablazeOnly(A.item);             // an Incendiary's hit: its Ablaze alone (#121, below)
    const gh = grp && f.winner === "attacker" && (burns || res.damage?.value != null) ? groupMade(A, res.damage?.value ?? 0) : null;
    if (gh && f.def) {
      const dsl = Number(D.result?.SL ?? 0);
      if (!(dsl < 0 || (dsl === 0 && Number(A.result?.target) > Number(D.result?.target)))) {
        f.winner = "defender";
        f.notes.push(`Only the group bonus made the shot hit, so it is a hit at +0 SL (Core p. 162), and at +0 SL ${f.defender}'s defence (${dsl >= 0 ? "+" : ""}${dsl} SL) wins.`);
      }
    }
    if (r.touch) {   // a touch spell's Opposed Test (#93): the attack does no harm of its own; magic.js lands the spell or not
      r.applied = true;
      await setFlag(G().messages.get(hid), { state: "applied", at: Date.now(), touch: true });
      await moveAdvantage(r, advantageMoves({ opposed: !!f.def, winner: f.winner, wounded: false }), atk, def);
      const t = (x) => (x ? `${x.result?.roll ?? "?"} against ${x.result?.target ?? "?"}, ${Number(x.result?.SL ?? 0) >= 0 ? "+" : ""}${Number(x.result?.SL ?? 0)} SL` : "");
      const text = f.def ? `Brawling ${t(A)}; ${f.defender}'s ${D.item?.name ?? D.result?.skill ?? "defence"} ${t(D)}` : `Brawling ${t(A)}, unopposed (${f.unopposed})`;
      try { await globalThis.MalusMagic?.touched?.(r.touch, { won: f.winner === "attacker", text }); } catch (e) { console.error("Malus fight | touch", e); }
      return;
    }
    let woundedDef = false, woundedAtk = false;
    if (f.winner === "attacker") {
      const loc = res.hitloc?.value ?? "body";
      if (!burns && (res.damage?.value === null || res.damage?.value === undefined)) {
        f.hit = { loc: locationName(loc, def), unknown: true };
      } else {
        const before = wounds(def);
        // an Incendiary's hit does no damage of its own (Core p. 295, Damage: Special; Dustin's answer, #121): the system's
        // 0+SL is not applied, and its 1+SL Ablaze (the Blast below) is the harm. A double is still a Critical (Core p. 159).
        if (gh?.less) f.notes.push(`Only the group bonus made it hit, so it is a hit at +0 SL${burns ? "" : `: ${gh.less} less damage than the card's`} (Core p. 162).`);
        const dmg = gh ? gh.damage : res.damage?.value;
        let html = burns ? `The ${A.item?.name ?? "Incendiary"} does no damage of its own (Core p. 295, Damage: Special): only its Ablaze, given by the DM Helper.` : null;
        if (!burns) {
          applying.add(hid);
          try { html = await def.applyDamage(dmg, { opposedTest: ot }); } finally { applying.delete(hid); }
        }
        r.applied = true;
        await setFlag(G().messages.get(hid), { state: "applied", at: Date.now(), html: String(html ?? "").slice(0, 2000) });
        try {   // what each PC holds as the hit lands, and the defence's own roll marked landed (#105 B1, B2)
          r.pools = {};
          for (const x of [def, atk]) if (isPCActor(x)) r.pools[x.uuid] = { ...poolsOf(x), used: { ...((x === def ? D : A)?.fortuneUsed ?? {}) } };
          const dMsg = f.def ? (D.message ?? (D.context?.messageId ? G().messages.get(D.context.messageId) : null)) : null;
          if (dMsg && isPCActor(def)) await markLanded(dMsg, { actor: def.uuid, skill: lateSkill(D), hid });
        } catch (e) { console.warn("Malus fight | landed mark", e); }
        try { await msg.system.updateResultMessage(html); } catch (e) { console.warn("Malus fight | card", e); }
        let ap = {};
        if (burns) f.hit = { loc: locationName(loc, def), ablazeOnly: true, before, after: before };
        else {
          await until(() => wounds(def) !== before, 2000);
          ap = parseApplied(html);
          f.hit = { loc: locationName(loc, def), damage: dmg, wounds: ap.lost ?? Math.max(0, before - wounds(def)), before, after: wounds(def), ward: ap.ward };
          woundedDef = before > wounds(def);
        }
        const n0 = f.crits.length;
        if (A.result?.critical) {
          const arm = r.deflect ? def.physicalNonDamagedArmourAtLocation?.(loc)?.[0] : null;
          if (arm) {
            await arm.system.damageItem(1, [loc]);
            f.crits.push({ on: nameOf(def), loc: locationName(loc, def), deflected: arm.name });
          } else f.crits.push(await critical(def, loc, Number(A.result?.critModifier ?? 0)));
        }
        if (ap.crit) f.crits.push(await critical(def, locOfTable(ap.crit.table) ?? loc, ap.crit.modifier));
        f.hit.after = await afterCrits(def, f.crits.slice(n0), f.hit.after);
        if (wounds(def) < before) woundedDef = true;
        await atZero(def, before, f.notes, scene);
      }
    }
    const struck = scene?.tokens?.get?.(targetTokenId(hid) ?? D.context?.speaker?.token) ?? null;
    f.blast = await strikeBlast({ A, hid, scene, struck, won: f.winner === "attacker", noSL: !!gh });
    r.blastSaid = blastText(f.blast);             // for the failure line, should the rest fail
    const nDef = f.crits.length;                  // the Critical Wounds so far are the defender's (effects on the map)
    // a defender's successful double with a weapon is a Critical too (Core p. 160): the attacker takes it
    if (f.def && D.result?.critical && D.result?.hitloc?.result) {
      const loc = atk.convertHitLoc?.(D.result.hitloc.result) ?? D.result.hitloc.result;
      const before = wounds(atk);
      const c = await critical(atk, loc, Number(D.result?.critModifier ?? 0));
      f.crits.push(c);
      await afterCrits(atk, [c], before);
      woundedAtk = true;
      await atZero(atk, before, f.notes, scene);
    }
    if (A.result?.fumble) f.oops.push(await oops(atk));
    if (f.def && D.result?.fumble) f.oops.push(await oops(def));
    for (const c of f.crits) if (c.death) f.notes.push(c.pc ? `${c.on}'s Critical Wound is Death: Fate can save them (the player's choice).` : `${c.on}'s Critical Wound is Death: marked dead.`);
    for (const c of f.crits) if (c.death && c.pc && c.uuid) tellPlayer({ actorUuid: c.uuid, kind: "death", why: `a Critical Wound (${c.name}) is Death` });
    if (!r.stray) {   // Surprise ends after the first attack on them, a free attack too (Core pp. 157, 169); a stray shot was not at them
      const n = await endSurprise(def, f.defender);
      if (n) f.notes.push(n);
    }
    // a stray shot was aimed at someone else: the shooter gains nothing by it; the one it hit loses all Advantage when it
    // wounds them (Core p. 164), as anyone who loses Wounds does
    const moves = r.stray ? (woundedDef ? [{ who: "defender", op: "zero" }] : []) : advantageMoves({ opposed: !!f.def, winner: f.winner, wounded: woundedDef });
    await moveAdvantage(r, moves, atk, def);
    if (woundedAtk && advOf(atk)) await moveAdvantage(r, [{ who: "attacker", op: "zero" }], atk, def);
    try { await dualStrike(r, { A, atk, f, scene }); } catch (e) { console.warn("Malus fight | Dual Wielder", e); }   // #122
    f.advantage = { [f.attacker]: advOf(atk), [f.defender]: advOf(def) };
    Object.assign(f, roundAndNext(scene, A.context?.speaker?.token));
    if (!r.applied) await setFlag(G().messages.get(hid), { state: f.winner === "attacker" ? "applied" : "miss", at: Date.now() });
    if (!isRanged(A.item)) {
      meleeResolved({ attacker: atk, defender: def, winner: f.winner, hit: !!f.hit, free: !!r.free, handlerId: hid, scene });
      try {   // a Deathblow that cannot be read costs its note only, never the line of a hit already applied
        const dn = deathblow({ scene, atk, def, f, attackerTokenId: A.context?.speaker?.token, defenderTokenId: targetTokenId(hid) ?? D.context?.speaker?.token,
          deadByCrit: f.crits.slice(0, nDef).some((c) => c.death) });
        if (dn) f.notes.push(dn);
      } catch (e) { console.warn("Malus fight | Deathblow", e); }
    }
    fightSettled(() => settledInfo({ handlerId: hid, sceneId: scene?.id ?? null, item: A.item, winner: f.winner,
      attacker: tokenFacts(scene, A.context?.speaker?.token), defender: tokenFacts(scene, targetTokenId(hid) ?? D.context?.speaker?.token),
      defence: f.def ? defenceKind(D) : "", wounds: Number.isFinite(f.hit?.before) ? f.hit.before - wounds(def) : 0,
      crits: f.crits.map((c, i) => ({ ...c, side: i < nDef ? "defender" : "attacker" })), fumble: !!A.result?.fumble, down: wounds(def) <= 0 }));
    f.held = !!r.held;
    const line = resultLine(f);
    r.line = line;
    let blow = null;
    try {   // the result as data, with the rule that says whether code may tell it (#88); facts that cannot be read wake the holder
      const aTok = A.context?.speaker?.token ?? null, dTok = targetTokenId(hid) ?? D.context?.speaker?.token ?? null;
      const hit = f.winner === "attacker" && !!f.hit;
      blow = blowData({ attacker: { name: f.attacker, tokenId: aTok, pc: isPCActor(atk) }, defender: { name: f.defender, tokenId: dTok, pc: isPCActor(def) },
        hit, part: f.hit?.loc, lost: f.hit?.wounds, before: f.hit?.before, after: f.hit?.after, max: Number(def?.system?.status?.wounds?.max ?? 0) || null,
        defence: f.def ? defenceKind(D) : "", ranged: f.ranged, weapon: f.weapon, round: f.round ?? null, next: f.next ?? null, nextPC: f.nextPC, free: !!r.free,
        why: routineWhy({ hit, unknown: !!f.hit?.unknown, crit: !!(f.atk?.crit || f.def?.crit), fumble: !!(f.atk?.fumble || f.def?.fumble),
          critWounds: f.crits.length, oops: f.oops.length, ward: !!f.hit?.ward, atkWounds: wounds(atk), defWounds: wounds(def),
          defPC: isPCActor(def), atkPC: isPCActor(atk), after: f.hit?.after, max: def?.system?.status?.wounds?.max,
          conds: conds0 !== condKey(condsNow(atk)) + "|" + condKey(condsNow(def)), notes: f.notes.length + (f.blast ? 1 : 0) + (f.hit?.ablazeOnly ? 1 : 0),
          atkIn: !!combatantOf(scene?.tokens?.get?.(aTok)), defIn: !!combatantOf(scene?.tokens?.get?.(dTok)) }) });
    } catch (e) { console.warn("Malus fight | blow facts", e); blow = null; }
    const ans = await tellDM(r.mode, withSheets(line, f), blow);
    if (blow) await afterBlow(r.mode, blow, ans, scene);
  } catch (e) {
    console.error("Malus fight | settle", e);
    r.failed = true;
    await failed(r.mode, e, r.applied, r.card, r.blastSaid);
  } finally { r.settling = false; }
}

// Every resolved melee attack passes through here, from an NPC line or a player's own roll. The NPC movement
// build (brief npc-state-movement.md) adds its note of who is Engaged (Core p. 159) at this one place.
export function meleeResolved(info) {
  try { globalThis.Hooks?.callAll?.("malusMeleeResolved", info); } catch (e) { console.warn("Malus fight | melee hook", e); }
}

// Effects on the map (issue #50, effects.js plays them): every attack settled for good, every failed shot and every
// "> Damage:" line passes through here once, after the numbers are applied. Nothing waits on it, and the fight's own
// numbers, line and timing stay as they were. It takes a function that makes the facts, so a fact that cannot be
// read costs the effect only, never the DM's line.
export function fightSettled(facts) {
  try { globalThis.Hooks?.callAll?.("malusFightSettled", facts()); } catch (e) { console.warn("Malus fight | settled hook", e); }
}
// What the defender rolled: "" unopposed, "melee" a melee weapon or trait or a Melee skill (a parry, a shield),
// "dodge", else "other"
export function defenceKind(test) {
  if (!test) return "";
  const i = test.item;
  if ((i?.type === "weapon" && !isRanged(i)) || (i?.type === "trait" && i.system?.isMelee)) return "melee";
  const name = lc(i?.name ?? test.context?.title ?? "");
  if (i?.type === "skill" && /^melee\b/.test(name)) return "melee";
  if (/\bdodge\b/.test(name)) return "dodge";
  return "other";
}
// A weapon or attack trait as the hook carries it (effects.js picks its animation from these)
export const itemFacts = (item) => ({ name: String(item?.name ?? ""), type: item?.type === "trait" ? "trait" : "weapon",
  group: item?.type === "weapon" ? String(item.system?.weaponGroup?.value ?? "") : "", ranged: isRanged(item) });
// The hook's facts, plain values only: crits are [{side: "defender" | "attacker", death, deflected?}] (one turned by
// armour is none), wounds what the defender lost in all
export function settledInfo({ handlerId = null, messageId = null, sceneId = null, attacker = null, defender = null, item = null,
  winner = "defender", defence = "", wounds = 0, crits = [], fumble = false, down = false, landed = null } = {}) {
  const tok = (t) => ({ tokenId: t?.tokenId ?? null, hidden: !!t?.hidden });
  return {
    handlerId, messageId, sceneId, attacker: tok(attacker), defender: tok(defender),
    item: item ? itemFacts(item) : null,
    winner: winner === "attacker" ? "attacker" : "defender", defence: defence || "",
    wounds: Math.max(0, Number(wounds) || 0),
    crits: (crits ?? []).filter((c) => c && !c.deflected).map((c) => ({ on: c.side === "attacker" ? "attacker" : "defender", death: !!c.death })),
    fumble: !!fumble, down: !!down,
    // where a missed throw came down (#120), px on the scene: effects.js plays the throw (and a bomb's blast) there
    landed: landed && Number.isFinite(Number(landed.x)) && Number.isFinite(Number(landed.y)) ? { x: Math.round(Number(landed.x)), y: Math.round(Number(landed.y)) } : null,
  };
}
const tokenFacts = (scene, id) => { const t = id ? scene?.tokens?.get?.(id) : null; return { tokenId: t ? id : null, hidden: !!t?.hidden }; };
// the defender of a held hit is gone: its actor deleted, or its token no longer on the fight's scene
function defenderGone(def, tokenId, scene) {
  if (!def) return true;
  try {
    if (!def.isToken && def.id && G().actors?.get && !G().actors.get(def.id)) return true;
    if (tokenId && scene?.tokens?.get && !scene.tokens.get(tokenId)) return true;
  } catch {}
  return false;
}
const targetTokenId = (hid) => { try { return G().messages.get(hid)?.system?.opposedHandler?.target?.id ?? null; } catch { return null; } };

// -------- a misfire (pure parts and the rule above): the hit on the shooter, the weapon off the sheet, a PC's wait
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
const misfireHolds = new Map();   // a PC's misfire (or missed Blast throw) waiting on their Fortune: the attack message's id -> the function that ends the wait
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

// -------- a missed throw's scatter and a Blast (#120, #121; the rules above scatterText, the geometry blast-engine.js)
const gridSize = (scene) => Number(scene?.grid?.size) || 100;   // px a square
const perYard = (scene) => gridSize(scene) / (Number(scene?.grid?.distance) || 2);   // px a yard
const centreOf = (td) => { const s = gridSize(td?.parent);
  return { x: Number(td?.x ?? 0) + ((Number(td?.width) || 1) * s) / 2, y: Number(td?.y ?? 0) + ((Number(td?.height) || 1) * s) / 2 }; };
// a wall that stops movement between two points, when this window has that scene drawn (as npc.js reads it): mode "any"
// -> true or null, "closest" -> the point it meets, or null
function wallAt(scene, a, b, mode = "any") {
  try {
    const backend = globalThis.CONFIG?.Canvas?.polygonBackends?.move;
    if (!backend?.testCollision || globalThis.canvas?.scene?.id !== scene?.id) return null;
    return backend.testCollision(a, b, { type: "move", mode }) || null;
  } catch { return null; }
}
const isGoneTok = (t) => { try { return !!globalThis.MalusNPC?.isGone?.(t); } catch { return false; } };
// the tokens a scatter or a Blast can reach: an actor's, not dead, not put away by "> Move: ... out"
function reachable(scene) {
  const size = gridSize(scene);
  return [...(scene?.tokens ?? [])].filter((t) => t?.actor && !t.actor.hasCondition?.("dead") && !isGoneTok(t))
    .map((t) => ({ id: t.id, name: t.name, x: Number(t.x), y: Number(t.y), w: Number(t.width) || 1, h: Number(t.height) || 1, size,
      elevation: Number(t._source?.elevation ?? t.elevation) || 0, hidden: !!t.hidden }));
}
const damageOf = (item) => Number(item?.system?.Damage ?? item?.Damage) || 0;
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
export async function scatterShot(A, td, aTok, { scene }) {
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
      await globalThis.ChatMessage.create({ content: `<p><b>Scatter</b> (Core p. 163): ${who}'s ${out.weapon} missed ${out.target}. ${dice}${out.wall ? "; a wall stopped it short" : ""}.</p>${diagram}`,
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
// -> the Ablaze given, 0 when the system refused it (it answers some refusals with a string, as do.js reads it)
async function giveAblaze(actor, n) {
  try { const r = await actor.addCondition("ablaze", n); if (typeof r === "string") throw new Error(r); return n; }
  catch (e) { console.warn("Malus fight | Ablaze", e); return 0; }
}
const ablazeFact = (n, want) => (n ? { ablaze: n } : { ablaze: 0, ablazeFailed: want });
// A Blast at a point (Core p. 297). test: the attack's (its SL and damage, the weapon); rating: its yards (0: none, e.g.
// unused, the Blast an untrained thrower's weapon lost, Core p. 294); struck: {id, defended} the one the attack was at,
// on a hit or a defended throw (none after a scatter); noSL: a hit only the bonus for a group made (+0 SL, Core p. 162);
// reached: the ids of the tokens it has reached, filled as it goes (strikeBlast); where: the line's words for the point.
// -> blastText's record; never throws
export async function blastAt(scene, point, { test = null, item = test?.item ?? null, rating = 0, unused = 0, scattered = false, struck = null, noSL = false, reached = new Set(), elevation = 0, where = "where it landed" } = {}) {
  const cardSL = Math.trunc(Number(test?.result?.SL ?? 0)) || 0, sl = scattered || noSL ? 0 : cardSL;
  const out = { weapon: item?.name ?? "weapon", rating, unused, where, scattered, sl, incendiary: isIncendiary(item), damage: hasDamage(item), amount: 0, ablaze: 0, hit: [], sheltered: [], hidden: [] };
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
    const toks = reachable(scene);
    const c = caught({ point, rating, tokens: toks, pxPerYard: perYard(scene), elevation, blocked: (a, b) => !!wallAt(scene, a, b) });
    out.sheltered = c.sheltered.filter((x) => !x.hidden).map((x) => x.name);
    for (const x of c.hit) {
      const td = x.id === struck?.id || reached.has(x.id) ? null : scene.tokens.get(x.id);
      if (!td?.actor) continue;
      if (td.hidden) { out.hidden.push(td.name); continue; }
      reached.add(x.id);
      const v = { name: td.name, yards: x.yards, pc: isPCActor(td.actor) };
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
// everyone else within its yards, the thrower too (above scatterText); a defence that beat it spares only the one who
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

// -------- a failed shot: the system posts "failed" and makes no result (and leaves the target flagged)
async function onFailedShot(msg) {
  const aid = msg.flags?.["dice-so-nice"]?.linkedTo;
  if (!aid || told.has(aid)) return;
  const am = G().messages.get(aid);
  const A = am?.system?.test;
  if (!isAttack(A) || !isRanged(A.item)) return;
  told.add(aid);
  const item = A.item, o = A.preData?.options ?? {}, who = A.context?.speaker?.alias ?? nameOf(A.actor);
  const aTok = A.context?.speaker?.token ?? null;
  const strays = strayShot({ roll: A.result?.roll, target: A.result?.target, engagedModifier: o.engagedModifier, outcome: A.result?.outcome, autoFail: autoRoll().autoFail });
  // a misfire (#119), once for the shot, whatever it was aimed at: a PC's waits for their Fortune first (a reroll in time
  // is a shot of its own, and this one is told nothing), then it lands at once, before the line is written
  const sp0 = A.context?.targets?.[0], scene0 = sp0 ? G().scenes.get(sp0.scene) : null;
  const td0 = sp0 ? scene0?.tokens?.get(sp0.token) : null;
  const strayFirst = !!(strays && td0 && meleeOthers(td0, aTok).length);
  let mis = misfireOf(A);
  if (mis && strayFirst) mis = null;   // a stray hit, no Fumble (above)
  // a missed throw scatters (#120), Bombs and Incendiaries too: not one that misfired (it blew up in the hand), nor one
  // that goes astray into a melee (it hits one of those Engaged there instead)
  const throwMiss = !mis && !strayFirst && !!td0 && isThrown(item);
  const rating = throwMiss ? blastRating(item) : 0, unused = throwMiss && !rating ? unusedBlast(item) : 0;
  let misfire = null, scatter = null, blast = null;
  if (mis) {
    const how = await misfireWait(aid, A, mis, { mode: modeOf(scene0) });
    if (how === "rerolled" || how === "dropped") return;
    await markLanded(am, { hid: aid });   // first: its Fortune entries close on the roll's menu (late-spend.js), the misfire stands
    misfire = await applyMisfire(A, who, mis, { item, scene: scene0 });
  } else if (throwMiss) {
    if (rating) {   // its Blast will land (#121): a PC's waits for their Fortune first, as a misfire does, then stands
      const how = await misfireWait(aid, A, { rating }, { mode: modeOf(scene0), kind: "scatter" });
      if (how === "rerolled" || how === "dropped") return;
      await markLanded(am, { hid: aid });
    }
    if (scene0?.tokens?.get?.(td0.id)) {   // (a target gone while it waited: nothing to scatter from)
      scatter = await scatterShot(A, td0, aTok, { scene: scene0 });
      if ((rating || unused) && !scatter.error) blast = await blastAt(scene0, scatter.at, { test: A, item, rating, unused, scattered: true, where: "where it landed" });
    }
  }
  for (const sp of A.context?.targets ?? []) {
    const td = G().scenes.get(sp.scene)?.tokens?.get(sp.token);
    if (!td?.actor) continue;
    await clearStaleOppose(td.actor);
    const f = { attacker: who, defender: td.name, weapon: item?.name, ranged: true,
      atk: { roll: A.result?.roll, target: A.result?.target, sl: Number(A.result?.SL ?? 0), crit: !!A.result?.critical, fumble: !!A.result?.fumble },
      failedShot: true, winner: "defender", crits: [], oops: [], notes: [], advantage: {} };
    if (o.malusGroup) f.notes.push(groupText(o.malusGroup));
    // a missed shot is an attempt to attack them too: a Surprised target's Surprise ends (Core p. 169, #123)
    const surpriseNote = await endSurprise(td.actor, td.name);
    if (surpriseNote) f.notes.push(surpriseNote);
    // Shooting into Melee: a miss that only the -20 made is a hit on one of the target's Engaged opponents; that hit's own
    // line says it all (an Oops! cannot come with it: a roll that passes without the -20 is no Fumble)
    if (strays && await strayHit(A, td, f, surpriseNote)) continue;
    if (A.result?.fumble) f.oops.push(await oops(A.actor));
    if (misfire) { f.misfire = misfire; misfire = null; }   // told on the first line only
    if (scatter) { f.scatter = scatter; f.blast = blast; scatter = blast = null; }   // so is a scatter, and its Blast
    Object.assign(f, roundAndNext(td.parent, aTok));
    fightSettled(() => settledInfo({ messageId: aid, sceneId: td.parent?.id ?? null, item, winner: "defender", fumble: !!A.result?.fumble,
      attacker: tokenFacts(td.parent, aTok), defender: tokenFacts(td.parent, td.id), landed: f.scatter?.at ?? null,
      crits: (f.misfire?.crits ?? []).map((c) => ({ ...c, side: "attacker" })) }));
    let blow = null;
    try {
      blow = blowData({ attacker: { name: f.attacker, tokenId: aTok, pc: isPCActor(A.actor) }, defender: { name: f.defender, tokenId: td.id, pc: isPCActor(td.actor) },
        hit: false, ranged: true, weapon: f.weapon, round: f.round ?? null, next: f.next ?? null, nextPC: f.nextPC, max: Number(td.actor?.system?.status?.wounds?.max ?? 0) || null,
        why: routineWhy({ hit: false, fumble: !!f.atk?.fumble, oops: f.oops.length, atkWounds: wounds(A.actor), defWounds: wounds(td.actor),
          defPC: isPCActor(td.actor), atkPC: isPCActor(A.actor), notes: f.notes.length + (f.scatter ? 1 : 0) + (f.blast ? 1 : 0),
          atkIn: !!combatantOf(td.parent?.tokens?.get?.(aTok)), defIn: !!combatantOf(td) }) });
    } catch (e) { console.warn("Malus fight | blow facts", e); blow = null; }
    const mode = modeOf(td.parent);
    const ans = await tellDM(mode, withSheets(resultLine(f), f), blow);
    if (blow) await afterBlow(mode, blow, ans, td.parent);
  }
  // its target gone from the map while it waited: the misfire still lands, and is told by itself
  if (misfire) {
    await tellDM(modeOf(scene0), misfireAloneLine({ who, weapon: item?.name, misfire, oops: A.result?.fumble ? [await oops(A.actor)] : [],
      atk: { roll: A.result?.roll, target: A.result?.target, sl: Number(A.result?.SL ?? 0), fumble: !!A.result?.fumble } }));
  }
}

// -------- the DM's lines
export async function npcAttack(a, mode) {
  const scene = playersScene();
  const what = `> Attack: ${a.attacker} on ${a.target}${a.second ? ", second strike" : ""}`;
  if (!scene) return tellDM(mode, refusedLine(what, "there is no active scene."));
  const toks = scene.tokens.contents ?? [...scene.tokens];
  const at = tokenNamed(toks, a.attacker);
  let tt = tokenNamed(toks, a.target);
  if (!at?.actor) return tellDM(mode, refusedLine(what, `no single token "${a.attacker}" on ${scene.name}.`));
  if (!tt?.actor) return tellDM(mode, refusedLine(what, `no single token "${a.target}" on ${scene.name}.`));
  const actor = at.actor;
  if (isPCActor(actor)) return tellDM(mode, refusedLine(what, `${at.name} is a PC: their player rolls the attack ("> Test for <PC>: Attack on <token>").`));
  // Dual Wielder's second strike (Core p. 136, #122): only right after this NPC's hit that opened it, this Turn, once
  let second = null;
  if (a.second) {
    const d = duals.get(at.id), hand = offhandOf(actor), named = a.weapon ? offhandOf(actor, a.weapon) : hand;
    const why = !actor.has?.(dualName(), "talent") ? "talent" : !hand ? "offhand" : !dualLive(d) ? "first" : !named ? "named" : null;
    if (why) return tellDM(mode, refusedLine(what, secondRefusal(why, at.name, { weapon: a.weapon ?? "", hand: hand?.name ?? "" })));
    second = { first: d, item: named };
  }
  const { charge, free } = second ? { charge: false, free: false } : a;   // a charge or a free attack was the first strike's
  const items = [...(actor.itemTypes?.weapon ?? []), ...(actor.itemTypes?.trait ?? []).filter((t) => t.system?.rollable?.damage)];
  let item = second ? second.item
    : a.weapon ? (items.find((i) => normName(i.name) === normName(a.weapon)) ?? items.find((i) => normName(i.name).startsWith(normName(a.weapon)))) : null;
  if (a.weapon && !item) return tellDM(mode, refusedLine(what, `${at.name} has no weapon or attack trait "${a.weapon}" (has: ${items.map((i) => i.name).join(", ") || "none"}).`));
  item ??= items.find((i) => i.type === "weapon" && i.system?.isEquipped && i.system?.isMelee && !i.system?.offhand?.value)
    ?? items.find((i) => i.type === "weapon" && i.system?.isEquipped) ?? items.find((i) => i.type === "trait") ?? items[0];
  if (!item) return tellDM(mode, refusedLine(what, `${at.name} has no weapon or attack trait.`));
  // Ranged Weapon Groups (Core p. 297, #118): no Ranged Test without the weapon's own Specialisation. The system would
  // roll it on Weapon Skill: the DM is told, with what this NPC can attack with.
  const trained = (i) => i.type !== "weapon" || !isRanged(i) || rangedSkill(i.system?.weaponGroup?.value, skillsOf(actor)).ok;
  if (!trained(item)) {
    const need = rangedSkill(item.system?.weaponGroup?.value, skillsOf(actor)).need;
    return tellDM(mode, refusedLine(what, untrainedRefusal(at.name, item.name, need, items.filter((i) => i !== item && trained(i)).map((i) => i.name))));
  }
  // Engaged: no ranged attack without a Pistol (Core p. 161, #85). Before any setup: the system's own refusal aborts it.
  const blocked = shotBlocked(at, item);
  if (blocked) return tellDM(mode, refusedLine(what, shotRefusal(at.name, blocked)));
  if (second && unloaded(item)) return tellDM(mode, refusedLine(what, secondRefusal("loaded", at.name, { weapon: item.name })));
  if (unloaded(item)) {   // no shot: its Action reloads it (never setupWeapon, which throws on an unloaded weapon)
    const r = await reload(actor, item);
    await tellDM(mode, reloadLine({ who: at.name, weapon: item.name, ...r, ...roundAndNext(scene, at.id) }));
    return { reload: r };
  }
  await clearStaleOppose(actor);
  // "group": the shooter does not care whom it hits (Shooting into a Group, Core p. 162): the one it is at is rolled now
  const grp = a.group && isRanged(item) ? await groupShot(tt, at.id) : null;
  if (grp) tt = grp.token;
  const b = attackBonus({ charge, free, ranged: isRanged(item), surprised: !!tt.actor.hasCondition?.("surprised"), stunned: !!tt.actor.hasCondition?.("stunned") });
  if (b.ups) { await actor.modifyAdvantage(b.ups); gained.add(actor.uuid); }
  want(at.name, tt.name, { free });
  const ctx = { skipDialog: true, targets: [targetFor(tt)], fields: { modifier: a.modifier + b.modifier + (grp?.info.bonus ?? 0), rollMode: "publicroll" },
    ...(grp ? { malusGroup: grp.info } : {}),   // panel.js's wrapper of setupWeapon reads it: no -20 for this shot
    ...(second ? { appendTitle: ` (${localized("SHEET.Offhand", "Offhand")})`, dualWieldOffhand: true, ...(second.first.roll != null ? { offhandReverse: second.first.roll } : {}) } : {}) };
  // the system's own refusals (an arm that cannot be used, no ammunition, a status's dialog script) end the setup with
  // no test and only an error on that window's screen: the DM is told what it said, never left with silence
  const notes = [], N = globalThis.ui?.notifications, was = N?.error;
  if (was) N.error = function (m, ...rest) { try { notes.push(strip(String(m?.message ?? m))); } catch {} return was.call(this, m, ...rest); };
  let test;
  // a trait's attack does not pass panel.js's wrapper of setupWeapon: Fear's -1 SL is put in here (psych.js, #91)
  try { test = item.type === "trait" ? await actor.setupTrait(item, globalThis.MalusPsych?.withFear?.(actor, ctx) ?? ctx) : await actor.setupWeapon(item, ctx); }
  finally { if (was) N.error = was; }
  if (!test) return tellDM(mode, refusedLine(what, `the system made no roll for ${at.name}'s ${item.name}${notes.length ? ` ("${notes.join('"; "')}")` : ""}.`));
  if (second) {   // spent once the system made its roll; as the card's Dual Wield button, the "dualwielder" effect (-10 to
    second.first.used = true;   // its defences until its next Turn)
    try { if (!actor.hasSystemEffect?.("dualwielder")) await actor.addSystemEffect?.("dualwielder"); } catch (e) { console.warn("Malus fight | Dual Wielder effect", e); }
  }
  forced(test);
  afterSetup(test, { group: grp?.info ?? null, outnumber: a.outnumber ?? null });   // Shooting into Melee's -20 or the group's marks; a blow's outnumbering
  await test?.roll();
  return test;
}

export async function namedDamage(d, mode, { began = null, line = null } = {}) {
  const scene = playersScene();
  const what = `> Damage: ${d.who}, ${d.amount}`;
  if (!scene) return tellDM(mode, refusedLine(what, "there is no active scene."));
  const tok = tokenNamed(scene.tokens.contents ?? [...scene.tokens], d.who);
  if (!tok?.actor) return tellDM(mode, refusedLine(what, `no single token "${d.who}" on ${scene.name}.`));
  const actor = tok.actor;
  // a hit held for its player is applied once, by code (#103): a plain line on that token while it waits, or written in a
  // reply that began before it landed, would apply it twice. A fall is other harm and always passes.
  if (!d.fall && heldHit([...recs.values()], { tokenId: tok.id, actorUuid: actor.uuid, began })) {
    return tellDM(mode, heldRefusal(String(line ?? what).trim().replace(/\*+/g, ""), tok.name));
  }
  // a fall (Core p. 166): Toughness Bonus counts, armour never; by its yards code rolls the 1d10 in the open, and a fall
  // names no hit location, so the system rolls one (only a Critical Wound uses it)
  const fall = d.fall ? { ...d.fall } : null;
  if (fall) d.ignore = d.ignore === "toughness" || d.ignore === "all" ? "all" : "armour";
  if (fall?.yards != null) {
    Object.assign(fall, fallCount(fall));
    if (!fall.formula) return tellDM(mode, damageLine({ who: tok.name, fall, notes: d.notes.map((n) => `(${n})`), ...roundAndNext(scene, null) }));
    const roll = await new globalThis.Roll(fall.formula).roll({ allowInteractive: false });
    try { await roll.toMessage({ speaker: { alias: tok.name }, flavor: `Falling ${fall.counted} yard${fall.counted === 1 ? "" : "s"} (Core p. 166)` }, { rollMode: "publicroll" }); }
    catch (e) { console.warn("Malus fight | fall roll card", e); }
    fall.roll = { formula: fall.formula, die: roll.dice?.[0]?.total ?? roll.total - 3 * fall.counted, add: 3 * fall.counted, total: roll.total };
    d.amount = roll.total;
  }
  if (!d.amount) return;
  const T = config().DAMAGE_TYPE ?? {};
  const type = { armour: T.IGNORE_AP, toughness: T.IGNORE_TB, all: T.IGNORE_ALL }[d.ignore] ?? T.NORMAL;
  const before = wounds(actor);
  const html = await actor.applyDamage(d.amount, { damageType: type, loc: d.loc ?? (fall ? "roll" : "body") });
  if (html) await globalThis.ChatMessage.create({ content: html, speaker: { alias: tok.name }, flags: MACHINE });
  await until(() => wounds(actor) !== before, 2000);
  const ap = parseApplied(html);
  const f = { who: tok.name, amount: d.amount, loc: d.loc && d.loc !== "roll" ? locationName(d.loc, actor) : "", ignore: d.ignore,
    lost: ap.lost ?? Math.max(0, before - wounds(actor)), before, after: wounds(actor), ward: ap.ward, crits: [], notes: [...d.notes.map((n) => `(${n})`)], fall };
  if (ap.crit) f.crits.push(await critical(actor, locOfTable(ap.crit.table) ?? d.loc ?? "body", ap.crit.modifier));
  f.after = await afterCrits(actor, f.crits, f.after);
  if (wounds(actor) < before && advOf(actor)) await actor.setAdvantage(advantageAfterLoss(actor));   // losing Wounds loses all Advantage (Core p. 164)
  await atZero(actor, before, f.notes, scene);
  if (fall && fallProne({ lost: f.lost, tb: tbOf(actor), ward: f.ward }) && !actor.hasCondition?.("prone")) {
    try { await actor.addCondition("prone"); } catch {}
    f.notes.push(`More Wounds lost than ${tok.name}'s Toughness Bonus (${tbOf(actor)}): Prone (Core p. 166).`);
  }
  Object.assign(f, roundAndNext(scene, null));
  fightSettled(() => settledInfo({ sceneId: scene.id, defender: tokenFacts(scene, tok.id), item: null, winner: "attacker",
    wounds: before - wounds(actor), crits: f.crits.map((c) => ({ ...c, side: "defender" })), down: wounds(actor) <= 0 }));
  await tellDM(mode, damageLine(f));
}

// A spell's damage (magic.js, #93): the system's own applyDamage with the test and the spell (its armour and Toughness
// rules: a magic missile ignores neither, other spells as their own text and scripts say), then the same steps as any
// hit: a Critical Wound the system calls for (and the boon's extra one), all Advantage lost on Wounds lost, 0 Wounds.
// -> {amount, loc, before, after, lost, ward, crits, notes}; never throws (error: why it was not applied)
export async function spellHarm(tok, amount, { test = null, item = null, loc = "body", extraCrit = false, scene = playersScene() } = {}) {
  const actor = tok?.actor, out = { amount, loc: locationName(loc, actor), crits: [], notes: [] };
  if (!actor) return { ...out, error: "no actor on that token" };
  try {
    const before = wounds(actor);
    const html = await actor.applyDamage(Number(amount), { sourceTest: test, sourceItem: item ?? test?.item, loc });
    if (html) await globalThis.ChatMessage.create({ content: html, speaker: { alias: tok.name }, flags: MACHINE });
    await until(() => wounds(actor) !== before, 2000);
    const ap = parseApplied(html);
    Object.assign(out, { before, after: wounds(actor), lost: ap.lost ?? Math.max(0, before - wounds(actor)), ward: ap.ward });
    if (extraCrit && before > wounds(actor)) out.crits.push(await critical(actor, loc, Number(test?.result?.critModifier ?? 0)));
    if (ap.crit) out.crits.push(await critical(actor, locOfTable(ap.crit.table) ?? loc, ap.crit.modifier));
    out.after = await afterCrits(actor, out.crits, out.after);
    if (wounds(actor) < before && advOf(actor)) await actor.setAdvantage(advantageAfterLoss(actor));   // losing Wounds loses all Advantage (Core p. 164)
    await atZero(actor, before, out.notes, scene);
    for (const c of out.crits) if (c.death) out.notes.push(c.pc ? `${c.on}'s Critical Wound is Death: Fate can save them (the player's choice).` : `${c.on}'s Critical Wound is Death: marked dead.`);
    for (const c of out.crits) if (c.death && c.pc && c.uuid) tellPlayer({ actorUuid: c.uuid, kind: "death", why: `a Critical Wound (${c.name}) is Death` });
    return out;
  } catch (e) {
    console.error("Malus fight | spell harm", e);
    return { ...out, error: String(e?.message ?? e) };
  }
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

// "> Test for <PC>: Attack on <token>, ..., defend: <skill> | free | charge": remember the words for that attack
export function noteTestLine(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*Test(?:\s+for\s+([^:]+?))?\s*:\s*(.+)$/i);
  if (!m) return null;
  const [head, ...parts] = m[2].split(/\s*[,;]\s*(?![^()]*\))/);
  const { on } = attackTarget(head);
  if (!on) return null;
  const w = {};
  for (const p of parts) Object.assign(w, fightPart(p) ?? {});
  if (!w.defend && !w.free) return null;
  const who = String(m[1] ?? "").split(/\s*(?:,|&|\band\b)\s*/i).map((s) => s.trim()).filter(Boolean);
  // under the token's own name ("Attack on Bandit" is the token "Bandit 2"), as takeWanted reads it
  const scene = (() => { try { return playersScene(); } catch { return null; } })();
  const tok = scene ? tokenNamed(scene.tokens?.contents ?? [...(scene.tokens ?? [])], on) : null;
  for (const n of who) want(firstName(n), tok?.name ?? on, w);
  return { who, on, ...w };
}

// the three magic lines (#93): magic.js casts, in the table GM's window, whatever fights by code's switch says (a spell
// is no attack); it answers the DM through tellDM, so a run stops on it like any result that is not a routine blow
const MAGIC = /^\s*[*_`]*\s*>\s*[*_`]*\s*(?:Cast|Channel|Pray)\s*[*_`]*\s*:/i;
async function magicLine(line, mode) {
  const text = line.trim().replace(/\*+/g, "");
  if (!globalThis.MalusMagic?.line) return tellDM(mode, refusedLine(text, "magic by code is not loaded in the table's window (F5 there)."));
  return globalThis.MalusMagic.line(text, mode);
}

// "> Heal: <token>, N[, reason]" (#94): sick.js gives the Wounds back whatever fights by code's switch says; a line that
// worked is one digest line (no turn), one that could not is told like any refused line
const HEAL = /^\s*[*_`]*\s*>\s*[*_`]*\s*Heal\s*[*_`]*\s*:/i;
async function healLine(line, mode) {
  const text = line.trim().replace(/\*+/g, "");
  if (!globalThis.MalusSick?.healLine) return tellDM(mode, refusedLine(text, "disease and healing is not loaded in the table's window (F5 there)."));
  const r = await globalThis.MalusSick.healLine(text, mode);
  if (!r?.ok) return tellDM(mode, refusedLine(text, `${r?.why ?? "it failed"}.`));
  return null;
}

const seen = { campaign: null, tutorial: null };
// with the engine switched off the DM's attack and damage lines do nothing: the DM is told so and works it out
export const offLine = (line) => `[Fight, from the DM Helper.] "${line}" did nothing: fights by code is switched off in this world (Malus Narrator setting "Code resolves attacks in a fight"). Work it out by the book: roll it yourself, and set Wounds with wfrp4e-update-actor.`;
async function pollDM() {
  if (!isTableGM()) return;
  const on = engineOn();
  for (const mode of ["campaign", "tutorial"]) {
    let st;
    try { st = await (await fetch(`${BRIDGE}/state?mode=${mode}&since=${seen[mode] ?? 0}`, { cache: "no-store" })).json(); } catch { return; }
    if (seen[mode] === null || st.count < seen[mode]) { seen[mode] = st.count; continue; }   // first look, or a new session
    seen[mode] = st.count;
    for (const e of st.history ?? []) {
      if (e.role !== "dm") continue;
      if (Array.isArray(e.orders) && e.orders.length) {   // #88: in the order written, one reply after the other (a run can take minutes)
        playing = playing.then(() => playOrders(e, mode, on)).catch((err) => console.error("Malus fight | run", err));
        continue;
      }
      // "> Combat: start" before an attack in the same reply: combat.js starts the fight first, so the round counts
      let starting = /^\s*>\s*Combat:\s*start\b/im.test(String(e.text ?? ""));
      let moved = e.doSeq == null;     // the same reply's "> Move:" and "> NPC:" lines run first (npc.js ran, issue #24)
      for (const line of String(e.text ?? "").split("\n")) {
        try {
          if (MAGIC.test(line)) { await magicLine(line, mode); continue; }   // "> Cast:", "> Channel:", "> Pray:" (#93)
          if (HEAL.test(line)) { await healLine(line, mode); continue; }     // "> Heal: <token>, N" (#94)
          const a = parseAttackLine(line), d = a ? null : parseDamageLine(line);
          if ((a || d) && !on) { await tellDM(mode, offLine(line.trim().replace(/\*+/g, ""))); continue; }
          if (a && starting) { starting = false; await until(() => fightOn(playersScene()), 15000, 250); }
          if (a && !moved) { moved = true; try { await globalThis.MalusNPC?.ran?.(e.doSeq, 60000); } catch {} }
          if (a) { await npcAttack(a, mode); continue; }
          if (d) { await namedDamage(d, mode, { began: e.began != null ? Number(e.began) * 1000 : null, line }); continue; }
          const shut = on ? testShotRefusal(line) : null;   // an Engaged PC's bow: told to the DM, nothing offered (#85)
          if (shut) { await tellDM(mode, shut); continue; }
          if (on) noteTestLine(line);
        } catch (err) {
          console.error("Malus fight |", line, err);
          await tellDM(mode, refusedLine(line.trim().replace(/^>\s*/, "> "), `it failed in Foundry (${err?.message ?? err}).`));
        }
      }
    }
  }
}

// A reply's fight lines played in the order written, each waiting for the one before (#88, "Runs"). e.orders comes from
// the bridge: [{k: "move" | "attack" | "damage" | "combat", line}], the "> Move:" lines written after the first attack
// or "> Combat:" line among them (the ones before it ran with the reply's Do lines, as ever). A result code told lets
// the run go on after a beat; anything that gives the holder a turn stops it (tellDM adds the lines not played).
// At its end the holder gets a turn only if a foe is still to act after blows code told.
let playing = Promise.resolve();
export async function playOrders(e, mode, on, { beat = BEAT_MS, wait = RUN_WAIT_MS } = {}) {
  const orders = e.orders.map((o) => ({ k: String(o.k), line: String(o.line ?? "") }));
  for (const line of String(e.text ?? "").split("\n")) {      // "> Heal:" lines (#94): no part of the run's order
    if (HEAL.test(line)) { try { await healLine(line, mode); } catch (err) { console.error("Malus fight |", line, err); } }
  }
  if (on) for (const line of String(e.text ?? "").split("\n")) {   // the reply's "> Test for <PC>: Attack on ..." lines, as before
    try {
      if (parseAttackLine(line) || parseDamageLine(line)) continue;
      const shut = testShotRefusal(line);
      if (shut) await tellDM(mode, shut); else noteTestLine(line);
    } catch (err) { console.error("Malus fight |", line, err); }
  }
  if (e.doSeq != null) { try { await globalThis.MalusNPC?.ran?.(e.doSeq, 60000); } catch {} }   // the leading moves first
  Object.assign(RUN, { on: true, mode, orders, i: 0, n: 0, stopped: false, told: 0, last: null });
  const notes = [];
  try {
    for (let i = 0; i < orders.length && !RUN.stopped; i++) {
      RUN.i = i;
      const { k, line } = orders[i];
      try {
        if (k === "combat") {
          const cmd = line.replace(/^\s*>\s*Combat\s*:\s*/i, "").replace(/\*+/g, "").trim();
          if (cmd && !globalThis.MalusCombat?.line) throw new Error("the combat lines are not loaded in the table's window");
          const note = cmd ? await globalThis.MalusCombat.line(cmd) : null;
          if (note && combatRefused(note)) await tellDM(mode, `${note}`);
          else if (note) notes.push(note);
        } else if (k === "move") {
          const said = String((await globalThis.MalusNPC?.runLine?.("move", { text: line }, { scene: playersScene() })) ?? "failed: the NPC state is not loaded in the table's window");
          if (!/^ok\b/i.test(said)) await tellDM(mode, refusedLine(line.trim().replace(/\*+/g, ""), said.replace(/^(?:failed|refused):\s*/i, "")));
          // (a fact a walk that worked gives, a charge's Advantage, is in the attack's own result line: no turn for it)
        } else if (k === "cast" || k === "channel" || k === "pray") {
          await magicLine(line, mode);   // magic.js tells the DM itself (a refusal or its one answer); waited for, in order
        } else if (k === "damage") {
          const d = parseDamageLine(line);
          if (!on) await tellDM(mode, offLine(line.trim().replace(/\*+/g, "")));
          else if (d) await namedDamage(d, mode, { began: e.began != null ? Number(e.began) * 1000 : null, line });
        } else if (k === "attack") {
          const a = parseAttackLine(line);
          if (!on) { await tellDM(mode, offLine(line.trim().replace(/\*+/g, ""))); continue; }
          if (!a) continue;
          // a "> Combat: start" before it in the same reply: the fight is on first, so the round counts
          if (orders.slice(0, i).some((o) => o.k === "combat" && /Combat\s*:\s*(?:start|begin)\b/i.test(o.line))) await until(() => fightOn(playersScene()), 15000, 250);
          const n0 = RUN.n, told0 = RUN.told;
          await npcAttack(a, mode);
          if (!(await until(() => RUN.n > n0, wait, 200))) await tellDM(mode, waitedLine(line.replace(/\*+/g, ""), Math.round(wait / 60000)));
          if (RUN.told > told0 && !RUN.stopped && i < orders.length - 1) await sleep(beat);   // the beat after a blow code told
        }
      } catch (err) {
        console.error("Malus fight |", line, err);
        await tellDM(mode, refusedLine(line.trim().replace(/^>\s*/, "> "), `it failed in Foundry (${err?.message ?? err}).`));
      }
    }
  } finally {
    const { told, stopped, last } = RUN;
    RUN.on = false;
    try {
      const SH = "\n[Turn sheets, from the DM Helper.";   // (as combat.js runAll: the sheets go last)
      const plain = notes.map((n) => (n.includes(SH) ? n.slice(0, n.indexOf(SH)) : n)), sheets = notes.filter((n) => n.includes(SH)).map((n) => n.slice(n.indexOf(SH)));
      if (notes.length) await tellDM(mode, plain.join(" ") + (sheets.length ? sheets.at(-1) : ""));
      else if (told && !stopped) await wake(mode, playersScene(), false, last?.blow ?? null);
    } catch (err) { console.error("Malus fight | run end", err); }
  }
}

// -------- Advantage at round end, and stale flags when a fight ends
function noteAdvantage(actor) {
  if (!actor?.uuid) return;
  const v = advOf(actor), was = advSeen.get(actor.uuid);
  // a fighter not seen before held none (a fight starts at 0): the DM's "> Do: advantage ..., +1" as a fighter's first
  // change this fight is a gain too, and is not taken back at the Round's end (#86)
  if (v > (was ?? 0)) gained.add(actor.uuid);
  advSeen.set(actor.uuid, v);
}
async function onCombatUpdate(c, changed) {
  if (!("round" in (changed ?? {}))) return;
  const was = c.previous?.round ?? lastRound.get(c.id);
  lastRound.set(c.id, c.round);
  if (was === undefined || !(c.round > was)) { gained.clear(); return; }
  // who ended that Round outnumbered (#85 Build 2): read at the Round that ended, the tracker has moved on
  let odds = [];
  try { odds = globalThis.MalusNPC?.outnumberedOf?.(c, { round: was }) ?? []; } catch (e) { console.warn("Malus fight | outnumbered", e); }
  const list = c.combatants.map((cb) => ({ id: cb.actor?.uuid, adv: advOf(cb.actor), defeated: cb.isDefeated ?? cb.defeated, actor: cb.actor,
    tokenId: cb.tokenId, outnumbered: odds.find((x) => x.id === cb.tokenId) ?? null }));
  const lost = decayAtRoundEnd(list, gained);
  for (const id of lost) {
    const a = list.find((x) => x.id === id)?.actor;
    try { await a?.modifyAdvantage(-1); } catch {}
  }
  // the Round-end line (round-end.js, maybe another GM's window) names those whose point went while outnumbered
  const named = outnumberedLost(list, lost).map((id) => list.find((x) => x.id === id)).map((x) => ({ id: x.tokenId, ratio: x.outnumbered.ratio }));
  try { if (named.length || (c.getFlag?.("world", OUTNUMBERED)?.lost ?? []).length) await c.setFlag("world", OUTNUMBERED, { round: was, lost: named }); }
  catch (e) { console.warn("Malus fight | outnumbered flag", e); }
  gained.clear();
  for (const x of list) if (x.actor) advSeen.set(x.id, advOf(x.actor));
}
// -------- all Advantage lost on a Condition gained or Wounds lost in a fight (Core p. 164: "If you lose an Opposed Test
// during combat, suffer any Conditions or lose any Wounds, you lose all Advantage"). GM Toolkit's own automation is off
// (#75), so code does it once, by any route: an attack, a > Damage: line, a round-end card, a > Do: condition line.
const fightSeen = new Map();  // actor uuid -> {wounds, conds} as last seen while in a started encounter
// (the system's Engaged status is no Condition of the book, #85: gaining it never costs Advantage)
const condsNow = (a) => condsOf([...(a?.effects ?? [])].filter((e) => e.isCondition && e.conditionId && e.conditionId !== "engaged")
  .map((e) => ({ id: e.conditionId, value: e.conditionValue, numbered: !!e.isNumberedCondition })));
const sameActor = (a, b) => !!a && !!b && (a === b || (!!a.uuid && a.uuid === b.uuid));
const inFight = (a) => !!a && !!G().combats?.some?.((c) => isFight(c) && c.combatants.some((cb) => sameActor(cb.actor, a)));
function seeFighter(a) { if (a?.uuid) fightSeen.set(a.uuid, { wounds: wounds(a), conds: condsNow(a) }); }
export function primeFight(c) {
  if (!isFight(c)) return;
  for (const cb of c.combatants ?? []) {
    if (!cb.actor) continue;
    if (!fightSeen.has(cb.actor.uuid)) seeFighter(cb.actor);
    // what a fighter holds when first seen (a reload in the middle of a fight) is not a gain of this Round (#86)
    if (!advSeen.has(cb.actor.uuid)) advSeen.set(cb.actor.uuid, advOf(cb.actor));
  }
}
export async function advantageLoss(a) {
  if (!a?.uuid) return;
  if (!inFight(a)) { fightSeen.delete(a.uuid); return; }
  const was = fightSeen.get(a.uuid);
  seeFighter(a);
  if (!was) return;   // first look at this one: nothing to compare with
  const now = fightSeen.get(a.uuid);
  if (!loseAllAdvantage({ adv: advOf(a), gained: raised(was.conds, now.conds), woundsBefore: was.wounds, woundsAfter: now.wounds })) return;
  try { await a.setAdvantage(advantageAfterLoss(a)); } catch (e) { console.warn("Malus fight | Advantage", e); }
}
const effectActor = (e) => (e?.parent?.documentName === "Actor" ? e.parent : null);
async function onCombatEnd(c) {
  for (const cb of c.combatants ?? []) { try { await clearStaleOppose(cb.actor); } catch {} }
  lastRound.delete(c.id);
  for (const cb of c.combatants ?? []) if (cb.actor?.uuid) fightSeen.delete(cb.actor.uuid);
}

// ---------------------------------------------------------------- the guard (every client)
// Find the result message an applyDamage call is for (each one embeds both tests' data).
function resultFor(ot) {
  const aid = ot?.data?.attackerTestData?.context?.messageId ?? ot?.attackerTest?.context?.messageId;
  const did = ot?.data?.defenderTestData?.context?.messageId ?? ot?.defenderTest?.context?.messageId;
  const dtok = ot?.defenderTest?.context?.speaker?.token;
  const list = G().messages.contents ?? [...G().messages];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m.type !== "opposed") continue;
    const d = m.system?.opposedTestData;
    if (d?.attackerTestData?.context?.messageId !== aid) continue;
    if (did ? d?.defenderTestData?.context?.messageId === did : d?.defenderTestData?.context?.speaker?.token === dtok) return m;
  }
  return null;
}
export function guard(args) {
  try {
    const ot = args?.opposedTest;
    if (!ot || !engineRunning() || !isAttack(ot.attackerTest)) return;
    const m = resultFor(ot);
    const hid = m?.system?.handlerId;
    if (!hid || applying.has(hid)) return;
    const flag = G().messages.get(hid)?.getFlag?.(MOD, "fight");
    const young = Date.now() - Number(m.timestamp ?? 0) < YOUNG_MS;
    // the card shows what the abort says in place of its damage line: keep what was applied on it
    if (flag?.state || young) args.abort = `${flag?.html ? `${flag.html}<br>` : ""}Applied once, by the DM Helper (fights by code): nothing more to apply.`;
  } catch (e) { console.warn("Malus fight | guard", e); }
}

// ---------------------------------------------------------------- a player's Defend and Hit choices (every client)
const offers = new Map();     // handler id -> { kind: "defend" | "hit", ... } for a PC played on this client
const CHANNEL = "module.malus-narrator";
function mine(actor) {
  const g = G();
  if (!actor || g.user.name === "Claude" || !isPCActor(actor)) return false;
  if (isPlayCopy(actor)) return claimUserOf(actor)?.id === g.user.id;   // the tutorial: the claim says whose (#101)
  if (!g.user.isGM) return actor.isOwner;
  const base = actor.getFlag?.("world", "tutorialCopy") ? g.actors.get(actor.getFlag("world", "tutorialOf")) : actor;
  if (pcOf(g.user) && base?.id === pcOf(g.user).id) return true;
  return !!base && !base.hasPlayerOwner;   // a PC whose player has no login yet: the GM window rolls it, on their word
}
function changed() { try { globalThis.Hooks.callAll("malusFightOffers"); } catch {} }
function offer(o) {
  if (o.done) { if (offers.delete(o.done)) changed(); }
  try { G().socket.emit(CHANNEL, { fight: o }); } catch {}
  onOffer(o);   // the table GM's own window may play a PC too
}
function onOffer(o) {
  if (o.done) { if (offers.delete(o.done)) changed(); return; }
  if (!o.hit) return;
  const a = globalThis.fromUuidSync?.(o.hit.actorUuid);
  if (!mine(a)) return;
  offers.set(o.hit.handlerId, { kind: "hit", ...o.hit, actor: a });
  changed();
  try { globalThis.Hooks.callAll("malusHitHeld", { ...o.hit, actor: a }); } catch {}   // the options note (options.js, #99)
  // a later offer of the same hit (a reroll, "Give me a moment") brings its own deadline: only this one's is cleared here
  setTimeout(() => { const x = offers.get(o.hit.handlerId); if (x?.kind === "hit" && x.until === o.hit.until) { offers.delete(o.hit.handlerId); changed(); } }, Math.max(0, o.hit.until - Date.now()) + 500);
}
function choose(handlerId, choice) {
  if (choice !== "moment") { offers.delete(handlerId); changed(); }
  if (isTableGM()) onChoice({ handlerId, choice });
  else G().socket.emit(CHANNEL, { fightChoice: { handlerId, choice } });
}
function onChoice({ handlerId, choice }) {
  if (!isTableGM()) return;
  const r = recs.get(handlerId);
  if (!r || r.applied) return;
  if (choice === "moment") {                 // "Give me a moment": 2 minutes from the click, once; the hit still lands by itself
    if (!r.hitOffer || r.settling || longerWait(r) === null) return;
    clearTimeout(r.timer);
    r.timer = setTimeout(() => settle(handlerId).catch((e) => console.error("Malus fight | settle", e)), r.until - Date.now());
    offer({ hit: { ...r.hitOffer, until: r.until, extended: true } });
    const def = globalThis.fromUuidSync?.(r.hitOffer.actorUuid);
    if (def) holdSay(r, def, true);
    return;
  }
  if (choice === "deflect") r.deflect = true;
  r.take = true;
  settle(handlerId).catch((e) => console.error("Malus fight | settle", e));
}
function seeHandler(m) {
  const h = m?.system?.opposedHandler;
  const d = m?.system?.opposedData ?? {};
  if (!h || d.resultMessageId || d.defenderMessageId || d.unopposed) { if (offers.delete(m.id)) changed(); return; }
  const A = h.attackerTest, t = h.target;
  if (!isAttack(A) || !t?.actor || !mine(t.actor)) return;
  const ranged = isRanged(A.item);
  const close = closeShot(A.item, A.context?.speaker?.token ?? null, t);
  if (!defencesAgainst(defenceOptions(t.actor), { ranged, close }).length || t.actor.hasCondition?.("surprised") || t.actor.hasCondition?.("unconscious")) return;   // the engine resolves it unopposed
  if (offers.has(m.id)) return;
  offers.set(m.id, { kind: "defend", handlerId: m.id, actor: t.actor, ranged, close, from: A.context?.speaker?.alias ?? nameOf(A.actor), weapon: A.item?.name ?? "" });
  try { globalThis.ui?.notifications?.info(`${A.context?.speaker?.alias ?? nameOf(A.actor)} attacks ${t.name}: choose your defence in the Talk to the DM panel, or roll it from your sheet.`); } catch {}
  changed();
}

// The buttons for the PC played on this client: [{label, title, run}] (panel.js draws them with its own).
export function fightOffers() {
  const out = [];
  for (const o of offers.values()) {
    if (o.kind === "defend") {
      const opts = defencesAgainst(defenceOptions(o.actor), { ranged: o.ranged, close: o.close });
      for (const x of opts) out.push({
        label: `Defend with ${x.name}${x.target ? ` (${x.target})` : ""}`,
        title: `${o.from} attacks you${o.weapon ? ` with ${o.weapon}` : ""}. Your choice and your roll (from your sheet counts the same).`,
        run: () => { offers.delete(o.handlerId); changed(); return rollDefence(o.actor, x, o.handlerId); },
      });
      out.push({ label: "Don't defend", title: "Take the attack without an opposed roll.",
        run: async () => { offers.delete(o.handlerId); changed(); await ensureOppose(o.actor, o.handlerId); return G().messages.get(o.handlerId)?.system?.opposedHandler?.resolveUnopposed(); } });
    } else if (o.kind === "hit") {
      const s = Math.max(0, Math.round((o.until - Date.now()) / 1000));
      out.push({ label: `Hit${o.crit ? " (a Critical)" : ""}, ${o.loc}: take it now`, title: `${fireWords(o) || `${o.damage} damage before armour and Toughness`}. It lands by itself in ${s} s. What you could spend first is in your private note in chat.`,
        run: () => choose(o.handlerId, "take") });
      if (!o.extended) out.push({ label: "Give me a moment", title: `The hit waits 2 minutes from now instead of ${s} s, once. It still lands by itself.`,
        run: () => choose(o.handlerId, "moment") });
      if (o.canDeflect) out.push({ label: "Deflect it: your armour there loses 1 AP", title: "Critical Deflection (Core p. 299): the armour on that location takes 1 damage and you take no Critical Wound from this hit.",
        run: () => choose(o.handlerId, "deflect") });
    }
  }
  return out;
}

// ---------------------------------------------------------------- the PC step's test (dm-kit/build-test/fight-engine)
// It runs in the hidden Claude login and asks the engine, wherever that runs (the table GM's window, or the hidden
// login itself when it is the only GM in), over the socket. Only a GM login's asking is answered.
const TEST_RUNS = {
  quiet: (on) => { F.quiet = !!on; return F.quiet; },
  force: (list) => { F.forced = Array.isArray(list) ? [...list] : []; F.forcedUntil = Date.now() + FORCED_MS; return F.forced.length; },
  state: () => ({ build: BUILD, quiet: !!F.quiet, user: G().user.name, lines: F.lines, recs: [...recs.values()].map(({ timer, ...x }) => x) }),
  attack: async ({ line, mode }) => { const t = await npcAttack(parseAttackLine(line), mode); return { ok: !!t?.result, messageId: t?.context?.messageId ?? t?.message?.id ?? null, reload: t?.reload ?? null }; },
  damage: async ({ line, mode, began = null }) => { await namedDamage(parseDamageLine(line), mode, { began, line }); return true; },
  note: ({ line }) => noteTestLine(line),
  // a run as a DM reply would bring it (#88): orders [{k, line}], played after any run still going. It answers at
  // once (a run can take minutes); runState says how it stands: {on, done (runs ended since the window loaded), ...}
  run: ({ orders, mode = "tutorial", beat, wait }) => {
    playing = playing.then(() => playOrders({ orders, text: "", doSeq: null, began: null }, mode, engineOn(), { ...(beat != null ? { beat } : {}), ...(wait != null ? { wait } : {}) }))
      .catch((e) => console.error("Malus fight | run", e)).then(() => { F.runsDone = (F.runsDone ?? 0) + 1; F.lastRun = { n: RUN.n, told: RUN.told, stopped: RUN.stopped, i: RUN.i }; });
    return { started: true, done: F.runsDone ?? 0 };
  },
  runState: () => ({ on: RUN.on, done: F.runsDone ?? 0, last: F.lastRun ?? null, n: RUN.n, told: RUN.told, stopped: RUN.stopped, i: RUN.i }),
  engaged: () => globalThis.MalusNPC?.engagedState?.() ?? null,   // the Engaged pass in this window (#85): its passes, last pass and log
  owns: ({ id }) => ownsCard(G().messages.get(id)),   // would the forwarder keep this card out of the digest? (#103)
  // a PC's misfire waiting on their Fortune (#119): the attack message ids, and one landed now (the test's stand-in for the wait)
  misfires: () => [...misfireHolds.keys()],
  landMisfire: ({ id }) => { const end = misfireHolds.get(id); end?.("landed"); return !!end; },
  // a test ends the hits still held before it deletes tokens (#103 A5): each is dropped, applied nowhere, told nothing
  dropHolds: () => {
    let n = 0;
    for (const r of recs.values()) {
      const luck = !!r.luck && !r.luck.done;      // a hit waiting for a nemesis's Fortune (#98 Build 2) is dropped the same way
      if (luck) r.luck.done = true;
      if ((!r.held && !luck) || r.endedAt || r.applied || r.settling) continue;
      clearTimeout(r.timer);
      r.dropped = r.applied = true;
      offer({ done: r.id });
      holdEnd(r);
      n++;
    }
    for (const end of [...misfireHolds.values()]) { end("dropped"); n++; }   // a PC's misfire waiting (#119)
    return n;
  },
  luckPass: ({ mode = null } = {}) => { luckPass(null, mode); return true; },   // as the bridge's chore does when a reply ended
  // what this window sees for a shot, read only (test-table-rules.mjs, 2026-11-28): the shooter as the system's weapon
  // dialog finds it (its token on the canvas, an attack it is defending against), and whom the engine counts as Engaged
  // with the target, with each token near it and why it is in or out
  look: ({ shooter, target }) => {
    const scene = playersScene(), toks = scene ? (scene.tokens.contents ?? [...scene.tokens]) : [], N = globalThis.MalusNPC;
    const sh = shooter ? tokenNamed(toks, shooter) : null, tt = target ? tokenNamed(toks, target) : null;
    const out = { scene: scene?.name ?? null, canvas: G().canvas?.scene?.id === scene?.id };
    if (sh?.actor) {
      const a = sh.actor, act = a.getActiveTokens?.() ?? [];
      out.shooter = { name: sh.name, active: act.length, oppose: a.flags?.oppose ?? null, attacked: !!a.attacker, statuses: [...(a.statuses ?? [])], adv: advOf(a) };
      try { if (act[0] && tt?.object) out.shooter.yards = G().canvas.grid.measurePath([act[0].center, tt.object.center]).distance; } catch {}
    }
    if (tt && N) {
      const c = N.fightOn?.(scene);
      out.round = c?.round ?? null;
      out.record = c?.getFlag?.("world", "malusEngaged") ?? null;
      out.engaged = N.engagedWith(tt).map((o) => o.name);
      out.others = meleeOthers(tt, sh?.id ?? null).map((o) => o.name);
      out.near = toks.filter((o) => o.id !== tt.id && N.gap(tt, o) <= 4).map((o) => ({ name: o.name, gap: Math.round(N.gap(tt, o) * 100) / 100,
        reach: N.inReach(tt, o), gone: N.isGone(o), down: isDown(o), wounds: wounds(o.actor), x: o.x, y: o.y }));
    }
    return out;
  },
  // a Critical Wound put on as the engine puts one on (its own test routed or rolled), and the test dialogs it left
  crit: async ({ actorUuid, itemUuid }) => {
    const a = globalThis.fromUuidSync?.(actorUuid), item = await globalThis.fromUuid(itemUuid);
    if (!a || item?.documentName !== "Item") throw new Error("no such actor or item");
    const data = item.toObject();
    delete data._id;
    return putCrit(a, data);
  },
  closeTests: async ({ actorUuid }) => {
    let n = 0;
    for (const app of globalThis.foundry?.applications?.instances?.values?.() ?? []) {
      if (typeof app?.bypass === "function" && app.actor?.uuid === actorUuid) { try { await app.close(); n++; } catch {} }
    }
    return n;
  },
};
const asked = new Map();
async function ask(run, args) {
  if (isTableGM()) return TEST_RUNS[run](args);
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("the engine's window did not answer (is it reloaded since the push?)")); }, 15000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(Object.assign(new Error(r.error), r.stack ? { stack: `Error: ${r.error}\n(in the engine's window)\n${r.stack}` } : {})) : resolve(r.value); });
    G().socket.emit(CHANNEL, { fightTest: { id, run, args, from: G().user.id } });
  });
}
async function onTestAsk(q) {
  if (!isTableGM() || !G().users.get(q?.from)?.isGM || !TEST_RUNS[q.run]) return;
  let reply;
  try { reply = { value: await TEST_RUNS[q.run](q.args) }; }
  catch (e) {   // the stack too, so a test sees where it threw in this window (#50: a pistol's "reading 'corruption'")
    console.error("Malus fight | test", q.run, e);
    reply = { error: String(e?.message ?? e), stack: String(e?.stack ?? "").split("\n").slice(1, 13).join("\n") };
  }
  G().socket.emit(CHANNEL, { fightTestReply: { id: q.id, to: q.from, ...reply } });
}

// ---------------------------------------------------------------- wiring
const F = { build: BUILD, lines: [], forced: [] };
export function initFight() {
  const H = globalThis.Hooks;
  H.on("wfrp4e:applyDamage", guard);
  H.on("createChatMessage", (m) => {
    try {
      if (m.type === "handler") seeHandler(m);
      misfireRerolled(m);   // a PC's misfire waits only in this window (#119): a reroll of its shot ends the wait
      if (!isTableGM() || !engineOn()) return;
      const mode = () => modeOf(sceneOf(m.speaker));
      if (m.type === "handler") onHandler(m).catch((e) => { console.error("Malus fight | attack", e); failed(mode(), e); });
      else if (m.type === "opposed") onResult(m).catch((e) => {
        console.error("Malus fight | result", e);
        let r = null;
        try { r = recs.get(m.system?.handlerId) ?? null; } catch {}
        if (r) r.failed = true;
        failed(r?.mode ?? mode(), e, false, r?.card ?? null);
      });
      else if (m.flags?.["dice-so-nice"]?.linkedTo && strip(m.content) === strip(G().i18n.localize("OPPOSED.FailedRanged")))
        onFailedShot(m).catch((e) => console.error("Malus fight | failed shot", e));
    } catch (e) { console.error("Malus fight |", e); }
  });
  H.on("updateChatMessage", (m) => { if (m.type === "handler") seeHandler(m); });
  H.on("updateActor", (a) => { if (isTableGM()) noteAdvantage(a); if (isTableGM() && engineOn()) advantageLoss(a).catch(() => {}); });
  for (const ev of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) {
    H.on(ev, (e) => { if (isTableGM() && engineOn() && effectActor(e)) advantageLoss(effectActor(e)).catch(() => {}); });
  }
  H.on("updateCombat", (c, ch) => { if (isTableGM() && engineOn()) primeFight(c); });
  H.on("createCombatant", (cb) => { if (isTableGM() && engineOn()) primeFight(cb.combat); });
  H.on("updateCombat", (c, ch) => { if (isTableGM() && engineOn()) onCombatUpdate(c, ch).catch((e) => console.error("Malus fight | round", e)); });
  H.on("deleteCombat", (c) => { if (isTableGM()) onCombatEnd(c).catch(() => {}); });
  G().socket.on(CHANNEL, (msg) => {
    if (msg?.fight) onOffer(msg.fight);
    if (msg?.fightChoice) onChoice(msg.fightChoice);
    if (msg?.fightCrit) critAsk(msg.fightCrit).catch((e) => console.warn("Malus fight | crit ask", e));
    if (msg?.fightCritReply) critReply(msg.fightCritReply);
    if (msg?.fightTest) onTestAsk(msg.fightTest);
    if (msg?.fightTestReply?.to === G().user.id) asked.get(msg.fightTestReply.id)?.(msg.fightTestReply);
  });
  try { for (const c of G().combats ?? []) primeFight(c); } catch {}   // a reload in the middle of a fight
  setInterval(() => pollDM().catch((e) => console.error("Malus fight | poll", e)), 2000);
  // for the PC step's test (dm-kit/build-test/fight-engine): read what the engine did, drive its parts
  globalThis.MalusFight = Object.assign(F, {
    running: engineRunning, tableGM: isTableGM,
    recs: () => [...recs.values()].map(({ timer, ...x }) => x),
    offers: () => fightOffers().map((o) => o.label),
    fightOffers,                                     // the offers with their run(), for the spend test (#99)
    attack: (line, mode = "tutorial") => ask("attack", { line, mode }),   // through the engine, wherever it runs
    damage: (line, mode = "tutorial", began = null) => ask("damage", { line, mode, began }),   // began: the reply's turn start (ms), as a DM reply carries it (#103)
    note: noteTestLine, choose, defenceOptions, clearStaleOppose, ask, prepare: preparePCAttack,
    forceHere: (list) => TEST_RUNS.force(list),   // this window's own rolls (a PC's defence the test rolls)
    luckFor, luckTaken, luckPass,                     // a nemesis's Fortune (#98 Build 2): nemesis.js and the PC step
    say: tellDM, harm: spellHarm, touch: touchAttack, critical, forcedRoll: forced, roundAndNext,   // magic.js (#93) works through these
    sheetCase: (test) => sheetCaseOf(test).why,       // #88 Build 2: why a roll is not a kept sheet attack (null: it is)
    // the same as panel.js's hook does with a roll, on this window's test; targets: token names standing in for the player's
    sheetRoll: async (test, { targets = null } = {}) => {
      const { td, why } = sheetCaseOf(test);
      if (!td) return { case: false, why };
      const targeted = targets ? targets.map((n) => tokenNamed(td.parent?.tokens?.contents ?? [...(td.parent?.tokens ?? [])], n)).filter(Boolean) : null;
      return { case: true, ...(await keepSheetAttack(test, td, { targeted })) };
    },
    defend: (actor, optId, handlerId) => rollDefence(actor, defenceOptions(actor).find((o) => o.id === optId || lc(o.name) === lc(optId)), handlerId),
  });
  console.log("Malus fight | ready");
}
