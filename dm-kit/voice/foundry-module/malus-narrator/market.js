// Malus Narrator: prices that move (issue #215, brief project-files/briefs/moving-prices.md): the marks and the place.
// The rules are market-engine.js (pure, tested), the lists dm-kit/foundry/market.json. The marks live on the space's DM
// Helper journal (flags.world.malusMarket), beside the shop's own store, so the sandbox has its own and a reset clears them.
// Build 2, a town's money card: the towns are dm-kit/foundry/towns.json (the owned gazetteers), the sea's ports the system's
// own trade data (Sea of Claws), and a town the DM made up, kept on the same flag (towns). The DM alone gets a card.
//   act(space, args, ctx)    the DM Helper's `market`: mark {kind, place?, what?, by?, why?, days?} | list | clear {place, kind?} or {all: true} | over |
//                            town {name?} (its card) or {name, size, wealth, makes, ruler?} (a town no book lists, made up once)
//   dropped(space, ev)       a PC's token was dropped on a travel map (travel.js): the town's card to the DM, once a stay
//   sizeAt(space, ctx), cardAt(space, names, ctx)   for dm-helper.js: the size the shop takes the place for, and the `place` answer's card
//   event(space, total, args, ctx)   the Events table was read (`downtime {op: "event"}`): a failed harvest or foul weather sets its mark
//   over(space, ctx)         an adventure ended: its harvest and weather marks are off ("" when there were none)
//   days(space, ctx)         time has come to ctx.today: what ended by the calendar, [{d, line}]
//   here(space, at, ctx), marksAt(space, here, ctx), marketData()   for shop.js: where a buyer stands and what bears on prices there
// ctx (dm-helper.js townCtx): {today: game day, dayText(day), placeName: the map's place, placeKnown: it has a place record}.
// Nothing here posts to chat, and no coin moves: shop.js puts the reason on a card, and Pay is the player's own press.
// Campaign-neutral. Tests: tools/test/market.test.mjs; in Foundry dm-kit/build-test/moving-prices/.
import * as E from "./market-engine.js";
import { helperJournalName } from "./space.js";

export const BUILD = "town cards 2027-01-02 (#215 Build 2)";
const FLAG = "malusMarket";
const OPS = 'market ops: mark {kind: "crop" | "weather" | "fair" | "dear", place?, what?: "food" | "goods", by?: 10 to 100, why?, days?} | list | clear {place, kind?} or {all: true} | over | ' +
  'town {name?} (its money card) or {name, size, wealth: 1 to 5, makes, ruler?} (a town no book lists, made up once)';
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const no = (why) => `Refused: ${why.replace(/\.$/, "")}. Nothing was changed.`;
const journalOf = (space) => globalThis.game.journal?.getName?.(helperJournalName(space)) ?? null;
// the store: {marks, towns: the towns the DM made up, asked: the unlisted places it was asked about, stay: {PC's id: the place their last drop ended at}}
const storeOf = (space) => journalOf(space)?.getFlag?.("world", FLAG) ?? {};
const marksOf = (space) => [...(storeOf(space).marks ?? [])];
async function put(space, patch) {
  const j = journalOf(space);
  if (!j) throw new Error(`no "${helperJournalName(space)}" journal`);
  await j.update({ [`flags.world.${FLAG}`]: { ...storeOf(space), ...patch } });
}
const save = (space, marks) => put(space, { marks });

// dm-kit/foundry/market.json with towns.json's rows as its `towns`, once a window; null when the lists cannot be read
// (shop.js says so: nothing is guessed). Without towns.json the prices still move; no town has a card or a rule of its own.
let DATA = null;
export async function marketData() {
  if (DATA) return DATA;
  const read = async (f) => { const r = await fetch(`worlds/${globalThis.game.world.id}/dm-helper/${f}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.json() : null; };
  try {
    const lists = await read("market.json"), towns = lists ? await read("towns.json").catch(() => null) : null;
    DATA = lists ? { ...lists, towns: Array.isArray(towns?.towns) ? towns.towns : [] } : null;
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

// ---------- a town's money card (Build 2) ----------
// the sea's ports, as the system's trade data holds them now (Sea of Claws fills it); [] when it holds none
function seaPorts() {
  const T = globalThis.game.wfrp4e?.trade, list = T?.gazetteers?.maritime;
  return (Array.isArray(list) ? list : []).map((p) => E.seaTown(p, T?.tradeData?.maritime?.cargoTypes ?? {})).filter(Boolean);
}
// a town by any name: the owned gazetteers first, then the sea's ports, then what the DM made up -> {town, listed} | null
async function townOf(space, names) {
  const book = E.findTown((await marketData())?.towns, names) ?? E.findTown(seaPorts(), names);
  if (book) return { town: book, listed: true };
  const made = E.findTown(storeOf(space).towns, names);
  return made ? { town: made, listed: false } : null;
}
// the game day as the DM Helper last gave it (a drop comes with no calendar of its own); -1 until then: every mark counts
let lastDay = -1;
const dayOf = (ctx) => { if (Number.isFinite(ctx?.today)) lastDay = ctx.today; return lastDay; };
// a printed name that is no settlement (a river, a wood, a land: the party's map keeps the patterns, party-map.json)
async function noSettlement(name) {
  let never = [];
  try { never = (await globalThis.MalusPartyMap?.loadData?.())?.never ?? []; } catch (e) { /* then every name may be one */ }
  return never.some((p) => { try { const r = new RegExp(p, "i"); return r.test(one(name)) || r.test(E.fold(name)); } catch (e) { return false; } });
}
const partyAt = (space) => Promise.resolve(globalThis.MalusTravel?.whereIs?.(space, "party")).catch(() => null);
// the card with what is dear there now. Marks count by the town's spot on the travel maps; a town the maps don't know
// has the party's spot when the party stands in it (by the travel maps, or ctx.sceneName: the map they are on), else its name alone.
async function cardOf(space, t, ctx = {}) {
  const r = await Promise.resolve(globalThis.MalusTravel?.resolvePoint?.(space, t.name)).catch(() => null), party = await partyAt(space);
  const on = r?.w && E.findTown([t], [r.name]) ? r.w : null, there = !!E.findTown([t], [party?.name, ctx.sceneName]);
  const marks = await marksAt(space, { names: [t.name, ...(t.also ?? [])], near: on ?? (there ? party?.w ?? null : null) }, { today: dayOf(ctx) });
  return E.townCard(t, marks);
}
// the town the map's place or the party stands in -> {name, size: "hamlet" ... "city" | null, shop: "village" | "town" | "city" | null} | null
// party: false asks for the named place alone (the `place` action: an inn is no city because it stands in one)
export async function sizeAt(space, ctx = {}, { party = true } = {}) {
  const hit = (ctx.placeName ? await townOf(space, [ctx.placeName]) : null) ?? (party ? await townOf(space, [(await partyAt(space))?.name]) : null);
  return hit ? { name: hit.town.name, size: E.TOWN_SIZES[hit.town.size] || null, shop: E.shopSize(hit.town) } : null;
}
export async function cardAt(space, names, ctx = {}) {
  const hit = await townOf(space, names);
  return hit ? await cardOf(space, hit.town, ctx) : null;
}
// A drop on a travel map (travel.js's event; place: the named place it landed at, or null; actorId: whose token): the town's
// card goes to the DM's next digest, once a stay: not again while that PC or another of the party is still there. A named
// place no book lists is asked about once, unless its name is no settlement's. Nothing goes to a player. -> the line | null
export async function dropped(space, ev = {}) {
  const st = storeOf(space), stay = { ...(st.stay ?? {}) }, who = String(ev.actorId ?? "party");
  const name = one(ev.place), hit = name ? await townOf(space, [name]) : null, key = E.fold(hit?.town.name ?? name) || null;
  if (key === (stay[who] ?? null)) return null;
  const held = !!key && Object.entries(stay).some(([id, k]) => id !== who && k === key);      // someone of the party is there already
  const ask = !!name && !hit && !held && !(st.asked ?? []).includes(key) && !(await noSettlement(name));
  if (key) stay[who] = key; else delete stay[who];
  await put(space, { stay, ...(ask ? { asked: [...(st.asked ?? []), key] } : {}) });
  const line = hit && !held ? `${await cardOf(space, hit.town)} ${E.CARD_USE}` : ask ? E.askTown(name) : null;
  if (line) globalThis.DMHelperWatch?.say?.(line, space === "sandbox" ? "tutorial" : "campaign");
  return line;
}
async function town(space, a, ctx) {
  const making = ["size", "wealth", "makes", "ruler"].some((k) => a[k] !== undefined && a[k] !== null && a[k] !== "");
  const name = one(a.name ?? a.place) || (making ? "" : (await partyAt(space))?.name ?? (ctx.placeKnown ? ctx.placeName : ""));
  if (!name) return no(making ? "a town you make up needs its name" : 'market town needs name: "<the town>" (the party is at no place the travel maps know)');
  const hit = await townOf(space, [name]);
  if (!making) {
    if (hit) return `${await cardOf(space, hit.town, { ...ctx, sceneName: ctx.placeName })}\n${E.CARD_USE}`;
    return `${E.askTown(name)}${seaPorts().length ? "" : " (No sea port is listed: the system's trade data holds none.)"}`;
  }
  if (hit?.listed) return no(`${hit.town.name} is a listed town (${hit.town.from}): its card stands as the book has it. market {op: "town", name: "${hit.town.name}"} shows it`);
  if (hit && !a.again) return no(`${hit.town.name} was made up before and is kept: market {op: "town", name: "${hit.town.name}"} shows it (again: true with all of it replaces what you made up)`);
  const made = E.newTown({ ...a, name });
  if (made.error) return no(made.error);
  const st = storeOf(space);
  await put(space, { towns: [...(st.towns ?? []).filter((t) => t !== hit?.town && E.fold(t.name) !== E.fold(name)), made.town], asked: (st.asked ?? []).filter((k) => k !== E.fold(name)) });
  return `Kept. ${await cardOf(space, made.town, ctx)}\nThe shop takes ${made.town.name} for a ${E.shopSize(made.town)} from now on. Its story goes on a world card; log it ([note ruling]).`;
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
  dayOf(ctx);
  const marks = marksOf(space), on = E.live(marks, ctx.today);
  if (on.length === marks.length) return [];
  await save(space, on);
  return marks.filter((m) => !on.includes(m)).map((m) => ({ d: m.until, line: E.overLine(m, ctx.dayText) }));
}

export async function act(space, a = {}, ctx = {}) {
  dayOf(ctx);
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
  if (op === "town") return await town(space, a, ctx);
  if (op === "over") return (await over(space, ctx)) || "No harvest or weather mark was on. (A fair ends by its days, a shortage by its days or clear.)";
  return OPS;
}

export function initMarket() {
  globalThis.MalusMarket = { BUILD, act, event, over, days, dropped, sizeAt, cardAt };
  console.log(`Malus DM | prices that move ready (${BUILD})`);
}
