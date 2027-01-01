// How long ago: one ladder of seven ages, for old places (Scene Maker's `make {age}`, #190) and for what a fight leaves
// behind (#189). Brief: project-files/briefs/places-that-age.md. Pure: no Foundry here.
// These are looks and a table choice: no owned book gives a rate of decay.

export const LADDER = ["fresh", "days", "weeks", "years", "decades", "centuries", "millennia"];
export const YEAR = 400;                                   // days: the Empire's year (project-files/research/holy-days.md)
const FROM = [0, 1, 7, YEAR, 10 * YEAR, 100 * YEAR, 1000 * YEAR];   // the first day of each rung

export function rungOfDays(days) {
  let k = 0;
  while (k + 1 < LADDER.length && Number(days) >= FROM[k + 1]) k++;
  return LADDER[k];
}

const UNIT = { day: 1, week: 7, year: YEAR, decade: 10 * YEAR, century: 100 * YEAR, millennium: 1000 * YEAR };
const ONE = { days: "day", weeks: "week", years: "year", decades: "decade", centuries: "century", millennia: "millennium" };
const MANY = Object.fromEntries(Object.entries(ONE).map(([many, one]) => [one, many]));
const TIMES = { ten: 10, tens: 10, dozen: 12, dozens: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, hundreds: 100, thousand: 1000, thousands: 1000 };

// what the DM typed: a rung's word ("centuries", "a few decades") or a number ("about 300", "hundreds of years"), of years
// unless it names its unit | null
export function rungOf(said) {
  const s = String(said ?? "").toLowerCase().replace(/,(?=\d{3})/g, "").trim();
  const unit = s.match(/\b(day|week|year|decade|century|millennium|days|weeks|years|decades|centuries|millennia)\b/)?.[1];
  const one = ONE[unit] ?? unit, n = s.match(/(?<!-)\b\d+(\.\d+)?/)?.[0];
  const times = s.split(/[^a-z]+/).filter((w) => TIMES[w]).reduce((a, w) => a * TIMES[w], 1);
  if (n || times > 1) return rungOfDays(Number(n ?? 1) * times * UNIT[one ?? "year"]);
  return one ? MANY[one] : s === "fresh" ? s : null;
}

export const younger = (rung, steps = 1) => LADDER[Math.max(0, LADDER.indexOf(rung) - steps)];
// decades 1, centuries 2, millennia 3; anything younger 0
export const pastYears = (rung) => Math.max(0, LADDER.indexOf(rung) - LADDER.indexOf("years"));
