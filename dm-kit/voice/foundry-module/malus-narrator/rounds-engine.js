// Malus Narrator: the round counter outside a fight, the pure part (2026-11-26, issue #75 Build 2, brief
// project-files/briefs/round-end.md, "Build 2: the round counter"; decided in #66). No Foundry here: from plain data it
// answers whether an encounter is the counter or a fight, what ticks on someone, what the players' strip says, when the
// counter opens, takes someone on and closes, how a "> Do: round" line is read, and the DM's lines. rounds.js does the
// Foundry calls. Tests: tools/test/round-end-counter.test.mjs. Campaign-neutral: no scene, actor or plot name here.

export const SCOPE = "malus-narrator";        // the counter's flag: flags["malus-narrator"].counter = {by, why, at}
// What ticks (the brief, "What ticks"): a Condition the book hangs on a round's end, or a real Fear (the Extended Test
// the system's Fear makes, Core p. 190), or a Resolve spend that lasts a round (spend reminders #99 Build 2: its mark,
// resolve-mark.js, ends at a round's end, so it is counted). A dead body ticks no more. An effect timed in rounds does
// not tick (answer 9).
export const TICKING = ["bleeding", "poisoned", "ablaze", "stunned", "broken", "blinded", "deafened"];
export const MAX_ROUNDS = 10;                  // one "> Do: round next N" moves at most this many

const num = (v) => (v === true ? 1 : Number(v) || 0);
const lc = (s) => String(s ?? "").trim().toLowerCase();
const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());
const join = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");

// ---------------------------------------------------------------- counter or fight
export const counterOf = (c) => c?.flags?.[SCOPE]?.counter || null;
export const isCounter = (c) => !!counterOf(c);
// a fight: a started encounter that is not the counter (every "is a fight on?" in the module asks this)
export const isFight = (c) => !!c?.started && !isCounter(c);

// The end of every line that says something waits: the DM said them on to the table (practice night, 2027-01-01, #202)
export const ALONE = "This line is yours alone: write none of it for the table.";
// A player character's turn that waits for no player (hands.js noTurn): "Next: Lambert's turn" was told to the table while he lay
// Unconscious and the tracker went past him (fifth practice night, #235)
export const IDLE = 'which nobody waits for (they can do nothing with it, or their player is away): "> Combat: next" goes past it';
// The end of a line of the DM's: the Round and whose turn. f: {round, next, idle, stays, then, thenIdle} (fight-table.js roundAndNext). stays: the
// player's turn the tracker stands on, for the DM who read "Next: Lambert's turn" gave it out while the tracker waited for
// Gundrik's player (third practice night, #210); then: who comes after it. Not fight.js's: a spell's line ends so too
export const turnWords = (f) => (!f?.round ? "" : `Round ${f.round}.${f.stays ? ` It is still ${f.stays}'s turn, until their player ends it${f.then && f.then !== f.stays ? `; after it comes ${f.then}${f.thenIdle ? `, ${IDLE}` : ""}` : ""}.`
  : f.next ? ` Next: ${f.next}'s turn${f.idle ? `, ${IDLE}` : ""}.` : ""}`);
export const TURN_WORDS = new RegExp(`\\s*Round \\d+\\.(?:\\s*(?:Next: .+?'s turn(?:, ${IDLE.replace(/[()]/g, "\\$&")})?|It is still .+?'s turn, until their player ends it(?:; after it comes [^\\n]+?)?)\\.(?=\\s|$))?`);   // ... found again in a line

// ---------------------------------------------------------------- what ticks
// conds: {id: value | true}; fears: how many real Fears they have; resolve: how many Resolve marks run on them.
// [{id, n}] (n: a numbered Condition's level, else null)
export function ticksOf({ conds, fears = 0, resolve = 0 } = {}) {
  if (num(conds?.dead) > 0) return [];
  const out = TICKING.filter((id) => num(conds?.[id]) > 0).map((id) => ({ id, n: typeof conds[id] === "number" ? conds[id] : null }));
  if (num(fears) > 0) out.push({ id: "fear", n: null });
  if (num(resolve) > 0) out.push({ id: "resolve", n: null });
  return out;
}
const label = (labels, id) => labels?.[id] ?? cap(id);
const tickText = (t, labels) => `${label(labels, t.id)}${t.n > 1 ? ` ${t.n}` : ""}`;

// "Bandit 2 (Bleeding 2), Miri (Poisoned and Stunned)": who ticks, for a refusal or the DM's line. people: [{name, ticks}]
export function tickWords(people, labels = {}) {
  return (people ?? []).filter((p) => (p.ticks ?? []).length)
    .map((p) => `${p.name} (${join(p.ticks.map((t) => tickText(t, labels)))})`).join(", ");
}

// "Bandit 2 is Bleeding 2 and Miri has a Fear": why the counter opened, for the DM's line.
export function whyWords(people, labels = {}) {
  return join((people ?? []).filter((p) => (p.ticks ?? []).length).map((p) => {
    const conds = p.ticks.filter((t) => t.id !== "fear" && t.id !== "resolve").map((t) => tickText(t, labels));
    const bits = [...(conds.length ? [`is ${join(conds)}`] : []), ...(p.ticks.some((t) => t.id === "fear") ? ["has a Fear"] : []),
      ...(p.ticks.some((t) => t.id === "resolve") ? ["has spent Resolve for a round"] : [])];
    return `${p.name} ${bits.join(" and ")}`;
  }));
}

// The quiet strip every window shows while the counter is open: "Round 3 · Bandit: Bleeding · Miri: Poisoned · Lambert:
// Light, 2 rounds left". people: [{name, shown, ticks, timed: [{name, left}]}]; someone the viewer may not see is "Someone
// unseen", as in the fight banner.
export function stripText({ round, people, labels = {} }) {
  const bits = [];
  for (const p of people ?? []) {
    const what = [...(p.ticks ?? []).map((t) => tickText(t, labels)),
      ...(p.timed ?? []).filter((e) => num(e.left) > 0).map((e) => `${e.name}, ${num(e.left)} round${num(e.left) === 1 ? "" : "s"} left`)];
    if (what.length) bits.push(`${p.shown === false ? "Someone unseen" : p.name}: ${what.join(", ")}`);
  }
  return [`Round ${Math.max(1, Math.trunc(num(round)) || 1)}`, ...bits].join(" · ");
}

// What happens on a scene when something that ticks may have landed, or a fight there ended (the brief, "Opening and
// closing"). fight: a fight runs there; counter: the counter is open there (by: who opened it); ticking: how many tokens
// that go on it (an NPC, a PC in the game) have something ticking; missing: how many of those are not on it yet;
// tickingOnIt: someone on it ticks; busy: a round of it is ending or being moved (it closes when that is done).
// "open", "add", "close" or null.
export function onScene({ fight, counter, by, ticking = 0, missing = 0, tickingOnIt = false, busy = false }) {
  if (fight) return null;                       // a fight's own rounds count it
  if (!counter) return ticking > 0 ? "open" : null;
  if (missing > 0) return "add";
  return !busy && shouldClose({ by, ticking: tickingOnIt }) ? "close" : null;
}
// A counter our code opened closes once nothing on it ticks; the one the DM opened stays until the DM ends it.
export const shouldClose = ({ by, ticking }) => by !== "dm" && !ticking;

// ---------------------------------------------------------------- the "> Do: round" line
// {op: "start", why} | {op: "add", token} | {op: "next", n} | {op: "end"}, as panel\do_lines.py reads it; the rounds to move.
export const roundsToMove = (n) => Math.min(MAX_ROUNDS, Math.max(1, Math.trunc(Number(n)) || 1));

// Why moving several rounds stops before the last (the brief: "stops after the first round in which someone fell"; and
// a PC's round-end test still open: the next round's end would close it as "did not try", so the player gets their roll).
// res: the pass's result {fell: [{name, how}], open: [names]}, or null when no pass came. null: go on.
export function stopWhy(res, { gone = false } = {}) {
  if (gone) return "the counter closed: nothing on it ticks any more";
  if (!res) return "that round's end did not finish";
  if ((res.fell ?? []).length) return `${join(res.fell.map((f) => `${f.name} ${f.how === "dead" ? "died" : "fell Unconscious"}`))}`;
  if ((res.open ?? []).length) return `${join(res.open)} ${res.open.length === 1 ? "has a round-end test" : "have round-end tests"} open for their player`;
  return null;
}

// The DM's lines (they ride on the next prompt, as the round end's line does: bridge POST /round-end).
const HEAD = "[Round counter, from the DM Helper";
// pcs: the PCs on it who tick, [{name, wounds, max, ticks}]: the DM is told what each round costs them, so the fair
// warning comes before the line that moves a round (the PC step, 2026-11-26: a DM moved three rounds on a PC at 2 Wounds
// with no word of the cost)
export function openedLine({ scene, round, on, why, carried = false, pcs = [], labels = {} }) {
  // a Resolve spend costs nothing a round: it is no cost to warn of
  const costs = (p) => (p.ticks ?? []).filter((t) => t.id !== "resolve");
  const at = (pcs ?? []).filter((p) => costs(p).length).map((p) =>
    `${p.name}, ${Number.isFinite(Number(p.wounds)) && Number(p.max) > 0 ? `${num(p.wounds)} of ${num(p.max)} Wounds, ` : ""}` +
    join(costs(p).map((t) => (t.id === "fear" ? "a Fear" : tickText(t, labels)))));
  const warn = at.length ? ` A PC ticks: ${at.join("; ")}. Fair warning first: before a line moves a round, say in one "> " ` +
    "line what each round costs them, and let the players act." : "";
  return `${HEAD}: open on "${scene}" at round ${round}${carried ? ", carrying on from the fight's count" : ""}, because ${why}. ` +
    `On it: ${join(on) || "nobody"}.${warn} Only your line moves it: "> Do: round next" (or "next 3"); "> Do: round add <token>" puts ` +
    "someone on it. The game clock does not jump while something ticks.]";
}
export const closedLine = ({ round, why }) => `${HEAD}: closed after round ${round}: ${why}.]`;
export const stoppedLine = ({ moved, asked, round, why }) =>
  `${HEAD}: moved ${moved} of the ${asked} rounds you asked for and stopped at round ${round}: ${why}.]`;

// The answer to "> Do: round start": "ok: Round 1. On it: Miri, Gundrik."
export const startAnswer = ({ round, on, already = false }) =>
  `ok: ${already ? "the counter was already open; it stays until you end it. " : ""}Round ${round}. On it: ${join(on) || "nobody yet"}.`;
