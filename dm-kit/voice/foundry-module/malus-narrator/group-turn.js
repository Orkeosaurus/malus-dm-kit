// Malus Narrator: a spell's creatures act together, on one turn (issue #176, decision 3; brief project-files/briefs/summoning.md).
// Each has its own line on Foundry's tracker, so Conditions and a Round's losses still find it. Whoever moves the tracker on
// (a "> Combat:" line, End my turn, Foundry's own arrow, in any window) passes over the lines that are not a turn of their
// own: the rest of a group whose turn it was or will be, and those that act only from the next Round (raised at the end of
// this one). summon-engine.js passedOver says which. Every part that reckons who comes next asks skips() (fight-table.js,
// turn-check.js, npc.js). On a mock: tools/test/summon-turns.test.mjs.
import { passedOver, nounOf } from "./summon-engine.js";
import { summonOf } from "./party.js";
import { isFight } from "./rounds-engine.js";

const tokenId = (cb) => cb?.tokenId ?? cb?.token?.id ?? null;
const isOut = (cb) => !!(cb?.isDefeated ?? cb?.defeated);
export function groupOf(cb) { const f = summonOf(cb); return f && !f.remains && f.hold !== "mount" ? f.id : null; }
// the first Round they act in, of the fight they came into; in a later fight they act from the start
const fromOf = (id, c) => { try { const f = globalThis.MalusSummon?.recOf?.(id)?.from; return f?.fight === c.id ? f.round : null; } catch { return null; } };

const turned = new Map();              // group -> "<combat>:<round>" of its last turn, as this window saw it
export const roundKey = (c, round = c.round || 1) => `${c.id}:${round}`;
export function noteGroup(c) { const g = groupOf(c?.combatant); if (g) turned.set(g, roundKey(c)); }

// the ids of the tokens whose lines are nobody's turn in that Round
function past(c, round) {
  noteGroup(c);
  const lines = [...(c.turns ?? [])].map((cb) => { const g = groupOf(cb); return { id: tokenId(cb), group: g, from: g ? fromOf(g, c) : null, out: isOut(cb) }; });
  if (!lines.some((l) => l.group)) return new Set();
  return passedOver(lines, { round, turned: (g) => turned.get(g) === roundKey(c, round) });
}
// for each line of the tracker: passed over as the tracker goes on from where it stands (once round the order at most)
export function skips(c) {
  const turns = [...(c?.turns ?? [])], round = c?.round || 1, at = Number(c?.turn) || 0;
  if (!turns.some((cb) => groupOf(cb))) return turns.map(() => false);
  const now = past(c, round), next = past(c, round + 1);
  return turns.map((cb, i) => (i === at ? false : (i > at ? now : next).has(tokenId(cb))));
}
// every line of the group whose turn it is with that one (itself alone: no group)
export function groupLines(c, cb) { const g = groupOf(cb); return g ? [...(c?.combatants ?? [])].filter((x) => groupOf(x) === g) : [cb]; }
// is that token's turn now? its own line, or its group's
export function isUp(c, id) {
  const cb = c?.combatant;
  if (!cb || !id) return false;
  return tokenId(cb) === id || groupLines(c, cb).some((x) => tokenId(x) === id);
}
// One of the group whose turn it is has struck: is the turn theirs yet? done: those known to have struck, or true when the
// group is through. acted: (token id) => has it had its Action? -> "Cult Magus's Skeleton group" (whose turn it still is) | null
export function goesOn(c, id, { done = [], acted = () => false } = {}) {
  if (done === true || !isUp(c, id)) return null;
  const left = groupLines(c, c.combatant).filter((x) => !isOut(x) && tokenId(x) !== id && !done.includes(tokenId(x)) && !acted(tokenId(x)));
  if (!left.length) return null;
  return turnName(c);
}
// whose turn it is, in words: "Cult Magus's Skeleton group", or the one fighter's name
export function turnName(c) {
  const rec = globalThis.MalusSummon?.recOf?.(groupOf(c?.combatant));
  return rec ? `${rec.caster}'s ${nounOf(rec).one} group` : c?.combatant?.name ?? null;
}

// Foundry picks the next line in one go, before it waits for anything, going past the defeated: while it picks, the lines
// that are nobody's turn read as defeated. Nothing is written, and a line reads as itself again at once.
function shadowed(c, round, fn) {
  const ids = isFight(c) ? past(c, round) : new Set(), lines = ids.size ? [...(c.turns ?? [])].filter((cb) => ids.has(tokenId(cb)) && !Object.hasOwn(cb, "isDefeated")) : [];
  for (const cb of lines) Object.defineProperty(cb, "isDefeated", { value: true, configurable: true });
  try { return fn(); } finally { for (const cb of lines) delete cb.isDefeated; }
}
// -> true when it is in (or was already)
export function oneTurn(cls = globalThis.CONFIG?.Combat?.documentClass) {
  const p = cls?.prototype;
  if (typeof p?.nextTurn !== "function" || typeof p?.nextRound !== "function") return false;
  if (p.nextTurn._malusGroup) return true;
  const { nextTurn, nextRound } = p;
  p.nextTurn = function (...a) { return shadowed(this, this.round || 1, () => nextTurn.apply(this, a)); };
  // (a turn that ends the Round comes through here from inside nextTurn: the lines passed over are the new Round's then)
  p.nextRound = function (...a) {
    const mine = [...(this.turns ?? [])].filter((cb) => Object.hasOwn(cb, "isDefeated") && groupOf(cb));
    for (const cb of mine) delete cb.isDefeated;
    return shadowed(this, (this.round || 0) + 1, () => nextRound.apply(this, a));
  };
  p.nextTurn._malusGroup = true;
  return true;
}
export function initGroupTurns(H = globalThis.Hooks) {
  if (!oneTurn()) console.warn("Malus summoning | Foundry's own step of the tracker was not found: a group's lines are turns of their own");
  H?.on?.("updateCombat", (c, ch) => { if ("turn" in (ch ?? {}) || "round" in (ch ?? {})) noteGroup(c); });
  H?.on?.("combatStart", (c) => noteGroup(c));
}
export const _test = { turned };
