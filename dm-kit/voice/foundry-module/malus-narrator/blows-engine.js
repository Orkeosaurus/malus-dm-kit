// Routine blows told by code (#88 Build 1, brief project-files/briefs/blows-by-code.md): the pure parts.
// fight.js settles every attack; here is the rule that says whether its result is routine (code tells it, no model
// turn) and the words the fight engine adds when a run of a reply's lines stops or ends. No Foundry, no bridge:
// tested in tools/test/blows.test.mjs. Campaign-neutral: nothing here knows a campaign, a place, a PC or a player.

export const BEAT_MS = 2000;            // the beat between one told blow of a run and the next line
export const RUN_WAIT_MS = 5 * 60e3;    // a run waits this long for one attack's result (a PC's defence, a held hit)
export const HEAD = "[Fight, from the DM Helper.]";

// Why a settled attack is not routine, or null when it is (decision 2). b, plain values:
//   failed, refused      the engine could not finish, or refused the order
//   hit, unknown         it hit; the weapon has no damage number
//   crit, fumble         a Critical or a Fumble on either roll
//   critWounds, oops     Critical Wounds and Oops! results it brought
//   ward                 a Ward saved it
//   atkWounds, defWounds each fighter's Wounds after it
//   defPC, atkPC         which of them is a PC
//   after, max           the defender's Wounds after it, and their full Wounds
//   conds                a Condition came on or went by it
//   notes                the result carries a note of its own (Deathblow, a stray shot, a group, a reload, a death)
//   atkIn, defIn         each is in the fight on the tracker
export function routineWhy(b) {
  if (!b) return "no facts";
  if (b.failed) return "the engine failed";
  if (b.refused) return "an order code refused";
  if (b.hit && b.unknown) return "no damage number";
  if (b.crit) return "a Critical";
  if (b.fumble) return "a Fumble";
  if (Number(b.critWounds) > 0) return "a Critical Wound";
  if (Number(b.oops) > 0) return "an Oops!";
  if (b.ward) return "a Ward save";
  if (!(Number(b.defWounds) > 0) || !(Number(b.atkWounds) > 0)) return "someone is at 0 Wounds";
  if (b.hit && b.defPC && Number(b.after) * 3 <= Number(b.max)) return "a PC at a third of their Wounds or less";
  if (b.conds) return "a Condition came or went";
  if (Number(b.notes) > 0) return "a note of its own";
  if (!b.atkIn || !b.defIn) return "a fighter is not in the fight on the tracker";
  if (b.atkPC && b.defPC) return "a fight between PCs";
  return null;
}

// Two fighters' Conditions as one key each, so "before" and "after" compare by ===. c: {id: true | level}
export const condKey = (c) => Object.keys(c ?? {}).sort().map((k) => `${k}:${c[k] === true ? 1 : Number(c[k]) || 0}`).join(",");

// The facts the bridge gets with a result line, as data (who, hit or miss, the part, the Wounds, who is next).
export function blowData({ attacker = {}, defender = {}, hit = false, part = "", lost = 0, before = null, after = null, max = null,
  defence = "", ranged = false, weapon = "", round = null, next = null, nextPC = false, free = false, why = null } = {}) {
  const who = (x) => ({ name: String(x.name ?? ""), tokenId: x.tokenId ?? null, pc: !!x.pc });
  return {
    attacker: who(attacker), defender: who(defender), hit: !!hit, part: hit ? String(part ?? "") : "",
    lost: hit ? Math.max(0, Number(lost) || 0) : 0, before: hit ? before : null, after: hit ? after : null, max,
    defence: String(defence ?? ""), ranged: !!ranged, weapon: String(weapon ?? ""), round, next, nextPC: !!nextPC, free: !!free,
    routine: why === null, why: why ?? "",
  };
}

// The lines of a run that were not played, word for word. orders: [{k, line}], i: the one that stopped it.
export const unplayed = (orders, i) => (orders ?? []).slice(Number(i) + 1).map((o) => String(o.line ?? "").trim()).filter(Boolean);

// What a line that stops a run adds for the holder: the lines dropped, to be written again.
export function stopNote(orders, i) {
  const left = unplayed(orders, i);
  if (!left.length) return "";
  return ` The run stopped here. These lines of it were not played and are dropped (write the rest again): ${left.join(" | ")}`;
}

// A run's wait for one attack ran out (a PC's defence not made in time).
export const waitedLine = (line, minutes) => `${HEAD} "${String(line).trim()}" has no result after ${minutes} minutes (a defence not rolled yet, or a hit still held): it is still open, and its result comes when it is settled. Never send it again.`;

// The holder's turn after blows code told, when a foe is to act: who, and whether code moved the tracker.
// acted: that foe made the last blow told and the tracker still stands on it (its "> Combat: next" was not written).
export function wakeLine({ moved = false, round = null, turn = "", acted = false } = {}) {
  return `${HEAD} Code told the blows since your last turn (the block above has each)${moved ? " and moved the tracker on" : ""}.`
    + `${round ? ` Round ${round}.` : ""} `
    + (acted ? `It is still ${turn}'s turn and its attack is made: end the turn with "> Combat: next" once it is done.` : `It is ${turn}'s turn: play it.`);
}

// Put a note into a line before its turn sheets (they stay last: private.js cuts from their head on).
const SHEETS = "\n[Turn sheets, from the DM Helper.";
export function withNote(text, note) {
  if (!note) return text;
  const t = String(text ?? ""), k = t.indexOf(SHEETS);
  return k < 0 ? t + note : t.slice(0, k) + note + t.slice(k);
}

// One "> Combat:" line's note: does it say the line did nothing (a refused line stops a run)?
export const combatRefused = (note) => /did nothing|failed in Foundry|wasn't understood|nobody of that name|could not start/i.test(String(note ?? ""));
