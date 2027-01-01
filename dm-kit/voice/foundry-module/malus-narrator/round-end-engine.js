// Malus Narrator: the round end, done by code. The pure part (2026-11-26, issue #75 Build 1, brief
// project-files/briefs/round-end.md). No Foundry here: from plain data it answers what to press where, what to do with a
// test window, which old windows to close, what the round mark should be, whether a chat card is the system's Fear
// reminder, and the one line the DM gets. round-end.js does the Foundry calls. Tests: tools/test/round-end.test.mjs.
// Campaign-neutral: no scene, actor or plot name in this file.

// The Conditions whose round-end card the system posts with an Apply button (system/combat.js checkEndRoundConditions).
export const CARD_CONDITIONS = ["bleeding", "poisoned", "ablaze"];
// The book's twelve Conditions (Core pp. 167-169): gaining one in a fight loses all Advantage (p. 164).
export const BOOK_CONDITIONS = ["ablaze", "bleeding", "blinded", "broken", "deafened", "entangled", "fatigued", "poisoned",
  "prone", "stunned", "surprised", "unconscious"];
export const QUIET_MS = 10000;   // the window watcher stands down after this long with nothing new
export const PRESS_MS = 15000;   // a card not pressed by then is named in the line; nothing retries for ever
export const ASK_MS = 3000;      // a player's window that has not taken an ask by then: a card is pressed here instead
// Round-end tests code can open again in the window that plays a PC, when the system opened them in a GM window nobody
// plays them from: Stunned (the system's own Endurance Test) and a real Fear (its Extended Test).
export const RELAY_KINDS = ["stunned", "fear"];

const lc = (s) => String(s ?? "").trim().toLowerCase();
const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());
const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n) || 0}`;
const num = (v) => (v === true ? 1 : Number(v) || 0);

// A round-end Condition card as the system posts it: {combatantId, condId}, or null (anything else, or a card already
// pressed: pressing replaces its button with what was lost).
export function parseCard(html) {
  const s = String(html ?? "");
  if (!/data-action="conditionScript"/.test(s)) return null;
  const combatantId = /data-combatant-id="([^"]+)"/.exec(s)?.[1], condId = /data-cond-id="([^"]+)"/.exec(s)?.[1];
  return combatantId && condId ? { combatantId, condId } : null;
}

// Where a card is pressed: an NPC's, and a PC's that no other window plays, in this window; a PC's whose window is
// another, there (its loss runs there, and any test the card opens is its player's own).
export function pressWhere({ pc, window: w, self }) {
  return !pc || !w || w === self ? "here" : "there";
}

// Which round-end test a window is, from the name the system puts at the end of its title (" - <effect name>", the
// appendTitle of the Stunned, Fear and Up in Arms Bleeding scripts). effects: [{name, kind}] on that actor. A kind or null.
export function testKind(title, effects) {
  const t = String(title ?? "");
  const i = t.lastIndexOf(" - ");
  if (i < 0) return null;
  const tail = lc(t.slice(i + 3));
  return (effects ?? []).find((e) => lc(e.name) && lc(e.name) === tail)?.kind ?? null;
}

// Is a test window a round end's? Its title ends in " - <the name of an effect on that actor>", the system's appendTitle
// for a script's test (Stunned, a Fear, Up in Arms Bleeding, a creature's own). A test someone opens from a sheet in the
// same seconds ("Dodge Test", "Weapon Test - Hand Weapon") names none, and is left alone.
export function namesEffect(title, effects) {
  const t = String(title ?? "");
  const i = t.lastIndexOf(" - ");
  if (i < 0) return false;
  const tail = lc(t.slice(i + 3));
  return !!tail && (effects ?? []).some((e) => lc(e.name) === tail);
}

// What a window does with a test window that opened while a round end is under way, for a combatant of that encounter.
//   A GM window: an NPC's is "submit" (rolled as it stands, in the open); a PC's whose player is not in the game is
//   "close" (unrolled); a PC's this window plays is "leave" (theirs); a PC's another window plays is "relay" for a test
//   code can open there again, else "close".
//   A player's window: its own PC's is "leave"; anyone else's is none of its business (null).
// {act, why}: why is said in the DM's line for a window closed unrolled.
export function windowAction({ gm, pc, inGame, theirs, owner, kind }) {
  if (!gm) return owner && pc ? { act: "leave" } : null;
  if (!pc) return { act: "submit" };
  if (!inGame) return { act: "close", why: "no player of theirs is in the game" };
  if (theirs) return { act: "leave" };
  if (RELAY_KINDS.includes(kind)) return { act: "relay" };
  return { act: "close", why: "it opened in a window that does not play them" };
}

// A player's round-end windows still open when a later round ends: closed as "did not try", so one at most is open.
// list: [{id, round}] (the round whose end opened it). The ids to close.
export function staleWindows(list, round) {
  return (list ?? []).filter((w) => Number(w.round) < Number(round)).map((w) => w.id);
}

// The round mark the system counts Blinded and Deafened down by (flags.wfrp4e.roundReceived, read at each round's end):
// the round to set, or null to leave it. given: the Condition was given just now in a started encounter, so its mark
// must be that encounter's round (the system stamps the round of whichever encounter the window views); else (the
// encounter started, a combatant joined) only a missing mark is filled in. A mark below 1 came from an encounter not
// started: it counts as missing.
export function markFix({ conditionId, flag, round, given = false }) {
  if (!["blinded", "deafened"].includes(conditionId)) return null;
  const r = Number(round);
  if (!Number.isFinite(r) || r < 1) return null;
  const f = flag === null || flag === undefined || flag === "" ? NaN : Number(flag);
  const ok = Number.isFinite(f) && f >= 1;
  if (given) return ok && f === r ? null : r;
  return ok ? null : r;
}

// The system's Fear reminder (system/combat.js fearReminders: every client posts it, and it lists only a bare "fear"
// status): known by what that code puts on it, its speaker's alias and the start of its text, both the system's own
// translations, never by English words.
export function isFearReminder({ content, alias }, { fearAlias, reminderText }) {
  if (!fearAlias || !reminderText) return false;
  return String(alias ?? "") === fearAlias && String(content ?? "").startsWith(reminderText);
}

// Poisoned's and Stunned's Endurance Test, passed: 1 + SL come off (Core p. 169).
export function shakeOff({ succeeded, sl }) {
  return succeeded ? 1 + Math.max(0, Math.trunc(Number(sl) || 0)) : 0;
}

// Advantage (Core p. 164): "If you lose an Opposed Test during combat, suffer any Conditions or lose any Wounds, you lose
// all Advantage". gained: the Condition ids just gained (or raised).
export function loseAllAdvantage({ adv, gained = [], woundsBefore, woundsAfter }) {
  if (!(Number(adv) > 0)) return false;
  if ((gained ?? []).some((c) => BOOK_CONDITIONS.includes(c))) return true;
  return Number.isFinite(Number(woundsBefore)) && Number.isFinite(Number(woundsAfter)) && Number(woundsAfter) < Number(woundsBefore);
}

// The Conditions that came on or went up between two snapshots ({id: value}, as condsOf gives): their ids.
export function raised(before, after) {
  const a = before ?? {}, b = after ?? {};
  return Object.keys(b).filter((id) => num(b[id]) > num(a[id])).sort();
}

// ---------------------------------------------------------------- the DM's line
// One person's round, as the pass saw it:
//   {name, before: {wounds, conds}, after: {wounds, conds}, losses: [{cond, n}], tests: [{title, roll, target, sl, ok}],
//    open: ["an Endurance roll for Poisoned"], notRolled: [{what, why}], notPressed: [{cond, why}],
//    outnumbered: {ratio} (lost 1 Advantage for ending the Round outnumbered), also: [more words] (#85 Build 2),
//    ended: ["is no longer immune to Psychology (the Resolve spend ended): ..."] (a Resolve spend that ended, #99 Build 2)}
// conds: {<condition id>: value} (a number for a numbered Condition, true for the rest). labels: id -> the system's name.
// Wounds a creature's trait takes at the Round's end, by code (#85 Build 2): a fighter Engaged with a Swarm, an Unstable
// creature Engaged with a foe of higher Advantage
const TRAIT_LOSS = { swarm: "the Swarm on them (Core p. 342)", unstable: "Unstable (Core p. 343)" };
const label = (labels, id) => TRAIT_LOSS[id] ?? labels?.[id] ?? cap(id);
const has = (conds, id) => num(conds?.[id]) > 0;
export const fell = (p) => (has(p.after?.conds, "dead") && !has(p.before?.conds, "dead")) ? "dead"
  : (has(p.after?.conds, "unconscious") && !has(p.before?.conds, "unconscious")) ? "unconscious" : null;
// Surprised ends at the end of each Round ("At the end of each Round, or after the first attempt to attack you, you lose
// the Surprised Condition", Core p. 169), and the system leaves it on (#123): round-end.js takes it off everyone on the
// tracker, and the line's "no longer Surprised" says so. One that would not come off: its words in that person's line.
export const stillOn = (label, why) => `is still ${label}: code could not take it off (${String(why ?? "").slice(0, 100)}), yours to remove`;
// someone fell Unconscious or died in the pass: the DM hears it at once
export const urgent = (people) => (people ?? []).some((p) => !!fell(p));

function condChanges(p, labels, skip) {
  const out = [];
  const a = p.before?.conds ?? {}, b = p.after?.conds ?? {};
  for (const id of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    if (skip.has(id)) continue;
    const from = a[id], to = b[id];
    if (num(from) === num(to)) continue;
    const L = label(labels, id);
    const numbered = typeof from === "number" || typeof to === "number";
    if (!numbered) out.push(num(to) ? `now ${L}` : `no longer ${L}`);
    else if (!num(from)) out.push(`now ${L}${num(to) > 1 ? ` ${num(to)}` : ""}`);
    else out.push(`${L} ${num(from)} -> ${num(to)}`);
  }
  return out;
}

export function personText(p, labels = {}) {
  const parts = [];
  const down = fell(p);
  const losses = p.losses ?? [];
  if (losses.length) {
    const said = losses.map((l, i) => (i === 0 ? `lost ${num(l.n)} Wound${num(l.n) === 1 ? "" : "s"} to ${label(labels, l.cond)}`
      : `${num(l.n)} to ${label(labels, l.cond)}`));
    const tail = [`${num(p.after?.wounds)} left`, down === "unconscious" ? "Unconscious" : down === "dead" ? "dead" : null].filter(Boolean);
    parts.push(`${said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0]} (${tail.join(", ")})`);
  } else if (down) parts.push(down === "dead" ? "died" : "fell Unconscious");
  for (const t of p.tests ?? []) {
    parts.push(`rolled ${t.title || "a test"} (${t.roll} against ${t.target}, ${signed(t.sl)} SL, ${t.ok ? "passed" : "failed"})`);
  }
  parts.push(...condChanges(p, labels, new Set(down ? [down] : [])));
  for (const o of p.open ?? []) parts.push(`has ${o} open`);
  for (const w of p.ended ?? []) if (w) parts.push(w);
  // #85 Build 2: 1 Advantage went for ending the Round outnumbered (Core p. 164; fight.js took it, once)
  if (p.outnumbered?.ratio) parts.push(`ended the Round outnumbered ${Number(p.outnumbered.ratio) >= 3 ? 3 : 2} to 1: -1 Advantage`);
  for (const w of p.also ?? []) if (w) parts.push(w);
  return parts.length ? `${p.name} ${parts.join("; ")}.` : null;
}

const join = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");

function body(people, labels, { mayTest = true } = {}) {
  const said = (people ?? []).map((p) => personText(p, labels)).filter(Boolean);
  const notRolled = (people ?? []).flatMap((p) => (p.notRolled ?? []).map((x) => `${p.name}'s ${x.what} (${x.why})`));
  const notPressed = (people ?? []).flatMap((p) => (p.notPressed ?? []).map((x) => `${p.name}'s ${label(labels, x.cond)} card (${x.why})`));
  // Broken (Core p. 168): "You cannot Test to rally from being Broken if you are Engaged with an enemy". after.engaged
  // is true or false when the fight's record was read (#85), else unset: then the DM judges it, as before.
  const isBroken = (p) => has(p.after?.conds, "broken");
  const held = (people ?? []).filter((p) => isBroken(p) && p.after?.engaged === true);
  const broken = (people ?? []).filter((p) => isBroken(p) && p.after?.engaged !== true)
    .map((p) => `${p.name} (${label(labels, "broken")} ${num(p.after.conds.broken)}, Cool${p.after?.engaged === false ? "" : ", not if Engaged"})`);
  if (mayTest && broken.length) said.push(`May test: ${join(broken)}.`);
  if (mayTest) for (const p of held) said.push(`${p.name} is ${label(labels, "broken")} and Engaged: no rally test (Core p. 168).`);
  if (notRolled.length) said.push(`Not rolled: ${join(notRolled)}.`);
  if (notPressed.length) said.push(`Not pressed: ${join(notPressed)}.`);
  return said;
}

// The DM's line for one round's end, or null when nothing happened. round: the round that ended.
// counter: the round counter's round, outside a fight (Build 2).
export function factsLine({ round, people, labels = {}, counter = false }) {
  const said = body(people, labels);
  if (!said.length) return null;
  return `[Round end, from the DM Helper: round ${round}${counter ? " on the round counter (no fight)" : ""} over. ${said.join(" ")} ` +
    "Already done by code: don't apply any of it again.]";
}

// Harm that was no round end's landed on someone while the pass still gathered (the next Round's first blow, #211): the look at
// them after the pass with that harm taken out of it. was, now: {wounds, conds} around the blow. -> the look the line is made from
export function without(after, was, now) {
  const conds = { ...(after?.conds ?? {}) };
  for (const id of new Set([...Object.keys(was?.conds ?? {}), ...Object.keys(now?.conds ?? {})])) {
    const a = was?.conds?.[id], b = now?.conds?.[id], more = num(b) - num(a);
    if (!more) continue;
    const n = Math.max(0, num(conds[id]) - more);
    if (!n) delete conds[id]; else conds[id] = [a, b, conds[id]].some((x) => typeof x === "number") ? n : true;
  }
  return { ...after, wounds: Math.max(0, num(after?.wounds) - num(now?.wounds) + num(was?.wounds)), conds };
}

// A round-end test rolled after the round's line went (a player took their time): its own fact on the next prompt.
export function lateLine({ round, people, labels = {} }) {
  const said = body(people, labels, { mayTest: false });
  if (!said.length) return null;
  return `[Round end, from the DM Helper, after round ${round}: ${said.join(" ")} Already done by code: don't apply any of it again.]`;
}

// A snapshot's Conditions: {id: value} from [{id, value, numbered}].
export function condsOf(list) {
  const out = {};
  for (const c of list ?? []) if (c?.id) out[c.id] = c.numbered ? Number(c.value) || 0 : true;
  return out;
}
