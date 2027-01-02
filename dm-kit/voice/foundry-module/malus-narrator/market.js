// Malus Narrator: prices that move (issue #215, brief project-files/briefs/moving-prices.md): the marks and the place.
// The rules are market-engine.js (pure, tested), the lists dm-kit/foundry/market.json. The marks live on the space's DM
// Helper journal (flags.world.malusMarket), beside the shop's own store, so the sandbox has its own and a reset clears them.
//   act(space, args, ctx)    the DM Helper's `market`: mark {kind, place?, what?, by?, why?, days?} | list | clear {place, kind?} or {all: true} | over
//   event(space, total, args, ctx)   the Events table was read (`downtime {op: "event"}`): a failed harvest or foul weather sets its mark
//   over(space, ctx)         an adventure ended: its harvest and weather marks are off ("" when there were none)
//   days(space, ctx)         time has come to ctx.today: what ended by the calendar, [{d, line}]
//   here(space, at, ctx), marksAt(space, here, ctx), marketData()   for shop.js: where a buyer stands and what bears on prices there
// ctx (dm-helper.js townCtx): {today: game day, dayText(day), placeName: the map's place, placeKnown: it has a place record}.
// Nothing here posts to chat, and no coin moves: shop.js puts the reason on a card, and Pay is the player's own press.
// Campaign-neutral. Tests: tools/test/market.test.mjs; in Foundry dm-kit/build-test/moving-prices/.
import * as E from "./market-engine.js";
import { helperJournalName } from "./space.js";

export const BUILD = "prices that move 2027-01-02 (#215)";
const FLAG = "malusMarket";
const OPS = 'market ops: mark {kind: "crop" | "weather" | "fair" | "dear", place?, what?: "food" | "goods", by?: 10 to 100, why?, days?} | list | clear {place, kind?} or {all: true} | over';
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const no = (why) => `Refused: ${why.replace(/\.$/, "")}. Nothing was changed.`;
const journalOf = (space) => globalThis.game.journal?.getName?.(helperJournalName(space)) ?? null;
const marksOf = (space) => [...(journalOf(space)?.getFlag?.("world", FLAG)?.marks ?? [])];
async function save(space, marks) {
  const j = journalOf(space);
  if (!j) throw new Error(`no "${helperJournalName(space)}" journal`);
  await j.update({ [`flags.world.${FLAG}`]: { marks } });
}

// dm-kit/foundry/market.json, once a window; null when it cannot be read (shop.js says so: nothing is guessed)
let DATA = null;
export async function marketData() {
  if (DATA) return DATA;
  try {
    const r = await fetch(`worlds/${globalThis.game.world.id}/dm-helper/market.json?t=${Date.now()}`, { cache: "no-store" });
    DATA = r.ok ? await r.json() : null;
  } catch (e) { console.warn("Malus DM | market: its lists", e); }
  return DATA;
}

// ---------- the place ----------
// A place the DM named, or where someone stands -> {name: what a mark there is called | null, w: its spot on the travel maps |
// null, names, near: what it goes by and the spot prices are asked at, error?: more places than one}. place: as the DM wrote it;
// who: whose whereabouts count (a PC, else the party). A place the maps don't know (a tavern, a market square) is taken to
// stand where they are, so the town's prices hold in it.
export async function here(space, { place, who } = {}, ctx = {}) {
  const T = globalThis.MalusTravel, asked = ["here", "party"].includes(E.fold(place)) ? "" : one(place);
  const r = asked ? await Promise.resolve(T?.resolvePoint?.(space, asked)).catch(() => null) : null;
  if (r?.w) return { name: r.name ?? asked, w: r.w, names: [r.name ?? asked], near: r.w };
  let at = null;
  for (const p of [who, "party"]) at ??= p ? await Promise.resolve(T?.whereIs?.(space, p)).catch(() => null) : null;
  const stand = { names: [asked, at?.name, ctx.placeName].filter(Boolean), near: at?.w ?? null };
  if (asked) return { name: asked, w: null, ...stand, ...(/ could be: /.test(r?.error ?? "") ? { error: r.error } : {}) };
  return { name: at?.name ?? (ctx.placeKnown ? ctx.placeName : null), w: at?.w ?? null, ...stand };
}
// the marks that bear on prices there: within 20 miles on the travel maps, else by the place's name
export async function marksAt(space, at, ctx) {
  const list = E.live(marksOf(space), ctx.today);
  if (!list.length) return [];
  let ch = null;
  try { ch = await globalThis.MalusTravel?.loadChain?.(); } catch (e) { /* by name alone */ }
  return list.filter((m) => {
    const miles = ch && m.w && at.near ? globalThis.MalusTravel.geo.milesBetween(ch.maps, ch.mpp, m.w, at.near).miles : null;
    return miles !== null ? miles <= E.REACH : at.names.some((n) => E.fold(n) === E.fold(m.place));
  });
}

// ---------- the marks ----------
// -> {mark, had} | {error} | {ask: true}: nobody knows which place it is
async function setMark(space, a, ctx) {
  const made = E.newMark(a, ctx.today);
  if (made.error) return made;
  const at = await here(space, { place: a.place }, ctx);
  if (at.error) return at;
  if (!at.name) return { ask: true };
  const mark = { ...made.mark, place: at.name, w: at.w }, marks = marksOf(space), had = marks.find((m) => E.sameMark(m, mark));
  await save(space, [...marks.filter((m) => m !== had), mark]);
  return { mark, had: !!had };
}
export async function event(space, total, a, ctx) {
  const kind = E.eventKind(Number(total));
  if (!kind) return "";
  const r = await setMark(space, { kind, place: a.place }, ctx), K = E.KINDS[kind];
  if (r.mark) return `${r.had ? "That price mark stands already, once. " : ""}${E.setLine(r.mark, ctx.dayText)}`;
  return `${K.say[0].toUpperCase()}${K.say.slice(1)} makes food dear where it happened (${r.error ?? "code does not know the place"}): market {op: "mark", kind: "${kind}", place: "<the town>"} sets it in the shop.`;
}
export async function over(space, ctx) {
  const marks = marksOf(space), gone = marks.filter((m) => E.ADVENTURE.includes(m.kind));
  if (!gone.length) return "";
  await save(space, marks.filter((m) => !gone.includes(m)));
  return `Food is at its listed price again in ${[...new Set(gone.map((m) => m.place))].join(", ")} (${gone.map((m) => E.KINDS[m.kind].say).join(", ")}: until the adventure ended, Core p. 193).`;
}
export async function days(space, ctx) {
  const marks = marksOf(space), on = E.live(marks, ctx.today);
  if (on.length === marks.length) return [];
  await save(space, on);
  return marks.filter((m) => !on.includes(m)).map((m) => ({ d: m.until, line: E.overLine(m, ctx.dayText) }));
}

export async function act(space, a = {}, ctx = {}) {
  const op = E.fold(a.op || "list");
  if (op === "list") {
    const on = E.live(marksOf(space), ctx.today);
    return on.length ? ["Prices that have moved:", ...on.map((m) => E.markLine(m, ctx.dayText))].join("\n") : "No price has moved: the shops ask the listed prices.";
  }
  if (op === "mark") {
    const r = await setMark(space, a, ctx);
    if (r.ask) return no('market mark needs place: "<the town>" (the party is at no town the travel maps know)');
    if (r.error) return no(r.error);
    return `${E.setLine(r.mark, ctx.dayText)}${r.mark.w ? "" : ` ("${r.mark.place}" is not on the travel maps: it holds by that name alone.)`}` +
      `${r.mark.kind === "dear" ? ` No book gives this price, so log it: [note ruling] ${r.mark.place}: ${r.mark.what} ${r.mark.by === 100 ? "double" : `${r.mark.by}% dearer`}, ${r.mark.why}.` : ""}`;
  }
  if (op === "clear") {
    if (a.all) { const n = marksOf(space).length; await save(space, []); return `Cleared every price mark (${n}).`; }   // a new campaign
    if (!one(a.place)) return no("market clear needs place (and kind, to clear only one)");
    const marks = marksOf(space), at = await here(space, { place: a.place }, ctx), names = [a.place, at.name].map(E.fold);
    const gone = marks.filter((m) => names.includes(E.fold(m.place)) && (!a.kind || E.fold(a.kind) === m.kind));
    if (!gone.length) return no(`no price has moved in "${one(a.place)}"${a.kind ? ` by ${one(a.kind)}` : ""}`);
    await save(space, marks.filter((m) => !gone.includes(m)));
    return `Cleared in ${gone[0].place}: ${gone.map((m) => E.KINDS[m.kind].say).join(", ")}. The listed prices hold again.`;
  }
  if (op === "over") return (await over(space, ctx)) || "No harvest or weather mark was on. (A fair ends by its days, a shortage by its days or clear.)";
  return OPS;
}

export function initMarket() {
  globalThis.MalusMarket = { BUILD, act, event, over, days };
  console.log(`Malus DM | prices that move ready (${BUILD})`);
}
