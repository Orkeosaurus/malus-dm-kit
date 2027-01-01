// Malus Narrator: being drunk, the rules (issue #182, brief project-files/briefs/drunk-mode.md). Pure: no Foundry here, the
// hands are drunk.js (the Tests, the sheet, the hours) and drunk-view.js (the sway, the slur, the note).
// The book, Core p. 121 (Consume Alcohol), in our words: a Test after each drink, set by its strength; each failed one is
// -10 to WS, BS, Ag, Dex and Int, -30 at most; as many failures as the Toughness Bonus are Stinking Drunk, 1d10 on its
// table. After an hour without a drink a Challenging Test: it wears off in 10 - SL hours. Then another: a hangover, a
// Fatigued that cannot come off for 5 - SL hours.
// The book gives no numbers for a drink's strength: Challenging where nobody says, "weak" one step easier and "strong" one
// step harder on its own Difficulty table, or the difficulty the DM names.
// A state (the actor's flag malusDrunk; times are world time in seconds):
//   fails   failed Tests since last sober          last   the last drink
//   queue   [{what, difficulty, round}] drinks still to be tested (one window at a time; Bugman's is four); round: the id
//           of the DM's line they came with, so a round of drinks is told in one go
//   owe     {kind, id, at, what, round} the Test that is out now: nothing moves on until it is rolled
//   stink   null | {owed: the 1d10 is still to roll, die, key}
//   off     when it wears off (the sobering Test rolled)     over   when it wore off: the hangover's Test is due
//   hang    hungover until                                    blank  when "How Did I Get Here?" was rolled: a Test at dawn
// Campaign-neutral: no scene, actor or plot name in this file. Tests: tools/test/drunk-engine.test.mjs.
import { DIFF_TEXT } from "./sick-engine.js";
export { DIFF_TEXT };
export const FLAG = "malusDrunk";
export const SKILL = "Consume Alcohol";
const DIFFICULTY = { "very easy": "veasy", easy: "easy", average: "average", challenging: "challenging", difficult: "difficult", hard: "hard", "very hard": "vhard",
  veasy: "veasy", vhard: "vhard", weak: "average", strong: "difficult" };
const num = (v, d = 0) => { const n = Number(v); return v === null || v === undefined || v === "" || !Number.isFinite(n) ? d : n; };
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const clone = (o) => JSON.parse(JSON.stringify(o));
export const first = (name) => one(name).replace(/\s*\(Tutorial\)$/i, "").split(" ")[0] || "Someone";

// ---------------------------------------------------------------- a drink
export function readDrink({ what, strength } = {}) {
  const name = one(what);
  if (!name) return { error: "the line names no drink" };
  const said = one(strength).toLowerCase() || (/^(?:an?\s+|some\s+)?(strong|weak)\b/i.exec(name)?.[1] ?? "challenging").toLowerCase();
  const difficulty = DIFFICULTY[said];
  if (!difficulty) return { error: `"${one(strength)}" is not a strength: weak, strong, or a difficulty` };
  return { what: name, difficulty, tests: /\bbugman/i.test(name) ? 4 : 1 };   // one mug of Bugman's counts as four (Core p. 302)
}

// ---------------------------------------------------------------- the state
export function norm(f) {
  const s = f ?? {}, t = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
  // what is an object here always has all its keys: Foundry writes a flag into the old one, and a key left out would stay
  const owe = s.owe ? { kind: s.owe.kind, id: s.owe.id ?? null, at: t(s.owe.at), what: s.owe.what ?? null, round: s.owe.round ?? null } : null;
  const stink = s.stink ? { owed: !!s.stink.owed, die: t(s.stink.die), key: s.stink.key ?? null } : null;
  return { fails: Math.max(0, num(s.fails)), last: t(s.last), queue: Array.isArray(s.queue) ? clone(s.queue) : [], owe, stink, off: t(s.off), over: t(s.over), hang: t(s.hang), blank: t(s.blank) };
}
export const isEmpty = (st) => !st || (!st.fails && !st.queue.length && !st.owe && !st.stink && st.off === null && st.over === null && st.hang === null && st.blank === null);
// 0 sober, 1 to 3 by failed Tests, 4 Stinking Drunk: how far the map sways and the words slur
export const degreeOf = (f) => { const s = norm(f); return !s.fails ? 0 : s.stink ? 4 : Math.min(3, s.fails); };
// the system's own effects, by key (wfrp4e systemEffects): the penalty, and the first result's +20 Cool
export const PENALTIES = ["consumealcohol1", "consumealcohol2", "consumealcohol3"];
export const COOL = "stinkingdrunk1";
export const effectOf = (st) => (st?.fails ? PENALTIES[Math.min(3, st.fails) - 1] : null);
export const coolEffect = (st) => !!st?.fails && st.stink?.key === "courage";
export const wobbles = (f) => { const s = norm(f); return !!s.fails && s.stink?.key === "wobble"; };

// ---------------------------------------------------------------- the steps
// Someone drinks: -> {st, drop: the id of a sobering Test that is no longer due, or null}
export function drink(f, d, t, round = null) {
  const st = norm(f), sober = st.owe?.kind === "sober";
  const drop = sober ? st.owe.id ?? null : null;
  if (sober) st.owe = null;
  for (let i = 0; i < Math.max(1, num(d.tests, 1)); i++) st.queue.push({ what: d.what, difficulty: d.difficulty, ...(round ? { round } : {}) });
  st.last = Math.max(num(t), st.last ?? num(t));
  st.off = null;
  return { st, drop };
}
// the first drink of the queue has gone out as a Test
export function taken(f) { const st = norm(f); st.queue.shift(); return st; }
// What is due at `now`, the earliest first: {at, do: "test", kind} | {at, do: "off" | "hangEnd"} | null (nothing, or a Test is out)
export function next(f, now, { sph = 3600, dawnAfter = () => null } = {}) {
  const st = norm(f), due = [];
  if (st.owe) return null;
  if (st.queue.length) return { at: st.last, do: "test", kind: "drink", ...st.queue[0] };
  if (st.fails && st.off === null && st.last !== null) due.push({ at: st.last + sph, do: "test", kind: "sober" });
  if (st.off !== null) due.push({ at: st.off, do: "off" });
  if (st.over !== null) due.push({ at: st.over, do: "test", kind: "hangover" });
  if (st.blank !== null) { const d = dawnAfter(st.blank); if (d !== null && d !== undefined) due.push({ at: d, do: "test", kind: "dawn" }); }
  if (st.hang !== null) due.push({ at: st.hang, do: "hangEnd" });
  return due.filter((x) => x.at <= now).sort((a, b) => a.at - b.at)[0] ?? null;
}
// A drink's Test was rolled; at: when it was drunk. -> {st, stinking: this failure brought the table}
export function landDrink(f, ok, tb, at = null) {
  const st = norm(f);
  if (at !== null) st.last = Math.max(at, st.last ?? at);
  if (ok) return { st, stinking: false };
  st.fails += 1;
  const stinking = !st.stink && st.fails >= Math.max(1, num(tb));
  if (stinking) st.stink = { owed: true, die: null, key: null };
  return { st, stinking };
}
export function landSober(f, sl, at, sph = 3600) { const st = norm(f); st.off = at + Math.max(0, 10 - num(sl)) * sph; return st; }
export function wearOff(f, at) { return { ...norm(f), fails: 0, last: null, stink: null, off: null, over: at }; }
// -> {st, hours, until}: the hangover by its Test
export function landHangover(f, sl, at, sph = 3600) {
  const st = norm(f), hours = Math.max(0, 5 - num(sl)), until = at + hours * sph;
  st.over = null;
  if (hours) st.hang = Math.max(until, st.hang ?? until);
  return { st, hours, until };
}
export const hangEnd = (f) => ({ ...norm(f), hang: null });
export const landDawn = (f) => ({ ...norm(f), blank: null });

// Which of the Tests that have landed is rolled again: the newest of that kind with the result it had. (Two drinks that
// failed alike are one and the same here: only how many failed counts.)
export const sameTest = (list, { kind, ok, sl }) => (list ?? []).findLast((w) => w.kind === kind && !!w.ok === !!ok && num(w.sl) === num(sl)) ?? null;
// A Fortune reroll (or +1 SL) of a Test that has landed. was: {kind, ok, sl, at, until}; now: {ok, sl}; tb: their Toughness
// Bonus. -> the state as it stands then, or null when that Test's moment has passed
export function again(f, was, now, { sph = 3600, tb = 1 } = {}) {
  const st = norm(f);
  if (was.kind === "drink") {
    if (!!was.ok === !!now.ok) return st;
    if (!now.ok) return landDrink(st, false, tb, was.at).st;
    if (!st.fails) return null;
    st.fails -= 1;
    if (st.fails < Math.max(1, num(tb))) { if (st.stink?.key === "blank") st.blank = null; st.stink = null; }
    if (!st.fails) { st.off = null; if (st.owe?.kind === "sober") st.owe = null; }      // never drunk: nothing to sleep off
    return st;
  }
  if (was.kind === "sober") return st.off === null ? null : landSober(st, now.sl, was.at, sph);
  if (was.kind === "hangover") { if (was.until !== undefined && st.hang !== was.until) return null; st.hang = null; return landHangover(st, now.sl, was.at, sph).st; }
  return st;
}

// ---------------------------------------------------------------- Stinking Drunk (Core p. 121): the names, and what each does in our words
export const RESULTS = [
  { key: "courage", name: "Marienburgher's Courage!", does: "+20 to Cool (on the sheet by code)" },
  { key: "mate", name: "You're My Besht Mate!", does: "their own Prejudices and Animosities are forgotten" },
  { key: "wobble", name: "Why's Everything Wobbling!", does: "on their Turn either a Move or an Action, not both" },
  { key: "brawl", name: "I'll Take Yer All On!", does: "Animosity towards everybody (Core p. 190)" },
  { key: "blank", name: "How Did I Get Here?", does: "they wake the next day badly hungover with little memory of the night, and a Consume Alcohol Test at dawn or they are Poisoned as well" },
];
export const stinkOf = (die) => { const n = Number(die); return Number.isInteger(n) && n >= 1 && n <= 10 ? RESULTS[Math.ceil(n / 2) - 1] : null; };
export function landDie(f, die, t) {
  const r = stinkOf(die);
  if (!r || !f?.stink?.owed) return f;
  const st = norm(f);
  st.stink = { owed: false, die: Number(die), key: r.key };
  if (r.key === "blank") st.blank = t;
  return st;
}

// ---------------------------------------------------------------- the words
// A time of the world clock as the table reads it: "21:10", "07:10 tomorrow". c: {now, into: seconds since midnight, day}
export function whenText(t, { now = 0, into = 0, day = 86400 } = {}) {
  const at = into + (num(t) - now), days = Math.floor(at / day), m = Math.floor(((at % day) + day) % day / (day / 1440));
  const clock = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return days === 0 ? clock : days === 1 ? `${clock} tomorrow` : days === -1 ? `${clock} yesterday` : days > 1 ? `${clock} in ${days} days` : `${clock}, ${-days} days ago`;
}
const s = (n) => (n === 1 ? "" : "s");
export const penaltyText = (fails) => `-${10 * Math.min(3, fails)} to WS, BS, Ag, Dex and Int`;
export const failsText = (fails) => `${fails} failed Consume Alcohol Test${s(fails)}`;
// why each kind of Test is given: the test engine puts it in the window's title, "Consume Alcohol Test - A drink: ale"
const WHY = { drink: "A drink: ", sober: "An hour without a drink", hangover: "The morning after", dawn: "How Did I Get Here?" };
export const whyText = (n) => `${WHY[n.kind] ?? ""}${n.kind === "drink" ? n.what : ""}`;
export const kindOf = (title) => Object.keys(WHY).find((k) => String(title ?? "").includes(` - ${WHY[k]}`)) ?? null;   // null: none of ours
export const turnNote = (name) => `${name} is Stinking Drunk: a Move or an Action on their Turn, not both (Core p. 121); their player has been told.`;
export function dueText(f, { sph = 3600, when = String } = {}) {
  const st = norm(f), out = [];
  if (st.fails) {
    const table = st.stink?.key ? `, Stinking Drunk (${RESULTS.find((r) => r.key === st.stink.key)?.name ?? "?"})` : st.stink ? ", Stinking Drunk (their 1d10 is still to roll)" : "";
    out.push(`Drunk: ${failsText(st.fails)}, ${penaltyText(st.fails)}${table}; ${st.off !== null ? `it wears off at ${when(st.off)}`
      : st.owe ? `a Test is owed (${whyText(st.owe)})` : `the sobering Test is due at ${when((st.last ?? 0) + sph)}, if they drink no more`}`);
  }
  if (st.hang !== null) out.push(`Hungover until ${when(st.hang)}: Fatigued, and it cannot come off before`);
  return out.join(". ");
}

// ---------------------------------------------------------------- the slur: only how a line looks
const set = (words) => new Set(words.split(" "));
// small words that start a line with a capital and are nobody's name
const COMMON = set("a an and are as ask best but can come could did do does first for get give has have he her here his how i i'll i'm i've if in is it it's its just last let let's listen look " +
  "lots maybe me more most must my no not now of oh on one or our please right said say see she should show sir sit so some someone something sorry stand still stop such sure that that's the their them then there these they " +
  "this those to us was we what what's when where who why will with yes yesterday you your yours");
const NUMBERS = set("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred " +
  "hundreds thousand thousands first second third fourth fifth sixth seventh eighth ninth tenth half halves dozen dozens once twice");
function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return h >>> 0; }
const chance = (seed, i, k) => (hash(`${seed}|${i}|${k}`) % 1000) / 1000;
const like = (from, to) => (from === from.toUpperCase() && from !== from.toLowerCase() ? to.toUpperCase() : to);
// how likely each slip is, by degree
const SLIPS = { s: [0, 0.35, 0.6, 0.85, 1], ing: [0, 0, 0.4, 0.8, 1], drawl: [0, 0, 0.1, 0.25, 0.45], end: [0, 0, 0, 0.3, 0.6] };
function slurWord(w, degree, seed, i) {
  let out = w;
  const hit = (k) => chance(seed, i, k) < SLIPS[k][degree];
  const loud = w.length > 1 && w === w.toUpperCase(), up = (t) => (loud ? t.toUpperCase() : t);
  if (/s/i.test(out) && hit("s")) out = out.replace(/s(?!h)(?!s)/i, (m) => m + up("h"));
  if (/.ing$/i.test(out) && hit("ing")) out = out.replace(/g$/i, "'");
  if (out.length >= 4 && /[bcdfghklmnprstvwz][aeo][bdgklmnrtvz]/i.test(out) && hit("drawl")) out = out.replace(/([bcdfghklmnprstvwz])([aeo])(?=[bdgklmnrtvz])/i, (m, c, v) => c + v + like(v, v.toLowerCase()) + (degree > 3 ? like(v, v.toLowerCase()) : ""));
  if (out.length >= 4 && /[nlr][dt]$/i.test(out) && hit("end")) out = out.replace(/[dt]$/i, "'");
  return out;
}
// names: the table's own names (people, places); seed: the line's own (its message id), so it reads the same every time
export function slur(text, degree, { seed = "", names = [] } = {}) {
  const d = Math.max(0, Math.min(4, Math.trunc(num(degree))));
  if (!d) return String(text ?? "");
  const known = new Set(names.flatMap((n) => String(n ?? "").split(/[^\p{L}']+/u)).filter((w) => w.length > 2 && /^\p{Lu}/u.test(w)).map((w) => w.toLowerCase()).filter((w) => !COMMON.has(w)));
  let i = 0;
  return String(text ?? "").replace(/\S+/g, (token) => {
    i += 1;
    const m = /^([^\p{L}\p{N}]*)([A-Za-z][A-Za-z'’]*)([^\p{L}\p{N}]*)$/u.exec(token);
    if (!m || /[@/\[\]{}_#&<>]/.test(token)) return token;
    const w = m[2], low = w.toLowerCase(), bare = low.replace(/['’]s$/, "");
    if (NUMBERS.has(low) || known.has(low) || known.has(bare)) return token;
    if (/^[A-Z]/.test(w) && !COMMON.has(low)) return token;          // a name, or what may be one
    return m[1] + slurWord(w, d, seed, i) + m[3];
  });
}

// ---------------------------------------------------------------- the sway: how far the map is turned (radians) and off its place (px on the screen)
const SWAY = [{ turn: 0, drift: 0 }, { turn: 0.35, drift: 3 }, { turn: 0.7, drift: 6 }, { turn: 1.1, drift: 10 }, { turn: 1.6, drift: 16 }];
// degree: 1 to 4, and the steps between while it grows from one to the next
export function swayAt(ms, degree) {
  const d = Math.max(0, Math.min(4, num(degree))), lo = SWAY[Math.floor(d)], hi = SWAY[Math.ceil(d)], k = d - Math.floor(d);
  const turn = lo.turn + (hi.turn - lo.turn) * k, drift = lo.drift + (hi.drift - lo.drift) * k, w = (period) => Math.sin((2 * Math.PI * ms) / period);
  if (!turn || !ms) return { turn: 0, x: 0, y: 0 };
  return { turn: (turn * Math.PI / 180) * (0.7 * w(11000) + 0.3 * w(4700)), x: drift * (0.6 * w(13000) + 0.4 * w(5900)), y: drift * 0.7 * w(8300) };
}
