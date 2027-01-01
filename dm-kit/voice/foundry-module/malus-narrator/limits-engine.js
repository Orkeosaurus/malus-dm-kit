// What a roll's modifiers may add up to (rules audit #156, #157), the pure part; limits.js holds it on every roll.
// WFRP4e 10.1.2 adds everything it finds. The book does not:
//   - different Conditions do not stack: only the highest penalty counts; the same Condition taken twice does (Core p. 167).
//     The system puts one Condition's penalties, however many times it was taken, on one line of the card's list.
//   - two or more penalties go to -30 at most and two or more bonuses to +60, and the two sides are then added
//     (Core p. 162, Combining Difficulties). The Difficulty of the test is one of them.
//   - Advantage goes on top of that, +10 each (Core p. 164; Dustin, 2026-12-29).
export const LIMITS = { lo: -30, hi: 60 };
export const LOW_LINE = "Penalties together: -30 at most (Core p. 162)", HIGH_LINE = "Bonuses together: +60 at most (Core p. 162)";   // on the card's list
export const HELD_ADVANTAGE = "the first strike's Advantage, only if both hit (Core p. 136)";   // fight-odds.js heldOdds: Advantage taken back
const isAdvantage = (label) => label === "Advantage" || label.endsWith(HELD_ADVANTAGE);         // the system's line is not translated

// Talents by which a penalty is none, or half of one (Core pp. 132, 145 and on): the system lists such a one as a bonus
// beside the penalty, and it is no bonus
const LESS = /^(?:ambidextrous|enclosed fighter|old salt|scale sheer surface|sea legs|sharpshooter|sniper|strike to stun|waterman)\b/i;

// the modifiers on the card's list ("&#8226; <label> (-10 Modifier)", a paragraph or a line each) -> [{label, n}]
export function cardLines(html, word = "Modifier") {
  const out = [];
  for (const part of String(html ?? "").split(/<\/?(?:p|li|div)>|<br\s*\/?>|\n/i)) {
    const m = part.replace(/&#8226;|&bull;|\u2022/g, "").trim().match(/^(.+?)\s*\(([+-]?\d+)\s+([^()]+)\)$/);
    if (m && m[3].trim() === word) out.push({ label: m[1], n: Number(m[2]) });
  }
  return out;
}
// one more modifier on a line's single number (the DM's "+20 aimed, -30 darkness"), its penalties kept apart as well (minus)
export function addModifier(t, n) {
  t.modifier += n;
  if (n < 0) t.minus = (t.minus ?? 0) + n;
}
const held = ({ minus, plus }) => Math.max(LIMITS.lo, minus) + Math.min(LIMITS.hi, plus);
const and = ({ minus, plus }, n) => (n < 0 ? { minus: minus + n, plus } : { minus, plus: plus + n });
// modifier: the test's, everything in it; difficulty: its Difficulty in tens; lines: cardLines; conditions: the roller's own
// ({name, label}: the words its penalty has on the list); minus: the penalties inside the one number that the DM's line and
// the rules gave the dialog (the line named own) or put on the test after it (on no line), beside its bonuses: each side counts
// -> {add: what to put on the modifier, together: {names, n} | null, low, high, minus, plus: the two sides before the limit}
export function holdModifiers({ modifier = 0, difficulty = 0, lines = [], conditions = [], minus = 0, own = "" } = {}) {
  const left = lines.filter((x) => !isAdvantage(x.label)), taken = [];
  for (const c of conditions) {
    const at = left.findIndex((x) => x.n < 0 && x.label === c.label);
    if (at >= 0) taken.push({ name: c.name, n: left.splice(at, 1)[0].n });
  }
  const worst = Math.min(0, ...taken.map((x) => x.n)), back = worst - taken.reduce((s, x) => s + x.n, 0);
  const given = minus ? left.filter((x) => x.label === own) : [];
  const rest = given.reduce((s, x) => s + x.n, (Number(modifier) || 0) - lines.reduce((s, x) => s + x.n, 0));   // and what code added on no line
  const less = left.filter((x) => x.n > 0 && LESS.test(x.label)), others = left.filter((x) => !less.includes(x) && !given.includes(x)).map((x) => x.n);
  const all = [worst, Number(difficulty) || 0, minus, rest - minus, ...others];
  let sides = all.reduce(and, { minus: 0, plus: 0 });
  for (const { n } of less) sides = { minus: Math.min(0, sides.minus + n), plus: sides.plus + Math.max(0, sides.minus + n) };
  const low = Math.max(0, LIMITS.lo - sides.minus), high = Math.min(0, LIMITS.hi - sides.plus);
  return { add: back + low + high, together: back ? { names: taken.map((x) => x.name), n: back } : null, low, high, ...sides };
}
// what one modifier of n in those sides still changes, and what one more of n would
export const worth = (sides, n) => held(sides) - held(n < 0 ? { ...sides, minus: sides.minus - n } : { ...sides, plus: sides.plus - n });
export const moreAfter = (sides, n) => held(and(sides, n)) - held(sides);
const signed = (n) => `${n >= 0 ? "+" : ""}${n}`;
const listed = (names) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
// what was held, for the card's list ([{label, n}]) and for the DM's line
export function heldLines({ together, low, high } = {}) {
  return [together && { label: `${listed(together.names)} do not stack (Core p. 167)`, n: together.n, say: `${listed(together.names)} do not stack: only the highest penalty counts, ${signed(together.n)} put back (Core p. 167)` },
    low && { label: LOW_LINE, n: low, say: `penalties together are held at -30, ${signed(low)} (Core p. 162)` },
    high && { label: HIGH_LINE, n: high, say: `bonuses together are held at +60, ${signed(high)} (Core p. 162)` }].filter(Boolean);
}
// the words limits.js kept on a rolled test, or ""
export const limitWords = (test) => test?.preData?.options?.malusLimits?.say ?? "";
