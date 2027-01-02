// Malus Narrator: shopping and coin, the pure part (2026-12-15, issue #95, brief project-files/briefs/shopping.md).
// The book's market in numbers and words, with no Foundry in it: coin read and written the book's way, a price with
// Item Qualities, Flaws and a haggle's percent (Core p. 292), the availability table and stock (Core pp. 290-291), how
// long one stock roll for an item in a place stands, a buyer for a sale (p. 291), an Opposed Haggle Test's result (p. 291,
// Dealmaker p. 135), an inn's bill, a PC's keep and a journey's tolls (#215) and the answer lines. shop.js does the Foundry part (the DM Helper's `shop`, the cards, the coin line).
// Campaign-neutral: no scene, actor or plot name here. Tests: tools/test/shop-engine.test.mjs.
import { raise } from "./market-engine.js";

export const BUILD = "shopping 2027-01-02 b (prices that move, #215)";
export const GC = 240, SS = 12;                       // 1 GC = 20/- = 240d (Core p. 289)
// the Item Qualities and Item Flaws (Core p. 292), as the system keys them: on a piece they change its price, and a looted
// piece gets its Flaws from looted gear #102 (loot-engine.js). A weapon's own Qualities and Flaws (Impale, Reload) are no item's.
export const ITEM_QUALITIES = ["durable", "fine", "lightweight", "practical"];
export const ITEM_FLAWS = ["shoddy", "unreliable", "ugly", "bulky"];
export const RARITIES = ["common", "scarce", "rare", "exotic"];
export const SIZES = ["village", "town", "city"];
const cap = (s) => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);
const lc = (s) => String(s ?? "").trim().toLowerCase();

// ---------------------------------------------------------------- coin
// "2gc 10ss", "3 SS", "15d", "15bp", the book's "12/-", "22/6", "12GC 10/–", "2 crowns" -> brass pennies; a bare number is
// pennies; null when no coin is named.
export function parseCoin(v) {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v) : null;
  const s0 = lc(v);
  if (!s0) return null;
  if (/^[-\u2212\u2013\u2014]/.test(s0)) return null;   // a minus is never a price or a sum to pay
  let total = 0, any = false;
  // the book's shillings/pence: "12/-", "22/6", "10/–"
  const s1 = s0.replace(/(\d+)\s*\/\s*(\d+|-|–|—)/g, (m, sh, d) => { any = true; total += Number(sh) * SS + (/^\d+$/.test(d) ? Number(d) : 0); return " "; });
  const s = s1.replace(/shillings?|silver/g, "ss").replace(/crowns?|gold/g, "gc").replace(/pennies|penny|pence|brass/g, "bp");
  for (const m of s.matchAll(/(\d+(?:\.\d+)?)\s*(gc|ss|bp|g|s|d|p)(?![a-z])/g)) {   // "2gc10ss", "1gc2ss6bp", "2s6d" too
    any = true;
    const n = Number(m[1]);
    total += m[2].startsWith("g") ? n * GC : m[2].startsWith("s") ? n * SS : n;
  }
  if (!any && /^\+?\s*\d+$/.test(s.trim())) return Number(s.replace(/\D/g, ""));
  return any ? Math.round(total) : null;
}
// brass pennies -> the book's way: "7 GC", "6 GC 6/-", "1 GC 1/6", "2/6", "12/-", "6d"
export function coinText(bp) {
  let v = Math.round(Number(bp) || 0);
  if (v <= 0) return "nothing";
  const g = Math.floor(v / GC); v -= g * GC;
  const s = Math.floor(v / SS), d = v - s * SS;
  const sd = s ? `${s}/${d || "-"}` : d ? `${d}d` : "";
  return [g ? `${g} GC` : "", sd].filter(Boolean).join(" ");
}
// the WFRP4e system's own money string (its pay card and credit): "1gc2ss7bp"
export const splitCoin = (bp) => { const v = Math.max(0, Math.round(Number(bp) || 0)); return { gc: Math.floor(v / GC), ss: Math.floor((v % GC) / SS), bp: v % SS }; };
export const payString = (bp) => { const c = splitCoin(bp); return `${c.gc}gc${c.ss}ss${c.bp}bp`; };

// ---------------------------------------------------------------- rarity, size, price (Core p. 292)
export function rarityOf(v) {
  const s = lc(v).split(".").pop();
  return RARITIES.includes(s) ? s : null;
}
export function sizeOf(v) {
  const s = lc(v).split(".").pop();
  if (SIZES.includes(s)) return s;
  return ["farm", "hamlet", "village"].includes(s) ? "village" : null;
}
// Each Item Quality doubles the price and makes it a step rarer; each Flaw halves it and makes it a step commoner;
// an Exotic thing is never made commoner by a Flaw (Core p. 292). Nothing past Common or Exotic.
export function craft({ bp, rarity, qualities = 0, flaws = 0 }) {
  const q = Math.max(0, Math.floor(Number(qualities) || 0)), f = Math.max(0, Math.floor(Number(flaws) || 0));
  const price = Math.round(Number(bp) * 2 ** q / 2 ** f);
  const base = rarityOf(rarity), at = RARITIES.indexOf(base);
  const r = at < 0 || base === "exotic" ? base : RARITIES[Math.min(3, Math.max(0, at + q - f))];
  const note = q || f ? `${[q && `${q} Item Qualit${q === 1 ? "y" : "ies"}`, f && `${f} Flaw${f === 1 ? "" : "s"}`].filter(Boolean).join(" and ")}` +
    ` (Core p. 292: a Quality doubles the price and is a step rarer, a Flaw halves it and is a step commoner)` : "";
  return { bp: price, rarity: r, note };
}
export const offPrice = (bp, off) => Math.round(Number(bp) * (100 - (Number(off) || 0)) / 100);
// a haggle takes 10% off, up to 20% (Core p. 291; Dealmaker p. 135): any other cut is an exact price
export function checkOff(off) {
  const n = Number(off);
  if (Number.isFinite(n) && n >= 0 && n <= 20) return null;
  return `off is a haggle's percent, 0 to 20: a won haggle takes 10% off, up to 20% (Core p. 291); for any other price give price`;
}

// ---------------------------------------------------------------- availability (Core pp. 290-291)
// Common: in stock, no roll; Scarce and Rare: a percentage by settlement; Exotic: not in stock. Stock by the book's
// rule of thumb: a village one, a town 1d10, a city as many as the GM deems; doubled for Common, halved for Rare
// (rounding up). stock null: the DM's call.
export const BOOK_TABLE = {
  village: { common: { chance: 100, stock: "2" }, scarce: { chance: 30, stock: "1" }, rare: { chance: 15, stock: "1" }, exotic: { chance: 0, stock: "0" } },
  town: { common: { chance: 100, stock: "2d10" }, scarce: { chance: 60, stock: "1d10" }, rare: { chance: 30, stock: "ceil(1d10/2)" }, exotic: { chance: 0, stock: "0" } },
  city: { common: { chance: 100, stock: null }, scarce: { chance: 90, stock: null }, rare: { chance: 45, stock: null }, exotic: { chance: 0, stock: "0" } },
};
// The system's own table (game.wfrp4e.config.availabilityTable: {"MARKET.Town": {"WFRP4E.Availability.Scarce": {test,
// stock}}}) in the shape above, read by its keys; null unless all twelve cells are there. "∞" is the GM's call.
export function tableFrom(sys) {
  if (!sys || typeof sys !== "object") return null;
  const out = {};
  for (const [sk, row] of Object.entries(sys)) {
    const size = sizeOf(sk);
    if (!size || !row || typeof row !== "object") continue;
    for (const [rk, cell] of Object.entries(row)) {
      const r = rarityOf(rk);
      if (!r || !cell || !Number.isFinite(Number(cell.test))) continue;
      const st = String(cell.stock ?? "").trim();
      (out[size] ??= {})[r] = { chance: Number(cell.test), stock: !st || /∞|inf/i.test(st) ? null : st };
    }
  }
  return SIZES.every((s) => RARITIES.every((r) => out[s]?.[r])) ? out : null;
}
// {chance (with the mod), base, stock, auto: "in" | "out" | null}. exotic: a town's own chance in 100 of an Exotic thing (#215)
export function chanceOf(table, size, rarity, mod = 0, exotic = 0) {
  const cell = (table ?? BOOK_TABLE)[size]?.[rarity];
  if (!cell) return null;
  if (rarity === "exotic" && exotic > 0) return { base: exotic, chance: Math.min(100, exotic + (Number(mod) || 0)), stock: null, auto: null };
  const auto = rarity === "common" || cell.chance >= 100 ? "in" : rarity === "exotic" || cell.chance <= 0 ? "out" : null;
  return { base: cell.chance, chance: Math.min(100, cell.chance + (Number(mod) || 0)), stock: auto === "out" ? null : cell.stock, auto };
}
// +10 or +20 for a diligent shopper, a fitting career (Merchant, Fence) or a day of asking around (Core p. 291)
export function checkMod(mod) {
  const n = Number(mod ?? 0);
  return [0, 10, 20].includes(n) ? null : "mod is the book's +10 or +20 (a diligent shopper, a career such as Merchant or Fence, a day spent asking around; Core p. 291)";
}
const sizeWord = (size) => `in a ${size}`;
export function stockResult({ item, rarity, size, chance, mod = 0, why = "", roll = null, stock = null, auto = null, base = null, buyer = false, daily = "" }) {
  const R = cap(rarity), what = buyer ? "A buyer" : "In stock";
  if (auto === "in") {
    const n = stock === null || stock === undefined ? "as many as you rule" : stock;
    return { inStock: true, text: buyer ? `A buyer for ${item} (${R}): found ${sizeWord(size)}, no roll (Core p. 291).`
      : `${item}, ${R}: in stock ${sizeWord(size)}, no roll (Core p. 290). In stock: ${n}.` };
  }
  if (auto === "out") {
    return { inStock: false, text: buyer ? `A buyer for ${item} (${R}): none ${sizeWord(size)} (Core p. 291); halve the asking price for a step easier.`
      : `${item}, ${R}: not in stock ${sizeWord(size)}: only if you say so, or by commission (Core p. 290).` };
  }
  const b = base ?? (chance - (Number(mod) || 0));
  const pct = mod ? `${b}% +${mod}${why ? ` (${why})` : ""} = ${chance}%` : `${chance}%`;
  const ok = Number(roll) <= Number(chance);
  const head = `${buyer ? `A buyer for ${item}` : item}, ${R}, ${sizeWord(size)}: ${pct}, rolled ${roll}.`;
  if (!ok) {
    if (daily) return { inStock: false, text: `${head} Not in stock. They may try again tomorrow (${daily}).` };
    const again = size === "village" ? "They may try again only in another settlement" : "They may try again next week, or in another settlement";
    return { inStock: false, text: `${head} ${buyer ? "No buyer" : "Not in stock"}. ${again} (Core p. 291).` };
  }
  if (buyer) return { inStock: true, text: `${head} A buyer is found.` };
  return { inStock: true, text: `${head} In stock: ${stock === null || stock === undefined ? "as many as you rule" : stock}.` };
}
// One roll for an item in a place stands: the same day always; a week in a town or city (Core p. 291: try again next
// week), and a village's fail until another settlement. rec: {day, size, inStock}; daily: a town where a fail stands one day (#215)
export function stands(rec, day, daily = false) {
  if (!rec || !Number.isFinite(Number(rec.day))) return false;
  const d = Number(day) - Number(rec.day);
  if (d <= 0) return true;
  if (daily && !rec.inStock) return false;
  if (rec.size === "village" && !rec.inStock) return true;
  return d < 7;
}
export const stockKey = (place, item, rarity) => [lc(place).replace(/^the\s+/, ""), lc(item), rarityOf(rarity) ?? lc(rarity)].join("|");

// ---------------------------------------------------------------- selling (Core p. 291)
// each halving of the asking price makes a buyer a step easier to find
export function buyerRarity(rarity, halvings = 0) {
  const at = RARITIES.indexOf(rarityOf(rarity));
  return at < 0 ? null : RARITIES[Math.max(0, at - Math.max(0, Math.floor(Number(halvings) || 0)))];
}
// "half" 1, "quarter" 2, "eighth" 3; a coin amount against the base price; null when it reads as neither
export function halvingsOf(asking, baseBp = null) {
  const s = lc(asking);
  if (!s || s === "base" || s === "full") return 0;
  const words = { half: 1, halved: 1, quarter: 2, eighth: 3 };
  if (words[s] !== undefined) return words[s];
  if (/^\d+$/.test(s)) return Number(s) <= 6 ? Number(s) : null;   // a bare number counts halvings; coin needs its unit
  const bp = parseCoin(asking);
  if (bp === null || !(bp > 0) || !(Number(baseBp) > 0)) return null;
  let n = 0;
  while (n < 6 && bp * 2 ** (n + 1) <= Number(baseBp) + 0.5) n++;
  return n;
}
// the base when selling is half the listed price; the asking price after the halvings
export function buyerAsk(listedBp, halvings = 0) {
  const base = Math.round(Number(listedBp) / 2);
  return { base, asking: Math.round(base / 2 ** Math.max(0, Number(halvings) || 0)) };
}

// ---------------------------------------------------------------- haggling (an Opposed Haggle Test, Core pp. 153, 291)
// sl: the PC's SL; vs: the trader's; skill, vsSkill: their Haggle (for a tie); dealmaker: the PC has the talent;
// selling: the PC sells, so the price goes up. -> {winner: pc | trader | tie, off, upTo?, text} or {error}
export function haggle({ pc = "The PC", trader = "the trader", sl, vs, skill = null, vsSkill = null, dealmaker = false, selling = false }) {
  const a = Number(sl), b = Number(vs);
  if (!Number.isFinite(a) || !Number.isFinite(b) || String(sl ?? "").trim() === "" || String(vs ?? "").trim() === "") {
    return { error: "haggle needs sl (the PC's SL) and vs (the trader's SL) from the two rolls" };
  }
  let winner = a > b ? "pc" : a < b ? "trader" : "tie", lead = "";
  if (winner === "tie") {
    const x = Number(skill), y = Number(vsSkill);
    if (Number.isFinite(x) && Number.isFinite(y) && skill !== null && vsSkill !== null && x !== y) {
      winner = x > y ? "pc" : "trader";
      lead = `Equal SL; ${winner === "pc" ? `${pc}'s Haggle ${x} beats ${y}` : `${cap(trader)}'s Haggle ${y} beats ${x}`}: `;
    } else {
      return { winner: "tie", off: 0, text: `Equal SL and no higher Haggle to break it: rule a stalemate (the listed price) or both roll again, and say which (Core p. 153).` };
    }
  }
  const by = Math.abs(a - b);
  if (winner === "trader") {
    return { winner, off: 0, text: `${lead || `${cap(trader)} wins by ${by}: `}the ${selling ? "trader's price" : "listed price"}, and the trader is wary (Core p. 291).` };
  }
  const word = selling ? "more" : "off";
  const tail = (n) => selling ? `Sell it with price: <the price plus ${n}%>.` : `Offer it with off: ${n}.`;
  if (dealmaker) {
    return { winner, off: 20, text: `${lead ? `${lead}${pc} has` : `${pc} wins by ${by} and has`} Dealmaker: 20% ${word} (Core pp. 135, 291). ${tail(20)}` };
  }
  if (by >= 6) {
    return { winner, off: 10, upTo: 20, text: `${pc} wins by ${by}, a very large win: 10% ${word}, up to 20% at your call (Core p. 291). ${tail(10)}${selling ? "" : " (or up to 20)"}` };
  }
  return { winner, off: 10, text: `${lead || `${pc} wins by ${by}: `}10% ${word} (Core p. 291). ${tail(10)}` };
}

// ---------------------------------------------------------------- fares (Core p. 262, "Travel Costs")
// in pence: per mile, per town district, or per 20 yards (a part of it counts whole)
const FARES = {
  coach: { d: 2, per: "miles", where: "inside a coach" }, "coach top": { d: 1, per: "miles", where: "on top of a coach" },
  "barge cabin": { d: 5, per: "miles", where: "in a barge's cabin" }, "barge deck": { d: 2, per: "miles", where: "on a barge's deck" },
  cab: { d: 3, per: "districts", where: "in a cab" }, ferry: { d: 1, per: "yards", lot: 20 },
};
// {by, miles | districts | yards, people?} -> {bp, what} | {error}
export function fare(a = {}) {
  const by = lc(a.by).replace(/\s+/g, " "), f = FARES[by];
  if (!f) return { error: `by is one of: ${Object.keys(FARES).join(", ")}` };
  const n = Number(a[f.per]), people = Math.max(1, Math.floor(Number(a.people ?? 1)) || 1);
  if (!(n > 0)) return { error: `a ${by} is paid by ${f.per}: give ${f.per}: <number>` };
  const word = f.per === "districts" ? "town district" : "mile", way = f.lot ? `a ferry over ${n} yards` : `${n} ${word}${n === 1 ? "" : "s"} ${f.where}`;
  return { bp: Math.ceil(n / (f.lot ?? 1)) * f.d * people, what: `${way}${people > 1 ? ` for ${people}` : ""}` };
}

// ---------------------------------------------------------------- an inn's bill (Core p. 302; #215)
const INN = { common: 10, private: 10 * SS, meal: SS, ale: 3, stables: 10 };   // pence: a night, a meal, an ale, an animal a night
const QUALITY = { poor: 0.5, fine: 2 };
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
// a number, or "2 a day" over the nights; NaN when it reads as neither
function countOf(v, nights) {
  const m = /^(\d+)(\s*(?:a|per|each)\s*(?:day|night))?$/.exec(lc(v ?? 0));
  return m ? Number(m[1]) * (m[2] ? nights : 1) : NaN;
}
// {room?, nights?, meals?, ales?, stables?: animals, quality?} and what raises food's price ({by, why} | null)
// -> {bp, living: what counts towards the week's keep, nights, what, parts: [text]} | {error}
export function innBill(a = {}, up = null) {
  const room = lc(a.room), q = a.quality ? QUALITY[lc(a.quality)] : 1;
  if (room && !["common", "private"].includes(room)) return { error: 'room is "common" or "private"' };
  if (!q) return { error: 'quality is "poor" (half) or "fine" (double); leave it out for a usual inn' };
  const nights = countOf(a.nights ?? (room || a.stables ? 1 : 0), 1), meals = countOf(a.meals, nights), ales = countOf(a.ales, nights), stables = countOf(a.stables, 1);
  if (![nights, meals, ales, stables].every(Number.isFinite)) return { error: 'nights, meals, ales and stables are numbers (meals and ales may be "2 a day")' };
  const rows = [["bed", room ? INN[room] * q : 0, nights, `${many(nights, "night")} in a ${room} room`], ["food", INN.meal * q, meals, many(meals, "meal")],
    ["food", INN.ale * q, ales, many(ales, "ale")], ["stable", INN.stables * stables, nights, `stabling for ${stables === 1 ? "an animal" : `${stables} animals`}`]]
    .filter(([, each, n]) => each * n > 0).map(([kind, each, n, words]) => {
      return { kind, words, listed: Math.round(each * n), bp: raise(each * n, kind === "food" ? up : null) };
    });
  if (!rows.length) return { error: "give room and nights, meals, ales or stables" };
  const sum = (list) => list.reduce((s, r) => s + r.bp, 0);
  return { bp: sum(rows), living: sum(rows.filter((r) => r.kind !== "stable")), nights, up: rows.some((r) => r.bp > r.listed),
    what: `${rows.map((r) => r.words).join(", ")}${a.quality ? ` at a ${lc(a.quality)} inn` : ""}`,
    parts: rows.map((r) => `${r.words} ${coinText(r.bp)}${r.bp > r.listed ? `, listed ${coinText(r.listed)}` : ""}`) };
}

// ---------------------------------------------------------------- a PC's keep (Core pp. 51, 289; #215)
// Half the Status a day, food and board included, less what the PC paid in those days for rooms, food and drink. status:
// {tier, standing}; last: the day their keep was last worked out (one after today is from before the calendar went back); paid: [{id, bp, day, nights?, used?, late?}], what they
// paid. A payment counts once; nights paid ahead carry what is left of theirs into the next count, and so does a card that
// was still unpaid at the last one (late).
// -> {days, need, paid, due, used: {id: pence counted so far}}; days 0: that time is worked out already
export const KEEP_MAX = 60;                           // the longest stretch one bill counts, in days
export function keepOf({ status, days, today, last = null, paid = [] }) {
  const from = Math.max(today - days, last !== null && last <= today ? last : -Infinity), n = Math.max(0, today - from), used = {};
  const need = Math.round(({ Gold: GC, Silver: SS, Brass: 1 }[status?.tier] ?? 0) * (Number(status?.standing) || 0) * n / 2);
  let credit = 0;
  for (const r of n ? [...paid].sort((x, y) => x.day - y.day) : []) {
    const ahead = r.day + (Number(r.nights) || 0);
    if (r.day > today || (r.day < from && ahead <= from && !r.late)) continue;
    const left = Math.max(0, r.bp - (r.used ?? 0)), take = Math.min(left, Math.max(0, need - credit));
    credit += left;
    used[r.id] = ahead > today ? (r.used ?? 0) + take : r.bp;
  }
  return { days: n, need, paid: credit, due: Math.max(0, need - credit), used };
}
// a PC's stay in a town, on their keep's record {id, day: counted up to, at, since}: time passed from the day `from` to
// today with them at `at` (null: on the road or in the wild) -> {rec: the record now, due: the days no count has taken yet, 0 under a week}
export function stayOf(k, { at, from, today }) {
  if (!at) return { rec: { ...k, at: null, since: null }, due: 0 };
  const since = k.at === at && Number.isFinite(k.since) ? Math.min(k.since, from) : from;
  const n = today - Math.max(since, k.day ?? -Infinity);
  return { rec: { ...k, at, since }, due: n >= 7 ? Math.min(n, KEEP_MAX) : 0 };
}
// a plain bill whose words say it paid for a bed, food or drink ("a week at the inn", "supper for two"), not for what
// happened there ("a fine for the brawl at the tavern", "stabling at the inn")
const LIVING = /\b(rooms?|beds?|lodgings?|meals?|breakfast|dinner|supper|food|drinks?|ales?|beers?|wine)\b|\b(nights?|days?|weeks?|stay)\b.*\b(inn|tavern)\b/i;
const NOT_LIVING = /\b(fines?|brawl\w*|damages?|broken|bribes?|passage|stabl\w*|horses?)\b/i;
export const isLiving = (what) => LIVING.test(String(what ?? "")) && !NOT_LIVING.test(String(what));

// ---------------------------------------------------------------- road tolls (Enemy in Shadows, "Road Wardens"; #215)
export const GATE_MILES = 30, TOLL_RATE = 2;          // ours: the books say a gate every 20 to 40 miles, 1 to 4 pence a leg
// {miles, people, animals?, rate?, towns?: how many, or their names} -> {bp, what, parts: [text]} | {error}
// legOf(name): what that town's gate asks a leg, in pence, or null for the road's rate
export function tolls(a = {}, legOf = () => null) {
  const num = (v) => (v === undefined || v === null || v === "" ? 0 : Number(v)), whole = (n) => Number.isInteger(n) && n >= 0;
  const miles = num(a.miles), people = num(a.people), animals = num(a.animals), rate = a.rate === undefined ? TOLL_RATE : Number(a.rate);
  const said = Array.isArray(a.towns) ? a.towns.map(String) : typeof a.towns === "string" && !/^\d+$/.test(a.towns.trim()) ? a.towns.split(/\s*,\s*|\s+and\s+/) : null;
  const names = said?.map((t) => t.trim()).filter((t) => t && !/^(?:none|no)$/i.test(t)) ?? null;
  const towns = names ? names.length : num(a.towns);
  if (!(miles >= 0) || !whole(people) || !whole(animals) || !whole(towns) || !(people + animals)) return { error: "give miles, people (how many walk or ride) and animals, towns: how many they enter, or their names" };
  if (!(rate >= 1 && rate <= 4)) return { error: "rate is 1 to 4 pennies a leg (2 when you leave it out)" };
  const legs = people * 2 + animals * 4, road = Math.floor(miles / GATE_MILES), parts = [];
  let bp = 0;
  const add = (gates, words, leg) => { const d = gates * legs * leg; bp += d; parts.push(`${words}, ${legs} legs at ${coinText(leg)}: ${coinText(d)}`); };
  if (road) add(road, `${many(road, "gate")} on ${miles} miles of road`, rate);
  if (names) for (const t of names) add(1, `${t}'s gate`, legOf(t) ?? rate);
  else if (towns) add(towns, towns === 1 ? "the town's gate" : `${towns} towns' gates`, rate);
  if (!bp) return { error: `no gate on ${miles} miles of road (one every ${GATE_MILES}), and no town entered: nothing to pay` };
  return { bp, what: `tolls for ${[people && (people === 1 ? "1 person" : `${people} people`), animals && many(animals, "animal")].filter(Boolean).join(" and ")}`, parts };
}

// ---------------------------------------------------------------- answer lines
// one item as find answers it: "Crossbow: 7 GC, Scarce, Enc 2; Damaging; Reload 2 (Core Rulebook)"
export function itemLine({ name, bp, rarity, enc = 0, qualities = [], flaws = [], pack = "", qty = 1 }) {
  const n = Number(qty) > 1 ? `${name} (${qty})` : name;
  const parts = [`${coinText(bp)}`, rarityOf(rarity) ? cap(rarityOf(rarity)) : "no Availability listed", `Enc ${Number(enc) || 0}`];
  const qf = [qualities?.length ? qualities.join(", ") : "", flaws?.length ? flaws.join(", ") : ""].filter(Boolean);
  return `${n}: ${parts.join(", ")}${qf.length ? `; ${qf.join("; ")}` : ""}${pack ? ` (${pack})` : ""}`;
}
