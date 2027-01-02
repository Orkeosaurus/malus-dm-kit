// Malus Narrator: prices that move, the pure part (issue #215, brief project-files/briefs/moving-prices.md).
// A mark is what makes things dear in one place: a failed harvest or foul weather (the Events table, Core p. 193), a fair
// (Enemy in Shadows), or a shortage the DM calls. Here: what a mark is and when it is refused, which Event sets one, what
// it bears on, how long it holds, and which of several counts; and a town's money card (Build 2). market.js keeps the marks and knows the place; shop.js asks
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

// ---------- a town (Build 2): dm-kit/foundry/towns.json's rows, a sea port from the system's trade data, a town the DM made up ----------
// a town by any of the names a place goes by (its name or another spelling; case, accents and "the" don't matter) -> row | null
export function findTown(towns, names) {
  const n = (names ?? []).filter(Boolean).map(fold);
  return (Array.isArray(towns) ? towns : []).find((t) => [t.name, ...(t.also ?? [])].some((x) => n.includes(fold(x)))) ?? null;
}
// a town's own rule for code (Altdorf's market, Middenheim's gate) -> {name, ...rule} | null. data.towns: towns.json's rows
export function townRule(data, names) {
  const t = findTown(data?.towns, names);
  return t?.rule ? { name: t.name, ...t.rule } : null;
}
export const TOWN_SIZES = ["", "hamlet", "village", "town", "city"];
// the W column by the table the gazetteers point to (Death on the Reik Companion p. 71); 5 is off that table
export const WEALTH = ["", "poor", "average", "bustling", "prosperous", "the richest there is"];
// what the shop's Availability takes a place for (a hamlet counts as a village) -> "village" | "town" | "city" | null
export const shopSize = (t) => ["", "village", "village", "town", "city"][Number(t?.size)] || null;
const sizeNo = (v) => { const i = TOWN_SIZES.indexOf(fold(v)); return i > 0 ? i : Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 4 ? Number(v) : null; };
const listOf = (v) => (Array.isArray(v) ? v : String(v ?? "").split(/,|\band\b/)).map(one).filter(Boolean);
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0] ?? "");
// a town no book lists, as the DM makes it up once -> {town} | {error}
export function newTown(a = {}) {
  const name = one(a.name), size = sizeNo(a.size), wealth = Number(a.wealth), makes = listOf(a.makes).map((m) => m.toLowerCase());
  if (!name || !size || !(Number.isInteger(wealth) && wealth >= 1 && wealth <= 5) || !makes.length) {
    return { error: 'a town you make up needs name, size ("hamlet", "village", "town" or "city"), wealth (1 poor, 2 average, 3 bustling, 4 prosperous, 5 the richest) and makes (what it sells, or "nothing")' };
  }
  const own = makes.filter((m) => !["trade", "nothing", "subsistence"].includes(m));
  return { town: { name, size, people: null, wealth, makes: own, ...(makes.includes("trade") ? { trade: true } : {}), ruler: one(a.ruler) || null, made: true, from: "made up at this table" } };
}
// a sea port as the system's trade data holds it (Sea of Claws fills it) -> a row | null. labels: cargo key -> its name
export function seaTown(p, labels = {}) {
  if (!p || !one(p.name)) return null;
  const word = (x) => { const k = one(x).split("+")[0].trim(), sp = /\((.+)\)/.exec(k)?.[1]; return one(sp ?? labels[k.split("(")[0].trim()] ?? k).toLowerCase(); };
  const makes = listOf(p.produces).map(word), wealth = Number(p.w);
  return { name: one(p.name), size: sizeNo(p.size) ?? 0, people: null, wealth: Number.isInteger(wealth) && wealth >= 1 && wealth <= 5 ? wealth : null,
    makes: makes.filter((m) => m !== "trade"), ...(p.isTrade || makes.includes("trade") ? { trade: true } : {}), ruler: null,
    spare: listOf(p.surplus).map(word), wants: listOf(p.demand).map(word), sea: true, from: "Sea of Claws, by the system's trade data" };
}
export const CARD_MAX = 400;
const people = (p) => (typeof p === "number" ? p.toLocaleString("en-US") : one(p));
const up = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const dot = (s) => `${up(one(s)).replace(/[.;]+$/, "")}.`;
// The card the DM alone reads, 400 characters at most: what is always there first, then the town's notes and rules while
// they fit. marks: what is dear there now (market.js marksAt). A made-up town says so; a second book's word is given beside the first.
export function townCard(t, marks = []) {
  const kind = Number(t.size) ? TOWN_SIZES[t.size] : "place", second = (k) => (t.other ?? []).filter((o) => o[k]).map((o) => o[k]);
  const head = `Town card, ${t.name} (you alone): ${Number(t.size) === 0 && t.people === 0 ? "nobody lives here" : `a ${kind}${t.people !== null && t.people !== undefined ? ` of ${people(t.people)}` : ""}` +
    `${second("people").map((x) => ` (or ${x})`).join("")}${t.wealth ? `, ${WEALTH[t.wealth]}` : ""}`}${t.made ? ", made up by you" : ""}.`;
  const role = [t.trade ? `a trade ${kind}` : null, t.seat ? "a seat of government" : null].filter(Boolean).join(" and ");
  const makes = t.makes?.length ? `Makes ${and(t.makes)}${role ? `; ${role}` : ""}.` : role ? dot(role) : Number(t.size) && !t.sea ? "Feeds itself, with nothing to sell." : "";
  const must = [head, makes, t.ruler ? `Ruled by ${t.ruler}.` : "", [t.ferry ? "Ferry." : "", t.lock ? "Lock." : ""].filter(Boolean).join(" "),
    t.wants?.length ? `Wants ${and(t.wants)}.` : "", t.spare?.length ? `Has ${and(t.spare)} to spare.` : ""];
  const dear = marks.length ? `Dear now: ${marks.map((m) => `${m.what === "food" ? "food" : "all goods"}, ${times(m.by)}, ${m.why}`).join("; ")}.` : "";
  const tail = ` [${[t.from, ...second("from")].join("; ")}]`;
  // what is dear first, then where a second book differs, then the town's rules and its note
  const more = [dear, ...second("ruler").map((x) => dot(`Or ruled by ${x}`)), ...second("makes").map((x) => dot(`Or it ${x}`)), ...(t.rules ?? []).map(dot), t.note ? dot(t.note) : ""];
  let body = must.filter(Boolean).join(" ");
  for (const x of more.filter(Boolean)) if (`${body} ${x}${tail}`.length <= CARD_MAX) body += ` ${x}`;
  const out = `${body}${tail}`;
  return out.length <= CARD_MAX ? out : `${body.slice(0, CARD_MAX - tail.length - 1)}…${tail}`;
}
// a named place that is in no book and was not made up: the DM is asked, once (market.js keeps who was asked)
export const askTown = (name) => `Town card: "${name}" is in no gazetteer you own. If the party stays there, make its money up once and it is kept: ` +
  `market {op: "town", name: "${name}", size: "village", wealth: 2, makes: "grain", ruler: "..."} (wealth 1 poor to 5 the richest). Its story still goes on a world card.`;
// how the card is used, said once with it
export const CARD_USE = "Show it in the scene and answer questions from it; never read it out. Wealth changes no shop price.";

// ---------- what the DM reads ----------
const thing = (m) => (m.what === "food" ? "food, drink, rations and inn meals" : "everything the shops sell");
const ends = (m, dateText) => (ADVENTURE.includes(m.kind) ? "until the next adventure ends" : m.until === null ? "until you clear it" : `until ${dateText(m.until)}`);
export const markLine = (m, dateText) => `- ${m.place}: ${thing(m)}, ${times(m.by)} (${KINDS[m.kind].say}; the buyers read "${m.why}"), ${ends(m, dateText)}.`;
export const setLine = (m, dateText) => `Prices in ${m.place} and ${REACH} miles around it: ${thing(m)}, ${times(m.by)}, ${ends(m, dateText)} (${KINDS[m.kind].from}). ` +
  `The shop charges it by itself and the card says "${m.why}". Rooms, stabling, fares and wages stay as they are.`;
export const overLine = (m, dateText) => `Prices: ${m.kind === "fair" ? "the fair" : m.what === "food" ? "dear food" : "the shortage"} in ${m.place} ("${m.why}") ended on ${dateText(m.until)}: the listed prices hold again.`;
