// Malus Narrator: a Fortune spend after the hit has landed (practice night slips #105, part B; brief
// project-files/briefs/practice-night-slips.md). Once the fight engine has applied a hit (fight.js settle), a
// reroll, a +1 SL or a Dark Deal on that defence changes nothing and costs nothing:
//   B1  the three entries are not offered on the roll's right-click menu of a defence, or an attack, whose hit has landed; where a
//       spend gets through anyway, fight.js's late branch gives the point back through the table's GM and whispers
//       that player one line (TOO_LATE);
//   B2  a reroll of such a defence is the engine's business, not a roll for the DM: panel.js does not send it;
//   B3  the DM's digest gets one fact line (lateFact), no turn;
//   B4  the engine's line for a held hit that landed ends with PASSED, so the DM never offers Fortune on it.
// An attack of a PC's that missed is late in the same way once its turn has passed (practice fight night, #169): see
// "an attack whose turn has passed" below. And a sheet attack that code handed back, at nobody yet, takes no spend until
// it is at someone (#170, fight-handback.js).
// How a window knows: when the engine applies a hit, the table GM's window flags the defence's own roll message
// flags["malus-narrator"].landed = {at, actor, skill, hid}; every window sees that flag arrive.
// The pure parts are tested in tools/test/late-spend.test.mjs and late-turn.test.mjs; the glue in the PC step
// (dm-kit/build-test/practice-slips/test-practice-slips.mjs). Campaign-neutral: no scene, actor or player name here.
export const MOD = "malus-narrator";
export const LANDED_MS = 180000;   // a reroll this long after its defence's hit landed is still read as that defence's

export const TOO_LATE = "Too late: that hit had already landed, so this changes nothing. Your Fortune point is back.";
export const TOO_LATE_DARK = "Too late: that hit had already landed, so this changes nothing. The Corruption point is taken back.";
export const TURN_PASSED = "Too late: the turn that attack was made in has passed, so this changes nothing. Your Fortune point is back.";
export const TURN_PASSED_DARK = "Too late: the turn that attack was made in has passed, so this changes nothing. The Corruption point is taken back.";
export const PASSED = "The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.";

// the system's own spend entries on a roll's right-click menu (as practice-engine.js SPEND reads them)
export const SPEND_ENTRY = /fortune.*(reroll|\+1 ?sl|add.*sl)|(reroll|\+1 ?sl|add.*sl).*fortune|dark deal/i;

// What a late result cost the player, read from the sheet: Corruption up is a Dark Deal, Fortune down a Fortune spend.
export function spendKind({ fortuneDrop = 0, corruptionRise = 0 } = {}) {
  if (Number(corruptionRise) > 0) return "dark deal";
  if (Number(fortuneDrop) > 0) return "fortune";
  return null;
}

// What to put back for a late spend: null when it was in time (applied: the hit had landed; turn: the attack's turn had
// passed, #169), so the spend counts, or when nothing was spent.
export function lateSpend({ applied = false, turn = false, kind = null } = {}) {
  if (!applied && !turn) return null;
  if (kind === "dark deal") return { corruption: -1, words: turn ? TURN_PASSED_DARK : TOO_LATE_DARK };
  if (kind === "fortune") return { fortune: 1, words: turn ? TURN_PASSED : TOO_LATE };
  return null;
}

// The DM's one digest line (B3): the fact, nothing to act on.
export function lateFact({ pc = "A PC", what = "reroll", kind = "fortune", turn = false } = {}) {
  const how = kind === "dark deal" ? "Dark Deal" : what === "+1 SL" ? "+1 SL" : "Fortune reroll";
  return `[Fight, from the DM Helper.] ${pc}'s ${how} came after ${turn ? "the turn that attack was made in had passed" : "the hit had landed"}: nothing changed, the point is back. Nothing to do.`;
}

// Is a right-click entry a spend to hide on this message? name: the entry's words (localized); landed: the message's flag.
export const menuBlocked = (name, landed) => !!landed && SPEND_ENTRY.test(String(name ?? ""));

// Is this roll a reroll (or +1 SL) of a defence whose hit the engine has applied (B2)? landedHere: the roll's own
// message carries the flag. Without it, only a roll that is itself a defence (defending), of the same skill, within
// LANDED_MS of the last landing on this actor's defence that this window saw ({at, skill, hid}), or one whose opposed
// handlers include that landing's (hids). Any other reroll goes to the DM as ever.
export function settledRoll({ reroll = false, landedHere = false, landed = null, skill = "", defending = false, hids = [], now = Date.now() } = {}) {
  if (!reroll) return false;
  if (landedHere) return true;
  if (!landed || now - Number(landed.at) > LANDED_MS) return false;
  if (landed.hid && (hids ?? []).includes(landed.hid)) return true;
  return !!defending && !!landed.skill && !!skill && String(landed.skill).toLowerCase() === String(skill).toLowerCase();
}

// ---------------------------------------------------------------- an attack whose turn has passed (#169)
// A PC's attack that missed is told and done, and code moves the tracker on, often within a second. Its Fortune stays open
// while the tracker stands on the turn it was made in, and TURN_MS from its telling at the least (as long as a held hit
// waits). After that, at that turn's next coming, or with the fight over, a spend on it is late: it changes nothing, costs
// nothing and is no Action of a new turn.
// The table GM's window marks the attack's own roll: flags["malus-narrator"].turn = {combat, round, who (the combatant
// whose turn it was), until, fortune, corruption (what the PC held then), used (its fortuneUsed then)}.
export const TURN_MS = 15000;
const ROLL_MS = 4000;   // a spend pressed in time may land this much later (the dice, the way to the table's window)
// fight: {round, who} as that fight's tracker stands now, null when it is over
export function turnPassed(mark, fight, now = Date.now()) {
  if (!mark) return false;
  if (!fight) return true;
  if (fight.who === mark.who) return fight.round !== mark.round;
  return now > Number(mark.until);
}
// Is this result a late spend on an attack? own: the mark on the roll's own card, prev: the one on the card it rolled again
// ({mark, passed} or null), used: its fortuneUsed now. A card marked itself was told already: only a +1 SL can be new on
// it, and a result without one is the other side's reroll. -> {mark, what: "+1 SL" | "reroll"} or null
export function lateAttack({ own = null, prev = null, used = {} } = {}) {
  if (own) return own.passed && used?.SL && !own.mark.used?.SL ? { mark: own.mark, what: "+1 SL" } : null;
  return prev?.passed ? { mark: prev.mark, what: "reroll" } : null;
}

// ---------------------------------------------------------------- the Foundry glue (every login)
const messageOf = (id) => (id ? globalThis.game?.messages?.get(id) ?? null : null);
const cardOf = (test) => { try { return test?.message ?? messageOf(test?.context?.messageId); } catch { return null; } };
const fightOf = (id) => { const c = id ? globalThis.game?.combats?.get?.(id) : null; return c?.started && c.combatant ? { round: c.round, who: c.combatant.id } : null; };
const markOf = (m, slack = 0) => { const mark = m?.flags?.[MOD]?.turn ?? null; return mark ? { mark, passed: turnPassed(mark, fightOf(mark.combat), Date.now() - slack) } : null; };
export const usedOf = (test) => ({ reroll: !!(test?.fortuneUsed?.reroll ?? test?.context?.fortuneUsedReroll), SL: !!(test?.fortuneUsed?.SL ?? test?.context?.fortuneUsedAddSL) });
// Is this test, as it stands now, a late spend on an attack whose turn has passed? -> lateAttack's answer or null
export const lateTurn = (test) => lateAttack({ own: markOf(cardOf(test), ROLL_MS), prev: markOf(messageOf(test?.context?.previousMessage), ROLL_MS), used: usedOf(test) });
// the turn an attack belongs to: the marked one of the roll it rolls again, else the one the tracker stands on in c
export function turnOf(test, c) {
  const m = markOf(messageOf(test?.context?.previousMessage))?.mark;
  if (m) return { combat: m.combat, round: m.round, who: m.who };
  return c?.combatant ? { combat: c.id, round: c.round, who: c.combatant.id } : null;
}
// The mark (table GM): fight-settle.js, as a PC's missed attack is told; fight-luck.js, on the card of a late reroll, with
// the until that has passed. pools: what the PC holds now
export async function markTurn(test, turn, pools = {}, until = Date.now() + TURN_MS) {
  const m = turn ? cardOf(test) : null;
  if (!m) return;
  const v = { combat: turn.combat, round: turn.round, who: turn.who, until, fortune: pools.fortune ?? 0, corruption: pools.corruption ?? 0, used: usedOf(test) };
  try { await m.setFlag(MOD, "turn", v); } catch (e) { console.warn("Malus late spend | turn flag", e); }
}
// Why a spend on this roll's card is shut now: "landed" (B1), "turn" (#169), "nobody" (at nobody yet, #170), or null
export function spendShut(m) {
  const f = m?.flags?.[MOD];
  if (!f) return null;
  return f.landed ? "landed" : markOf(m)?.passed ? "turn" : f.nobody ? "nobody" : null;
}

const landedBy = new Map();     // actor uuid -> {at, skill}, from the flags this window has seen
const flagOf = (m) => m?.flags?.[MOD]?.landed ?? null;
const msgOfLi = (li) => {
  const el = li?.[0] ?? li;
  const id = el?.dataset?.messageId ?? el?.closest?.("[data-message-id]")?.dataset?.messageId ?? li?.attr?.("data-message-id");
  return id ? globalThis.game?.messages?.get(id) : null;
};
function seeLanded(m) {
  const f = flagOf(m);
  if (f?.actor) landedBy.set(f.actor, { at: Number(f.at) || Date.now(), skill: f.skill ?? "", hid: f.hid ?? null });
}
export const rerolled = (test) => !!(test?.context?.fortuneUsedReroll || test?.context?.fortuneUsedAddSL || test?.context?.reroll);
const skillName = (test) => { try { return String(test?.skill?.name ?? test?.item?.name ?? test?.context?.title ?? ""); } catch { return ""; } };

// panel.js (B2): a reroll of a settled defence does not go to the DM as a roll
export function settledTest(test) {
  try {
    if (lateTurn(test)) return true;   // #169: so it takes no offer of the new turn's either
    let here = false;
    try { here = !!flagOf(test?.message ?? globalThis.game?.messages?.get(test?.context?.messageId)); } catch {}
    const c = test?.context ?? {};
    return settledRoll({ reroll: rerolled(test), landedHere: here, landed: landedBy.get(test?.actor?.uuid) ?? null, skill: skillName(test),
      defending: !!(c.defending || test?.actor?.isOpposing), hids: [...(c.opposedMessageIds ?? []), c.handlerId].filter(Boolean) });
  } catch { return false; }
}

// fight.js (table GM): mark a defence's roll message as landed
export async function markLanded(msg, { actor = null, skill = "", hid = null } = {}) {
  if (!msg) return;
  const v = { at: Date.now(), actor, skill, hid };
  try { await msg.setFlag(MOD, "landed", v); } catch (e) { console.warn("Malus late spend | flag", e); }
  if (actor) landedBy.set(actor, { at: v.at, skill, hid });
}

export function initLateSpend() {
  const H = globalThis.Hooks;
  if (!H || initLateSpend.done) return;
  initLateSpend.done = true;
  H.on("updateChatMessage", (m) => seeLanded(m));
  H.on("createChatMessage", (m) => seeLanded(m));
  // B1: the spend entries are not offered on a defence whose hit has landed. The system adds them through this same
  // hook, registered at its init: this one is registered at "ready", so it runs after the system's and finds them.
  // Each one's condition is wrapped, so the menu shows it as before on every other roll.
  H.once("ready", () => H.on("getChatMessageContextOptions", (app, opts) => {
    try {
      for (const o of opts ?? []) {
        let name = o?.name ?? o?.label ?? "";
        try { name = globalThis.game?.i18n?.localize?.(name) ?? name; } catch {}
        if (!SPEND_ENTRY.test(name) || o.malusLate) continue;
        const key = typeof o.visible === "function" && typeof o.condition !== "function" ? "visible" : "condition";
        const was = o[key];
        o[key] = (li) => {
          try { if (spendShut(msgOfLi(li))) return false; } catch {}
          return typeof was === "function" ? was(li) : was ?? true;
        };
        o.malusLate = true;
      }
    } catch (e) { console.warn("Malus late spend | menu", e); }
  }));
  globalThis.MalusLateSpend = { build: "late spend 2026-12-30, an attack whose turn has passed #169, a roll at nobody #170", landed: (uuid) => landedBy.get(uuid) ?? null,
    blocked: (id) => !!spendShut(messageOf(id)) };
}
