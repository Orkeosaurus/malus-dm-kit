// Two-weapon fighting by code (#122, found by the group fight test #79): the pure parts. fight.js and panel.js are the
// Foundry side. No Foundry, no bridge: tested in tools/test/two-weapon.test.mjs. Campaign-neutral: nothing here knows a
// campaign, a place, a PC or a player.
//
// The rules (Core, Dustin's books):
//   p. 162  Two-Weapon Fighting: "Attacks made using your secondary hand suffer a -20 penalty to any applicable Test."
//   p. 132  Ambidextrous: -10 in place of -20; taken twice, no penalty.
//   p. 296  Parry: "Any one-handed weapon with the Defensive Quality can be used with Melee (Parry). When using Melee
//           (Parry), a weapon can be used to Oppose an incoming attack without the normal -20 off-hand penalty."
//   p. 294  A weapon of a group the wielder has no skill in is used with Weapon Skill, "you cannot use any of its
//           Qualities": so no Defensive, and the -20 stands on a parry too.
//   p. 136  Dual Wielder: after a hit with the primary hand, the secondary hand's weapon may strike "an available
//           opponent of your choice" with the first roll reversed (34 is 43), or with the Critical table's roll when the
//           first strike was a Critical, at the off-hand penalty, Opposed anew. Then "all your defensive rolls until the
//           start of your next Turn suffer a penalty of -10", and no Advantage for a hit "unless both attacks hit".
//   Dwarf Player's Guide, the Rune of Fury (#179): whoever wields the weapon has Dual Wielder, and for it the one weapon
//           counts as two, one in each hand. Two foes its wielder picks, no area.
// What WFRP4e 10.1.2 does (wfrp4e.js, read on the PC 2026-12-20): WeaponDialog.computeFields gives the -20 (less
// Ambidextrous) to every test with a one-handed weapon in the secondary hand, unless the weapon is of the Parry group and
// has Defensive among its usable Qualities (its properties drop them all when the wielder lacks the weapon's skill). That
// is the book for a parry, and one test short for an attack: an attack with such a weapon in the off hand gets no -20.
// Its WeaponTest marks result.canDualWield (Dual Wielder, the primary hand, a weapon in the other, not an edited test)
// on any roll, hit or miss; its card's Dual Wield button rolls the off-hand weapon with offhandReverse (the roll
// reversed, a new die for a double or 100) and puts on the "dualwielder" effect (-10 to defences, gone at its Turn).
// The Rune of Fury is an effect on the weapon; its script marks canDualWield on every roll with it, the second strike too,
// and gives no penalty. The card's button then finds no weapon in the other hand, and rolls nothing (read 2026-12-31).

export const OFFHAND = -20;

// What the system reads of a weapon and its wielder for the off-hand penalty
export function weaponFacts(item, actor) {
  const s = item?.system ?? {};
  return {
    offhand: !!s.offhand?.value,
    twoHanded: !!s.twohanded?.value,
    parryDefensive: s.weaponGroup?.value === "parry" && !!s.properties?.qualities?.defensive,
    ambi: Number(actor?.flags?.ambi) || 0,
  };
}

// A Rune of Fury on this weapon, by its name or (a translated module) by the script it runs on the weapon's roll
const FURY_SCRIPT = "BY4feKp244bQOWlB";
export const furyRune = (item) => [...(item?.effects ?? [])].some((e) => !e?.disabled
  && (/^\s*rune of fury\b/i.test(e?.name ?? "") || (e?.system?.scriptData ?? []).some((x) => String(x?.script ?? "").includes(FURY_SCRIPT))));

const ambiBack = (ambi) => Math.min(20, Math.max(0, Number(ambi) || 0) * 10);

// The off-hand penalty a test with this weapon takes by the book. defending: the test opposes an attack. second: it is the
// second strike, which is the other hand's, with one runed weapon for both hands too
export function offhandBook({ offhand = false, twoHanded = false, parryDefensive = false, ambi = 0, defending = false, second = false } = {}) {
  if (second && !defending) return OFFHAND + ambiBack(ambi);
  if (!offhand || twoHanded) return 0;
  if (parryDefensive && defending) return 0;
  return OFFHAND + ambiBack(ambi);
}
// What WFRP4e 10.1.2 gives it (WeaponDialog.computeFields)
export function offhandSystem({ offhand = false, twoHanded = false, parryDefensive = false, ambi = 0 } = {}) {
  if (!offhand || twoHanded || parryDefensive) return 0;
  return OFFHAND + ambiBack(ambi);
}
// What code adds after the system set the test up: the book's less the system's (0 or less; never a bonus)
export const offhandFix = (w = {}) => offhandBook(w) - offhandSystem(w);

// ---------------------------------------------------------------- Dual Wielder (Core p. 136)
// The second strike's die: the Critical table's roll when the first strike was a Critical, else the first roll
// reversed (34 is 43, 5 is 50, 10 is 1). null: a double or 100, which the system answers with a new die of its own.
export function secondRoll({ roll, critRoll = null } = {}) {
  if (critRoll != null && Number.isInteger(Number(critRoll)) && Number(critRoll) >= 1) return Number(critRoll);
  const r = Number(roll);
  if (!Number.isInteger(r) || r < 1 || r > 100 || r % 11 === 0 || r === 100) return null;
  const s = String(r);
  return Number(s.length === 1 ? `${s}0` : `${s[1]}${s[0]}`);
}
// How long the DM waits for a player's blow that is theirs to make (a second strike, a Furious Assault), never code's or the
// DM's. late: Fortune made the hit after the tracker had moved on (late-spend.js), so another's Turn has begun
export const waitWords = (attacker, what, late = false) => (late
  ? `The tracker has moved on since the roll that Fortune changed: before the next one acts, wait for that ${what}, or for their word that they are done.`
  : `${attacker}'s Turn is not over: wait for that ${what}, or for their word that they are done.`);
// May a second strike follow this attack? canDualWield: the system's mark on the roll. Dual Wielder is "for your
// Action": a free attack (out of its Turn) or a stray shot that hit someone else opens none.
export const secondOpen = ({ canDualWield = false, hit = false, free = false, stray = false } = {}) => !!canDualWield && !!hit && !free && !stray;

// The words on a hit that opens a second strike. An NPC's: the DM chooses whether it takes it. A PC's (pc): their player
// does, by the button on their card, and until then their Turn is not over (#195). rune: the one weapon is both hands'.
// down: the name of the first strike's foe when it fell; foes: the names of those it may go at (#221)
export function secondNote({ attacker, weapon, roll = null, crit = false, pc = false, rune = false, late = false, down = null, foes = [] } = {}) {
  const by = `Dual Wielder (Core p. 136${rune ? "; a Rune of Fury makes the one weapon count as two" : ""})`;
  const at = `${down ? "another" : "a"} foe in reach${pc ? " that they pick" : ""}${down ? ` (${foes.length && foes.length <= 3 ? `${foes.join(", ")}; ` : ""}${down} is down)` : ""}`;
  if (pc) return `${by}: ${attacker}'s player may strike again with the ${weapon} at ${at}, by the Dual Wield button on their card. `
    + `It is their choice. ${waitWords(attacker, "strike", late)}`;
  const die = roll == null ? "a new roll (the first was a double)" : crit ? `the Critical table's roll, ${roll}` : `the same roll reversed, ${roll}`;
  return `${by}: ${attacker} may strike again with the ${weapon} at ${at}, ${die}, with the off-hand penalty, `
    + `Opposed anew: "> Attack: ${attacker} on <token>, second strike", this Turn, or leave it. If it does, its defences are at -10 until `
    + "its next Turn, and this hit's Advantage counts only if both strikes hit.";
}
// ... and to the player whose button is pressed with one who is down still pointed at: nothing is rolled (#221)
export const secondDown = (who, foes = []) => `${who} is down, so no dice were rolled and your second strike is still yours. ${foes.length
  ? `Point at another foe in reach (${foes.join(", ")}): hover over it and press T, then press Dual Wield again.`
  : "No other foe is in reach."}`;
// The words on the second strike's own line. tookBack: the Advantage the first strike gave, taken back for a miss
export function secondAfter({ attacker, hit = false, tookBack = 0 } = {}) {
  const out = [`Dual Wielder's second strike (Core p. 136): ${attacker}'s defences are at -10 until the start of its next Turn.`];
  if (!hit && tookBack > 0) out.push(`It missed, so the ${tookBack} Advantage the first strike gave goes too.`);
  return out.join(" ");
}
// "You do not gain an Advantage when you successfully strike or Wound an opponent when Dual Wielding unless both attacks
// hit": the first strike's Advantage, as far as the attacker still holds it, is not yet its own when the second strike
// rolls. heldModifier: what the second roll leaves out (-10 each); advantageBack: what a missed second strike takes back.
export const heldAdvantage = ({ gained = 0, now = 0 } = {}) => Math.max(0, Math.min(Number(gained) || 0, Number(now) || 0));
export function heldModifier(x = {}) { const n = heldAdvantage(x); return n ? -10 * n : 0; }
export const advantageBack = ({ hit = false, gained = 0, now = 0 } = {}) => (hit ? 0 : heldAdvantage({ gained, now }));
// Why "> Attack: <NPC> on <token>, second strike" did nothing. weapon: the one the line named; hand: the one in the
// secondary hand
export function secondRefusal(why, who, { weapon = "", hand = "" } = {}) {
  if (why === "talent") return `${who} has no Dual Wielder talent: no second strike (Core p. 136).`;
  if (why === "offhand") return `${who} has no weapon in its secondary hand for a second strike (Core p. 136).`;
  if (why === "first") return `${who} has no first strike that hit this Turn: Dual Wielder's second strike comes only right after a hit with the primary hand, once (Core p. 136).`;
  if (why === "named") return `the ${weapon} is not in ${who}'s secondary hand: its second strike is with the ${hand} (Core p. 136).`;
  if (why === "loaded") return `the ${weapon} in ${who}'s secondary hand is not loaded.`;
  return "";
}
