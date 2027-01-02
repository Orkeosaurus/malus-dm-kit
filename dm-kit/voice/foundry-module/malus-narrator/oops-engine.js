// Malus Narrator: the Oops! table (Core p. 160), the pure half (issues #198 and #199; brief
// project-files/briefs/second-night-slips.md). No Foundry: fight-oops.js, npc.js and move-limit.js pass everything in.
//   - which result a number gives by the book. Foundry's own table had the first three in the wrong places (a 1 to 20 gave
//     the 41 to 60 result and so on: #198), so code goes by the number and takes the table's words only when they are that
//     result's.
//   - what a result costs in a Round to come (act last, -10 on the Action, the Move, the Action): in which Round it is due,
//     kept on the fighter's line of the tracker (DUE_FLAG), and the words the DM and the players get
//   - the place in the order of one who acts last this Round, and their own place again after it
// The words are ours, not the book's. Campaign-neutral. Test: tools/test/oops.test.mjs.
export const MOD = "malus-narrator";
export const DUE_FLAG = "oops";
const num = (v, d = 0) => (v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : d);

// ---------------------------------------------------------------- the number and its result
// is: how the table's own words for it are known (they are linked and longer: shown when they are the right row's)
export const RESULTS = [
  { to: 20, id: "hurt", is: /lose 1 Wound/i, text: "they catch themselves and lose 1 Wound, whatever their Toughness Bonus and Armour Points" },
  { to: 40, id: "last", is: /act last/i, text: "the weapon jars badly (a ranged one slips or cracks) and takes 1 Damage, and they act last in the next Round, whatever their Initiative" },
  { to: 60, id: "minus", is: /penalty of\D{0,3}10\b/i, text: "the manoeuvre leaves them out of position (a ranged weapon nearly slips from the hand): their Action in the next Round is at -10" },
  { to: 70, id: "move", is: /next Move\b/i, text: "a bad stumble: they lose their next Move" },
  { to: 80, id: "action", is: /next Action\b/i, text: "the weapon is mishandled or the ammunition dropped: they lose their next Action" },
  { to: 90, id: "muscle", is: /Torn Muscle/i, text: "they overreach or twist an ankle: a Torn Muscle (Minor), which counts as a Critical Wound" },
  { to: 100, id: "ally", is: /random ally/i, text: "they hit one random ally in range, the units die of their roll as its SL; with nobody in range they hit themselves and are Stunned" },
];
export const resultOf = (roll) => { const n = num(roll, NaN); return n >= 1 && n <= 100 ? RESULTS.find((r) => n <= r.to) : null; };
// the words to show for a number: the table's own when they are that number's result, else ours
export function wordsFor(roll, tableText = "") {
  const r = resultOf(roll);
  if (!r) return { id: null, text: String(tableText ?? ""), own: false };
  const right = r.is.test(String(tableText ?? "").replace(/<[^>]*>/g, " "));
  return { id: r.id, text: right ? String(tableText) : `${r.text[0].toUpperCase()}${r.text.slice(1)}.`, own: !right };
}

// ---------------------------------------------------------------- what is due, and when
// {last, minus, move, action}: the Round each is due in; was: the Initiative of one put last, until it is given back; at: the
// Round they were put last in
export const dueOf = (cb) => { try { return cb?.getFlag?.(MOD, DUE_FLAG) ?? cb?.flags?.[MOD]?.[DUE_FLAG] ?? null; } catch { return cb?.flags?.[MOD]?.[DUE_FLAG] ?? null; } };
export const isDue = (due, id, round) => !!due && num(due[id], 0) > 0 && num(due[id]) === num(round, 1);
// what is due from this one of the tracker in this Round -> {last, minus, move, action} as true or false, null when nothing is kept
export function dueNow(cb, round) {
  const due = cb ? dueOf(cb) : null;
  return due ? Object.fromEntries(["last", "minus", "move", "action"].map((k) => [k, isDue(due, k, round)])) : null;
}
const KEPT = new Set(["last", "minus", "move", "action"]);
export const keeps = (id) => KEPT.has(id);
// place: where the fighter stands in this Round's order against the tracker, "past", "now" or "later"; acted, moved: their
// Action or Move this Round is used. "Next Round" is the next one; a "next" Move or Action is this Round's while it is
// still to come.
export function dueRound(id, { round = 1, place = "past", acted = false, moved = false } = {}) {
  if (!KEPT.has(id)) return null;
  if (id === "last" || id === "minus") return round + 1;
  return place === "past" || (id === "action" ? acted : moved) ? round + 1 : round;
}
export const keepDue = (was, id, round) => ({ ...(was ?? {}), [id]: Math.max(num(was?.[id]), num(round)) });

// ... and taken back again, a reroll having put another roll in the Fumble's place (#235). had: what was due of this kind before it.
// null: nothing to take back (something else is due by now, its Round is over, or the order is put already)
export function unkeepDue(now, id, due, { had = null, round = 1 } = {}) {
  if (!now || num(now[id]) !== num(due) || num(round, 1) > num(due) || (id === "last" && num(now.at) === num(due))) return null;
  return { ...now, [id]: had };
}

// for the Oops! line and its card: "Round 3: <fighter> acts last"
export function keptWords(id, round, who) {
  return { last: `Round ${round}: ${who} acts last`, minus: `Round ${round}: ${who}'s Action is at -10`, move: `Round ${round}: ${who} has no Move`,
    action: `Round ${round}: ${who} has no Action` }[id] ?? "";
}
// for the DM's tracker line, on the turn of the one it is due from ("" when nothing is)
export function dueWords(due, round) {
  const out = [];
  if (isDue(due, "last", round)) out.push("they act last this Round");
  if (isDue(due, "action", round)) out.push("no Action this Round, a Move only");
  if (isDue(due, "move", round)) out.push("no Move this Round (code holds their token)");
  if (isDue(due, "minus", round) && !isDue(due, "action", round)) out.push("-10 on this Round's Action (code takes it off an attack; for any other Test that is their Action write it in your line)");
  return out.length ? `By an Oops! (Core p. 160): ${out.join("; ")}` : "";
}

// ---------------------------------------------------------------- the order
// turns: the tracker's, in order: [{id, initiative, out, due}]. Only at a Round's start, before anybody has acted (at: the
// tracker's place): those who act last now go below everyone, in their own order, and those of the Round before get their
// Initiative back. -> [{id, initiative?, due}] to write, [] when the order stands
export function orderStep({ round, at = 0, turns = [] }) {
  if (turns.slice(0, at).some((t) => !t.out)) return [];
  const out = [], put = [];
  const now = new Map(turns.map((t) => [t.id, num(t.initiative, null)]));
  for (const t of turns) {
    const d = t.due;
    if (!d) continue;
    if (isDue(d, "last", round)) { if (num(d.at) !== num(round)) put.push(t); }
    else if (d.was !== null && d.was !== undefined && num(d.last) < round) {
      now.set(t.id, num(d.was));
      out.push({ id: t.id, initiative: num(d.was), due: { ...d, was: null } });
    }
  }
  if (!put.length) return out;
  const going = new Set(put.map((t) => t.id)), rest = turns.filter((t) => !going.has(t.id) && now.get(t.id) !== null).map((t) => now.get(t.id));
  let low = rest.length ? Math.min(...rest) : null;
  const own = (t) => num(t.due.was ?? t.initiative);
  for (const t of put.sort((a, b) => own(b) - own(a))) {
    if (low === null || t.initiative === null || t.initiative === undefined) { out.push({ id: t.id, due: { ...t.due, at: round } }); continue; }
    low = low - 1;
    out.push({ id: t.id, initiative: low, due: { ...t.due, was: own(t), at: round } });
  }
  return out;
}
// who begins the Round after this one, by the order that Round will have: a place in these turns (orderStep's, of this Round),
// null when nobody stands. Before the tracker is there, for a line that says who comes next (#210)
export function nextRoundFirst({ round, turns = [] }) {
  const put = new Map(orderStep({ round: num(round, 1) + 1, turns }).map((x) => [x.id, x.initiative]));
  const ini = (t) => num(put.get(t.id) ?? t.initiative, -Infinity);
  let first = null;
  turns.forEach((t, i) => { if (!t.out && (first === null || ini(t) > ini(turns[first]))) first = i; });
  return first;
}
