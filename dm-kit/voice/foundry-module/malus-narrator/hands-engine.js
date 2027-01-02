// Malus Narrator: a PC's turn and token are its player's, the pure half (Rule Zero slips, issue #110; brief
// project-files/briefs/rule-zero-slips.md, decisions A and B). No Foundry: combat.js and hands.js pass everything in.
//   - which words from a player end their PC's turn, and whether the turn on the tracker may be left
//   - whether a move of a PC's token in the table's Gamemaster window is the DM's tools (refused) or a hand or code
//   - the lines the DM gets
// Campaign-neutral: no scene, actor or player name here. Test: tools/test/hands.test.mjs.

import { IDLE } from "./rounds-engine.js";   // a player's turn nobody waits for (#235)
export const BUILD = "hands #110 2027-01-02 r15 (a turn nobody waits for says so #235; a Whirlwind of Death that waits for the DM's pick keeps the turn #178; a player's summoned group has its turn held like a PC's #176; a Furious Assault to come keeps the turn too #179; a PC with no turn to wait for, wherever they stand #203; a second strike to come keeps the turn #195; the order put right after an Oops! #199; a card that cannot be read is a roll #194; a Fortune reroll is no Action of a new turn #169; 2026-12-27: 'she ends her turn' in a longer line counts; a foe that has acted is not to be played again; r5: turnOver, #138; whose turn it is sent before the DM hears, #141)";   // bump on every change to hands.js or this file: the PC test reloads a login that runs another

// ---------------------------------------------------------------- a PC's turn (decision A)
// A line that is ONLY a turn-ending word ("done", "pass", "end my turn", "that's it", "nothing else", "I wait"), in
// character, after /ooc or in brackets, with an "ok" or "right" before it and a full stop after it.
// So does a sentence of a longer line that says it in so many words ("..., so she ends her turn and ..."), unless it asks, denies
// it, or puts it off: in a rehearsal a foe struck in the turn its player had given up that way.
const SAYS = /(?<![\p{L}'])(?:(?:[Ii]|[Ii]'?(?:ll|m)|[Hh]e|[Ss]he|[Tt]hey|and|then|(?!(?:Nobody|Everyone|Who|When|Once|If|No)\b)\p{Lu}[\p{L}'-]+)(?: (?:then|just|now|will|am|is|are|so))*)\s+(?:end|ends|ending|pass|passes|passing|finish|finishes)\s+(?:my|his|her|their|the)\s+turn\b(?!\s+(?:at|of|to|on|with|in)\b)/u;
const PUTS_OFF = /\?|\b(?:before|until|till|unless|if|when|once)\b/i;       // anywhere in the sentence
const DENIES = /\b(?:not|never|can|could|should|may|might|would|wait)\b|n't\b/i;   // in the same clause
const saysSo = (sentence) => !PUTS_OFF.test(sentence) && sentence.split(/[,;]\s*/).some((x) => SAYS.test(x) && !DENIES.test(x));
const END = /^(?:(?:ok(?:ay)?|right|alright|so|yes|yeah)[,.!]?\s+)?(?:done|i'?m done|i am done|pass|i pass|i'?ll pass|pass my turn|skip(?: my turn)?|end(?: of)?(?: my)? turn|my turn is (?:done|over)|that'?s (?:it|all|me|my turn)|nothing (?:else|more)|i(?:'ll)? wait|i hold)$/i;
export function endsTurn(text) {
  let s = String(text ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();
  s = s.replace(/^\/ooc\s+/i, "").replace(/^[([{\s]+|[)\]}\s]+$/g, "").replace(/[.!\s]+$/, "").replace(/\s+/g, " ").trim();
  return !!s && (END.test(s) || s.split(/(?<=[.!?])\s+/).some(saysSo));
}

// Unconscious or Surprised (Core pp. 169, 168) or marked defeated on the tracker: there is nothing for the player to do
// with the turn, so it is not waited for.
export function canAct({ statuses = [], defeated = false } = {}) {
  if (defeated) return false;
  const s = new Set([...statuses].map((x) => String(x).toLowerCase()));
  return !s.has("unconscious") && !s.has("surprised");
}

// t: {pc, canAct, playerIn, second, acts: [{roll?, text?}]}, second: Dual Wielder's second strike or a Furious Assault is still open to
// them, so the first strike's roll has not ended the turn (Core pp. 136, 138; #195); acts being what the PC's player did since the turn began (their End
// my turn button does not ask: it moves the tracker itself).  -> {leave: true, why} | {leave: false}
export function turnVerdict(t) {
  if (!t?.pc) return { leave: true, why: "not a pc" };
  if (t.canAct === false) return { leave: true, why: "cannot act" };
  if (t.playerIn === false) return { leave: true, why: "away" };
  if (!t.second && (t.acts ?? []).some((a) => a?.roll)) return { leave: true, why: "roll" };
  if ((t.acts ?? []).some((a) => a?.text && endsTurn(a.text))) return { leave: true, why: "word" };
  return { leave: false };
}

// When the player's word counts from: the turn's own start, or the start of the turn before when the tracker reached
// this one a moment ago (it caught up with the story in one burst, as practice_checks.py's CATCH_UP), or the last ten
// minutes when the start is not known (a window reloaded in the middle of a turn).
export const CATCH_UP_MS = 5000;
export const UNKNOWN_START_MS = 10 * 60 * 1000;
export function sinceOf(start, now) {
  if (!start || !Number.isFinite(start.at)) return now - UNKNOWN_START_MS;
  if (now - start.at < CATCH_UP_MS && Number.isFinite(start.prevAt)) return start.prevAt;
  return start.at;
}

const list = (names) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// The DM's note when its "> Combat: next" (or turn, or round) would leave a PC's turn with no word from its player.
// It reads as a line that did nothing, so a reply's run stops there and names the lines not played (#88).
// second: the blow their hit opened and they have not made yet: "second" (Dual Wielder's strike) or "furious" (Furious Assault), or
// "whirl": their Whirlwind of Death is rolled and waits for the DM's pick.
export function heldNote({ cmd = "next", pc, players = [], moved = 0, second = false }) {
  const who = players.length ? `${list(players)} ${players.length === 1 ? "has" : "have"} been shown the End my turn button.` : "";
  const before = moved ? ` (${moved} turn${moved === 1 ? "" : "s"} moved on before it.)` : "";
  if (second === "whirl") return (`"> Combat: ${cmd}" did nothing: it is still ${pc}'s turn.${before} Their Whirlwind of Death is rolled and has not landed: ` +
    `pick who opposes it with "> Do: whirlwind <foe>" first.`).replace(/\s+/g, " ").trim();
  if (second) return (`"> Combat: ${cmd}" did nothing: it is still ${pc}'s turn.${before} Their hit opened ${second === "furious" ? "a Furious Assault (Core p. 138)" : "Dual Wielder's second strike (Core p. 136)"}, ` +
    `and they have neither made it nor let it go: the ${second === "furious" ? "button on the note in their own window" : "Dual Wield button on the attack's card"}, "done", or their End my turn button. ${who} ` +
    `Ask them, and play nobody else's turn before that.`).replace(/\s+/g, " ").trim();
  return (`"> Combat: ${cmd}" did nothing: it is still ${pc}'s turn.${before} A PC's turn ends only on its player's word ` +
    `(Rule Zero): their Action rolled, "done" or "pass", or their End my turn button. ${who} Wait for them, and tell ` +
    `nothing of ${pc} until they speak: never pass the turn for them or offer to.`).replace(/\s+/g, " ").trim();
}

// The DM's note when a player ended their own PC's turn (the End my turn button, or Foundry's own control).
// acted: that foe has made its Action this Round already (fight-table.js), as the tracker's line on the DM's prompt says too.
export function endedNote({ player, pc, next, nextPC, idle = false, acted = false }) {
  const head = `${player} ended ${pc}'s turn.`;
  if (!next) return head;
  if (nextPC && idle) return `${head} It is ${next}'s turn, ${IDLE}.`;
  if (nextPC) return `${head} It is ${next}'s turn, a PC's: wait for their player.`;
  return acted ? `${head} It is ${next}'s turn, and its Action this Round is made: no second one. End its turn with "> Combat: next".` : `${head} It is ${next}'s turn: play it.`;
}

// ---------------------------------------------------------------- a PC's token (decision B)
// A person's own hand in Foundry 14: a drag, the arrow keys, an undo. Everything else (foundry-mcp's move-token and
// update-token, a macro, the token's config) is a tool.
export const HAND_METHODS = new Set(["dragging", "keyboard", "undo"]);
// Malus code's own moves that say so in their options: the travel map's party (malusTravel), a stacked token stepping
// aside (malusStack), a rider carried with the mount its player moved (malusMount, mounts #111). Code that cannot pass
// options says so first with hands.js allow().
export const MARKS = ["malusTravel", "malusStack", "malusMount"];
export const markedOp = (op) => !!op && MARKS.some((k) => !!op[k]);

// m: {gmWindow, pcToken, method, marked, allowed}  -> "refuse" | null
export function moveVerdict(m) {
  if (!m?.gmWindow || !m.pcToken) return null;
  if (HAND_METHODS.has(m.method)) return null;
  if (m.marked || m.allowed) return null;
  return "refuse";
}

export const refusedMoveLine = ({ pc, players = [] }) =>
  `Code stopped your tools moving ${pc}'s token: a PC's token moves only by its player's hand (Rule Zero), never by ` +
  `yours, not on an order either. Ask ${players.length ? list(players) : "its player"} to drag it; a drag that fails ` +
  `is a /bug, and the move stands in the story as the player said it.`;
