// Furious Assault by code (#179, brief project-files/briefs/one-more-strike.md): the pure parts. fight-furious.js is the
// Foundry side, options-engine.js the player's note. No Foundry, no bridge: tested in tools/test/furious.test.mjs.
// Campaign-neutral: nothing here knows a campaign, a place, a PC or a player.
//
// The rule (Core p. 138, in our own words): once a Round, on a hit in close combat, at once: 1 Advantage, or the Move if
// it is still there, for one extra attack. The book does not say at whom, so the one who strikes picks. It is a full
// attack of its own, no second Action and nobody's off hand.

import { waitWords } from "./two-weapon-engine.js";

const RULE = "Furious Assault (Core p. 138)";
export const PAID = { advantage: "1 Advantage", move: "the Move" };

// What a fighter can pay with, in the order an NPC's line takes it
export const paysWith = ({ advantage = 0, move = false } = {}) => [...(Number(advantage) >= 1 ? ["advantage"] : []), ...(move ? ["move"] : [])];

// The record of one fighter's Turn, kept on its actor: {turn, at, used, item: the weapon that hit}. turn: their own Turn the
// attack was made in (one Turn a Round, so once a Turn is once a Round); at: the Turn the tracker stood on when the hit was
// told, a later one when Fortune made the hit after it moved on. It is open while the tracker stands there (openAt). spent:
// this attack was the extra one. -> the record after this attack, or null while nothing opened it
export function recordAfter(d, { turn, at = turn, melee = false, hit = false, spent = false, item = null } = {}) {
  if (spent) return { turn, at, used: true, item: null };
  const opens = melee && hit;
  if (d?.turn === turn) return d.used || !opens || d.at === at ? d : { turn, at, used: false, item };
  return opens ? { turn, at, used: false, item } : null;
}
export const openAt = (d, now) => !!d && !!now && d.at === now;

// The words on a hit's line. An NPC's: the DM chooses. A PC's (pc): their player does, by the button in their own window, or
// by their word, which the DM's test line carries. late: two-weapon-engine.js waitWords
export function furiousNote({ attacker, pays = [], pc = false, late = false } = {}) {
  if (!pays.length) return "";
  const adv = pays.includes("advantage"), move = pays.includes("move");
  if (pc) return `${RULE}: ${attacker}'s player may make one extra attack now, once a Round, for ${pays.map((p) => PAID[p]).join(" or ")}. It is their choice, by the button `
    + `on the note in their own window. ${waitWords(attacker, "attack", late)} `
    + `(If they say it in words instead: "> Test for ${attacker}: Attack on <token>, furious assault" (${PAID[pays[0]]})${adv && move ? ', with ", by move" the Move' : ""}.)`;
  const line = `"> Attack: ${attacker} on <token>, furious assault"`, still = "then it goes nowhere until its next Turn";
  const how = adv && move ? `for 1 Advantage: ${line}; or for its Move: the same with ", by move" (${still})`
    : adv ? `for 1 Advantage (it has no Move to give): ${line}` : `for its Move (it has no Advantage): ${line} (${still})`;
  return `${RULE}: ${attacker} may make one extra attack now at a foe in reach, ${how}. This Turn, once a Round, or leave it.`;
}

// How it is paid: the Move when the line says so, else the first there is; null when that cannot be paid
export const payOf = ({ pays = [], byMove = false } = {}) => (byMove ? pays.find((p) => p === "move") : pays[0]) ?? null;
// Why "> Attack: <NPC> on <token>, furious assault[, by move]" may not be. -> a reason for furiousRefusal, or null
export function furiousWhy({ talent = false, used = false, struck = false, melee = true, pays = [], byMove = false } = {}) {
  if (!talent) return "talent";
  if (used) return "used";
  if (!struck) return "struck";
  if (!melee) return "ranged";
  return payOf({ pays, byMove }) ? null : "pay";
}
export function furiousRefusal(why, who, { weapon = "", pays = [] } = {}) {
  if (why === "talent") return `${who} has no Furious Assault talent: no extra attack (Core p. 138).`;
  if (why === "used") return `${who} has made its Furious Assault this Round: it comes once a Round (Core p. 138).`;
  if (why === "struck") return `${who} has no melee hit this Turn: Furious Assault comes only after a hit in close combat on its own Turn (Core p. 138).`;
  if (why === "ranged") return `the ${weapon} is no melee weapon: Furious Assault is one more attack in close combat (Core p. 138).`;
  if (why === "pay") return pays.includes("advantage")
    ? `${who} has no Move to give this Round: without "by move" it costs 1 Advantage (Core p. 138).`
    : `${who} has no Advantage and no Move to give this Round: nothing to pay for a Furious Assault with (Core p. 138).`;
  if (why === "two") return "a second strike and a Furious Assault are two attacks: one line for each.";
  return "";
}
// What the extra attack's own line calls it, beside the weapon
export const furiousName = (pay) => `Furious Assault for ${PAID[pay] ?? "its price"}`;
