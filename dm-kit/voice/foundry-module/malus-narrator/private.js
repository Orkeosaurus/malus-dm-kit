// Malus Narrator: which parts of the DM conversation each login may see (thread "Keep private messages to the
// DM private", 2026-11-20). The Talk to the DM panel shows one history for the whole table (bridge.py /state),
// and two kinds of entry in it are secret:
//   - a player's private message to the DM (the panel's Private button): {role: "player", private: true,
//     by: <the sender's user id>, who: "<player> (<PC>)"};
//   - the line "The DM sent <PC> a private note." ({role: "note", secret: true}; older ones are known by their words).
// The sender sees their own message. A GM login sees the others folded away, as whispers.js folds them in the
// chat, because someone may play a PC from the Gamemaster window; "Show" opens one. Every other login gets an
// empty placeholder in its place, so the indexes the panel replays by stay the same.
// The owner's seat (#168; party.js ownerHere) is a player's login too, whose player also keeps the machine. The bridge
// sorts each of its Gamemaster lines as it writes it, `health`: true, how the machine does, in code's own words alone; a
// string, those words where the line itself quotes more; anything else is story. The seat reads the first two, and of a
// story line only that there is one ({role: "kept"}, keptLine). Another's private words, and that a private note went
// out, are not even counted.
// The GM client filters what it relays to players on their own computers (panel.js initRelay), and every panel
// filters what it reads from the bridge itself. Test: tools/test/private.test.mjs.
import { OPPOSED_BY_CODE, HIDDEN_SIDE } from "./tests-engine.js";   // the words of an Opposed Test's hidden other side (#90 Build 2)
export const SECRET_NOTE = /^The DM sent .+ a private note\.$/;
// fights by code (fight.js) tells the DM what an attack did, an NPC's Wounds included: for GM logins only
export const FIGHT_LINE = /^\[Fight, from the DM Helper\./;

const placeholder = (e) => ({ role: "hidden", text: "", t: e?.t });
const forSeat = (e) => (e.role !== "note" || SECRET_NOTE.test(String(e.text ?? "")) ? placeholder(e) : e.health === true ? e
  : typeof e.health === "string" ? { ...e, text: e.health, health: true } : { role: "kept", text: "", t: e.t });
export const keptLine = (n) => (n === 1 ? "1 note for the Gamemaster, kept from you because it may spoil."
  : `${n} notes for the Gamemaster, kept from you because they may spoil.`);
// The NPC turn sheets combat.js puts under a fight's start note (issue #24, npc.js): the foes' plans, the DM's alone,
// cut for every login, GM ones too (whoever plays from the Gamemaster window is a player); the bridge's prompt keeps them.
export const SHEETS = "\n[Turn sheets, from the DM Helper.";
// An Opposed Test whose other side code rolled hidden (tests.js, #90 Build 2, "hidden" on the line): the NPC's numbers
// and the outcome are the DM's alone, cut for every login like the sheets; the player's own roll line stays.
const HIDDEN_OPPOSED = `\n${OPPOSED_BY_CODE}`;
const noSheets = (e) => {
  if (e?.role !== "roll") return e;
  let t = String(e?.text ?? "");
  const i = t.indexOf(SHEETS);
  if (i >= 0) t = t.slice(0, i).trimEnd();
  const j = t.indexOf(HIDDEN_OPPOSED);
  if (j >= 0 && t.indexOf(HIDDEN_SIDE, j) > j) t = t.slice(0, j).trimEnd();
  return t === String(e?.text ?? "") ? e : { ...e, text: t };
};

// The desks' own lines: the bridge cuts the DM's [fight brief] block (issue #33, dm-kit/panel/fight_desk.py) and its
// [roll brief] and [if quiet] blocks (issue #54, roll_desk.py), and the desks' "> Fight: to the DM <reason>" and "> Desk: to the DM
// <reason>" lines, before anything is shown; this is every panel's own net, so none is ever drawn, put on a gold
// button or shown in a beat of the dialogue box.
const BRIEF = /\[\s*(fight\s+brief|roll\s+brief|if\s+quiet)\s*\][\s\S]*?(?:\[\s*\/\s*(?:\1)\s*\]|$)/gi;
// (">" optional: a beat's rules lines come without it; no narration line starts "Fight: to the DM" or "Desk: to the DM")
const BACK = /^[ \t]*>?[ \t]*\**[ \t]*(?:Fight|Desk)[ \t]*:[ \t]*\**[ \t]*to[ \t]+the[ \t]+DM\b.*$/gim;
const DESK = /(?:fight|roll)\s+brief|if\s+quiet\s*\]|(?:Fight|Desk)\s*:\s*\**\s*to\s+the\s+DM/i;
export const hideDesk = (t) => String(t ?? "").replace(BRIEF, "").replace(BACK, "").replace(/\n{3,}/g, "\n\n").trim();

export function deskClean(e) {
  if (!e || e.role !== "dm" || !DESK.test(String(e.text ?? ""))) return e;
  let inBrief = false;
  const beats = Array.isArray(e.beats) ? e.beats.filter((b) => {
    const t = String(b?.text ?? "");
    if (/\[\s*(?:(?:fight|roll)\s+brief|if\s+quiet)\s*\]/i.test(t)) inBrief = true;
    const drop = inBrief || (DESK.test(String(b?.rules ?? "")) && !t.trim() && !hideDesk(b.rules));
    if (/\[\s*\/\s*(?:(?:fight|roll)\s+brief|if\s+quiet)\s*\]/i.test(t)) inBrief = false;
    return !drop;
  }).map((b) => (b?.rules ? { ...b, rules: hideDesk(b.rules) } : b)) : e.beats;
  return { ...e, text: hideDesk(e.text), beats };
}

export const isSecret = (e) => !!e && typeof e === "object"
  && (!!e.private || (e.role === "note" && (!!e.secret || SECRET_NOTE.test(String(e.text ?? ""))))
    || (e.role === "roll" && FIGHT_LINE.test(String(e.text ?? ""))));

// The history as `viewer` (a Foundry User, or {id, isGM}) may see it. No viewer: nothing secret is shown. seat: the
// viewer is the owner's seat now.
export function forViewer(history, viewer, { seat = false } = {}) {
  const id = viewer?.id ?? null, gm = !!viewer?.isGM;
  return (Array.isArray(history) ? history : []).map((x) => {
    const e = noSheets(x);
    if (!isSecret(e)) return deskClean(e);
    if (e.private) {
      if (id && e.by === id) return e;               // the sender's own message
      return gm ? { ...e, folded: true } : placeholder(e);
    }
    return gm ? e : seat ? forSeat(e) : placeholder(e);   // the DM's "sent <PC> a private note" line, a fight line, a note
  });
}

// A /state answer with its history filtered for `viewer` (anything else in it is left as it is).
export function stateForViewer(state, viewer, how) {
  if (!state || typeof state !== "object" || !Array.isArray(state.history)) return state;
  return { ...state, history: forViewer(state.history, viewer, how) };
}
