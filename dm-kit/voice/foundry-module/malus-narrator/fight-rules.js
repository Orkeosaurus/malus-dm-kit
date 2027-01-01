// Fights by code (fight.js), a part: The rules' sums (pure): who defends with what, Advantage, Surprise, held hits, misfires, Deathblow, shots into a melee.
// fight.js holds the map of the parts and passes on what other files import.
import { lc, normName, strip } from "./fight-lines.js";

export const REROLL_MS = 15000;    // a PC who holds Fortune may reroll a lost defence before the hit lands
export const DEAR_MS = 30000;      // a Critical Wound or 0 Wounds is coming: a little longer (CLAUDE.md "Fortune, Resolve...")
export const MOMENT_MS = 120000;   // "Give me a moment" on a held hit: 2 minutes from the click, once (#99, Dustin's answer 4)

// The defences that count against an attack: any against a blow; against a shot only a shield of 2 or more, unless it is
// made at Point Blank (#155: any Melee skill, and Dodge too, Core p. 160) or the shooter is Engaged with its target (close,
// #85): "the target may Oppose your attack with any Melee Skill" (Core p. 161), so a melee weapon in hand or a melee trait
// counts too, not Dodge. Never a driver's Drive (#131).
export const defencesAgainst = (opts, { ranged = false, close = false, pointBlank = false } = {}) => (opts ?? []).filter((o) => !ranged
  || (o.kind === "weapon" && Number(o.shield) >= 2) || (o.kind !== "drive" && (pointBlank || (close && o.kind !== "dodge"))));
// The weapon a PC's "Attack on <token>" rolls, as the panel's button resolves it: the named weapon, else the first one
// equipped, a Hand Weapon, the first weapon.
const ATTACK_WORDS = ["attack", "melee attack", "ranged attack"];
export function attackWeapon(actor, name) {
  const n = lc(name), weapons = [...(actor?.items ?? [])].filter((i) => i.type === "weapon");
  if (ATTACK_WORDS.includes(n)) return weapons.find((w) => w.system?.equipped?.value) ?? weapons.find((w) => w.name === "Hand Weapon") ?? weapons[0] ?? null;
  return weapons.find((i) => lc(i.name) === n) ?? null;
}

// The defence an NPC makes: the best target of Dodge and the melee weapons (or melee trait) in hand, as the
// rules let a defender choose (Core p. 159); a shield of 2 or more is the only defence against a shot from farther off
// (Shield quality, Core p. 298). `override` is the DM's "defend:" word. opts: [{id, kind, name, skill, target, shield}];
// how: defencesAgainst's
export function defenceChoice(opts, { override = "", ...how } = {}) {
  const list = defencesAgainst(opts, how);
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

export function holdFor({ pcDefender, fortune, crit, damage, tb, wounds }) {
  if (!pcDefender) return 0;
  const dear = !!crit || (Number(damage) - (Number(tb) || 0)) >= (Number(wounds) || 0);
  if (dear) return DEAR_MS;
  return Number(fortune) > 0 ? REROLL_MS : 0;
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
// does not activate it again ends them for the Turn. why: deathblowWhy of this attack. paid: an extra attack paid for with
// something else (Furious Assault, #179) is no Deathblow attack: it takes none and ends none, though it may start them.
// -> {chain, deathblowAttack (this was one), sameFoe (on one it already attacked this Turn), why, offer, left, ended}
export function deathblowStep(chain, { wsb = 0, defender = null, why = null, paid = false } = {}) {
  const c = { struck: [...(chain?.struck ?? [])], started: !!chain?.started, left: Number(chain?.left) || 0, ended: !!chain?.ended };
  const deathblowAttack = !paid && c.started && !c.ended && c.left > 0;
  const sameFoe = deathblowAttack && defender != null && c.struck.includes(defender);
  if (deathblowAttack) c.left -= 1;
  if (defender != null) c.struck.push(defender);
  if (why && !c.started) { c.started = true; c.left = Math.max(0, Number(wsb) || 0); }
  else if (deathblowAttack && !why) { c.ended = true; c.left = 0; }
  return { chain: c, deathblowAttack, sameFoe, why, offer: !!why && !c.ended && c.left > 0, left: c.left, ended: c.ended };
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

// What a fighter holds after losing all Advantage: 0, but a mounted pair's one pool is halved (Up in Arms, mounts #111
// Build 2: mount-fight.js poolLoss, which answers the same within a moment, so one misfortune by two roads halves once)
export const advantageAfterLoss = (a) => { try { return Math.max(0, Math.floor(Number(globalThis.MalusMount?.poolLoss?.(a) ?? 0)) || 0); } catch { return 0; } };
export const OUTNUMBERED = "malusOutnumbered";   // Combat flag: {round, lost: [{id: token id, ratio}]} of the last Round's end
