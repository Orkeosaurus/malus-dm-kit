// Malus Narrator: big ships with a crew, the words (sailing #132, Build 2; brief project-files/briefs/sailing.md). Pure: no
// Foundry here. For the DM: what a Crew Test came to, the ship's line on her prompt; for the players: "My job aboard".
// Manann's Mood stands only in the DM's words. Campaign-neutral. Test: tools/test/ship-foundry.test.mjs.
import * as S from "./ship-engine.js";
import { and, signed } from "./sail-lines.js";

const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
export const roleName = (role) => S.ROLES[role]?.name ?? role;

// ---------------------------------------------------------------- a Crew Test
export const sumText = (sum) => (sum.ok ? "a success" : sum.even ? "0 is no success (the book leaves it to you: rule it one if it should be)" : "a failure");
// "Ada, Helm +3 (counts double); the crew, Deckhand -1; short hands -2: +3 SL in all"
// open: for the card everyone sees, where a reason that is the DM's own goes by another name (adds' "open")
export function partsText(sum, open = false) {
  const parts = sum.parts.map((p) => `${p.name}, ${roleName(p.role)} ${signed(p.sl)}${p.double ? ` (counts double: ${signed(p.counts)})` : ""}`);
  return [...parts, ...sum.adds.map((a) => `${(open && a.open) || a.why} ${signed(a.sl)}`)].join("; ");
}
export const sumLine = (kind, sum, open = false) => `${S.TESTS[kind].name}: ${partsText(sum, open)}: ${signed(sum.total)} SL in all${sum.held ? ", no better with so few hands" : ""}, ${sumText(sum)}.`;
// the crew's own dice, shown before the players have rolled theirs
export const crewLine = (rolls) => and(rolls.map((r) => `${roleName(r.role)} ${r.roll} against ${r.target}, ${signed(r.sl)} SL`));

// ---------------------------------------------------------------- Morale, in words
const BAND = { master: "captained by a master: they would follow anywhere", fine: "a fine crew, glad of their captain", contented: "a contented crew", knaves: "surly: knaves the captain can barely hold", lost: "at the end of their patience" };
export const moraleWords = (band) => (band ? BAND[band.key] : "");
// what moved the week's Morale, as the table may read it: what Manann thinks is told by omens
export const moraleParts = (parts, open = false) => parts.map((p) => `${open && /^Manann/.test(p.key) ? "omens" : p.key} ${signed(p.n)}`).join(", ") || "nothing moved it";
export const moraleLine = (n, band) => `Morale ${n}, ${moraleWords(band)}${band.crew || band.captain ? ` (${[band.crew ? `${signed(band.crew)} SL on Crew Tests` : "", band.captain ? `${signed(band.captain)} SL on the captain's Leadership` : ""].filter(Boolean).join(", ")}, by code)` : ""}` +
  `${band.silent ? "; the book gives no row for 10 or less: what a crew that far gone does is yours" : ""}`;

// ---------------------------------------------------------------- the ship, for the DM's prompt and the DM Helper
export const kindsText = (kinds) => and(kinds.filter((k) => k.n > 0).map((k) => `${k.n} ${k.name}`)) || "no hands";
// x: {name, kinds, need, have, people: [{name, roles, hand, pc}], morale, band, due: a week's Morale is, mood: null for a Dwarf's ship, stores: {days, what} | null, waiting: [names]}
export function shipLine(x) {
  const jobs = x.people.filter((p) => p.roles.length).map((p) => `${p.name} ${p.roles.map(roleName).join(" and ")}`), idle = x.people.filter((p) => p.pc && !p.roles.length && !p.hand).map((p) => p.name);
  const out = [`${x.name}'s crew: ${kindsText(x.kinds)}${x.have < x.need ? `, ${x.need - x.have} short of the ${x.need} she needs` : ""}.`];
  if (jobs.length) out.push(`Jobs: ${jobs.join(", ")}.`);
  if (idle.length) out.push(`No job yet: ${and(idle)} (they choose, on their panel or by their word).`);
  if (x.band) out.push(`${moraleLine(x.morale, x.band)}.${x.due ? ' The week is over and not reckoned: sail {op: "morale", was: [...]}.' : ""}`);
  if (x.stores) out.push(x.stores.days > 0 ? `Stores for ${x.stores.days} day${x.stores.days === 1 ? "" : "s"} (${x.stores.what} runs out first).` : `Out of ${x.stores.what}.`);
  out.push(x.mood == null ? "A Dwarf's ship: Manann's Mood, yours alone, neither helps nor hurts her." : `Manann's Mood, yours alone: ${signed(x.mood)}.`);
  if (x.waiting.length) out.push(`A Crew Test waits for ${and(x.waiting)}.`);
  return out.join(" ");
}

// ---------------------------------------------------------------- the players' panel: "My job aboard"
// x: {ship, jobs: [{role, skill, n, on}], hand, idle: no job of theirs is chosen, test: {kind, rolls, waiting, held} | null, morale: words for a captain}
export function jobCard(x) {
  const lines = [];
  if (x.idle) lines.push("Choose your work aboard: one job, or two (two in one test makes both two steps harder).");
  if (x.morale) lines.push(`Your crew: ${x.morale}.`);
  if (x.test) {
    const done = x.test.rolls.map((r) => `${r.name} ${signed(r.sl)}`);
    lines.push(`${cap(S.TESTS[x.test.kind].name)}: ${done.length ? done.join(", ") : "nobody has rolled yet"}${x.test.waiting.length ? `; still to roll: ${and(x.test.waiting)}` : ""}.`);
    if (x.test.held) lines.push("Everyone has rolled. Fortune now, or it stands in a moment.");
  }
  return { title: `My job aboard ${x.ship}`, lines, jobs: x.jobs.map((j) => ({ ...j, label: `${roleName(j.role)} (${j.skill} ${j.n})`, title: `${cap(S.ROLES[j.role].does)}: ${j.skill}, your target ${j.n} before the difficulty` })), hand: x.hand };
}
