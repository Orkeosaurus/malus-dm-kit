// Malus Narrator: shopping and coin, the Foundry part (2026-12-15, issue #95, brief project-files/briefs/shopping.md).
// Buying and selling run on the WFRP4e system's own market; nobody reads prices off the GM screen or does coin sums.
//   act(space, args, ctx)   the DM Helper's `shop` action (dm-helper.js hands it over, answered in the same turn):
//     find   {item, qualities?, flaws?, from?}      the owned item compendia: exact name, listed price, rarity, Enc,
//                                                   Qualities and Flaws; qualities: N / flaws: N work out a better or
//                                                   worse one (Core p. 292). Nothing found: it says so.
//     stock  {item, size?, mod?, why?, place?}      Availability and the number in stock, rolled in the open with
//                                                   Foundry's dice, speaker "The market"; one roll for an item in a place
//                                                   stands (the same day always; a week in a town or city; a village's
//                                                   fail until another settlement: Core p. 291); double: true, in a town that
//                                                   has it, rolls a failed one again at double the price (#215)
//     offer  {to, items: [{item, qty?, price?, qualities?, flaws?}], off?, trader?: "pedlar"}   the system's own item card for
//                                                   each item, whispered to the buyer's window, its price set; the buyer presses Pay
//     bill   {to, amount, for}                     the system's pay request card for what is no item (a room, a toll);
//                                                   fare: {by, miles | districts | yards, people?} instead of an amount
//                                                   works out a coach's, barge's, cab's or ferry's price (Core p. 262);
//                                                   inn: {...}, keep: days, tolls: {...} work out an inn's bill, what is left of
//                                                   a PC's cost of living, and a journey's toll gates (#215)
//     buyer  {item, size?, asking?, mod?, why?}     selling: a roll for a buyer, a step easier for each halving of the
//                                                   asking price; the base is half the listed price (Core p. 291); seller: "<PC>" counts
//                                                   the Item Qualities and Flaws on that PC's own piece (#102)
//     sale   {from, item, price}                   our own small card to the seller's window: one Sell button; pressed,
//                                                   one of the item leaves their sheet and the coin is added
//     A cart, wagon, coach or litter (#131, vehicle-own.js) is found, in stock, offered and sold like an item, though it
//     is a sheet: Pay makes it the buyer's, Sell bins it and gives its goods back.
//     haggle {pc, sl, vs, trader?, vsSkill?, selling?}   an Opposed Haggle Test's result by the book (Core p. 291,
//                                                   Dealmaker p. 135): what to put in the offer. Until tests by code's
//                                                   Build 2 (#90) reads the opposed line itself, the DM gives both SLs.
//   weeks(space, ctx)        time has passed: what a PC's week in a town comes to, as lines for the DM (#215)
//   coin(actor, bp, reason)  the "> Do: coin" line (do.js): coin a PC earned onto the sheet by the system's own credit,
//                            and a whisper to that player. Never a minus: coin leaves a sheet only by its player's click.
//   settle({user, bp, ...})  upkeep.js hands over a "Paid by" card: a bill of ours that it answers is marked paid.
// In every player's window the Haggle and Roll Availability buttons come off any posted item card (pressed freely they
// would move the price), and off an offered card in every window. When Pay lands (the item comes onto the buyer's sheet
// carrying the offer's mark) or Sell is pressed, the table GM's window tells the DM in the digest. Pay on our cards
// charges the buyer's own sheet: their token is selected first, or the click is stopped (guardPay).
// Prices that move (#215): find, offer and an inn's bill ask the price as it stands where the buyer is (market.js: a failed
// harvest, a fair, a shortage the DM called), after the list price, Qualities and Flaws and before a haggle's percent.
// Rule Zero: code never pays, buys or sells for a PC; coin leaves a sheet only by its player's own click.
// Campaign-neutral: no scene, actor or plot name here. Pure parts: shop-engine.js (tools/test/shop-engine.test.mjs);
// this file on a mock: tools/test/shop.test.mjs. PC step: dm-kit/build-test/shopping/.
import * as E from "./shop-engine.js";
import * as M from "./market-engine.js";
import { here, marksAt, marketData } from "./market.js";
import { playersOf, gmPC, isPC, isTutorialCopy, isFallen, isPlayCopy, claimUserOf } from "./party.js";
import { helperJournalName, isSandboxActor, modeOfSpace } from "./space.js";
import { windowOf } from "./tests.js";
import { setTimeout } from "./clock.js";
import { tableGM as isTable } from "./table.js";   // which window acts as the table (#135)

export const BUILD = E.BUILD;
const MOD = "malus-narrator";
const STORE = "malusShop";        // the space's DM Helper journal: {stock: [], offers: [], bills: [], keeps: [{id: a PC, day, at, since}]}
const SALES = "malusSales";       // a seller's actor: [{id, itemId, name, bp, stage, by?, at}]
const OFFER = "malusOffer";       // on an offered item's data (flags.world): {id, buyer}; the bought item carries it
const ALIAS = "The market";
const ITEM_TYPES = new Set(["weapon", "armour", "trapping", "ammunition", "container"]);
const MACHINE = { [MOD]: { machine: true } };   // a post no person typed: never forwarded to the DM as table chat
const KEEP_DAYS = 60;
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const rid = () => Math.random().toString(36).slice(2, 10);
const first = (s) => String(s ?? "").replace(/\s*\(tutorial\)\s*$/i, "").split(/\s+/)[0];
// read and set by the PC step (globalThis.MalusShop.S): test lets a GM login press Sell on a sandbox copy; forced sets
// the d100 of the next market rolls; both empty in play
const S = { build: BUILD, test: false, forced: [], log: [] };
const note = (what) => { S.log = [...S.log, { at: Date.now(), what }].slice(-60); };

// ---------------------------------------------------------------- who
const spaceOf = (actor) => (isSandboxActor(actor) ? "sandbox" : "campaign");
// a PC of this space by the name the DM wrote: the exact name, the name without "(Tutorial)", else the one first name
export function pcNamed(name, space) {
  const n = lc(name).replace(/^the\s+/, "");
  if (!n) return null;
  const pool = [...G().actors].filter((a) => a.type === "character" && !isFallen(a) && (space === "sandbox") === !!isSandboxActor(a));
  const bare = (a) => lc(a.name).replace(/\s*\(tutorial\)\s*$/, "");
  const exact = pool.find((a) => lc(a.name) === n) ?? pool.find((a) => bare(a) === n);
  if (exact) return exact;
  const byFirst = pool.filter((a) => lc(first(a.name)) === lc(first(n)));
  return byFirst.length === 1 ? byFirst[0] : null;
}
// the logins that read a PC's whispers: its players (and its sandbox copy's base's), the GM window for the PC played there
function readersOf(actor) {
  const g = G();
  const base = isTutorialCopy(actor) ? g.actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  const ids = [...playersOf(actor), ...playersOf(base)].map((u) => u.id);
  const claim = isPlayCopy(actor) ? claimUserOf(actor) : null;
  if (claim) ids.push(claim.id);
  if (base.id === gmPC()?.id) { const gm = g.users.find((u) => u.isGM && u.name !== "Claude"); if (gm) ids.push(gm.id); }
  return [...new Set(ids)];
}
// this window plays the PC (its own player; the Gamemaster window for the PC played there while its player is off), or
// the PC step's switch lets a GM login press for a sandbox copy
function mine(actor) {
  const u = G().user;
  if (!actor || u.name === "Claude" || actor.type !== "character" || isFallen(actor)) return false;
  if (S.test && u.isGM && isTutorialCopy(actor)) return true;
  if (!isPC(actor)) return false;
  if (isPlayCopy(actor)) return claimUserOf(actor)?.id === u.id;
  if (!u.isGM) return actor.testUserPermission(u, "OWNER");
  const base = isTutorialCopy(actor) ? G().actors.get(actor.getFlag("world", "tutorialOf")) : actor;
  return !!base && base.id === gmPC()?.id && !playersOf(base).some((p) => p.active);
}
// a PC whose coin is tracked (the PC step's switch adds an unplayed sandbox copy), and the login its cards go to
const tracked = (actor) => isPC(actor) || (S.test && isTutorialCopy(actor));
const cardWindow = (actor) => windowOf(actor) ?? (S.test && isTutorialCopy(actor) ? G().user : null);
function sayDM(line, mode) {
  note(line);
  try { return globalThis.DMHelperWatch?.say?.(line, mode); } catch (e) { console.warn("Malus shop | to the DM", e); }
  return null;
}

// ---------------------------------------------------------------- the store on the space's DM Helper journal
const journalOf = (space) => G().journal?.getName?.(helperJournalName(space)) ?? null;
function storeOf(space) {
  const s = journalOf(space)?.getFlag?.("world", STORE) ?? {};
  return { stock: [...(s.stock ?? [])], offers: [...(s.offers ?? [])], bills: [...(s.bills ?? [])], keeps: [...(s.keeps ?? [])] };
}
async function saveStore(space, s, today = null) {
  const j = journalOf(space);
  if (!j) return false;
  const now = Date.now();
  const keep = {
    stock: s.stock.filter((r) => today === null || !Number.isFinite(Number(r.day)) || today - r.day <= KEEP_DAYS),
    offers: s.offers.filter((o) => now - Number(o.t ?? 0) < 14 * 86400000),
    bills: s.bills.filter((b) => now - Number(b.t ?? 0) < 14 * 86400000),
  };
  // The Claude login (the ops) and the table's window (paid, settled) both write here: what the other saved since this
  // one read is kept, by id; an entry this one holds wins.
  const fresh = j.getFlag?.("world", STORE) ?? {};
  const merge = (mine, theirs, key) => { const have = new Set(mine.map((x) => x[key])); return [...mine, ...(theirs ?? []).filter((x) => !have.has(x[key]))]; };
  const out = { stock: merge(keep.stock, fresh.stock, "key"), offers: merge(keep.offers, fresh.offers, "id"), bills: merge(keep.bills, fresh.bills, "id"),
    keeps: merge(s.keeps, fresh.keeps, "id") };
  await j.update({ [`flags.world.${STORE}`]: out });     // arrays: each is replaced whole
  return true;
}

// ---------------------------------------------------------------- money
export const priceOf = (p) => Math.round((Number(p?.gc) || 0) * E.GC + (Number(p?.ss) || 0) * E.SS + (Number(p?.bp) || 0));
const priceData = (bp) => E.splitCoin(bp);
const coinValue = (i) => Number(i?.system?.coinValue?.value ?? i?.system?.coinValue ?? 0) || 0;
const qtyOf = (i) => Number(i?.system?.quantity?.value ?? 0) || 0;
export function purse(actor) {
  return [...(actor?.items ?? [])].filter((i) => i.type === "money").reduce((s, i) => s + qtyOf(i) * coinValue(i), 0);
}
// Coin onto a sheet: the system's own credit (market.creditCommand works on copies of the coin items and returns them for
// the caller to save; suppressMessage keeps its public chat card away), checked by the purse; else by the sheet's own
// Gold Crown, Silver Shilling and Brass Penny items. -> {ok, before, after, how, why?}
export async function addCoin(actor, bp) {
  const before = purse(actor);
  const want = before + bp;
  const had = new Map([...actor.items].filter((i) => i.type === "money").map((i) => [i.id, qtyOf(i)]));
  const undo = async (why) => {                  // a part-way credit is taken back: the purse is as it was, or the answer says not
    const now = [...actor.items].filter((i) => i.type === "money");
    const ups = now.filter((i) => had.has(i.id) && qtyOf(i) !== had.get(i.id)).map((i) => ({ _id: i.id, "system.quantity.value": had.get(i.id) }));
    const gone = now.filter((i) => !had.has(i.id)).map((i) => i.id);
    try { if (ups.length) await actor.updateEmbeddedDocuments("Item", ups); if (gone.length) await actor.deleteEmbeddedDocuments("Item", gone); }
    catch (e) { console.warn("Malus shop | putting the purse back", e); }
    const back = purse(actor) === before;
    return { ok: false, before, after: purse(actor), why: back ? why : `${why}; the purse could not be put back (${E.coinText(before)} -> ${E.coinText(purse(actor))})` };
  };
  const M = G().wfrp4e?.market;
  if (typeof M?.creditCommand === "function") {
    try {
      const r = await M.creditCommand(E.payString(bp), actor, { suppressMessage: true });
      const list = Array.isArray(r) ? r : r ? [r] : [];
      const ups = list.map((x) => (x?.toObject ? { _id: x.id ?? x._id, "system.quantity.value": qtyOf(x) } : x)).filter((x) => x?._id);
      if (ups.length) await actor.updateEmbeddedDocuments("Item", ups, { diff: false });
      if (purse(actor) === want) return { ok: true, before, after: want, how: "the system's credit" };
      if (purse(actor) !== before) return await undo(`the system's credit gave ${E.coinText(purse(actor) - before)}, not ${E.coinText(bp)}`);
    } catch (e) { console.warn("Malus shop | the system's credit", e); }
  }
  const coins = [...actor.items].filter((i) => i.type === "money");
  const of = (v) => coins.find((i) => coinValue(i) === v);
  const gc = of(E.GC), ss = of(E.SS), d = of(1);
  if (!gc || !ss || !d) return { ok: false, before, after: purse(actor), why: `${actor.name} has no Gold Crown, Silver Shilling and Brass Penny items on the sheet` };
  const c = E.splitCoin(bp);
  const n = { [gc.id]: c.gc, [ss.id]: c.ss, [d.id]: c.bp };
  await actor.updateEmbeddedDocuments("Item", [gc, ss, d].filter((i) => n[i.id]).map((i) => ({ _id: i.id, "system.quantity.value": qtyOf(i) + n[i.id] })));
  if (purse(actor) === want) return { ok: true, before, after: want, how: "the sheet's coin items" };
  return await undo("the purse did not add up");
}

// ---------------------------------------------------------------- the owned item compendia
let INDEX = null;
const packTitle = (p) => {
  const m = G().modules?.get?.(p.metadata?.packageName);
  const t = String(m?.title ?? (p.metadata?.packageType === "system" ? "WFRP4e system" : p.metadata?.label ?? p.collection));
  return t.replace(/^(?:WFRP4e|Warhammer Fantasy Roleplay(?: 4th Ed(?:ition|\.)?)?)\s*[-:–]\s*/i, "").trim();
};
// The item packs of the system and the WFRP4e modules installed (the modules Dustin owns), by the fields find needs.
export async function itemIndex() {
  if (INDEX) return INDEX;
  const out = [];
  for (const p of G().packs ?? []) {
    if (p.documentName !== "Item" || !/^wfrp4e/.test(String(p.metadata?.packageName ?? p.metadata?.package ?? ""))) continue;
    let idx;
    try { idx = await p.getIndex({ fields: ["system.price", "system.availability", "system.encumbrance", "system.quantity", "system.qualities", "system.flaws"] }); }
    catch (e) { console.warn("Malus shop | an item pack", p.collection, e); continue; }
    for (const e of idx) {
      if (!ITEM_TYPES.has(e.type)) continue;
      out.push({ id: e._id, pack: p.collection, from: packTitle(p), name: e.name, type: e.type, bp: priceOf(e.system?.price),
        rarity: E.rarityOf(e.system?.availability?.value ?? e.system?.availability), enc: Number(e.system?.encumbrance?.value ?? 0) || 0,
        qty: Number(e.system?.quantity?.value ?? 1) || 1, qualities: propNames(e.system?.qualities), flaws: propNames(e.system?.flaws) });
    }
  }
  return (INDEX = out);
}
function propNames(p) {
  const list = Array.isArray(p?.value) ? p.value : Array.isArray(p) ? p : [];
  const cfg = G().wfrp4e?.config ?? {};
  const all = { ...(cfg.weaponQualities ?? {}), ...(cfg.weaponFlaws ?? {}), ...(cfg.armorQualities ?? {}), ...(cfg.armorFlaws ?? {}),
    ...(cfg.itemQualities ?? {}), ...(cfg.itemFlaws ?? {}) };
  return list.map((q) => {
    const key = typeof q === "string" ? q : q?.name;
    const word = all[key] ? (G().i18n?.localize?.(all[key]) ?? all[key]) : key;
    return `${word}${q?.value ? ` ${q.value}` : ""}`;
  }).filter(Boolean);
}
const norm = (s) => lc(s).replace(/[’']/g, "'").replace(/\s+/g, " ");
// the entries a name means: exact names first, else names that start with it, else names holding every word
export async function lookUp(name, from = "") {
  const all = (await itemIndex()).filter((e) => !from || lc(e.from).includes(lc(from)) || lc(e.pack).includes(lc(from)));
  const n = norm(name);
  if (!n) return [];
  const exact = all.filter((e) => norm(e.name) === n);
  if (exact.length) return exact;
  const starts = all.filter((e) => norm(e.name).startsWith(n));
  if (starts.length) return starts;
  const words = n.split(" ").filter(Boolean);
  return all.filter((e) => words.every((w) => norm(e.name).includes(w)));
}
// a cart, a wagon, a coach or a litter by its book's sheet, told like an item (vehicle-own.js sheetFor) | null
async function vehicleFor(name) {
  const v = name && globalThis.MalusVehicle?.sheetFor ? await globalThis.MalusVehicle.sheetFor(name) : null;
  return v ? { vehicle: { pack: v.pack, id: v.id, name: v.name }, name: v.name, bp: Math.round(Number(v.gc) * E.GC), rarity: v.rarity, enc: v.enc, from: v.from, qty: 1, qualities: [], flaws: [] } : null;
}
// one entry for a name, or {error}; several exact ones with the same price and rarity count as one (Core first)
async function oneItem(a) {
  const v = await vehicleFor(a.item);
  if (v) return { hit: v };
  const hits = await lookUp(a.item, a.from);
  if (!hits.length) return { error: `no "${a.item}" in the owned books' item lists${a.from ? ` from "${a.from}"` : ""}: an item no book lists is yours to price (give price and rarity where the action takes them)` };
  const same = hits.every((h) => norm(h.name) === norm(hits[0].name) && h.bp === hits[0].bp && h.rarity === hits[0].rarity);
  if (hits.length > 1 && !same) {
    return { error: `${hits.length} items answer to "${a.item}": ${hits.slice(0, 8).map((h) => `${h.name} (${E.coinText(h.bp)}, ${h.from})`).join("; ")}${hits.length > 8 ? "; ..." : ""}. Name one exactly (from: "<book>" picks the book)` };
  }
  const core = hits.find((h) => /core/i.test(h.from)) ?? hits[0];
  return { hit: core };
}

// ---------------------------------------------------------------- prices that move (#215; market.js, market-engine.js)
// what stands on prices where `who` (a PC, else the party) is -> {town: its own rule | null, living(name): it counts towards a PC's keep,
// up(name, more?): {by, why} | null, note}
async function market(space, a, ctx, who = null) {
  const data = await marketData(), at = await here(space, { place: a.place, who }, ctx), marks = await marksAt(space, at, ctx);
  const all = [...marks, ...(/\bpedd?lar|peddler/i.test(a.trader ?? "") ? [M.PEDLAR] : [])];
  return { town: M.townRule(data, at.names), living: (name) => M.isKeep(name, data),
    up: (name, more = []) => (data ? M.highest([...all, ...more], M.classOf(name, data)) : null),
    note: !data && all.length ? "\nThe shop's food list (dm-helper/market.json) could not be read, so these are the listed prices: no price mark was used." : "" };
}
const today = (ctx) => (Number.isFinite(Number(ctx?.today)) ? Number(ctx.today) : null);
// a second try's double price (Altdorf): the roll that found it still stands
const doubled = (st, town, name, ctx) => (town && st.stock.some((r) => r.double && r.inStock && r.town === town.name && norm(r.item) === norm(name) && E.stands(r, today(ctx))) ? [M.DOUBLE] : []);

// ---------------------------------------------------------------- the open market roll (stock and buyer)
async function marketRoll(flavor) {
  const f = S.forced.length ? S.forced.shift() : null;
  const roll = await new globalThis.Roll(f !== null ? String(Number(f)) : "1d100").evaluate();
  await roll.toMessage({ speaker: { alias: ALIAS }, flavor, flags: MACHINE }, { rollMode: "publicroll" });
  return roll.total;
}
async function stockRoll(formula, flavor) {
  if (formula === null || formula === undefined) return null;
  if (/^\d+$/.test(String(formula))) return Number(formula);
  const roll = await new globalThis.Roll(String(formula)).evaluate();
  await roll.toMessage({ speaker: { alias: ALIAS }, flavor, flags: MACHINE }, { rollMode: "publicroll" });
  return roll.total;
}
const table = () => E.tableFrom(G().wfrp4e?.config?.availabilityTable) ?? E.BOOK_TABLE;
function sizeFor(a, ctx) {
  const s = E.sizeOf(a.size) ?? (a.size ? null : E.sizeOf(ctx?.placeSize));
  return s ? { size: s } : { error: a.size ? `size is village, town or city (a hamlet or farm counts as a village)` : `size needed: village, town or city${ctx?.placeName ? ` ("${ctx.placeName}" has no size on record)` : ""}` };
}
// stock and buyer share this: the item, the size, the place, one roll standing
async function availability(space, a, ctx, { buyer = false } = {}) {
  const f = await oneItem(a);
  if (f.error && !(E.rarityOf(a.rarity) && a.item)) return f.error;
  const it = f.hit ?? { name: String(a.item), bp: E.parseCoin(a.price) ?? 0, rarity: E.rarityOf(a.rarity), from: "" };
  const z = sizeFor(a, ctx);
  if (z.error) return `${buyer ? "buyer" : "stock"} needs ${z.error}`;
  const bad = E.checkMod(a.mod);
  if (bad) return bad;
  const mod = Number(a.mod ?? 0);
  const made = E.craft({ bp: it.bp, rarity: it.rarity, qualities: a.qualities, flaws: a.flaws });
  if (!made.rarity) return `${it.name} has no Availability in the book: not sold on the market (yours to rule)`;
  let rarity = made.rarity, head = made.note ? `${made.note}. ` : "", h = 0, ask = null;
  if (buyer) {
    h = E.halvingsOf(a.asking ?? "", Math.round(made.bp / 2));
    if (h === null) return 'asking is "half", "quarter", "eighth" or a coin amount below the base (half the listed price)';
    ask = E.buyerAsk(made.bp, h);
    rarity = E.buyerRarity(made.rarity, h);
    head += `Selling ${it.name} (listed ${E.coinText(made.bp)}): the base is half, ${E.coinText(ask.base)} (Core p. 291)` +
      (h ? `; asking ${E.coinText(ask.asking)}, halved ${h === 1 ? "once" : `${h} times`}, makes a buyer ${rarity[0].toUpperCase() + rarity.slice(1)}.` : ".") + " ";
  }
  const place = String(a.place ?? ctx?.placeName ?? "here");
  const key = (buyer ? `buyer:${h}|` : "") + E.stockKey(place, it.name, rarity);
  const town = buyer ? null : (await market(space, a, ctx)).town, st = storeOf(space), day = today(ctx);
  const old = st.stock.find((r) => r.key === key), daily = town?.retry === "day" ? `${town.name}'s own rule: ${town.from}` : "";
  const twice = !buyer && !!a.double;
  if (twice) {                                      // a failed roll of today again, at double the price, one a day (#215)
    if (!town?.double) return "double is a town's own rule, and no book you own gives it to this place: a failed roll stands (Core p. 291)";
    if (!old || old.inStock || old.day !== day || day === null) return `double rolls a failed stock again on the day it failed (${town.from}): roll stock {item: "${it.name}"} first`;
    const had = st.stock.find((r) => r.town === town.name && r.twice === day);
    if (had) return `Only one failed roll a day may be tried again at double the price in ${town.name} (${town.from}): today's was ${had.item}`;
  } else if (old && day !== null && E.stands(old, day, !!daily)) {
    return `${head}${old.text} (Rolled on ${old.date ?? `day ${old.day}`}: that roll stands for ${place}; Core p. 291.)`.trim();
  }
  const c = E.chanceOf(table(), z.size, rarity, mod, town?.exotic);
  let roll = null, stock = c.stock;
  if (!c.auto) roll = await marketRoll(`${buyer ? `A buyer for ${it.name}` : `Availability: ${it.name}`} (${rarity}) in a ${z.size}, ${c.chance}%${twice ? ", at double the price" : ""}`);
  const okRoll = c.auto === "in" || (roll !== null && roll <= c.chance);
  if (!buyer && okRoll && stock !== null && stock !== undefined && c.stock !== "0") stock = await stockRoll(c.stock, `In stock: ${it.name}`);
  const r = E.stockResult({ item: it.name, rarity, size: z.size, chance: c.chance, base: c.base, mod, why: a.why, roll, stock, auto: c.auto, buyer, daily });
  st.stock = st.stock.filter((x) => x.key !== key);
  if (twice && r.inStock) r.text += ` At double the price (${town.from}): the offer charges it.`;
  st.stock.push({ key, day, date: ctx?.dateText ?? null, size: z.size, inStock: r.inStock, text: r.text, t: Date.now(),
    ...(town ? { town: town.name, item: it.name } : {}), ...(twice ? { twice: day, double: true } : {}) });
  await saveStore(space, st, day);
  const next = buyer ? (r.inStock ? ` Then sale {from, item: "${it.name}", price: "<the agreed price>"}; a Fence or Merchant who spends time on Gossip may find up to 80% of the listed price (your call, Core p. 291).` : "")
    : (r.inStock ? ` Then offer {to, items: [{item: "${it.name}"}]}${rarity !== "common" ? " (haggle first if the player wants to)" : ""}.` : "");
  return `${head}${r.text}${next}`.trim();
}

// ---------------------------------------------------------------- the ops
async function find(space, a, ctx) {
  if (!a.item) return 'find needs item: "<name>"';
  const craft = globalThis.MalusSky?.sheetFor ? await globalThis.MalusSky.sheetFor(a.item) : null;   // a skycraft (#111 Build 3)
  if (craft) return `${craft.name}: a Dwarf skycraft, ${E.coinText(Math.round(Number(craft.gc) * E.GC))} (the Dwarfs book; Exotic). Only a Dwarf buys one: offer {to: "<Dwarf PC>", item: "${craft.name}"} posts its pay card.`;
  const v = await vehicleFor(a.item);
  const hits = v ? [v] : await lookUp(a.item, a.from);
  if (!hits.length) {
    const n = (await itemIndex()).length;
    return `No "${a.item}" in the owned books' item lists (${n} items searched${a.from ? `, from "${a.from}"` : ""}). Never give it a listed thing's price; an item no book lists is yours to price.`;
  }
  const mk = await market(space, a, ctx), st = storeOf(space);
  const line = (h) => E.itemLine({ name: h.name, bp: h.bp, rarity: h.rarity, enc: h.enc, qualities: h.qualities, flaws: h.flaws, pack: h.from, qty: h.qty });
  const extra = (h) => {
    const m = E.craft({ bp: h.bp, rarity: h.rarity, qualities: a.qualities, flaws: a.flaws }), up = mk.up(h.name, doubled(st, mk.town, h.name, ctx));
    const now = up ? `\n  Here now ${E.coinText(M.raise(m.bp, up))}, listed ${E.coinText(m.bp)}: ${up.why}. The offer asks it by itself.` : "";
    if (!m.note) return now;
    return `\n  With ${m.note.replace(/ \(Core.*$/, "")}: ${E.coinText(m.bp)}, ${m.rarity ? m.rarity[0].toUpperCase() + m.rarity.slice(1) : "no Availability"} (Core p. 292).${now}`;
  };
  if (hits.length === 1) return `${line(hits[0])}${extra(hits[0])}${mk.note}`;
  return `${hits.length} items answer to "${a.item}"${hits.length > 10 ? " (the first 10)" : ""}:\n` +
    hits.slice(0, 10).map((h) => `- ${line(h)}${extra(h)}`).join("\n") + mk.note;
}

const QUALITY_WORDS = () => ({ ...(G().wfrp4e?.config?.itemQualities ?? {}) });
const FLAW_WORDS = () => ({ ...(G().wfrp4e?.config?.itemFlaws ?? {}) });
// "fine", "Durable" -> the system's key, or null
function propKey(word, table) {
  const w = lc(word);
  for (const [k, v] of Object.entries(table)) if (lc(k) === w || lc(G().i18n?.localize?.(v) ?? v) === w) return k;
  return null;
}
// The system's item card (WFRP4e 10.1.2: Item#postItem hands its second argument to the ITEM's data and creates the
// message itself, public, with no speaker; PC step 12-15). So the card is made by the system's own model, and the
// message is given our whisper, speaker, flavour and flags as it is created (preCreateChatMessage, matched by the offer
// mark on its item). The model's create does not wait for its own ChatMessage.create (PC step 2, 12-15), so the hook
// stays on until the card is in the chat. A card that still came out unwhispered is taken back at once. -> "ok" or why not
async function postCard(data, id, msg) {
  const g = G(), H = globalThis.Hooks;
  const ours = (doc) => doc?.type === "item" && doc?.system?.itemData?.flags?.world?.[OFFER]?.id === id;
  const hook = H.on("preCreateChatMessage", (doc) => { if (ours(doc)) doc.updateSource(msg); });
  let m = null;
  try {
    try {
      const item = new globalThis.Item.implementation(data);
      const Model = globalThis.CONFIG?.ChatMessage?.dataModels?.item;
      if (typeof Model?.create === "function") await Model.create(item, 1);
      else await item.postItem(1);
    } catch (e) {
      console.error("Malus shop | the item card", e);
      return `the system's item card could not be posted (${e?.message ?? e})`;
    }
    for (let i = 0; i < 20 && !m; i++) {
      m = [...(g.messages?.contents ?? [])].reverse().find(ours) ?? null;
      if (!m) await new Promise((r) => setTimeout(r, 150));
    }
  } finally { H.off("preCreateChatMessage", hook); }
  if (!m) return "the system's item card did not appear in the chat";
  const w = [...(m.whisper ?? [])];
  if (!msg.whisper.every((u) => w.includes(u)) || !m.flags?.world?.malusOfferCard) {
    try { await m.delete(); } catch (e) { console.warn("Malus shop | taking back an open card", e); }
    return "the system's item card came out to everyone, so it was taken back; nothing was offered";
  }
  return "ok";
}
// what the DM reads beside a price: what was listed, why it moved, what a haggle took off it
function whyPrice({ listed, asked, up, off, exact }) {
  if (exact) return up ? ` (the price you gave; listed ${E.coinText(listed)}, and the price mark was not used: ${E.coinText(asked)}, ${up.why})` : "";
  const cut = off ? `${E.coinText(asked)} less ${off}%` : "", moved = up ? `listed ${E.coinText(listed)}: ${up.why}` : "";
  return cut || moved ? ` (${[cut, moved].filter(Boolean).join("; ")})` : "";
}
const upLine = (up) => (up ? ` The price is up: ${up.why}.` : "");      // what the buyer reads on the card
async function offer(space, a, ctx) {
  const buyer = pcNamed(a.to, space);
  if (!buyer) return `offer needs to: a PC of the ${space}${a.to ? ` (no "${a.to}")` : ""}`;
  if (!tracked(buyer)) return `${buyer.name} is no player's character: coin is tracked for PCs only`;
  const list = Array.isArray(a.items) ? a.items : a.item ? [{ item: a.item, qty: a.qty, price: a.price, qualities: a.qualities, flaws: a.flaws }] : [];
  if (!list.length) return 'offer needs items: [{item: "<name>", qty?, price?, qualities?, flaws?}]';
  if (a.off !== undefined && E.checkOff(a.off)) return E.checkOff(a.off);
  const user = cardWindow(buyer);
  if (!user) return `No player of ${buyer.name} is in the game, so no card was posted. Offer again when they are on.`;
  const out = [], mk = await market(space, a, ctx, buyer.name), st = storeOf(space);
  for (const x of list) {
    // a Dwarf skycraft (mounts #111 Build 3): no item list has it, its Dwarfs sheet does; a pay card, only for a Dwarf
    const craft = globalThis.MalusSky?.sheetFor ? await globalThis.MalusSky.sheetFor(x.item) : null;
    if (craft) { out.push(await craftBill(st, buyer, user, craft, x)); continue; }
    const f = await oneItem({ item: x.item, from: x.from });
    if (f.error) { out.push(`${x.item}: ${f.error}`); continue; }
    const it = f.hit;
    const up = mk.up(it.name, doubled(st, mk.town, it.name, ctx));
    if (it.vehicle) { out.push(await vehicleBill(st, buyer, user, it, x, a.off ?? 0, up)); continue; }
    const doc = await G().packs.get(it.pack)?.getDocument?.(it.id);
    if (!doc) { out.push(`${it.name}: could not be loaded from ${it.from}`); continue; }
    const data = doc.toObject();
    delete data._id;
    const qs = [].concat(x.qualities ?? []).filter((q) => typeof q === "string" && q.trim());
    const fs = [].concat(x.flaws ?? []).filter((q) => typeof q === "string" && q.trim());
    if ((x.qualities && !qs.length && Number(x.qualities)) || (x.flaws && !fs.length && Number(x.flaws))) {
      out.push(`${it.name}: name the Item Qualities or Flaws (qualities: ["fine"]), so the card's item has them`); continue;
    }
    const qk = qs.map((q) => propKey(q, QUALITY_WORDS())), fk = fs.map((q) => propKey(q, FLAW_WORDS()));
    if (qk.includes(null) || fk.includes(null)) { out.push(`${it.name}: "${[...qs, ...fs][[...qk, ...fk].indexOf(null)]}" is no Item Quality or Flaw of the system`); continue; }
    if ((qk.length && !Array.isArray(data.system?.qualities?.value)) || (fk.length && !Array.isArray(data.system?.flaws?.value))) {
      out.push(`${it.name}: this kind of item holds no Item Qualities or Flaws in the system`); continue;
    }
    for (const k of qk) data.system.qualities.value.push({ name: k, value: null });
    for (const k of fk) data.system.flaws.value.push({ name: k, value: null });
    const made = E.craft({ bp: it.bp, rarity: it.rarity, qualities: qk.length, flaws: fk.length });
    const n = Math.max(1, Math.floor(Number(x.qty ?? 1) || 1));
    const listed = made.bp * n, asked = M.raise(listed, up);
    const exact = x.price !== undefined ? E.parseCoin(x.price) : null;
    if (x.price !== undefined && exact === null) { out.push(`${it.name}: price needs coin, like "6 GC 6/-" or "12ss"`); continue; }
    const bp = exact ?? E.offPrice(asked, a.off ?? 0);
    if (!(bp > 0)) { out.push(`${it.name}: no price in the book; give price`); continue; }
    const id = rid();
    data.system.price = priceData(bp);
    if (data.system.quantity && typeof data.system.quantity === "object") data.system.quantity.value = (Number(it.qty) || 1) * n;
    data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), [OFFER]: { id, buyer: buyer.id } } };
    const label = `${it.name}${n > 1 || it.qty > 1 ? ` (${(Number(it.qty) || 1) * n})` : ""}`;
    const why = whyPrice({ listed, asked, up, off: a.off, exact: exact !== null });
    const to = [...new Set([user.id, ...readersOf(buyer)])];
    const posted = await postCard(data, id, { whisper: to, speaker: { alias: ALIAS }, flavor: `For ${first(buyer.name)}${exact === null && up ? `.${upLine(up)}` : ""}`,
      flags: { world: { malusOfferCard: { id, buyer: buyer.id } } } });
    if (posted !== "ok") { out.push(`${it.name}: ${posted}`); continue; }
    st.offers.push({ id, buyer: buyer.id, who: buyer.name, name: it.name, label, bp, t: Date.now(), paid: false, day: today(ctx), living: mk.living(it.name) ? bp : 0 });
    out.push(`${first(buyer.name)}'s card: ${label} for ${E.coinText(bp)}${why}${made.note ? `, ${made.note.replace(/ \(Core.*$/, "")}` : ""}.`);
  }
  await saveStore(space, st);
  const posted = out.filter((l) => /card: /.test(l)).length;
  return `${out.join("\n")}${posted ? `\nWhispered to ${user.name}${user.isGM ? " (the Gamemaster window, where they play)" : ""}. Pay is the player's own press; your digest says when it lands. Never take the coin yourself.` : ""}${mk.note}`;
}

// a skycraft's pay card: the Dwarfs sheet's price (the book's table where the sheet has none), or the DM's price. Paid,
// upkeep.js hands the bill to the sky code, which makes the craft (sky.js paid). -> the DM's line
async function craftBill(st, pc, user, c, x) {
  const L = globalThis.MalusSky.lines;
  if (!globalThis.MalusSky.isDwarf(pc)) return L.notDwarf(pc.name, c.name);
  const exact = x.price !== undefined ? E.parseCoin(x.price) : null;
  if (x.price !== undefined && exact === null) return `${c.name}: price needs coin, like "250 GC"`;
  const bp = exact ?? Math.round(Number(c.gc) * E.GC);
  if (!(bp > 0)) return `${c.name}: its sheet gives no price; give price`;
  const no = await payCard(st, pc, user, bp, c.name, { for: `a ${c.name}`, sky: { pack: c.pack, id: c.id, name: c.name } });
  return no || L.billed(pc.name, c.name, E.coinText(bp), user.name);
}
// the same for a cart, a wagon, a coach (#131): anyone buys one, at the book's price or the DM's
async function vehicleBill(st, pc, user, it, x, off, up) {
  const exact = x.price !== undefined ? E.parseCoin(x.price) : null;
  if (x.price !== undefined && exact === null) return `${it.name}: price needs coin, like "75 GC"`;
  const asked = M.raise(it.bp, up), bp = exact ?? E.offPrice(asked, off), n = Math.max(1, Math.floor(Number(x.qty ?? 1) || 1));
  if (n > 4) return `${it.name}: 4 at a time at most, one pay card each`;
  for (let i = 0; i < n; i++) {
    const no = await payCard(st, pc, user, bp, it.name, { for: `a ${it.name}`, vehicle: it.vehicle, ...(exact === null && up ? { card: `${it.name}.${upLine(up)}` } : {}) });
    if (no) return i ? `${no} (${i} of the ${n} cards went out)` : no;
  }
  return `${first(pc.name)}'s pay card: ${it.name} for ${E.coinText(bp)}${whyPrice({ listed: it.bp, asked, up, off, exact: exact !== null })}${n > 1 ? `, ${n} of them, a card each` : ""}, whispered to ${user.name}. Paid, its sheet is made, ${first(pc.name)}'s own, beside them on a map outdoors. Its animals are bought as animals.`;
}
// the system's own pay request card for a bill of ours, and the bill on our list (the caller saves the store): paid, it
// comes back from settle() with what `more` says. card: what the card reads, where that is more than what it pays for.
// -> "" | why no card was posted
async function payCard(st, pc, user, bp, product, { card = "", ...more } = {}) {
  const PayMsg = globalThis.CONFIG?.ChatMessage?.dataModels?.pay;
  if (!PayMsg?.createPayMessage) return "the WFRP4e pay request card isn't available in this system version";
  const id = rid();
  try { await PayMsg.createPayMessage(E.payString(bp), { product, player: user.name }, { ...(card ? { flavor: `For: ${esc(card)}` } : {}), flags: { world: { malusBill: { id, bp, actor: pc.id } } } }); }
  catch (e) { console.error("Malus shop | a pay card", e); return `the system's pay card could not be posted (${e?.message ?? e}); no bill is open`; }
  st.bills.push({ id, user: user.id, payer: pc.name, actor: pc.id, bp, for: product, t: Date.now(), paid: false, ...more });
  return "";
}

// ---------- what a bill asks, worked out: {bp, what it pays for, card?: the card's words, tail: for the DM, living?, nights?} | {error}
async function innCard(space, pc, a, ctx) {
  const mk = await market(space, a, ctx, pc.name), up = mk.up("Meal, inn"), b = E.innBill(a.inn, up);
  if (b.error) return { error: `bill's inn: ${b.error}` };
  return { ...b, card: `${b.what}.${b.up ? ` Food and drink are dear: ${up.why}.` : ""}`,
    tail: ` ${b.parts.join("; ")}${b.up ? ` (${up.why})` : ""} (Core p. 302).${b.living ? " It counts towards the week's keep." : ""}${mk.note}` };
}
async function tollCard(a) {
  const data = await marketData(), b = E.tolls(a.tolls, (name) => M.townRule(data, [name])?.leg ?? null);
  if (b.error) return { error: `bill's tolls: ${b.error}` };
  const own = (data?.towns ?? []).filter((t) => t.rule?.leg).map((t) => t.name);      // towns.json's rows (#215 Build 2)
  return { ...b, card: `${b.what}: ${b.parts.join("; ")}`,
    tail: ` ${b.parts.join("; ")}.${Number(a.tolls.towns) > 0 && own.length ? ` (A gate with a price of its own, ${own.join(", ")}, is asked when towns names it.)` : ""}` };
}
function plainBill(a) {
  const f = a.fare ? E.fare(a.fare) : null;
  if (f?.error) return { error: `bill's fare: ${f.error}` };
  const bp = f ? f.bp : E.parseCoin(a.amount), what = String(a.for ?? f?.what ?? "").trim(), living = !f && E.isLiving(what) ? bp : 0;
  if (!(bp > 0)) return { error: 'bill needs amount: coin, like "3ss" or "1 GC 4/-" (or inn, keep, tolls or fare, which work it out)' };
  if (!what) return { error: 'bill needs for: what it pays for ("a week at the inn")' };
  return { bp, what, living, tail: f ? " (The book's price, Core p. 262, a loose guide: a faster one twice that, a slower one as little as half: give amount instead.)"
    : living ? " It counts towards the week's keep." : "" };
}
// a PC's keep for so many days (Core pp. 51, 289): what is left once what they paid for a bed, food and drink is counted
// -> the same, with kept(), which writes down what was counted; done: the answer, when there is nothing to ask
const keepRec = (st, pc) => st.keeps.find((k) => k.id === pc.id) ?? { id: pc.id, day: null };
const putKeep = (st, rec) => { st.keeps = [...st.keeps.filter((k) => k.id !== rec.id), rec]; };
function keepBill(st, pc, a, ctx) {
  const days = Number(a.keep), day = today(ctx), status = ctx?.statusOf?.(pc), name = first(pc.name);
  if (!(Number.isInteger(days) && days > 0 && days <= E.KEEP_MAX)) return { error: "bill's keep: the days to count, like keep: 7" };
  if (day === null) return { error: "bill's keep: the calendar's day could not be read" };
  if (!status) return { error: `${pc.name} has no Status on the sheet (Career > Status)` };
  const ate = [...st.offers, ...st.bills].filter((x) => (x.buyer ?? x.actor) === pc.id && x.living > 0 && Number.isFinite(x.day));
  const r = E.keepOf({ status, days, today: day, last: keepRec(st, pc).day ?? null, paid: ate.filter((x) => x.paid).map((x) => ({ id: x.id, bp: x.living, day: x.day, nights: x.nights, used: x.used, late: x.late })) });
  if (!r.days) return { done: `${name}'s keep is worked out up to today already: nothing more to ask.` };
  const what = r.days === 1 ? "a day's keep" : `${r.days} days' keep`, open = ate.filter((x) => !x.paid && x.day >= day - r.days);
  const tail = ` ${name}: ${what}${r.days < days ? " since it was last worked out" : ""} at ${status.tier} ${status.standing} (half the Status a day, Core p. 289): ${E.coinText(r.need)}. ` +
    `Paid for rooms, food and drink in that time: ${E.coinText(r.paid)}.${open.length ? ` Not counted until it is paid: ${open.map((x) => `${x.label ?? x.for} (${E.coinText(x.bp)})`).join(", ")}.` : ""}`;
  const kept = () => {
    for (const k of ["offers", "bills"]) st[k] = st[k].map((x) => (x.id in r.used ? { ...x, used: r.used[x.id] } : open.some((o) => o.id === x.id) ? { ...x, late: true } : x));
    putKeep(st, { ...keepRec(st, pc), day });
  };
  return { bp: r.due, need: r.need, paid: r.paid, what, card: `${what} in town${r.paid ? `, less ${E.coinText(r.paid)} you paid for rooms, food and drink` : ""}`, tail, kept,
    ...(r.due ? {} : { done: `${tail.trim()} Nothing is left to ask, so no card was posted: say so and ask for nothing.` }) };
}
// Time has passed from the day ctx.from to ctx.today (dm-helper.js `pass`, or a hand on the calendar), and the DM forgets a
// week's keep when nothing names it. Each PC a week or more in a town since the last count: all of it paid for already, it is counted
// here; something left, the bill to send. ctx.pcs: the space's PCs; ctx.wild: food is being counted, so they are where none is sold.
// Nothing is posted and no coin moves. -> [line for the DM]
async function weeks(space, ctx) {
  const day = today(ctx), from = Number(ctx?.from), at = new Map(), lines = [];
  if (day === null || !(from < day)) return lines;
  const known = { ...ctx, placeKnown: ctx.placeKnown && !!E.sizeOf(ctx.placeSize) };      // a place record with a size is a settlement's
  for (const pc of (ctx.pcs ?? []).filter(tracked)) at.set(pc, ctx.wild ? null : (await here(space, { who: pc.name }, known)).name);
  const st = storeOf(space), was = JSON.stringify(st);
  for (const [pc, town] of at) {
    const { rec, due } = E.stayOf(keepRec(st, pc), { at: town, from, today: day });
    if (rec.at || st.keeps.some((k) => k.id === pc.id)) putKeep(st, rec);
    const b = due && cardWindow(pc) ? keepBill(st, pc, { keep: due }, ctx) : null, name = first(pc.name);
    if (!b || b.error || !b.need) continue;
    if (b.bp) lines.push(`Keep: ${name} owes ${E.coinText(b.bp)} for ${due} days in ${town} (${E.coinText(b.need)}${b.paid ? `, less ${E.coinText(b.paid)} paid for rooms, food and drink` : ""}). ` +
      `Send the bill with your answer: {action: "shop", op: "bill", to: "${name}", keep: ${due}}. (Not for days on the road or in the wild.)`);
    else {
      b.kept();
      lines.push(`Keep: ${name}'s ${due} days in ${town} come to ${E.coinText(b.need)}, all of it covered by the rooms, food and drink already paid for. ` +
        "It is counted: send no bill, and tell the player in a word that nothing more is owed.");
    }
  }
  if (JSON.stringify(st) !== was) await saveStore(space, st);
  return lines;
}
async function bill(space, a, ctx) {
  const pc = pcNamed(a.to, space);
  if (!pc) return `bill needs to: a PC of the ${space}${a.to ? ` (no "${a.to}")` : ""}`;
  if (!tracked(pc)) return `${pc.name} is no player's character: coin is tracked for PCs only`;
  const two = ["inn", "keep", "tolls"].filter((k) => a[k] !== undefined);
  if (two.length > 1) return `bill is for one thing at a time (${two.join(", ")}): send a bill for each`;
  const worked = a.inn ? await innCard(space, pc, a, ctx) : a.tolls ? await tollCard(a) : a.keep === undefined ? plainBill(a) : null;
  const st = storeOf(space), b = worked ?? keepBill(st, pc, a, ctx);       // read after the waits: a Pay may have landed meanwhile
  if (b.error) return b.error;
  if (b.done) {
    if (b.kept) { b.kept(); await saveStore(space, st); }
    return b.done;
  }
  const user = cardWindow(pc);
  if (!user) return `No player of ${pc.name} is in the game, so no pay card was posted. Ask again when they are on.`;
  const no = await payCard(st, pc, user, b.bp, b.what, { card: b.card, day: today(ctx), living: b.living ?? 0, ...(b.nights ? { nights: b.nights } : {}) });
  if (no) return no;
  b.kept?.();
  await saveStore(space, st);
  return `Pay card for ${E.coinText(b.bp)} ("${b.what}") whispered to ${user.name}${user.isGM ? " (the Gamemaster window, where they play)" : ""}. ` +
    `When they press Pay your digest says so. Never take the coin yourself.${b.tail}`;
}

async function sale(space, a) {
  const pc = pcNamed(a.from, space);
  if (!pc) return `sale needs from: a PC of the ${space}${a.from ? ` (no "${a.from}")` : ""}`;
  if (!tracked(pc)) return `${pc.name} is no player's character: coin is tracked for PCs only`;
  const n = norm(a.item);
  if (!n) return 'sale needs item: the thing on the seller\'s sheet';
  const items = [...pc.items].filter((i) => i.type !== "money" && ITEM_TYPES.has(i.type));
  const exact = items.filter((i) => norm(i.name) === n);
  const hits = exact.length ? exact : items.filter((i) => norm(i.name).startsWith(n));
  const v = hits.length ? null : globalThis.MalusVehicle?.forSale?.(pc, a.item) ?? null;   // a cart, a wagon of theirs (#131)
  if (!hits.length && !v) return `${pc.name} has no "${a.item}" on the sheet`;
  if (new Set(hits.map((i) => i.name)).size > 1) return `${hits.length} things on ${pc.name}'s sheet answer to "${a.item}": ${hits.map((i) => i.name).join(", ")}. Name one exactly`;
  const bp = E.parseCoin(a.price);
  if (!(bp > 0)) return 'sale needs price: the agreed price, like "12/-"';
  const user = cardWindow(pc);
  if (!user) return `No player of ${pc.name} is in the game, so no card was posted. Ask again when they are on.`;
  const it = v ?? hits[0], id = rid();
  const list = [...(pc.getFlag("world", SALES) ?? [])].filter((s) => s.stage === "open" || Date.now() - Number(s.at ?? 0) < 7 * 86400000);
  list.push({ id, ...(v ? { vehicle: v.id } : { itemId: it.id }), name: it.name, bp, stage: "open", at: Date.now() });
  await pc.update({ [`flags.world.${SALES}`]: list });
  await globalThis.ChatMessage.create({ content: saleHtml(pc, list.at(-1)), speaker: { alias: ALIAS }, whisper: [...new Set([user.id, ...readersOf(pc)])],
    flags: { [MOD]: { machine: true, saleCard: { actor: pc.id, id } } } });
  // a looted piece carries its Flaws (#102): the DM's price should be the one buyer {item, seller} gave, each Flaw halving it
  const fl = itemFlawsOf(it);
  const flawNote = fl.length ? ` It carries ${fl.map((k) => k[0].toUpperCase() + k.slice(1)).join(" and ")}: each Flaw halves the price (Core p. 292), as buyer {item, seller: "${first(pc.name)}"} counts it.` : "";
  if (v) return `${first(pc.name)}'s Sell card: ${it.name} for ${E.coinText(bp)}, whispered to ${user.name}. Nothing changes until they press Sell; then what is on it goes back to ${first(pc.name)} and its sheet goes to the Build bin. Its team stays theirs.`;
  return `${first(pc.name)}'s Sell card: ${it.name} for ${E.coinText(bp)}, whispered to ${user.name}. Nothing leaves the sheet until they press Sell; your digest says when they do.${flawNote}`;
}
function saleHtml(actor, s, { can = false } = {}) {
  if (!s) return `<div class="malus-sale"><p><i>This sale is closed.</i></p></div>`;
  if (s.stage === "sold") return `<div class="malus-sale"><p><b>Sold:</b> ${esc(s.name)} for ${esc(E.coinText(s.bp))}.</p></div>`;
  return `<div class="malus-sale"><p><b>Sell:</b> ${esc(s.name)} for ${esc(E.coinText(s.bp))}</p>` +
    `<p>Press Sell and ${s.vehicle ? `${esc(s.name)} is the buyer's: what is on it goes back to ${esc(first(actor.name))}'s sheet, its animals stay,` : `one ${esc(s.name)} leaves ${esc(first(actor.name))}'s sheet`} and the coin goes into the purse.</p>` +
    `<button type="button" data-malus-sale="${esc(s.id)}"${can ? "" : " disabled"}>Sell</button></div>`;
}
// the seller's own press, in their window: the coin in, one of the thing out, the card closed
export async function pressSell(actor, id) {
  if (!mine(actor)) return `refused: only ${first(actor?.name)}'s own player sells their things`;
  const list = [...(actor.getFlag("world", SALES) ?? [])];
  const s = list.find((x) => x.id === id);
  if (!s || s.stage !== "open") return "failed: this sale is closed";
  if (s.vehicle) {   // a sheet of its own: the coin in, then the table's window hands it over (onActor)
    if (list.some((x) => x.vehicle === s.vehicle && x.stage === "sold") || !globalThis.MalusVehicle?.vehiclesOf?.(actor)?.some((a) => a.id === s.vehicle)) return `failed: ${s.name} is no longer theirs to sell`;
    const r = await addCoin(actor, s.bp);
    return r.ok ? closeSale(actor, s, list) : `failed: ${r.why ?? "the coin could not be added"}`;
  }
  const item = actor.items.get(s.itemId) ?? [...actor.items].find((i) => norm(i.name) === norm(s.name));
  if (!item) return `failed: ${s.name} is no longer on the sheet`;
  const snap = item.toObject();
  const q = qtyOf(item);
  if (q > 1) await item.update({ "system.quantity.value": q - 1 });
  else await item.delete();
  const r = await addCoin(actor, s.bp);
  if (!r.ok) {                                   // the coin did not go in: put the thing back as it was
    if (q > 1) await item.update({ "system.quantity.value": q }).catch(() => {});
    else await actor.createEmbeddedDocuments("Item", [snap], { keepId: true }).catch(() => {});
    return `failed: ${r.why ?? "the coin could not be added"}`;
  }
  return closeSale(actor, s, list);
}
async function closeSale(actor, s, list) {
  s.stage = "sold"; s.by = G().user.id; s.done = Date.now();
  await actor.update({ [`flags.world.${SALES}`]: list });
  return "ok";
}

async function haggleOp(space, a) {
  const pc = pcNamed(a.pc ?? a.to ?? a.from, space);
  if (!pc) return `haggle needs pc: the PC who haggled${a.pc ? ` (no "${a.pc}")` : ""}`;
  const skillOf = (actor) => {
    const s = [...(actor?.items ?? [])].find((i) => i.type === "skill" && lc(i.name) === "haggle");
    return s ? Number(s.system?.total?.value ?? 0) || null : Number(actor?.system?.characteristics?.fel?.value ?? 0) || null;
  };
  const trader = a.trader ? [...G().actors].find((x) => lc(x.name) === lc(a.trader)) ?? null : null;
  const dealmaker = [...pc.items].some((i) => i.type === "talent" && lc(i.name) === "dealmaker");
  const r = E.haggle({ pc: first(pc.name), trader: a.trader ? `the ${String(a.trader).replace(/^the\s+/i, "")}` : "the trader", sl: a.sl, vs: a.vs,
    skill: skillOf(pc), vsSkill: a.vsSkill ?? (trader ? skillOf(trader) : null), dealmaker, selling: !!a.selling });
  if (r.error) return r.error;
  return r.text + (dealmaker && r.winner === "pc" ? " (Dealmaker: you may put a lower limit on prices, a seller refusing to sell below cost.)" : "");
}

// buyer {item, seller: "<PC>"}: the Item Qualities and Item Flaws (Core p. 292) on that PC's own piece, counted, so the price
// a buyer sees is the worse or better thing's (looted gear #102 writes Flaws onto a looted piece). A weapon's own
// Qualities and Flaws (Impale, Reload) are what it is: they are in its listed price already.
const markKeys = (p) => (Array.isArray(p?.value) ? p.value : []).map((q) => lc(typeof q === "string" ? q : q?.name));
const itemFlawsOf = (it) => markKeys(it?.system?.flaws).filter((k) => E.ITEM_FLAWS.includes(k));
export function sheetMarks(space, a) {
  const pc = pcNamed(a.seller, space);
  if (!pc) return { error: `buyer's seller: is a PC of the ${space} (no "${a.seller}")` };
  const n = norm(a.item);
  const items = [...pc.items].filter((i) => i.type !== "money" && ITEM_TYPES.has(i.type));
  const it = items.find((i) => norm(i.name) === n) ?? items.find((i) => norm(i.name).startsWith(n));
  if (!it) return { error: `${pc.name} has no "${a.item}" on the sheet` };
  return { item: it.name, qualities: markKeys(it.system?.qualities).filter((k) => E.ITEM_QUALITIES.includes(k)).length,
    flaws: itemFlawsOf(it).length };
}

// ---------------------------------------------------------------- the DM Helper's action
export async function act(space, a = {}, ctx = {}) {
  const op = lc(a.op ?? "");
  try {
    if (op === "find") return await find(space, a, ctx);
    if (op === "stock") return a.item ? await availability(space, a, ctx) : 'stock needs item and size (village, town or city)';
    if (op === "buyer") {
      if (!a.item) return 'buyer needs item, size and asking ("half", "quarter" or a coin amount)';
      if (!a.seller) return await availability(space, a, ctx, { buyer: true });
      const m = sheetMarks(space, a);                 // the seller's own piece: a looted one carries its Flaws (#102)
      if (m.error) return m.error;
      return await availability(space, { ...a, qualities: a.qualities ?? m.qualities, flaws: a.flaws ?? m.flaws }, ctx, { buyer: true });
    }
    if (op === "offer") return await offer(space, a, ctx);
    if (op === "bill") return await bill(space, a, ctx);
    if (op === "sale") return await sale(space, a);
    if (op === "haggle") return await haggleOp(space, a);
  } catch (e) {
    console.error("Malus shop | act", e);
    return `error: ${e?.message ?? e}`;
  }
  return 'shop ops: find {item, qualities?, flaws?} | stock {item, size, mod?, why?, double?} | offer {to, items: [{item, qty?, price?}], off?, trader?} | ' +
    'bill {to, amount, for | fare: {by, miles | districts | yards, people?} | inn: {room, nights, meals, ales, stables?, quality?} | keep: <days> | tolls: {miles, people, animals?, rate?, towns?}} | buyer {item, size, asking?, seller?} | sale {from, item, price} | haggle {pc, sl, vs, trader?}';
}

// ---------------------------------------------------------------- the coin line (do.js)
export async function coin(actor, bp, reason = "") {
  if (!actor) return "failed: no such character";
  if (!(Number(bp) > 0)) return "refused: Coin leaves a sheet by its player's Pay. Use shop bill.";
  if (actor.type !== "character" || isFallen(actor) || !tracked(actor)) {
    return `refused: ${actor.name} is no player's character: a hireling's or an NPC's coin is not tracked`;
  }
  const r = await addCoin(actor, Math.round(bp));
  if (!r.ok) return `failed: ${r.why ?? "the coin could not be added"}`;
  const to = readersOf(actor);
  const why = String(reason ?? "").trim();
  if (to.length) {
    try {
      await globalThis.ChatMessage.create({ content: `<p><b>+${esc(E.coinText(bp))}</b> into ${esc(first(actor.name))}'s purse${why ? `: ${esc(why)}` : ""}.</p>`,
        speaker: { alias: ALIAS }, whisper: to, flags: MACHINE });
    } catch (e) { console.warn("Malus shop | the coin whisper", e); }
  }
  return `ok: ${first(actor.name)}'s purse ${E.coinText(r.before)} -> ${E.coinText(r.after)}`;
}

// ---------------------------------------------------------------- paid notices (the table GM's window)
export const openBills = (space = null) => (space ? [space] : ["campaign", "sandbox"]).some((s) => storeOf(s).bills.some((b) => !b.paid));
// a "Paid by" card (upkeep.js): the oldest open bill of ours for that login and amount -> {line, space} for the DM, or null
export async function settle({ user, bp } = {}) {
  for (const space of ["campaign", "sandbox"]) {
    const st = storeOf(space);
    const b = st.bills.filter((x) => !x.paid && x.user === user && Math.abs(Number(x.bp) - Number(bp)) < 0.5).sort((x, y) => x.t - y.t)[0];
    if (!b) continue;
    b.paid = Date.now();
    await saveStore(space, st);
    return { line: `Bill: ${first(b.payer)} paid ${E.coinText(b.bp)} for ${b.for}.`, space, for: b.for, ...(b.sky ? { sky: b.sky, actor: b.actor } : {}), ...(b.vehicle ? { vehicle: b.vehicle, actor: b.actor } : {}) };
  }
  return null;
}
async function onItem(item, userId = null) {
  if (!isTable()) return;
  const actor = item?.parent;
  if (!actor || actor.documentName !== "Actor" || actor.type !== "character") return;
  const mark = item.flags?.world?.[OFFER] ?? null;
  const space = spaceOf(actor);
  const st = storeOf(space);
  const byPlayer = !!userId && G().users.get(userId)?.isGM === false;   // loot or a give from a GM window is no Pay
  const o = mark ? st.offers.find((x) => x.id === mark.id && !x.paid)
    : byPlayer ? st.offers.find((x) => !x.paid && x.buyer === actor.id && norm(x.name) === norm(item.name) && Date.now() - x.t < 86400000) : null;
  if (mark) { try { await item.update({ [`flags.world.-=${OFFER}`]: null }); } catch (e) { /* the mark stays: harmless */ } }
  if (!o) return;
  o.paid = Date.now();
  await saveStore(space, st);
  sayDM(`${first(actor.name)} paid ${E.coinText(o.bp)} for ${o.label ?? o.name} (their own Pay on the market card).`, modeOfSpace(space));
  // an animal bought (mounts #111): its creature made from the owned sheet, the player's, linked to the PC (mount.js)
  try { await globalThis.MalusMount?.paid?.(actor, item); } catch (e) { console.warn("Malus shop | an animal bought", e); }
}
const toldSales = new Set();
function onActor(actor, change) {
  if (!isTable() || !change?.flags?.world?.[SALES]) return;
  for (const s of actor.getFlag("world", SALES) ?? []) {
    if (s.stage !== "sold" || toldSales.has(s.id)) continue;
    toldSales.add(s.id);
    sayDM(`${first(actor.name)} sold ${s.name} for ${E.coinText(s.bp)} (their own Sell).`, modeOfSpace(spaceOf(actor)));
    // an animal's packs sold (mounts #111): the animal goes with them, its sheet binned (mount.js)
    Promise.resolve(s.vehicle ? globalThis.MalusVehicle?.sold?.(actor, s.vehicle) : globalThis.MalusMount?.sold?.(actor, s)).catch((e) => console.warn("Malus shop | an animal or a vehicle sold", e));
  }
}

// ---------------------------------------------------------------- the cards, in every window
// Haggle and Roll Availability come off a posted item card in a player's window, and off an offered card in every window
export function trimItemCard(msg, el, isGM) {
  const root = el?.querySelector?.(".message-content") ?? el;
  if (!root?.querySelectorAll) return 0;
  const offered = !!msg?.flags?.world?.malusOfferCard;
  if (isGM && !offered) return 0;
  let n = 0;
  for (const b of root.querySelectorAll("button, a[data-action], [data-action]")) {
    const words = `${b.dataset?.action ?? ""} ${b.getAttribute?.("data-action") ?? ""} ${b.className ?? ""} ${b.textContent ?? ""}`;
    if (/haggle|avail/i.test(words)) { b.remove(); n++; }
  }
  return n;
}
// The system's Pay charges the clicker's selected token, else a player's assigned character (research, Money). A sandbox
// copy's player has the campaign PC assigned, and the Gamemaster window plays with no character: so on our offered card
// and our bill, before the system sees the click, Pay goes on only for the buyer's own player (Rule Zero: a GM window
// sees every whisper, and owns every token), with the buyer's token selected where it is on the map; else the click is
// stopped and the clicker told. A card that is not ours is left alone.
export function payerOk(buyerId, { controlled = [], character = null, isGM = false } = {}) {
  const payer = controlled.length ? controlled[0] : isGM ? null : character;
  return !!buyerId && payer === buyerId;
}
export function guardPay(msg, el) {
  const w = msg?.flags?.world ?? {};
  const buyerId = w.malusOfferCard?.buyer ?? w.malusBill?.actor ?? null;
  const root = el?.querySelector?.(".message-content") ?? el;
  if (!buyerId || !root?.querySelectorAll) return 0;
  let n = 0;
  for (const b of root.querySelectorAll("button, a[data-action], [data-action]")) {
    const words = `${b.dataset?.action ?? ""} ${b.className ?? ""} ${b.textContent ?? ""}`;
    if (!/pay/i.test(words) || /haggle|avail/i.test(words) || !b.addEventListener) continue;
    b.addEventListener("click", (ev) => {
      const g = G(), cv = globalThis.canvas, buyer = g.actors.get(buyerId);
      const stop = (why) => { ev.preventDefault(); ev.stopImmediatePropagation(); ev.stopPropagation(); globalThis.ui?.notifications?.warn(why); };
      if (!mine(buyer)) return stop(`This card is for ${buyer?.name ?? "another character"}: only their own player pays it.`);
      const now = () => ({ controlled: (cv?.tokens?.controlled ?? []).map((t) => t.actor?.id), character: g.user?.character?.id ?? null, isGM: !!g.user?.isGM });
      if (payerOk(buyerId, now())) return;
      const tok = (cv?.tokens?.placeables ?? []).find((t) => t.actor?.id === buyerId && t.isOwner);
      if (tok) { try { tok.control({ releaseOthers: true }); } catch {} if (payerOk(buyerId, now())) return; }
      stop(`This card is for ${buyer?.name ?? "another character"}: select their token on the map, then press Pay.`);
    }, { capture: true });
    n++;
  }
  return n;
}
function drawSale(msg, el) {
  const f = msg?.flags?.[MOD]?.saleCard;
  if (!f) return;
  const root = el?.querySelector?.(".message-content") ?? el;
  const actor = G().actors.get(f.actor);
  const s = (actor?.getFlag("world", SALES) ?? []).find((x) => x.id === f.id) ?? null;
  const can = !!actor && s?.stage === "open" && mine(actor);
  root.innerHTML = saleHtml(actor ?? { name: "?" }, s, { can });
  const b = root.querySelector("button[data-malus-sale]");
  if (!b || !can) { if (b) b.title = `Only ${first(actor?.name)}'s own player sells their things.`; return; }
  b.addEventListener("click", async (ev) => {
    ev.preventDefault();
    b.disabled = true;
    const r = await pressSell(actor, f.id);
    if (!/^ok/.test(String(r))) { globalThis.ui?.notifications?.warn(String(r).replace(/^\w+: /, "")); b.disabled = false; }
    else { try { globalThis.ui?.chat?.updateMessage?.(msg); } catch {} }
  });
}

export function initShop() {
  if (globalThis.MalusShop) return;
  globalThis.MalusShop = { BUILD, S, act, weeks, coin, settle, openBills, purse, addCoin, itemIndex, lookUp, pressSell, pcNamed };
  Hooks.on("renderChatMessageHTML", (msg, el) => {
    try { trimItemCard(msg, el, !!G().user?.isGM); guardPay(msg, el); drawSale(msg, el); } catch (e) { console.warn("Malus shop | a card", e); }
  });
  Hooks.on("createItem", (item, options, userId) => { onItem(item, userId).catch((e) => console.warn("Malus shop | a paid item", e)); });
  Hooks.on("updateActor", (actor, change) => {
    try { onActor(actor, change); } catch (e) { console.warn("Malus shop | a sale", e); }
    if (change?.flags?.world?.[SALES]) {        // the Sell card follows its sale in every window
      for (const m of (G().messages?.contents ?? []).slice(-80)) if (m.flags?.[MOD]?.saleCard?.actor === actor.id) { try { globalThis.ui?.chat?.updateMessage?.(m); } catch {} }
    }
  });
  console.log(`Malus DM | shopping ready (${BUILD})`);
}
