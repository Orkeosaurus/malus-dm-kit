// Malus Narrator: prices that move, the pure part (issue #215, brief project-files/briefs/moving-prices.md).
// A mark is what makes things dear in one place: a failed harvest or foul weather (the Events table, Core p. 193), a fair
// (Enemy in Shadows), or a shortage the DM calls. Here: what a mark is and when it is refused, which Event sets one, what
// it bears on, how long it holds, and which of several counts. market.js keeps the marks and knows the place; shop.js asks
// them for its prices. No Foundry in this file, and no campaign. Tests: tools/test/market-engine.test.mjs.
//   mark  {kind, place, w: the spot on the travel maps | null, what: "food" | "goods", by: per cent on top, why, day, until: day | null}
export const REACH = 20;          // miles: a town rules 10 to 20 miles around it (Enemy in Shadows); the use of it here is ours
export const FAIR_DAYS = 3;       // ours: no book says how long a fair lasts
export const PEDLAR = { by: 10, why: "a pedlar's price" };          // Enemy in Shadows, "Road Riffraff"
export const DOUBLE = { by: 100, why: "hard to find, so double" };  // Altdorf's second try (Enemy in Shadows, "Heart of the Empire")
export const KINDS = {
  crop: { what: "food", by: 100, why: "the harvest failed here", say: "a failed harvest", from: "Core p. 193" },
  weather: { what: "food", by: 20, why: "foul weather here", say: "foul weather", from: "Core p. 193" },
  fair: { what: "goods", by: 100, why: "the fair is on", say: "a fair", from: "Enemy in Shadows" },
  dear: { say: "a shortage", from: "your ruling" },
};
export const ADVENTURE = ["crop", "weather"];                       // these end with the next adventure (Core p. 193)
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
export const fold = (s) => one(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'").replace(/^the\s+/, "");
const times = (by) => (by === 100 ? "double" : `${by}% more`);

// the Events table by its number, never by its words: 41-44 foul weather, 49-52 a local crop fails
export const eventKind = (total) => (total >= 49 && total <= 52 ? "crop" : total >= 41 && total <= 44 ? "weather" : null);

// what the DM asks for -> {mark} without its place, or {error}
export function newMark(a = {}, day = null) {
  const kind = fold(a.kind), K = KINDS[kind];
  if (!K) return { error: "kind is crop, weather, fair or dear" };
  const days = a.days ?? (kind === "fair" ? FAIR_DAYS : null);
  if (days !== null && !(Number.isInteger(Number(days)) && Number(days) > 0)) return { error: "days is how many days it lasts, 1 or more" };
  if (ADVENTURE.includes(kind) && days !== null) return { error: `${K.say} lasts until the next adventure ends (Core p. 193): no days` };
  const until = days === null ? null : day + Number(days);
  if (kind !== "dear") return { mark: { kind, what: K.what, by: K.by, why: one(a.why) || K.why, day, until } };
  const what = fold(a.what), by = Number(a.by);
  if (!["food", "goods"].includes(what) || !one(a.why)) return { error: 'dear needs what ("food" or "goods"), by (per cent on top, 10 to 100) and why (the buyers read it on the card)' };
  if (!(by >= 10 && by <= 100)) return { error: "by is 10 to 100 per cent on top: no owned book goes above double" };
  return { mark: { kind, what, by: Math.round(by), why: one(a.why), day, until } };
}
// one mark of a kind in a place (a shortage of food and one of goods may stand side by side): the newer replaces the older
export const sameMark = (a, b) => a.kind === b.kind && fold(a.place) === fold(b.place) && (a.kind !== "dear" || a.what === b.what);
export const live = (list, day) => (list ?? []).filter((m) => m.until === null || m.until === undefined || day < m.until);

const listed = (list, name) => (list ?? []).some((x) => fold(x) === fold(name));
// what an item is to a mark: "food", "goods", or null for what is sold by the night (data: dm-kit/foundry/market.json)
export function classOf(name, data) {
  return [data?.rooms, data?.stables].some((l) => listed(l, name)) ? null : listed(data?.food, name) ? "food" : "goods";
}
// what counts towards a PC's keep: a bed, food and drink
export const isKeep = (name, data) => listed(data?.food, name) || listed(data?.rooms, name);
// Of everything that makes this dear (marks, a pedlar, a second try in Altdorf) the highest alone counts, so nothing is ever
// above double. kind: classOf's. -> {by, why} | null
export function highest(list, kind) {
  if (!kind) return null;
  return (list ?? []).filter((m) => !m.what || m.what === "goods" || m.what === kind).reduce((top, m) => (!top || m.by > top.by ? m : top), null);
}
export const raise = (bp, up) => (up ? Math.round(Number(bp) * (100 + up.by) / 100) : Math.round(Number(bp)));

// a town's own rule by any of the names a place goes by -> {name, ...rule} | null
export function townRule(data, names) {
  const n = (names ?? []).filter(Boolean).map(fold), hit = Object.entries(data?.towns ?? {}).find(([k]) => n.includes(fold(k)));
  return hit ? { name: hit[0], ...hit[1] } : null;
}

// ---------- what the DM reads ----------
const thing = (m) => (m.what === "food" ? "food, drink, rations and inn meals" : "everything the shops sell");
const ends = (m, dateText) => (ADVENTURE.includes(m.kind) ? "until the next adventure ends" : m.until === null ? "until you clear it" : `until ${dateText(m.until)}`);
export const markLine = (m, dateText) => `- ${m.place}: ${thing(m)}, ${times(m.by)} (${KINDS[m.kind].say}; the buyers read "${m.why}"), ${ends(m, dateText)}.`;
export const setLine = (m, dateText) => `Prices in ${m.place} and ${REACH} miles around it: ${thing(m)}, ${times(m.by)}, ${ends(m, dateText)} (${KINDS[m.kind].from}). ` +
  `The shop charges it by itself and the card says "${m.why}". Rooms, stabling, fares and wages stay as they are.`;
export const overLine = (m, dateText) => `Prices: ${m.kind === "fair" ? "the fair" : m.what === "food" ? "dear food" : "the shortage"} in ${m.place} ("${m.why}") ended on ${dateText(m.until)}: the listed prices hold again.`;
