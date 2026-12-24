// Malus Narrator: two tokens never share a square, the pure half (token stacking, issue #106; brief
// project-files/briefs/token-stacking.md). No Foundry: stack.js passes everything in. The rule itself (which two
// tokens are stacked, who may share, who steps aside) lives once in dm-kit/foundry/placement.js; the functions here
// take that file's api as `P` and add what the module needs round it: the verdict on a player's own drop, the lines
// the DM and the players get, and what is drawn on top. Campaign-neutral: no scene, actor or player name here.
// Test: tools/test/stack.test.mjs.

export const BUILD = "stack #106, nobody held by a vehicle steps aside #131 2026-12-24 b";

// ---------------------------------------------------------------- a player's own drop (decision B)
// mover: the player's token as it would stand at the END of the move; others: every other token on the map, each with
// `seen` (this player's window shows it). Only the end square counts.
//   -> {refuse: "<name>"}   a token the player can see stands there: the move is refused
//      {ok: true, hidden: "<name>" | null}   allowed; hidden: an NPC the player cannot see stands there (the DM's to know)
export function dropVerdict(P, mover, others, grid) {
  let hidden = null;
  for (const o of others ?? []) {
    if (!P.stacked(mover, o, grid)) continue;
    if (o.hidden || o.seen === false) { hidden = hidden ?? (o.name ?? "someone"); continue; }
    return { refuse: o.name ?? "Someone" };
  }
  return { ok: true, hidden };
}
export const refusedLine = (name) => `${name} is standing there.`;

// ---------------------------------------------------------------- the lines (decisions B, C)
// the DM's quiet digest lines, one per thing the watcher did or could not do
export const asideLine = (m) => `${m.name} was on ${m.on}'s square and ${m.how}, ${m.words}.`;
export const hiddenLine = (pc, npc) => `${pc} has stopped on the square where ${npc} is hidden.`;
export const stuckLine = (m) => `${m.name} is on ${m.on}'s square and could not step aside (${m.why}): the two are stacked. `
  + `Move ${m.name} with a "> Move:" line.`;
export const pcsLine = (a, b) => `${a} and ${b} are on the same square: neither was moved, and both players were told to step off.`;
// what each of two stacked PCs' players sees
export const youAndLine = (other) => `You and ${other} are on the same square: one of you step off.`;
// a fight's start message names what the look could not clear
export function leftWords(plan) {
  const out = [...(plan?.pcs ?? []).map((x) => `${x.a.name} and ${x.b.name} (their players were told)`),
    ...(plan?.stuck ?? []).map((m) => `${m.name} on ${m.on} (${m.why})`)];
  return out.length ? ` Still on one square: ${out.join("; ")}.` : "";
}

// ---------------------------------------------------------------- the route, for the practice report's notes
// who put the token there: opts are the update's options, user {name, isGM} who made it, made: a new token
export function routeOf({ opts = null, user = null, made = false } = {}) {
  const what = made ? "a token made" : "a move";
  if (opts?.malusNpc) return `${what} by the Scene Maker (${opts.malusNpc})`;
  if (user?.name === "Claude") return `${what} by the DM's own tools`;
  if (user?.isGM) return `${what} by the Gamemaster's hand`;
  if (user) return `${what} by a player`;
  return what;
}

// ---------------------------------------------------------------- what is drawn on top (decision F)
// A player's token above every NPC; the living above a body; a rider above its mount; anyone above the cart or boat
// they ride. t: {pc, body, vehicle, mount (someone rides this token)}
// added to Foundry's own rank of a token (a small whole number), so the kind always decides first
export const SORT_STEP = 1000;   // every kind is a whole number of these, a rank is far below half of one
export const SORT = { vehicle: -3000, body: -2000, mount: -1000, npc: 0, pc: 10000 };
export function sortFor(t) {
  if (t?.vehicle) return SORT.vehicle;
  if (t?.body && !t?.pc) return SORT.body;
  if (t?.mount) return SORT.mount;
  return t?.pc ? SORT.pc : SORT.npc;
}

// ---------------------------------------------------------------- one line per stack, not one per look
// The watcher tells the same stack once while it lasts: a key for a pair as it stands now
export const pairKey = (a, b, at = "") => `${[a, b].sort().join("|")}@${at}`;
