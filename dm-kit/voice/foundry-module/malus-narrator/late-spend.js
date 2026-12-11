// Malus Narrator: a Fortune spend after the hit has landed (practice night slips #105, part B; brief
// project-files/briefs/practice-night-slips.md). Once the fight engine has applied a hit (fight.js settle), a
// reroll, a +1 SL or a Dark Deal on that defence changes nothing and costs nothing:
//   B1  the three entries are not offered on the roll's right-click menu of a defence whose hit has landed; where a
//       spend gets through anyway, fight.js's late branch gives the point back through the table's GM and whispers
//       that player one line (TOO_LATE);
//   B2  a reroll of such a defence is the engine's business, not a roll for the DM: panel.js does not send it;
//   B3  the DM's digest gets one fact line (lateFact), no turn;
//   B4  the engine's line for a held hit that landed ends with PASSED, so the DM never offers Fortune on it.
// How a window knows: when the engine applies a hit, the table GM's window flags the defence's own roll message
// flags["malus-narrator"].landed = {at, actor, skill, hid}; every window sees that flag arrive.
// The pure parts are tested in tools/test/late-spend.test.mjs; the glue in the PC step
// (dm-kit/build-test/practice-slips/test-practice-slips.mjs). Campaign-neutral: no scene, actor or player name here.
export const MOD = "malus-narrator";
export const LANDED_MS = 180000;   // a reroll this long after its defence's hit landed is still read as that defence's

export const TOO_LATE = "Too late: that hit had already landed, so this changes nothing. Your Fortune point is back.";
export const TOO_LATE_DARK = "Too late: that hit had already landed, so this changes nothing. The Corruption point is taken back.";
export const PASSED = "The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.";

// the system's own spend entries on a roll's right-click menu (as practice-engine.js SPEND reads them)
export const SPEND_ENTRY = /fortune.*(reroll|\+1 ?sl|add.*sl)|(reroll|\+1 ?sl|add.*sl).*fortune|dark deal/i;

// What a late result cost the player, read from the sheet: Corruption up is a Dark Deal, Fortune down a Fortune spend.
export function spendKind({ fortuneDrop = 0, corruptionRise = 0 } = {}) {
  if (Number(corruptionRise) > 0) return "dark deal";
  if (Number(fortuneDrop) > 0) return "fortune";
  return null;
}

// What to put back for a spend on a defence: null when the hit had not landed (the spend counts) or nothing was spent.
export function lateSpend({ applied = false, kind = null } = {}) {
  if (!applied) return null;
  if (kind === "dark deal") return { corruption: -1, words: TOO_LATE_DARK };
  if (kind === "fortune") return { fortune: 1, words: TOO_LATE };
  return null;
}

// The DM's one digest line (B3): the fact, nothing to act on.
export function lateFact({ pc = "A PC", what = "reroll", kind = "fortune" } = {}) {
  const how = kind === "dark deal" ? "Dark Deal" : what === "+1 SL" ? "+1 SL" : "Fortune reroll";
  return `[Fight, from the DM Helper.] ${pc}'s ${how} came after the hit had landed: nothing changed, the point is back. Nothing to do.`;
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

// ---------------------------------------------------------------- the Foundry glue (every login)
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
const rerolled = (test) => !!(test?.context?.fortuneUsedReroll || test?.context?.fortuneUsedAddSL || test?.context?.reroll);
const skillName = (test) => { try { return String(test?.skill?.name ?? test?.item?.name ?? test?.context?.title ?? ""); } catch { return ""; } };

// panel.js (B2): a reroll of a settled defence does not go to the DM as a roll
export function settledTest(test) {
  try {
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
          try { if (flagOf(msgOfLi(li))) return false; } catch {}
          return typeof was === "function" ? was(li) : was ?? true;
        };
        o.malusLate = true;
      }
    } catch (e) { console.warn("Malus late spend | menu", e); }
  }));
  globalThis.MalusLateSpend = { build: "late spend #105 2026-12-11", landed: (uuid) => landedBy.get(uuid) ?? null,
    blocked: (id) => !!flagOf(globalThis.game?.messages?.get(id)) };
}
